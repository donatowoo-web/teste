<?php
// Backoffice do site: login e acesso ao Sanity feitos NO SERVIDOR.
//
// O browser nunca vê o token de escrita do Sanity nem a palavra-passe:
//   - a palavra-passe e verificada aqui (comparacao em tempo constante);
//   - quem acerta recebe um cookie de sessao assinado (HttpOnly, Secure, SameSite=Strict);
//   - todas as leituras/escritas ao Sanity passam por este ficheiro e exigem esse cookie (401 sem ele).
//
// Segredos (NUNCA no codigo nem no repositorio, que e publico). Primeiro procura a variavel
// de ambiente; se nao existir, procura um ficheiro FORA da pasta publica (ou, se o alojamento
// so tiver a pasta publica, na raiz do site, onde o .htaccess os bloqueia):
//   SANITY_WRITE_TOKEN   ou ficheiro  .sanity_write_token
//   BACKOFFICE_PASSWORD  ou ficheiro  .backoffice_password   (texto simples ou hash bcrypt/argon2)
//   BACKOFFICE_SESSION_SECRET (opcional) ou ficheiro .backoffice_session_secret
//       Se faltar, deriva-se da palavra-passe + token: mudar a palavra-passe fecha todas as sessoes.
//
// Pedidos (todos POST, exceto "session"), com o cabecalho  X-Backoffice: 1  (anti-CSRF):
//   ?action=login    corpo JSON {"password": "..."}
//   ?action=logout
//   ?action=session  GET: {"authenticated": true|false}
//   ?action=query    corpo JSON {"query": "*[...]"}            -> resposta do Sanity
//   ?action=mutate   corpo JSON {"mutations": [...]}           -> resposta do Sanity
//   ?action=upload&filename=x.jpg   corpo = bytes da imagem    -> resposta do Sanity

const BO_PROJECT_ID   = 'onxd36ek';
const BO_DATASET      = 'production';
const BO_API_VERSION  = '2024-01-01';
const BO_COOKIE       = 'bo_session';
const BO_SESSION_TTL  = 43200;   // 12 horas
const BO_MAX_FAILS    = 5;       // tentativas falhadas de login ...
const BO_FAIL_WINDOW  = 900;     // ... em 15 minutos, por IP
const BO_MAX_UPLOAD   = 52428800; // 50 MB

// ---------- Segredos ----------

function bo_secret($envName, $fileName) {
    $v = getenv($envName);
    if ($v !== false && trim($v) !== '') return trim($v);
    $candidates = array(
        dirname(__DIR__, 2) . '/' . $fileName, // um nivel acima da pasta publica
        dirname(__DIR__) . '/' . $fileName,    // raiz do site (bloqueado no .htaccess)
        '/www/' . $fileName,
        getenv('HOME') ? getenv('HOME') . '/' . $fileName : null,
    );
    foreach ($candidates as $c) {
        if ($c && is_readable($c)) {
            $t = trim((string) file_get_contents($c));
            if ($t !== '') return $t;
        }
    }
    return '';
}

function bo_session_key() {
    $explicit = bo_secret('BACKOFFICE_SESSION_SECRET', '.backoffice_session_secret');
    if ($explicit !== '') return hash('sha256', 'bo-session|' . $explicit, true);
    $pw  = bo_secret('BACKOFFICE_PASSWORD', '.backoffice_password');
    $tok = bo_secret('SANITY_WRITE_TOKEN', '.sanity_write_token');
    if ($pw === '' || $tok === '') return '';
    return hash('sha256', 'bo-session|' . $pw . '|' . $tok, true);
}

// ---------- Respostas ----------

function bo_json($status, $data) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data);
    exit;
}

function bo_is_local() {
    $h = isset($_SERVER['HTTP_HOST']) ? strtolower($_SERVER['HTTP_HOST']) : '';
    $h = preg_replace('/:\d+$/', '', $h);
    return $h === 'localhost' || $h === '127.0.0.1' || $h === '[::1]';
}

// Cabecalho montado a mao (o setcookie com array so existe no PHP 7.3+ e nao sabemos a
// versao do alojamento).
function bo_set_cookie($value, $expires) {
    $h = BO_COOKIE . '=' . $value
       . '; Expires=' . gmdate('D, d M Y H:i:s', $expires) . ' GMT'
       . '; Max-Age=' . max(0, $expires - time())
       . '; Path=/api/; HttpOnly; SameSite=Strict';
    if (!bo_is_local()) $h .= '; Secure'; // so nao e Secure em localhost (testes)
    header('Set-Cookie: ' . $h, false);
}

// ---------- Sessao assinada ----------

function bo_make_session() {
    $key = bo_session_key();
    if ($key === '') return '';
    $exp = time() + BO_SESSION_TTL;
    $nonce = bin2hex(random_bytes(8));
    $payload = $exp . '.' . $nonce;
    return $payload . '.' . hash_hmac('sha256', $payload, $key);
}

function bo_has_session() {
    if (empty($_COOKIE[BO_COOKIE])) return false;
    $key = bo_session_key();
    if ($key === '') return false;
    $parts = explode('.', (string) $_COOKIE[BO_COOKIE]);
    if (count($parts) !== 3) return false;
    list($exp, $nonce, $sig) = $parts;
    if (!ctype_digit($exp) || (int) $exp < time()) return false;
    $expected = hash_hmac('sha256', $exp . '.' . $nonce, $key);
    return hash_equals($expected, $sig);
}

// ---------- Limite de tentativas de login (por IP, em ficheiro temporario) ----------

function bo_fail_file() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'x';
    return sys_get_temp_dir() . '/bo_login_' . hash('sha256', $ip);
}

function bo_fails_read() {
    $f = bo_fail_file();
    if (!is_readable($f)) return array();
    $arr = json_decode((string) @file_get_contents($f), true);
    if (!is_array($arr)) return array();
    $min = time() - BO_FAIL_WINDOW;
    return array_values(array_filter($arr, function ($t) use ($min) { return is_int($t) && $t > $min; }));
}

function bo_fails_write($arr) {
    if (count($arr) === 0) { @unlink(bo_fail_file()); return; }
    @file_put_contents(bo_fail_file(), json_encode($arr), LOCK_EX);
}

// ---------- Palavra-passe ----------

function bo_password_ok($given) {
    $stored = bo_secret('BACKOFFICE_PASSWORD', '.backoffice_password');
    if ($stored === '' || !is_string($given) || $given === '') return false;
    if (preg_match('/^\$(2y|argon2i|argon2id)\$/', $stored)) {
        return password_verify($given, $stored);
    }
    // Hash dos dois lados: tempo constante e sem revelar o tamanho da palavra-passe.
    return hash_equals(hash('sha256', $stored, true), hash('sha256', $given, true));
}

// ---------- Sanity ----------

function bo_sanity($method, $path, $body, $contentType) {
    $token = bo_secret('SANITY_WRITE_TOKEN', '.sanity_write_token');
    if ($token === '') bo_json(500, array('error' => 'Token do Sanity nao configurado no servidor'));
    $url = 'https://' . BO_PROJECT_ID . '.api.sanity.io/v' . BO_API_VERSION . $path;
    $ch = curl_init($url);
    curl_setopt_array($ch, array(
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 120,
        CURLOPT_HTTPHEADER     => array(
            'Authorization: Bearer ' . $token,
            'Content-Type: ' . $contentType,
            'Accept: application/json',
        ),
    ));
    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    if ($response === false || $status === 0) {
        bo_json(502, array('error' => array('description' => 'Sem resposta do Sanity: ' . $err)));
    }
    // 401/403 do Sanity = o token guardado no servidor foi recusado. Nao pode chegar ao
    // browser como 401 (o ecra leria como "sessao expirada" e voltava ao login).
    if ($status === 401 || $status === 403) {
        bo_json(502, array('error' => array('description' => 'O Sanity recusou o token guardado no servidor. Avisa quem gere o site.')));
    }
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo $response;
    exit;
}

// ---------- Pedido ----------

$action = isset($_GET['action']) ? (string) $_GET['action'] : '';
$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';

if ($action === 'session') {
    bo_json(200, array('authenticated' => bo_has_session()));
}

if ($method !== 'POST') {
    header('Allow: POST');
    bo_json(405, array('error' => 'Method not allowed'));
}

// Anti-CSRF: um cabecalho personalizado obriga a pre-verificacao CORS, que este
// ficheiro nao autoriza; e o cookie e SameSite=Strict.
if (!isset($_SERVER['HTTP_X_BACKOFFICE']) || $_SERVER['HTTP_X_BACKOFFICE'] !== '1') {
    bo_json(403, array('error' => 'Pedido invalido'));
}

if ($action === 'login') {
    $fails = bo_fails_read();
    if (count($fails) >= BO_MAX_FAILS) {
        $wait = max(1, (min($fails) + BO_FAIL_WINDOW) - time());
        header('Retry-After: ' . $wait);
        bo_json(429, array('error' => 'Demasiadas tentativas. Tenta de novo dentro de ' . ceil($wait / 60) . ' min.'));
    }
    $in = json_decode((string) file_get_contents('php://input'), true);
    $given = is_array($in) && isset($in['password']) ? $in['password'] : '';
    if (bo_session_key() === '') {
        bo_json(500, array('error' => 'Backoffice nao configurado no servidor'));
    }
    if (!bo_password_ok($given)) {
        $fails[] = time();
        bo_fails_write($fails);
        usleep(500000); // trava ataques automaticos
        bo_json(401, array('error' => 'Password incorreta'));
    }
    bo_fails_write(array());
    $cookie = bo_make_session();
    bo_set_cookie($cookie, time() + BO_SESSION_TTL);
    bo_json(200, array('authenticated' => true));
}

if ($action === 'logout') {
    bo_set_cookie('', time() - 3600);
    bo_json(200, array('authenticated' => false));
}

// Daqui para baixo: so com sessao valida.
if (!bo_has_session()) {
    bo_json(401, array('error' => 'Sessao expirada. Entra de novo.'));
}

if ($action === 'query') {
    $in = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($in) || !isset($in['query']) || !is_string($in['query']) || $in['query'] === '') {
        bo_json(400, array('error' => 'Falta a query'));
    }
    $body = json_encode(array('query' => $in['query']));
    bo_sanity('POST', '/data/query/' . BO_DATASET . '?tag=backoffice', $body, 'application/json');
}

if ($action === 'mutate') {
    $in = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($in) || !isset($in['mutations']) || !is_array($in['mutations'])) {
        bo_json(400, array('error' => 'Faltam as mutations'));
    }
    $body = json_encode(array('mutations' => $in['mutations']));
    bo_sanity('POST', '/data/mutate/' . BO_DATASET, $body, 'application/json');
}

if ($action === 'upload') {
    $type = isset($_SERVER['CONTENT_TYPE']) ? strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'])[0])) : '';
    if (strpos($type, 'image/') !== 0) {
        bo_json(415, array('error' => 'So se aceitam imagens'));
    }
    $len = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    if ($len > BO_MAX_UPLOAD) {
        bo_json(413, array('error' => 'Imagem demasiado grande (max. 50 MB)'));
    }
    $filename = isset($_GET['filename']) ? (string) $_GET['filename'] : 'imagem';
    $bytes = file_get_contents('php://input');
    if ($bytes === false || $bytes === '') {
        bo_json(400, array('error' => 'Imagem vazia'));
    }
    bo_sanity('POST', '/assets/images/' . BO_DATASET . '?filename=' . rawurlencode($filename), $bytes, $type);
}

bo_json(400, array('error' => 'Acao desconhecida'));
