from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v246.html").read_text()

def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)

replace('const APP_VER="v246", APP_DATE="13.12.2026"',
        'const APP_VER="v247", APP_DATE="14.12.2026"')
replace('  const anchors=grabAnchors(p), wallItemsBefore=grabWallItems(p);',
        '  const beforeFurniture=marks?null:wallFurnitureSnapshot247(p);\n  const anchors=grabAnchors(p), wallItemsBefore=grabWallItems(p);')
replace('  reassignItems(p);\n  restoreWallItems(p, wallItemsBefore);\n  restoreAnchors(p, anchors);',
        '  reassignItems(p,!!beforeFurniture);\n  restoreWallItems(p, wallItemsBefore);\n  restoreAnchors(p, anchors,!!beforeFurniture);\n  if(beforeFurniture) settleWallFurniture247(p,beforeFurniture);')
replace('function restoreAnchors(p,anchors){','function restoreAnchors(p,anchors,keepFurniture=false){')
replace('if(A.furn){ restoreFurn(rm,A); return; }','if(A.furn){ if(!keepFurniture||!furnitureBound246(A.it)) restoreFurn(rm,A); return; }')
replace('      if(inPoly([+it.x||0,+it.y||0], rm.points)) return;',
        '      if(keepFurniture&&furnitureBound246(it)) return;\n      if(inPoly([+it.x||0,+it.y||0], rm.points)) return;')
replace('function reassignItems(p){','function reassignItems(p,keepFurniture=false){')
replace('      if(!c) continue;\n      if(isFree(c)||it.wall==null){',
        '      if(!c||(keepFurniture&&furnitureBound246(it))) continue;\n      if(isFree(c)||it.wall==null){')
replace('    const n=r.points.length;\n    (r.items||[]).forEach((it,i)=>{ const c=byType[it.type]; if(!c) return;',
        '    furnitureWallIssues247(p,r,add,goItem);\n    const n=r.points.length;\n    (r.items||[]).forEach((it,i)=>{ const c=byType[it.type]; if(!c) return;')
anchor = 'document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor, (root / "tools/wall_furniture247.js").read_text() + "\n" + anchor)
replace('<section id="h1">', '<section id="h1"><p><b>v247.</b> При правке стены примыкающая мебель следует за ней. Заходы за чистовые грани видны в «Проверить».</p>')
(root / "index.html").write_text(source)
(root / "obmerka-v247.html").write_text(source)
