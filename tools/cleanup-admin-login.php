<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/admin/lib/app.php';
echo 'Removed ' . prune_login_state() . " expired throttle files.\n";
