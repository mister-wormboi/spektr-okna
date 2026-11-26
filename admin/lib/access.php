<?php
declare(strict_types=1);
// A second gate in front of both the login screen and API; fail closed in production.
$remote = $_SERVER['REMOTE_ADDR'] ?? '';
$development = getenv('SPEKTR_ADMIN_DEV') === '1' && in_array($remote, ['127.0.0.1', '::1'], true);
if (!$development) {
    $allowed = array_filter(array_map('trim', explode(',', getenv('SPEKTR_ADMIN_ALLOWED_IPS') ?: '')));
    if ($allowed && !in_array($remote, $allowed, true)) { http_response_code(403); exit('Access denied'); }
    $user = getenv('SPEKTR_ADMIN_BASIC_USER') ?: '';
    $hash = getenv('SPEKTR_ADMIN_BASIC_HASH') ?: '';
    if ($user === '' || $hash === '') { http_response_code(503); exit('Configure the administrative access gate.'); }
    if (!hash_equals($user, $_SERVER['PHP_AUTH_USER'] ?? '') || !password_verify($_SERVER['PHP_AUTH_PW'] ?? '', $hash)) {
        header('WWW-Authenticate: Basic realm="Spektr administration", charset="UTF-8"');
        http_response_code(401); exit('Authentication required');
    }
}
