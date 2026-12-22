<?php
declare(strict_types=1);

function upload_record_image(array $file): array {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_string($file['tmp_name'] ?? null) || $file['size'] > 8 * 1024 * 1024) {
        respond(422, ['error' => 'Выберите изображение размером до 8 МБ и в пределах лимита хостинга.']);
    }
    $info = @getimagesize($file['tmp_name']);
    $formats = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];
    $extension = $formats[$info[2] ?? 0] ?? null;
    if (!$extension || $info[0] < 1 || $info[1] < 1 || $info[0] * $info[1] > 40_000_000) {
        respond(422, ['error' => 'Поддерживаются изображения JPEG, PNG и WebP размером до 40 Мп.']);
    }

    $state = getenv('SPEKTR_PUBLICATION_DIR') ?: dirname(__DIR__, 2) . '/.data/publications';
    $directory = $state . '/uploads';
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Cannot create upload storage');
    }
    $name = bin2hex(random_bytes(16)) . '.' . $extension;
    if (!move_uploaded_file($file['tmp_name'], $directory . '/' . $name)) {
        throw new RuntimeException('Cannot store image upload');
    }
    return ['path' => 'assets/uploads/' . $name, 'width' => $info[0], 'height' => $info[1]];
}
