"""Rebuild v289 from v288: reserve the Sections button's space in wall view."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v288.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a))
 s=s.replace(a,b)
replace('const APP_VER="v288", APP_DATE="22.12.2026";','const APP_VER="v289", APP_DATE="22.12.2026";')
# In office mode Sections occupies x=8..102 and y=6..48 below the compact header.
# Reserve 112px horizontally and 54px vertically; controls wrap within the remaining width.
replace("gap:4px;flex-wrap:wrap;padding:4px 8px;align-items:center;justify-content:flex-start;background:var(--panel);border-bottom:1px solid var(--rule);flex-shrink:0';const stage=document.querySelector('.stage');",
        "gap:4px;flex-wrap:wrap;padding:4px 8px 4px '+(document.getElementById('sections251')?.hidden===false?'112px':'8px')+';min-height:'+(document.getElementById('sections251')?.hidden===false?'54px':'0')+';box-sizing:border-box;align-items:center;justify-content:flex-start;background:var(--panel);border-bottom:1px solid var(--rule);flex-shrink:0';const stage=document.querySelector('.stage');")
for name in ['index.html','obmerka-v289.html']:(root/name).write_text(s)
