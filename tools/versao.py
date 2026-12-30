#!/usr/bin/env python3
"""Atualiza a versão e a lista de ficheiros no sw.js. Correr antes de cada commit que mude a app.

Sem isto, os telemóveis já instalados continuam com a versão antiga.
"""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FORA = {'sw.js', 'README.md', 'stockfish.js', 'stockfish.wasm', 'stockfish-LICENSE.txt'}  # o motor tem cache própria

files = sorted(p.name for p in ROOT.iterdir() if p.is_file() and not p.name.startswith('.') and p.name not in FORA)
ver = hashlib.sha256(b''.join((ROOT / f).read_bytes() for f in files)).hexdigest()[:10]
sw = ROOT / 'sw.js'
old = sw.read_text()
new, a = re.subn(r"NAME = PRE \+ '[^']*'", f"NAME = PRE + '{ver}'", old)
new, b = re.subn(r'const FILES = \[.*?\];', lambda _: 'const FILES = ' + json.dumps(['./'] + files) + ';', new)
assert a == b == 1, 'sw.js mudou de formato'
sw.write_text(new)
print(ver, 'sem alterações' if new == old else 'sw.js atualizado')
