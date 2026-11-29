#!/usr/bin/env python3
"""Слага нова версия (?v=...) на всички наши модули, за да не зарежда браузърът стари файлове след качване.
Пуска се преди всеки commit: python3 tools/bump.py"""
import re, time, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%y%m%d%H%M')
for f in (root / 'js').glob('*.js'):
    s = f.read_text()
    n = re.sub(r"""(['"])\./([\w-]+)\.js(?:\?v=\w+)?\1""", lambda m: f"{m[1]}./{m[2]}.js?v={v}{m[1]}", s)
    if n != s: f.write_text(n)
h = root / 'index.html'; s = h.read_text()
s = re.sub(r'js/app\.js(?:\?v=\w+)?', f'js/app.js?v={v}', s)
s = re.sub(r'css/app\.css(?:\?v=\w+)?', f'css/app.css?v={v}', s)
s = re.sub(r'css/palettes\.css(?:\?v=\w+)?', f'css/palettes.css?v={v}', s)
h.write_text(s)
print('version', v)
