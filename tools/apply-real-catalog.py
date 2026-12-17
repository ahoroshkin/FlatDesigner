#!/usr/bin/env python3
"""Idempotently integrate the external furniture catalog into the existing Obmerka HTML.
Run from repository root: python3 tools/apply-real-catalog.py
No network, no project data writes, no version or service worker changes.
"""
from pathlib import Path
import argparse
import re
import sys

TAG = '<script src="./catalog/real-catalog.js" defer></script>'
MARK = 'catalog/real-catalog.js'

def patch(html: str) -> str:
    if MARK in html:
        # Never duplicate the script or accidentally replace inline references.
        if len(re.findall(r'<script\\b[^>]*\\bsrc=["\\\']\\./catalog/real-catalog\\.js["\\\']', html, re.I)) == 1:
            return html
        raise ValueError('Catalog reference exists but is not one supported script tag')
    if not re.search(r'</body>\\s*</html>\\s*$', html, re.I):
        raise ValueError('Missing closing body/html: refuse to modify unknown HTML')
    if 'function catalogUI()' not in html or 'function placeItem(w)' not in html or 'function protoApply(it)' not in html:
        raise ValueError('Existing furniture integration points not found')
    return re.sub(r'(?=</body>\\s*</html>\\s*$)', TAG + '\\n', html, count=1, flags=re.I)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--file', default='index.html')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    path = Path(args.file)
    if not Path('catalog/real-catalog.js').is_file():
        sys.exit('Missing catalog/real-catalog.js')
    old = path.read_text(encoding='utf-8')
    new = patch(old)
    if args.check:
        if new != old:
            sys.exit('Catalog script not integrated (run without --check)')
        print('OK: catalog script is integrated')
        return
    if new != old:
        path.write_text(new, encoding='utf-8')
        print('Integrated catalog script in', path)
    else:
        print('Already integrated; no changes')

if __name__ == '__main__':
    main()
