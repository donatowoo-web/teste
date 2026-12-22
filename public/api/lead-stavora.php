<?php
// Envia para a Stavora (CRM) as leads do formulário de pedido de projeto (LeadForm).
//
// O browser continua a mandar a lead para o Make (Pipedrive) como sempre; depois disso
// chama este ficheiro com os MESMOS campos. Este ficheiro junta a chave da API e envia
// para https://stavora.pt/api/v1/leads. A chave nunca chega ao browser.
//
// A chave fica FORA do código, num ficheiro do servidor: /www/.stavora_api_key
// (o mesmo esquema de .backoffice_password e .sanity_write_token). Sem esse ficheiro,
// este endpoint responde 503 e não faz mais nada: o site continua a funcionar.
//
// Se a Stavora falhar, o visitante não vê erro nenhum: a lead já seguiu para o Make.

require __DIR__ . '/_backoffice_session.php'; // só para usar bo_secret()

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const STAVORA_URL = 'https://stavora.pt/api/v1/leads';

function responder($code, $msg) {
    http_response_code($code);
    echo json_encode(array('ok' => $code < 300, 'msg' => $msg));
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder(405, 'metodo');

// Só pedidos vindos do próprio site.
$origem = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
if (!preg_match('#^https://(www\.)?evaplace\.pt(/|$)#', $origem)) responder(403, 'origem');

$chave = bo_secret('STAVORA_API_KEY', '.stavora_api_key');
if ($chave === '') responder(503, 'sem chave');

function campo($k, $max = 500) {
    $v = isset($_POST[$k]) && is_string($_POST[$k]) ? trim($_POST[$k]) : '';
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max);
}

$email    = campo('Email', 200);
$telefone = campo('Contacto', 50);
if ($email === '' && $telefone === '') responder(400, 'sem email nem telefone');

$leadId = campo('lead_id', 100);
if ($leadId === '') $leadId = 'site-' . bin2hex(random_bytes(8));

// Tudo o que o formulário respondeu, com nomes legíveis; vazios ficam de fora.
$respostas = array();
$mapa = array(
    'formulario'   => 'form_id',
    'estado'       => 'lead_status',
    'terreno'      => 'Possuí Terreno?',
    'viabilidade'  => 'viabilidade',
    'concelho'     => 'Concelho do terreno',
    'zona'         => 'zona',
    'estrutura'    => 'estrutura_label',
    'madeira'      => 'interesse_madeira',
    'tipologia'    => 'tipologia',
    'orcamento'    => 'orcamento_label',
    'campanha'     => 'campanha',
    'pagina'       => 'page_url',
    'utm_source'   => 'utm_source',
    'utm_medium'   => 'utm_medium',
    'utm_campaign' => 'utm_campaign',
    'utm_content'  => 'utm_content',
    'utm_term'     => 'utm_term',
    'gclid'        => 'gclid',
    'fbclid'       => 'fbclid',
);
foreach ($mapa as $nome => $k) {
    $v = campo($k);
    if ($v !== '') $respostas[$nome] = $v;
}

$corpo = array(
    'origem'                  => 'site_evaplace',
    'lead_id'                 => $leadId,
    'nome'                    => campo('Nome', 200),
    'email'                   => $email,
    'telefone'                => $telefone,
    'respostas'               => $respostas,
    // O formulário só pede a aceitação da política de privacidade, não marketing.
    'consentimento_marketing' => false,
);

$ch = curl_init(STAVORA_URL);
curl_setopt_array($ch, array(
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => json_encode($corpo, JSON_UNESCAPED_UNICODE),
    CURLOPT_HTTPHEADER     => array('Authorization: Bearer ' . $chave, 'Content-Type: application/json'),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT        => 10,
));
$resp = curl_exec($ch);
$code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$erro = curl_error($ch);
curl_close($ch);

if ($code !== 200 && $code !== 201) {
    error_log('lead-stavora: HTTP ' . $code . ' ' . $erro . ' ' . substr((string) $resp, 0, 300));
    responder(502, 'stavora ' . $code);
}
responder(200, $code === 201 ? 'criada' : 'ja existia');
