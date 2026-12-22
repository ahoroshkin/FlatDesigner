"""Rebuild v294 from published v293; use physical tile piece outlines on walls."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v293.html').read_text()
a='const APP_VER="v293", APP_DATE="22.12.2026";'
assert s.count(a)==1
s=s.replace(a,a.replace('v293','v294'))
# The old wall renderer outlined each rectangular subdivision of a cut tile.
a='    C.cells.forEach(cell=>(cell.parts||[]).forEach(c=>{'
b='    o.push(`<rect x="${X(Z.t1)}"'
assert s.count(a)==1
start=s.index(a);end=s.index(b,start)
s=s[:start]+'''    o.push(pieceGraphic295(C,X,Y,{dims:sel||opt.print,stroke:'.7'}));
'''+s[end:]
# In ordinary elevations, all tile pieces use the specified grout color; cut emphasis is editor-only.
a='stroke="${cut?\'#a56e43\':\'#999\'}" stroke-width="${stroke}"'
assert s.count(a)==1
s=s.replace(a,'stroke="${opts.dims&&cut?\'#a56e43\':gr}" stroke-width="${stroke}"')
# In selected layouts, only real physical rectangular pieces get rectangular dimension labels.
for name in ['index.html','obmerka-v294.html']:(root/name).write_text(s)
