import argparse
import base64
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import time
import webbrowser
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
from urllib.parse import urlsplit

import storage

ROOT = Path(__file__).resolve().parent
DEFAULT_DB = ROOT / 'data' / 'b4uboard.sqlite3'
COOKIE = 'b4u_demo_device'
MARKER = '__B4U_SQLITE_BOOTSTRAP__'
MUTATIONS = {
    '/api/observations': storage.submit_observation,
    '/api/review': storage.review_observation,
    '/api/releases': storage.publish,
    '/api/feedback': storage.add_feedback,
    '/api/journey/save': storage.save_journey,
    '/api/journey/delete': storage.delete_journey,
    '/api/journey/outcome': storage.add_outcome,
    '/api/trip-reports': storage.add_trip_report,
    '/api/trip-reports/delete': storage.delete_trip_report,
}


FRONTEND_INCLUDE = re.compile(r'\{\{ (include|image:[\w.+-]+) ([\w./-]+) \}\}')


def load_frontend():
    web_root = (ROOT / 'web').resolve()
    page = (web_root / 'index.html').read_text(encoding='utf-8')

    def load(match):
        kind, filename = match.groups()
        path = (web_root / filename).resolve()
        if not path.is_relative_to(web_root):
            raise ValueError(f'Frontend include outside web directory: {filename}')
        if kind == 'include':
            return path.read_text(encoding='utf-8')
        encoded = base64.b64encode(path.read_bytes()).decode('ascii')
        return f'data:image/{kind.removeprefix("image:")};base64,{encoded}'

    return FRONTEND_INCLUDE.sub(load, page)


class Server(ThreadingHTTPServer):
    def __init__(self, port, db):
        self.db = db
        self.signing_key = secrets.token_bytes(32)
        self.template = load_frontend()
        if self.template.count(MARKER) != 1:
            raise RuntimeError('Invalid B4UBoard HTML template')
        super().__init__(('127.0.0.1', port), Handler)
        actual = self.server_port
        self.hosts = {f'127.0.0.1:{actual}', f'localhost:{actual}'}

    def sign(self, device_id, message):
        return hmac.new(self.signing_key, f'{device_id}:{message}'.encode(), hashlib.sha256).hexdigest()


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, body, content_type='application/json; charset=utf-8', cookie=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if cookie:
            self.send_header('Set-Cookie', f'{COOKIE}={cookie}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def json_response(self, status, data):
        self.respond(status, encode(data).encode())

    def device(self, conn):
        cookie = SimpleCookie(self.headers.get('Cookie', ''))
        item = cookie.get(COOKIE)
        if item is None or not re.fullmatch(r'[A-Za-z0-9_-]{43}', item.value):
            return None
        digest = hashlib.sha256(item.value.encode()).hexdigest()
        row = conn.execute('SELECT id FROM demo_devices WHERE token_hash=?', (digest,)).fetchone()
        return row[0] if row else None

    def role(self, device_id):
        auth = self.headers.get('Authorization')
        if auth is None:
            return 'student'
        match = re.fullmatch(r'Bearer ((observer|manager)\.([0-9]{1,12})\.[a-f0-9]{16})\.([a-f0-9]{64})', auth)
        if not match or int(match[3]) < int(time.time()) or not hmac.compare_digest(match[4], self.server.sign(device_id, match[1])):
            raise storage.Problem('session', 401)
        return match[2]

    def body(self):
        if self.headers.get_content_type() != 'application/json':
            raise storage.Problem('invalid', 415)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 16384:
                raise storage.Problem('invalid', 413)
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                raise ValueError()
            return body
        except (ValueError, UnicodeError, RecursionError):
            raise storage.Problem('invalid', 400) from None

    def do_GET(self):
        self.dispatch('GET')

    def do_POST(self):
        self.dispatch('POST')

    def dispatch(self, method):
        try:
            if self.headers.get('Host', '') not in self.server.hosts:
                raise storage.Problem('permission', 403)
            origin = self.headers.get('Origin')
            if origin is not None and origin != 'http://' + self.headers['Host']:
                raise storage.Problem('permission', 403)
            path = urlsplit(self.path).path
            if method == 'GET' and path in ('/', '/index.html'):
                self.page()
            elif method == 'GET' and path == '/favicon.ico':
                self.respond(204, b'', 'image/x-icon')
            elif path == '/api/state' and method == 'GET':
                with storage.connection(self.server.db) as conn:
                    device_id = self.device(conn)
                    if device_id is None:
                        raise storage.Problem('session', 401)
                    data = storage.state(conn, self.role(device_id), device_id)
                self.json_response(200, {'ok': True, 'state': data})
            elif path == '/api/demo-role' and method == 'POST':
                self.issue_role(self.body().get('role'))
            elif method == 'POST' and path in MUTATIONS:
                body = self.body()
                with storage.connection(self.server.db, write=True) as conn:
                    device_id = self.device(conn)
                    if device_id is None:
                        raise storage.Problem('session', 401)
                    role = self.role(device_id)
                    output = MUTATIONS[path](conn, role, device_id, body)
                    data = storage.state(conn, role, device_id)
                self.json_response(200, {'ok': True, 'durable': True, **output, 'state': data})
            else:
                raise storage.Problem('missing', 404)
        except storage.Problem as fault:
            self.json_response(fault.status, {'ok': False, 'code': fault.code, 'field': fault.field})
        except sqlite3.IntegrityError:
            self.json_response(409, {'ok': False, 'code': 'invalid'})
        except sqlite3.Error as exc:
            self.log_error('Database could not complete request: %s', exc.__class__.__name__)
            self.json_response(503, {'ok': False, 'code': 'database'})

    def page(self):
        cookie = None
        with storage.connection(self.server.db, write=True) as conn:
            device_id = self.device(conn)
            if device_id is None:
                cookie = secrets.token_urlsafe(32)
                digest = hashlib.sha256(cookie.encode()).hexdigest()
                device_id = conn.execute('INSERT INTO demo_devices(token_hash, created_at) VALUES (?,?)',
                                         (digest, storage.timestamp())).lastrowid
            data = storage.state(conn, 'student', device_id, include_scenarios=True)
        # Escape "<" before embedding: even a closing script tag stays inside the JSON value.
        document = self.server.template.replace(MARKER, encode(data).replace('<', '\\u003c'), 1)
        self.respond(200, document.encode('utf-8'), 'text/html; charset=utf-8', cookie)

    def issue_role(self, role):
        if role not in ('observer', 'manager'):
            raise storage.Problem('permission', 403)
        with storage.connection(self.server.db) as conn:
            device_id = self.device(conn)
            if device_id is None:
                raise storage.Problem('session', 401)
        message = f'{role}.{int(time.time()) + 8 * 3600}.{secrets.token_hex(8)}'
        self.json_response(200, {'ok': True, 'token': message + '.' + self.server.sign(device_id, message)})


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def main():
    parser = argparse.ArgumentParser(description='Run the B4UBoard MIS prototype with SQLite.')
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--database', type=Path, default=DEFAULT_DB)
    parser.add_argument('--no-open', action='store_true')
    parser.add_argument('--init-only', action='store_true')
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error('port must be between 0 and 65535')
    db = args.database.resolve()
    storage.initialize(db)
    if args.init_only:
        print(f'SQLite ready: {db}')
        return
    with Server(args.port, db) as server:
        address = f'http://127.0.0.1:{server.server_port}'
        print(f'B4UBoard MIS: {address}', flush=True)
        print(f'SQLite: {db}', flush=True)
        print('Press Ctrl+C to stop.', flush=True)
        if not args.no_open:
            Timer(0.5, webbrowser.open, args=(address,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print('\nB4UBoard stopped.')


if __name__ == '__main__':
    main()
