from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v245.html").read_text()

def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)

replace('const APP_VER="v245", APP_DATE="02.12.2026"',
        'const APP_VER="v246", APP_DATE="13.12.2026"')

# Use the same footprint and collision checks for dragging and committing.
replace("function furnitureConflicts242(p,it,skipID=it.id){",
        "function furnitureConflicts242(p,it,skipID=it.id,floor=null,owner=null){")
replace("let outside=area242(polygonClipping.difference([poly],freeFloor242(p,it)));",
        """const roomOwner=owner||p.rooms.find(r=>r.items?.some(x=>x.id===skipID));
  const footprint=it.type==="inst"?region242(furnitureWallFootprint246(it,roomOwner)):[poly];
  let outside=area242(polygonClipping.difference(footprint,floor||freeFloor242(p,it)));""")
replace("if(outside>1)hits.push({key:'wall',area:outside});for(const r of p.rooms||[])",
        "if(outside>1)hits.push({key:'wall',area:outside});if(!furnitureSolid242(it))return hits;for(const r of p.rooms||[])")
replace("if(furnitureSolid242(it))collision242.items.set", "if(furnitureBound246(it))collision242.items.set")
replace("if(!furnitureSolid242(it))continue;const prev=", "if(!furnitureBound246(it))continue;const prev=")

# The drawn move handle wins over symbols, walls and overlapping objects.
replace('  if(S.vmode==="flat"&&!lightPlan196()) return flatHit(sp);',
        '''  if(S.vmode!=="wall"){ const h=selectedFurnitureHandle246(sp,false); if(h) return h; }
  if(S.vmode==="flat"&&!lightPlan196()) return flatHit(sp);''')
replace('  for(const hd of elevSizeHandles(r,i))',
        '''  const moveHandle=selectedFurnitureHandle246(sp,true);
  if(moveHandle) return moveHandle;
  for(const hd of elevSizeHandles(r,i))''')
replace('''      const b=+x.it.mount||0, top=b+Math.max(20,+x.it.h||600);
      const g=W2SW(T,(fs.t1+fs.t2)/2,furnHY(x.it,b,top));
      if(Math.hypot(g[0]-sp[0],g[1]-sp[1])<16) return {kind:"furnw", i:x.idx};
''', '')
replace('if(h.kind==="item") h=tapCycle(h,st0);', 'if(h.kind==="item"&&!h.moveHandle) h=tapCycle(h,st0);')
replace('out.push(`<circle cx="${cH[0].toFixed(1)}"',
        'out.push(`<circle data-furniture-move246="plan" style="cursor:move" cx="${cH[0].toFixed(1)}"')
replace('o.push(`<circle cx="${hx}" cy="${hy}" r="${rr}"',
        'o.push(`<circle data-furniture-move246="elevation" style="cursor:move" cx="${hx}" cy="${hy}" r="${rr}"')

# Replace legacy furniture snapping for the pointer paths only.
replace("      const px=it.x, py=it.y, q=snapFree",
        """      if(furnitureBound246(it)){
        const px=it.x, py=it.y;
        const [x,y]=snapFree(r,it,[w[0]+drag.fo[0],w[1]+drag.fo[1]]);
        moveFurniture246(r,it,{x,y},true);
        if(drag.wc?.length) for(const o of drag.wc){ o.x+=it.x-px; o.y+=it.y-py; }
        render(); return;
      }
      const px=it.x, py=it.y, q=snapFree""")
replace('    const want=(drag.f0?drag.f0.t1:0)+(cur[0]-drag.c0[0]);',
        '''    if(furnitureBound246(it)){
      drag.elevStart246??={x:it.x,y:it.y};
      const d=segDir(WRf.points,i), shift=cur[0]-drag.c0[0], from=drag.elevStart246;
      const target={x:from.x+d[0]*shift,y:from.y+d[1]*shift};
      if(c.mount!=null||it.mount) target.mount=clamp(snap(drag.m0+cur[1]-drag.c0[1]),0,Math.max(0,Hc-(+it.h||c.h||600)));
      moveFurniture246(r,it,target);
      const span=furnSpan(WRf,it,i);
      if(span) S.furnHint=`от угла ${mm(span.t1)} · справа ${mm(segLen(WRf.points,i)-span.t2)}${it.mount?" · низ "+mm(it.mount):""}`;
      render(); return;
    }
    const want=(drag.f0?drag.f0.t1:0)+(cur[0]-drag.c0[0]);''')
replace('if(isFinite(v)){ const np=moveToWallDist(r,rf[k],P,v); it.x=Math.round(np[0]); it.y=Math.round(np[1]); }',
        '''if(isFinite(v)){
          const np=moveToWallDist(r,rf[k],P,v);
          const target={x:Math.round(np[0]),y:Math.round(np[1])};
          if(furnitureBound246(it)) moveFurniture246(r,it,target);
          else Object.assign(it,target);
        }''')
replace('  } else if(c.furn&&elev){',
        '''  } else if(furnitureBound246(it)){
    const W=elev?wallRoom(r):null;
    const d=W?segDir(W.points,wrK(W)):K;
    const target=elev?{x:it.x+d[0]*K[0]*st,y:it.y+d[1]*K[0]*st,
      mount:clamp((+it.mount||0)-K[1]*st,0,Math.max(0,(r.ceiling||2700)-(+it.h||c.h||600)))}
      :{x:it.x+K[0]*st,y:it.y+K[1]*st};
    moveFurniture246(r,it,target);
  } else if(c.furn&&elev){''')
replace('    const nw=nearestWall([it.x||0,it.y||0]);\n    const on=outNormal(r.points,nw.i);',
        '''    if(furnitureBound246(it)){
      const wi=furnitureToWall246(r,it);
      if(wi==null){ hint("У стены нет места для всего предмета"); return; }
      save(); render(); renderSheet(); hint("Придвинуто к стене "+(wi+1),1600); return;
    }
    const nw=nearestWall([it.x||0,it.y||0]);
    const on=outNormal(r.points,nw.i);''')

# A standalone updated copy can omit the built-in project without cleaning the browser store.
replace('pre=JSON.parse(PRELOAD_JSON); keep=pre.id;', 'pre=JSON.parse(PRELOAD_JSON); keep=pre?.id;')
replace('if(!list.some(p=>p.id===pre.id)){ await putProject(pre);', 'if(pre&&!list.some(p=>p.id===pre.id)){ await putProject(pre);')

anchor = 'document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor, (root / "tools/furniture_placement246.js").read_text() + "\n" + anchor)
replace('<section id="h1">', '<section id="h1"><p><b>v246.</b> Перемещайте выбранную мебель за центральную ручку. На плане предмет притягивается к ближайшей параллельной стене, на развёртке ручка двигает предмет вдоль стены.</p>')
(root / "index.html").write_text(source)
(root / "obmerka-v246.html").write_text(source)
