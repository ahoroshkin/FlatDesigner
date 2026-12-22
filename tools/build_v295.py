"""Rebuild v295 from published v294: editable tile zones on joined walls."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v294.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a))
 s=s.replace(a,b)
replace('const APP_VER="v294", APP_DATE="22.12.2026";', 'const APP_VER="v295", APP_DATE="22.12.2026";')
a='    const i=clamp(+z.wall||0,0,r.points.length-1), WRt=wallRoom(r), toff=WRt.__off[i]||0;'
start=s.index(a);end=s.index('    render(); return;',start)
s=s[:start]+'''    if(!drag.z0){Object.assign(z,tileZoneOnSide297(r,z));drag.z0=tileCfg(z);drag.c0=S2WW(S.view,drag.start);}
    const L=tileSideOf(r,+z.wall||0).L,Hc=r.ceiling||2700;
    Object.assign(z,tileDragBounds297(drag.z0,h.kind==="tile"?null:h.corner,S2WW(S.view,sp),drag.c0,L,Hc));
'''+s[end:]
replace('  const r=wallRoom(r0), i=wrK(r), T=S.view, R=22;','  const r=wallRoom(r0), i=wrK(r), T=S.view, R=22;\n  const tileHandle297=tileHandleOnSide297(r,i,T,sp,S.sel);if(tileHandle297)return tileHandle297;')
replace('if(z){ Object.assign(z, tilePreset(r2, +z.wall||0, tp.dataset.tpre));','if(z){ Object.assign(z,tileZoneOnSide297(r2,z)); Object.assign(z, tilePreset(r2, +z.wall||0, tp.dataset.tpre));')
# Numeric boundaries are in the same absolute coordinates as the elevation.
replace('    const id=e.target.id, v=parseFloat(String(e.target.value).replace(",","."));\n    const L=tileSideOf(r,+z.wall||0).L, Hc=r.ceiling||2700;', '    const id=e.target.id, v=parseFloat(String(e.target.value).replace(",","."));\n    if(["tz_t1","tz_t2","tz_h1","tz_h2"].includes(id))Object.assign(z,tileZoneOnSide297(r,z));\n    const L=tileSideOf(r,+z.wall||0).L, Hc=r.ceiling||2700;')
replace('  const F=tileCfg(z), C=tileCalc(r,z), i=F.wall, TS=tileSideOf(r,i), wl=TS.lab||String(i+1);','  const normalized297=tileZoneOnSide297(r,z),F=tileCfg(normalized297), C=tileCalc(r,normalized297), i=F.wall, TS=tileSideOf(r,i), wl=TS.lab||String(i+1);')
# Interior drags translate the tile phase in seam mode; corner drags still resize.
replace('if(tileHandle297)return tileHandle297;', 'if(tileHandle297)return tileHandle297;\n  const seamHit298=wallSeamHit298(r,i,T,sp,S.sel);if(seamHit298)return seamHit298;')
replace('    if(!drag.z0){Object.assign(z,tileZoneOnSide297', '    if(h.phase298){\n      if(!drag.phase298){drag.phase298=wallPhase298(r,z);drag.c0=S2WW(S.view,drag.start);Object.assign(z,tileZoneOnSide297(r,z));}\n      const p=S2WW(S.view,sp);wallShift298(z,drag.phase298,Math.round(p[0]-drag.c0[0]),Math.round(p[1]-drag.c0[1]));render();return;\n    }\n    if(!drag.z0){Object.assign(z,tileZoneOnSide297')
# Preview and direct numeric shifts must use the same normalized wall coordinates.
replace(' else Object.assign(a.z,{off,offY291,phase291:true});', ' else {Object.assign(a.z,tileZoneOnSide297(a.r,a.z));wallShift298(a.z,wallPhase298(a.r,a.z),D.dx,D.dy);}')
replace(' const C=tileCalc(r,z),F=C.F,disabled=S.ro||S.editLayers195?.obmer===false;', ' const C=tileCalc(r,tileZoneOnSide297(r,z)),F=C.F,disabled=S.ro||S.editLayers195?.obmer===false;')
replace('const C=face?.C||(!a.it?tileCalc(a.r,a.z):null);','const C=face?.C||(!a.it?tileCalc(a.r,tileZoneOnSide297(a.r,a.z)):null);')
replace('\nconst SAVED_JSON=', '\n'+(root/'tools/finish297.js').read_text()+'\nconst SAVED_JSON=')
replace('\nconst SAVED_JSON=', '\n'+(root/'tools/finish298.js').read_text()+'\nconst SAVED_JSON=')
# Report on the same joined wall used by the interactive elevation.
replace('const tw=[...new Set((r.tiles||[]).map(z=>+z.wall||0))].sort((a,b)=>a-b);','const WRtile299=wallRoom(r)||r,tw=[...new Set((WRtile299.tiles||[]).map(z=>+z.wall||0))].sort((a,b)=>a-b);')
replace("tw.forEach(i=>parts.push(reportWall211(r,i,stamp,pal,'Раскладка плитки')));","tw.forEach(i=>parts.push(reportWall211(WRtile299,i,stamp,pal,'Раскладка плитки')));")
replace('  // итог по объекту — по нему делают закупку','  const purchase299=tilePurchaseSheet299(p,pstamp);if(purchase299)parts.push(...purchase299.match(/<section[\\s\\S]*?<\\/section>/g));\n  // итог по объекту — по нему делают закупку')
replace('\nconst SAVED_JSON=', '\n'+(root/'tools/finish299.js').read_text()+'\nconst SAVED_JSON=')
for name in ['index.html','obmerka-v295.html']:(root/name).write_text(s)
