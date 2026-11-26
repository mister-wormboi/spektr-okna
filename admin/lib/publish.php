<?php
declare(strict_types=1);
function publish_site(): array {
    $source = getenv('SPEKTR_SOURCE_ROOT') ?: dirname(__DIR__, 2);
    $tool = $source . '/tools/publish-site.js';
    if (!is_file($tool)) throw new RuntimeException('Publication sources are not installed');
    $state = getenv('SPEKTR_PUBLICATION_DIR') ?: dirname(__DIR__, 2) . '/.data/publications';
    if (!is_dir($state) && !mkdir($state, 0700, true)) throw new RuntimeException('Cannot create publication state');
    $lock = fopen($state . '/publish.lock', 'c+');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) respond(409, ['error' => 'Публикация уже выполняется. Повторите позже.']);
    $snapshot = tempnam($state, 'snapshot-'); $output = tempnam($state, 'result-'); $errors = tempnam($state, 'errors-');
    try {
        $rows = [];
        db()->beginTransaction();
        foreach (array_keys(sections()) as $key) {
            foreach (db()->query('SELECT * FROM ' . table($key))->fetchAll() as $row) {
                $row['content'] = json_decode($row['content'], true, 64, JSON_THROW_ON_ERROR);
                $row['is_published'] = (bool)$row['is_published'];
                $rows[] = $row;
            }
        }
        db()->commit();
        file_put_contents($snapshot, json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        $process = proc_open([getenv('SPEKTR_NODE_BINARY') ?: 'node', $tool, $snapshot, $state], [0 => ['file', '/dev/null', 'r'], 1 => ['file', $output, 'w'], 2 => ['file', $errors, 'w']], $pipes, $source, null, ['bypass_shell' => true]);
        if (!is_resource($process)) throw new RuntimeException('Cannot start publisher');
        if (proc_close($process) !== 0) {
            error_log('Spektr publication failed: ' . substr(file_get_contents($errors) ?: '', 0, 2000));
            throw new RuntimeException('Publication failed; the previous release remains active');
        }
        return json_decode(file_get_contents($output), true, 16, JSON_THROW_ON_ERROR);
    } finally {
        foreach ([$snapshot, $output, $errors] as $file) if (is_file($file)) unlink($file);
        flock($lock, LOCK_UN); fclose($lock);
    }
}
