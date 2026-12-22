<?php
declare(strict_types=1);
// The webroot only serves an activated, complete release; it never reads source content.
$state = getenv('SPEKTR_PUBLICATION_DIR') ?: __DIR__ . '/.data/publications';
$pointer = is_file($state . '/current.json') ? json_decode(file_get_contents($state . '/current.json'), true) : null;
if (!$pointer || !preg_match('/^release-[a-zA-Z0-9]+$/D', $pointer['release'] ?? '')) { http_response_code(503); exit('No publication available'); }
$route = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
if (preg_match('~(?:^|/)\.|[\\\\\x00-\x1f]~', $route)) { http_response_code(404); exit; }
if (isset($pointer['redirects'][$route])) {
    header('Location: ' . $pointer['redirects'][$route], true, 301); exit;
}
$root = realpath($state . '/' . $pointer['release'] . '/public');
$relative = str_ends_with($route, '/') ? $route . 'index.html' : $route;
$file = $root ? realpath($root . '/' . ltrim($relative, '/')) : false;
if (!$file || !str_starts_with($file, $root . DIRECTORY_SEPARATOR) || !is_file($file)) { http_response_code(404); exit('Not found'); }
$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
$types = ['html' => 'text/html', 'xml' => 'application/xml', 'txt' => 'text/plain', 'js' => 'text/javascript'];
$images = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'avif' => 'image/avif', 'gif' => 'image/gif'];
$isHomePhoto = dirname($route) === '/assets/solutions/main';
$isUploadedPhoto = preg_match('~^/assets/uploads/[a-f0-9]{32}\.(jpg|png|webp)$~D', $route);
$isImage = $isHomePhoto || $isUploadedPhoto;
$type = $isImage ? ($images[$ext] ?? null) : ($types[$ext] ?? null);
if (!$type) { http_response_code(404); exit; }
header('Content-Type: ' . $type . ($isImage ? '' : '; charset=utf-8'));
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') readfile($file);
