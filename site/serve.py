#!/usr/bin/env python3
"""Статический сервер превью без кэша: python3 serve.py [порт]

Отличается от `python3 -m http.server` одним: шлёт Cache-Control: no-store.
Без этого браузер считает styles.css/script.js «свежими» по эвристике
Last-Modified и молча отдаёт старую версию из кэша к новой разметке.
"""
import functools
import http.server
import pathlib
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = pathlib.Path(__file__).resolve().parent


class NoStore(http.server.SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write('%s - %s\n' % (self.address_string(), fmt % args))


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == '__main__':
    handler = functools.partial(NoStore, directory=str(ROOT))
    with Server(('0.0.0.0', PORT), handler) as httpd:
        print(f'serving {ROOT} on 0.0.0.0:{PORT} (no-store)')
        httpd.serve_forever()
