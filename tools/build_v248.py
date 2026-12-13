from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v247.html").read_text()

def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)

replace('const APP_VER="v247", APP_DATE="14.12.2026"',
        'const APP_VER="v248", APP_DATE="14.12.2026"')
replace('const UI_OVER="#lpal,#rmenu,#vmenu,#smenu,.hud,.zoomers,.zgrip";',
        'const UI_OVER="#lpal,#rmenu,#vmenu,#smenu,.hud,.zoomers,.zgrip,.edit-route248,.edit-picker248";')
replace('  if(S.vmode==="flat"&&!lightPlan196()) return flatHit(sp);',
        '  if(S.vmode==="flat"&&!lightPlan196()) return flatEditHit248(sp)||flatHit(sp);')
replace('    if(hit&&(hit.kind==="netnode"||hit.kind==="netwall")){',
        '''    if(hit?.kind==="editBlocked248"){
      const F=v3FindItem(hit.iid);
      if(F) suggestEdit248(F.r,F.it,false,hit.reason);
      downPt=null; gesture=null; return;
    }
    if(hit&&(hit.kind==="netnode"||hit.kind==="netwall")){''')
replace('if(h?.kind===\'item\'&&r&&r.items[h.i]&&!layerEditable195(r,r.items[h.i]))return null;',
        '''const it=h&&r?.items[h.i];
  if(it&&/^(item|furnw|furnrot|furnsize|szh)$/.test(h.kind)&&editDestination248(it)&&editLocked248(r,it)) return {kind:"editBlocked248",iid:it.id};
  if(h?.kind==="item"&&it&&!layerEditable195(r,it))return null;''')
replace('const arrowMoveBase195=arrowMove;arrowMove=function(e){if(lockedSelection195())return true;return arrowMoveBase195(e);};',
        '''const arrowMoveBase195=arrowMove;arrowMove=function(e){
  if(lockedSelection195()){ const r=room(); if(e.key.startsWith("Arrow")) suggestEdit248(r,r.items[S.sel.i]); return true; }
  return arrowMoveBase195(e);
};''')
replace("e.preventDefault();e.stopImmediatePropagation();hint('Правка слоя отключена');",
        """e.preventDefault();e.stopImmediatePropagation();const r=room();
  if(!suggestEdit248(r,r.items[S.sel.i]))hint('Правка слоя отключена');""")
replace('  const h=v3PickHit(cx,cy); V3E.del=false;\n  V3E.sel=',
        '''  const h=v3PickHit(cx,cy); V3E.del=false;
  if(guide3DEdit248(h,false)){ V3E.sel=null; v3EditPanel(); v3EditMark(); return; }
  V3E.sel=''')
replace('      const mv=v3MoverHit(e.clientX,e.clientY); if(mv){ v3Toggle(mv); lastTap=null; return; } }',
        '''      const mv=v3MoverHit(e.clientX,e.clientY); if(mv){ v3Toggle(mv); lastTap=null; return; }
      if(guide3DEdit248(v3PickHit(e.clientX,e.clientY),true)){ lastTap=null; return; } }''')
replace('function close3D(){ v3PaintOff();',
        'function close3D(){ const route=$("#v3host .edit-route248"); if(route) route.hidden=true; v3PaintOff();')
replace('    mirror: ()=>S_({color:0xe6edf0, metalness:1, roughness:0.03}),',
        '    mirror: ()=>S_({color:0xc2cbd1, metalness:0.48, roughness:0.24, emissive:0x9ca8b0, emissiveIntensity:0.24}),')
replace('camera.updateMatrixWorld();const signature=[T.root?.uuid,T.eve,',
        'camera.updateMatrixWorld();updateMirrorView248();const signature=[T.root?.uuid,T.cam,T.eve,')
anchor = 'document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor, (root / "tools/edit_navigation248.js").read_text() + "\n" + anchor)
replace('<section id="h1">', '<section id="h1"><p><b>v248.</b> В режимах просмотра «Переместить объект» открывает предмет в нужном разделе итогового плана. При выключенной правке слоя доступна кнопка перехода с разрешением правки.</p>')
replace('</head>\n<body>', '''<style>
.edit-picker248{position:absolute;z-index:11;bottom:15px;right:13px;background:var(--panel)}
.edit-route248{position:absolute;z-index:46;right:12px;bottom:54px;width:min(380px,calc(100% - 24px));padding:12px;border:1px solid var(--accent);border-radius:10px;background:var(--panel);color:var(--ink);box-shadow:var(--shadow)}
.edit-route248 p{margin:0 0 8px}.edit-route248[hidden],.edit-picker248[hidden]{display:none}
#v3host>.edit-route248{top:12px;bottom:auto}
</style>
</head>
<body>''')
(root / "index.html").write_text(source)
(root / "obmerka-v248.html").write_text(source)
