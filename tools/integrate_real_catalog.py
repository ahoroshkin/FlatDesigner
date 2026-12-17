#!/usr/bin/env python3
"""Integrate the external catalog into the existing HTML build (feature branch only)."""
from pathlib import Path
p=Path('index.html')
s=p.read_text(encoding='utf-8')
tag='<script src="./catalog/real-catalog.js" defer></script>'
if tag not in s:
    assert '</body>' in s
    p.write_text(s.replace('</body>',tag+'\n</body>',1),encoding='utf-8')
print('Real catalog script registered in index.html')
