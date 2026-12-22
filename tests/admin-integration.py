#!/usr/bin/env python3
"""HTTP integration test against a disposable MySQL database, never the site's DB."""
import argparse
import getpass
from http.cookiejar import CookieJar
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parent.parent


def run():
    parser = argparse.ArgumentParser(description='Проверка PHP-админки в отдельной временной базе.')
    parser.add_argument('--user', default='root')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=3306)
    args = parser.parse_args()
    php, mysql = shutil.which('php'), shutil.which('mysql')
    if not php or not mysql:
        sys.exit('Для HTTP-проверки нужны PHP CLI и клиент mysql. Проверка не выполнена.')
    password = getpass.getpass('Пароль MySQL для теста (Enter, если пустой): ')
    database = 'spektr_admin_test_' + secrets.token_hex(6)
    admin_password = secrets.token_urlsafe(24)
    app_user = 'spck_' + secrets.token_hex(4)
    app_password = secrets.token_hex(24)

    def sql_text(value):
        return "CONVERT(X'" + value.encode('utf-8').hex() + "' USING utf8mb4)"

    with tempfile.TemporaryDirectory(prefix='spektr-admin-test-') as temp:
        directory = Path(temp)
        defaults = directory / 'mysql.cnf'
        defaults.touch(mode=0o600)
        escaped = password.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n').replace('\r', '\\r')
        defaults.write_text('[client]\npassword="' + escaped + '"\n', encoding='utf-8')
        command = [mysql, f'--defaults-extra-file={defaults}', '--default-character-set=utf8mb4', f'--host={args.host}', f'--port={args.port}', f'--user={args.user}']

        def sql(source, selected=None):
            result = subprocess.run(command + ([selected] if selected else []), input=source, text=True, capture_output=True)
            if result.returncode:
                lines = [line for line in result.stderr.splitlines() if line.startswith('ERROR ')]
                raise RuntimeError('\n'.join(lines) or 'MySQL test error')

        process = None
        created = False
        try:
            sql(f'CREATE DATABASE `{database}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;')
            created = True
            sql((ROOT / 'database/init.sql').read_text(encoding='utf-8'), database)
            sql(f"CREATE USER '{app_user}'@'127.0.0.1' IDENTIFIED BY '{app_password}'; GRANT SELECT, INSERT, UPDATE, DELETE ON `{database}`.* TO '{app_user}'@'127.0.0.1';")
            hashed = subprocess.run([php, '-r', 'echo password_hash(stream_get_contents(STDIN), PASSWORD_BCRYPT);'], input=admin_password, text=True, capture_output=True, check=True).stdout
            sql("INSERT INTO admins (login,password_hash) VALUES ('integration'," + sql_text(hashed) + ');', database)
            with socket.socket() as probe:
                probe.bind(('127.0.0.1', 0))
                port = probe.getsockname()[1]
            environment = dict(os.environ, SPEKTR_DB_NAME=database, SPEKTR_DB_USER=app_user, SPEKTR_DB_HOST=args.host, SPEKTR_DB_PORT=str(args.port), SPEKTR_DB_PASSWORD=app_password, SPEKTR_DB_SOCKET='', SPEKTR_ADMIN_STATE_DIR=str(directory / 'login'), SPEKTR_ADMIN_DEV='1', SPEKTR_PUBLICATION_DIR=str(directory / 'publications'))
            sessions = directory / 'sessions'
            sessions.mkdir()
            log = (directory / 'php.log').open('w+')
            process = subprocess.Popen([php, '-d', f'session.save_path={sessions}', '-S', f'127.0.0.1:{port}', '-t', str(ROOT), str(ROOT / 'tools/php-router.php')], cwd=ROOT, env=environment, stdout=log, stderr=log)
            opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
            base = f'http://127.0.0.1:{port}'
            csrf_token = ''

            def http(route, payload=None, token=True, headers=None):
                extra = headers or {}
                data = None
                if payload is not None:
                    if isinstance(payload, bytes):
                        data = payload
                    else:
                        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
                        extra = {**extra, 'Content-Type': 'application/json'}
                    if token:
                        extra['X-CSRF-Token'] = csrf_token
                request = urllib.request.Request(base + route, data=data, headers=extra)
                try:
                    response = opener.open(request, timeout=10)
                except urllib.error.HTTPError as error:
                    response = error
                source = response.read()
                return response.status, json.loads(source) if 'application/json' in response.headers.get('Content-Type', '') else source

            def api(action, payload=None, suffix='', token=True):
                if payload is None:
                    return http('/admin/api.php?action=' + action + suffix)
                return http('/admin/api.php', {'action': action, **payload}, token)

            for attempt in range(50):
                try:
                    status, session = api('session')
                    assert status == 200
                    break
                except (urllib.error.URLError, ConnectionError):
                    if process.poll() is not None:
                        raise RuntimeError('PHP server failed to start')
                    time.sleep(.1)
            else:
                raise RuntimeError('PHP server startup timed out')
            csrf_token = session['csrf']
            assert api('pages', suffix='&section=about')[0] == 401
            assert api('login', {'login':'integration', 'password':admin_password}, token=False)[0] == 403
            assert api('login', {'login':'integration', 'password':'incorrect'})[0] == 401
            status, authenticated = api('login', {'login':'integration', 'password':admin_password})
            assert status == 200 and authenticated['admin']['login'] == 'integration'
            csrf_token = authenticated['csrf']
            assert len(api('sections')[1]['sections']) == 13
            assert api('pages', suffix='&section=admins')[0] == 404
            page = {'path':'/about/integration-test/', 'title':"Проверка O'Brien", 'seo_title':'SEO title', 'seo_description':'Тестовое описание', 'canonical_url':'https://spektr-okna.ru/about/integration-test/', 'content':{'main_html':'<main><h1>Тест</h1></main>', 'nested':{}}, 'is_published':False}
            status, saved = api('save', {'section':'about', 'id':0, 'page':page})
            assert status == 200, saved
            first = saved['page']
            assert first['content']['nested'] == {} and first['title'] == page['title']
            assert api('save', {'section':'about', 'id':0, 'page':page})[0] == 409
            page['title'] = 'Обновлённый заголовок'
            page['seo_title'] = 'Updated SEO'
            page['seo_description'] = 'Updated description'
            page['content']['main_html'] = '<main>Updated</main>'
            status, updated = api('save', {'section':'about', 'id':first['id'], 'version':first['version'], 'page':page})
            assert status == 200, updated
            current = updated['page']
            for key in page:
                assert current[key] == page[key], key
            assert api('save', {'section':'about', 'id':first['id'], 'version':first['version'], 'page':page})[0] == 409
            assert api('delete', {'section':'about', 'id':first['id'], 'version':first['version']})[0] == 409
            assert api('delete', {'section':'about', 'id':current['id'], 'version':current['version']})[0] == 200
            assert api('page', suffix='&section=about&id=' + str(current['id']))[0] == 404
            for route in ['/database/init.sql', '/.data/admin-config.php', '/admin/lib/app.php', '/tools/setup-database.py']:
                assert http(route)[0] == 404, route
            video = next((ROOT / 'assets').glob('*.mp4'), None)
            if video:
                status, chunk = http('/assets/' + video.name, headers={'Range':'bytes=0-15'})
                assert status == 206 and len(chunk) == 16
            image = (ROOT / 'assets/solutions/thumbs/XXXL.webp').read_bytes()
            boundary = 'spektr-integration-image'
            upload = (
                f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="work.webp"\r\n'
                'Content-Type: image/webp\r\n\r\n'
            ).encode() + image + f'\r\n--{boundary}--\r\n'.encode()
            status, uploaded = http('/admin/api.php?action=upload_image', upload, headers={
                'Content-Type': f'multipart/form-data; boundary={boundary}',
            })
            assert status == 201, uploaded
            media = uploaded['image']
            assert http('/' + media['path'])[0] == 404

            def append_record(section, key, item, group=None):
                pages = api('pages', suffix='&section=' + section)[1]['pages']
                page_id = next(page['id'] for page in pages if page['path'] == '/' + section + '/')
                saved_page = api('page', suffix=f'&section={section}&id={page_id}')[1]['page']
                collection = saved_page['content'][group] if group else saved_page['content']
                collection[key].append(item)
                status, result = api('save', {'section':section, 'id':page_id, 'version':saved_page['version'], 'page':saved_page})
                assert status == 200, result

            append_record('solutions', 'photos', {'id':'new-http-work', 'title':'HTTP Work', 'category':'Дом',
                'alt':'Test image', 'full':media['path'], 'thumb':media['path'], 'width':media['width'], 'height':media['height']})
            append_record('catalog', 'products', {'id':'new-http-product', 'title':'HTTP Product', 'category':'windows',
                'windowCollection':'ready', 'catalogImage':media['path'], 'features':[]}, group='catalog')
            append_record('reviews', 'reviews', {'author':'HTTP Reviewer', 'text':'Test review', 'rating':5,
                'source':'direct', 'topics':'', 'published':'2026-01-15', 'showOnReviews':True}, group='reviews')
            status, publication = api('publish', {})
            assert status == 200, publication
            assert publication['pages'] > 20
            assert http('/about/')[0] == 200
            assert http('/' + media['path']) == (200, image)
            assert b'HTTP Work' in http('/solutions/')[1]
            assert b'HTTP Product' in http('/assets/js/products-data.js')[1]
            assert b'HTTP Reviewer' in http('/reviews/')[1]
            assert http('/content/articles.json')[0] == 404
            assert api('logout', {})[0] == 200
            assert api('sections')[0] == 401
            print('OK: login, CSRF, CRUD, image upload, new records, publication, private files, video ranges and logout.')
        finally:
            if process:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
            if created:
                # The name is generated above, never accepted from arguments/configuration.
                sql(f"DROP DATABASE `{database}`; DROP USER IF EXISTS '{app_user}'@'127.0.0.1';")


if __name__ == '__main__':
    run()
