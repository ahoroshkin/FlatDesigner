"""Rebuild v290 from v289: shared box finish settings and live face preview."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v289.html').read_text()
a='const APP_VER="v289", APP_DATE="22.12.2026";'
assert s.count(a)==1
s=s.replace(a,'const APP_VER="v290", APP_DATE="22.12.2026";')
a='\nconst SAVED_JSON='
assert s.count(a)==1
s=s.replace(a,'\n'+(root/'tools/finish290.js').read_text()+a)
for name in ['index.html','obmerka-v290.html']:(root/name).write_text(s)
