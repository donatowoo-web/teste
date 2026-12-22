<?php
// Envia para a Stavora (CRM) os pedidos do formulário de pedido de projeto (LeadForm).
//
// O browser continua a mandar a lead para o Make (Pipedrive) como sempre; depois disso
// chama este ficheiro com os MESMOS campos. Este ficheiro junta a chave da API e envia
// para https://stavora.pt/api/v1/leads. A chave nunca chega ao browser.
//
// A chave fica FORA do código e da pasta pública: variável de ambiente STAVORA_API_KEY
// ou ficheiro /www/.stavora_api_key (o mesmo esquema de .backoffice_password).
// Sem chave, responde 503 e não faz nada: o site continua a funcionar.
//
// O visitante nunca vê erro por causa da Stavora: o browser não espera por esta resposta.
//
// Falhas temporárias (429, 5xx, timeout) ficam numa fila fora da pasta pública
// (/www/.stavora_fila) e são repetidas ao fim de 1, 5 e 15 minutos. A fila é tratada
// em cada pedido a este ficheiro e em GET ?fila=1 (para uma tarefa agendada).
// 400/401/403 não se repetem. Os registos (error_log) não levam dados pessoais.

require __DIR__ . '/_backoffice_session.php'; // só para usar bo_secret()

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const STAVORA_URL     = 'https://stavora.pt/api/v1/leads';
const STAVORA_ESPERAS = array(60, 300, 900); // segundos até cada nova tentativa

function responder($code, $dados) {
    http_response_code($code);
    echo para_json($dados);
    exit;
}

// O error_log() do PHP está desligado neste servidor: registo próprio, ao lado da fila.
// Só códigos e lead_id, nunca nome, email ou telefone.
function registar($msg) {
    $f = pasta_fila() . '/registo.log';
    @file_put_contents($f, date('c') . ' ' . $msg . "\n", FILE_APPEND | LOCK_EX);
    @chmod($f, 0600);
}

// Texto com bytes que não são UTF-8 válido é trocado por �, em vez de o JSON falhar inteiro.
function para_json($v) {
    return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}

function pasta_fila() {
    $base = dirname(__DIR__, 2); // /www: um nível acima da pasta pública
    if (!is_dir($base) || !is_writable($base)) $base = sys_get_temp_dir();
    $d = $base . '/.stavora_fila';
    if (!is_dir($d)) @mkdir($d, 0700, true);
    return $d;
}

// No servidor da keymachine, o DNS local responde a «stavora.pt» com o PRÓPRIO servidor
// (há lá um domínio stavora.pt configurado), e o certificado não bate certo. Por isso o
// endereço verdadeiro é pedido a um DNS público (Cloudflare, por HTTPS) e guardado 1 hora.
// Se isso falhar, o curl usa o DNS normal.
function stavora_ip() {
    $cache = pasta_fila() . '/.ip';
    $linha = @file_get_contents($cache);
    if ($linha && preg_match('/^([0-9.]+)\|(\d+)$/', trim($linha), $m) && time() - (int) $m[2] < 3600) return $m[1];
    $ch = curl_init('https://cloudflare-dns.com/dns-query?name=stavora.pt&type=A');
    curl_setopt_array($ch, array(
        CURLOPT_HTTPHEADER     => array('Accept: application/dns-json'),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT        => 5,
    ));
    $r = json_decode((string) curl_exec($ch), true);
    curl_close($ch);
    foreach ((array) ($r['Answer'] ?? array()) as $a) {
        if ((int) ($a['type'] ?? 0) === 1 && filter_var($a['data'] ?? '', FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            @file_put_contents($cache, $a['data'] . '|' . time(), LOCK_EX);
            return $a['data'];
        }
    }
    return '';
}

/** Envia um corpo à Stavora. Devolve [código HTTP (0 = sem resposta), resposta JSON ou null]. */
function enviar_stavora($chave, $corpo) {
    $ch = curl_init(STAVORA_URL);
    $ip = stavora_ip();
    if ($ip !== '') curl_setopt($ch, CURLOPT_RESOLVE, array('stavora.pt:443:' . $ip));
    curl_setopt_array($ch, array(
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => para_json($corpo),
        CURLOPT_HTTPHEADER     => array('Authorization: Bearer ' . $chave, 'Content-Type: application/json'),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT        => 10,
    ));
    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($resp) ? json_decode($resp, true) : null;
    return array($code, is_array($json) ? $json : null);
}

function temporario($code) {
    return $code === 0 || $code === 429 || $code >= 500;
}

/** Só o código e os detalhes técnicos da resposta; nada de nome, email ou telefone. */
function resumo_erro($code, $json, $leadId) {
    $partes = array('HTTP ' . $code, 'lead_id=' . $leadId);
    if ($json) {
        foreach (array('codigo', 'code', 'error') as $k) {
            if (isset($json[$k]) && is_scalar($json[$k])) $partes[] = $k . '=' . substr((string) $json[$k], 0, 100);
        }
        if (isset($json['detalhes'])) {
            $d = $json['detalhes'];
            $partes[] = 'detalhes=' . substr(json_encode(is_array($d) ? array_keys($d) : $d), 0, 200);
        }
    }
    return implode(' ', $partes);
}

function guardar_na_fila($corpo, $tentativa) {
    $item = array('corpo' => $corpo, 'tentativa' => $tentativa, 'quando' => time() + STAVORA_ESPERAS[$tentativa - 1]);
    $f = pasta_fila() . '/' . preg_replace('/[^A-Za-z0-9_-]/', '_', $corpo['lead_id']) . '.json';
    @file_put_contents($f, para_json($item), LOCK_EX);
    @chmod($f, 0600);
}

/** Repete os envios da fila que já estão na hora. Um de cada vez (lock), no máximo 5 por pedido. */
function tratar_fila($chave) {
    $dir = pasta_fila();
    $lock = @fopen($dir . '/.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return 0;
    $feitos = 0;
    foreach ((array) glob($dir . '/*.json') as $f) {
        if ($feitos >= 5) break;
        $item = json_decode((string) @file_get_contents($f), true);
        if (!is_array($item) || !isset($item['corpo'])) { @unlink($f); continue; }
        if ((int) $item['quando'] > time()) continue;
        $feitos++;
        list($code, $json) = enviar_stavora($chave, $item['corpo']);
        $t = (int) $item['tentativa'];
        if ($code === 200 || $code === 201) {
            @unlink($f);
        } elseif (temporario($code) && $t < count(STAVORA_ESPERAS)) {
            $item['tentativa'] = $t + 1;
            $item['quando'] = time() + STAVORA_ESPERAS[$t];
            @file_put_contents($f, para_json($item), LOCK_EX);
        } else {
            registar('desisti depois de ' . $t . ' tentativas: ' . resumo_erro($code, $json, $item['corpo']['lead_id']));
            @rename($f, $f . '.falhou');
        }
    }
    flock($lock, LOCK_UN);
    fclose($lock);
    return $feitos;
}

$chave = bo_secret('STAVORA_API_KEY', '.stavora_api_key');
if ($chave === '') responder(503, array('ok' => false, 'msg' => 'sem chave'));

// Tarefa agendada: só trata a fila (não recebe dados).
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && isset($_GET['fila'])) {
    responder(200, array('ok' => true, 'tratados' => tratar_fila($chave)));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder(405, array('ok' => false, 'msg' => 'metodo'));

// Só pedidos vindos do próprio site.
$origem = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
if (!preg_match('#^https://(www\.)?evaplace\.pt(/|$)#', $origem)) responder(403, array('ok' => false, 'msg' => 'origem'));

function campo($k, $max = 500) {
    $v = isset($_POST[$k]) && is_string($_POST[$k]) ? trim($_POST[$k]) : '';
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max);
}

$email    = campo('Email', 200);
$telefone = campo('Contacto', 50);
if ($email === '' && $telefone === '') responder(400, array('ok' => false, 'msg' => 'sem email nem telefone'));

// O lead_id vem do browser (o mesmo que vai para o Make), por isso um envio repetido
// não duplica na Stavora.
$leadId = preg_replace('/[^A-Za-z0-9_.:-]/', '', campo('lead_id', 120));
if ($leadId === '') $leadId = 'site-' . bin2hex(random_bytes(12));

// Tudo o que o formulário respondeu, com nomes legíveis; vazios ficam de fora.
$respostas = array();
$mapa = array(
    'terreno'      => 'Possuí Terreno?',
    'viabilidade'  => 'viabilidade',
    'concelho'     => 'Concelho do terreno',
    'zona'         => 'zona',
    'tipologia'    => 'tipologia',
    'orcamento'    => 'orcamento_label',
    'estrutura'    => 'estrutura_label',
    'madeira'      => 'interesse_madeira',
    'formulario'   => 'form_id',
    'estado'       => 'lead_status',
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
    'criado_em'               => date('c'),
    'nome'                    => campo('Nome', 200),
    'email'                   => $email,
    'telefone'                => $telefone,
    'respostas'               => (object) $respostas, // vazio tem de ir como {} e não []
    // O formulário só pede a aceitação da política de privacidade, não marketing.
    'consentimento_marketing' => false,
);

list($code, $json) = enviar_stavora($chave, $corpo);

if ($code === 200 || $code === 201) {
    tratar_fila($chave);
    responder(200, array(
        'ok'         => true,
        'estado'     => $code === 201 ? 'criada' : 'ja existia',
        'negocio_id' => $json['dados']['negocio_id'] ?? ($json['negocio_id'] ?? null),
    ));
}

if (temporario($code)) {
    guardar_na_fila($corpo, 1);
    registar('vai repetir: ' . resumo_erro($code, $json, $leadId));
    responder(202, array('ok' => true, 'estado' => 'na fila'));
}

// 400, 401, 403 e o resto: não se repete.
registar(($code === 401 || $code === 403 ? 'CHAVE ERRADA OU SEM PERMISSAO: ' : 'recusada: ') . resumo_erro($code, $json, $leadId));
responder(502, array('ok' => false, 'estado' => 'recusada', 'codigo' => $code));
