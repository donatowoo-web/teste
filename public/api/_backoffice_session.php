<?php
// Verificacao da sessao do backoffice, PARTILHADA por backoffice.php, trigger-deploy.php e
// deploy-status.php. Um so sitio com a logica: o cookie assinado (HMAC) que o login cria.
//
// Este ficheiro nao e um endpoint: so e incluido por outros (acesso direto = 404).
// Os segredos (palavra-passe, token do Sanity, segredo de sessao) ficam FORA do codigo:
// ver os comentarios no topo de backoffice.php.

if (isset($_SERVER['SCRIPT_FILENAME']) && realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    http_response_code(404);
    exit;
}

const BO_COOKIE       = 'bo_session';
const BO_SESSION_TTL  = 43200;   // 12 horas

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

// ---------- Guarda para endpoints que exigem sessao ----------
// Sem o cabecalho anti-CSRF X-Backoffice: 1 -> 403; sem sessao valida -> 401.
// (Para pedidos GET de leitura, o cabecalho tambem e exigido: o browser tem de o enviar.)
function bo_require_session() {
    if (!isset($_SERVER['HTTP_X_BACKOFFICE']) || $_SERVER['HTTP_X_BACKOFFICE'] !== '1') {
        bo_json(403, array('error' => 'Pedido invalido'));
    }
    if (!bo_has_session()) {
        bo_json(401, array('error' => 'Sessao expirada. Entra de novo.'));
    }
}
