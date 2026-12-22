"""Rebuild consolidated release v292 directly from published v291."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v291.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a))
 s=s.replace(a,b)
replace('const APP_VER="v291", APP_DATE="22.12.2026";','const APP_VER="v292", APP_DATE="22.12.2026";')
replace('if(opt.noHandle!==true && S.sel?.kind==="item" && r.items[S.sel.i]?.id===it.id)', 'if(opt.noHandle!==true && !boxActive292(r,it) && S.sel?.kind==="item" && r.items[S.sel.i]?.id===it.id)')
# Place the editable tile layer after the furniture label, above movement controls.
a='''    hCuts.push(t1,t2); vCuts.push(b,top);
    atLvl(b,X(t2)); atLvl(top,X(t2)); atCut(t1,Y(top)); atCut(t2,Y(top));'''
replace(a,'''    if(it.type==='gkbox')o.push(boxMain292(r,it,t1,t2,b,top,X,Y,opt));
'''+a)
# Start large editor from 3D selection as well: after opening the item card.
replace("fitView();renderRooms();render();openSheet('item');return true;\n }\n if(pk.kind==='wall'", "fitView();renderRooms();render();openSheet('item');boxOpen292(r,it,pk.boxFace291,'isolated');return true;\n }\n if(pk.kind==='wall'")
replace('\nconst SAVED_JSON=','\n'+(root/'tools/finish292.js').read_text()+'\nconst SAVED_JSON=')
css='''<style>
#boxWork292{position:absolute;inset:0;z-index:18;background:var(--paper);display:flex;flex-direction:column;min-width:0;padding:12px;gap:8px;box-sizing:border-box}
#boxWork292 header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#boxWork292 header small{display:block;color:var(--ink-3)}
#boxWork292 nav{display:flex;flex-wrap:wrap;gap:4px;max-height:34%;overflow:auto}
#boxWork292 .box-canvas292{flex:1;min-height:0;display:block;overflow:auto;padding:5px}
#boxWork292 footer{display:flex;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--ink-2)}
@media print{#boxWork292{display:none!important}}
</style>'''
replace('</body>\n</html>',css+'\n</body>\n</html>')
replace('      boxMesh288(g,room,it);','      boxShelves3D293(g,it,mat);\n      boxMesh288(g,room,it);')
# Selecting a face in the large layout re-enters the tile tab.
replace("boxWork292.face=p.dataset.largePick292;render();renderSheet();","boxWork292.face=p.dataset.largePick292;boxWork292.tab293='tile';render();renderSheet();")
replace('\nconst SAVED_JSON=','\n'+(root/'tools/finish293.js').read_text()+'\nconst SAVED_JSON=')
replace('\nconst SAVED_JSON=','\n'+(root/'tools/finish294.js').read_text()+'\nconst SAVED_JSON=')
for name in ['index.html','obmerka-v292.html']:(root/name).write_text(s)
