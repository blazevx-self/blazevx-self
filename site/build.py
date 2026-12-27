#!/usr/bin/env python3
"""Сборка портфолио в один самодостаточный index.html.

Зачем: превью-окружения и кэши браузеров любят отдавать старые styles.css /
script.js к новой разметке. Один файл без внешних запросов (кроме данных,
вшитых base64) не может приехать «голым».

Исходники:  src/page.html, src/styles.css, src/script.js, src/*.webp
Результат:  index.html

Запуск:     python3 build.py
"""
import base64
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src'
OUT = ROOT / 'index.html'


def data_uri(path: pathlib.Path, mime: str) -> str:
    raw = path.read_bytes()
    return f'data:{mime};base64,' + base64.b64encode(raw).decode('ascii')


def main() -> int:
    page = (SRC / 'page.html').read_text(encoding='utf-8')
    css = (SRC / 'styles.css').read_text(encoding='utf-8')
    js = (SRC / 'script.js').read_text(encoding='utf-8')

    if '</style' in css or '</script' in js:
        print('ERROR: inline payload contains a closing tag', file=sys.stderr)
        return 1

    tokens = {
        '@@CSS@@': css,
        '@@JS@@': js,
        '@@ICON@@': data_uri(SRC / 'icon.webp', 'image/webp'),
        '@@WORD@@': data_uri(SRC / 'word.webp', 'image/webp'),
        '@@BANNER@@': data_uri(SRC / 'banner.webp', 'image/webp'),
    }
    for token, value in tokens.items():
        if token not in page:
            print(f'ERROR: token {token} not found in page.html', file=sys.stderr)
            return 1
        page = page.replace(token, value)

    OUT.write_text(page, encoding='utf-8')
    print(f'built {OUT.relative_to(ROOT.parent)} · {OUT.stat().st_size:,} bytes')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
