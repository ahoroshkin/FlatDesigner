"""Rebuild v293 from published consolidated v292."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v292.html').read_text()
a='const APP_VER="v292", APP_DATE="22.12.2026";'
assert s.count(a)==1
s=s.replace(a,'const APP_VER="v293", APP_DATE="22.12.2026";')
# Preserve intentionally cut strips during preview dragging; committed layouts use boxLayout288.
a='},C.cuts);\n if(D.main)'
assert s.count(a)==1
s=s.replace(a,'},C.cuts);\n if(C.splitXs295)splitFacade295(shifted,C.splitXs295);\n if(D.main)')
a=" const html=surfaceSvg291(shifted,'Раскладка');"
assert s.count(a)==1
s=s.replace(a," if(C.splitXs295)splitFacade295(shifted,C.splitXs295);\n"+a)
a='\nconst SAVED_JSON='
assert s.count(a)==1
s=s.replace(a,'\n'+(root/'tools/finish295.js').read_text()+a)
for name in ['index.html','obmerka-v293.html']:(root/name).write_text(s)
