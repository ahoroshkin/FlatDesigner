"""Rebuild v286 from the versioned v285 release (no project data changes)."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v285.html').read_text()
def replace(a,b):
    global s
    assert s.count(a)==1, (a[:100],s.count(a))
    s=s.replace(a,b)
replace('const APP_VER="v285", APP_DATE="18.12.2026";','const APP_VER="v286", APP_DATE="19.12.2026";')
replace('function furnitureDepth200(it,c=byType[it.type]||{}){','''function furnitureDepth200(it,c=byType[it.type]||{}){
  if(c.det==="glassp") return Math.max(3,thinD(it)); // never use cabinet depth for glass''')
# The bath model has a 70 mm rim. Fit a separate screen to its four edges,
# but leave the ordinary collision guard in charge of accepting the pose.
replace('function acceptFurniture257(r,it,c){','''function bathRimPoses286(r,it,allowResize=false){
  const out=[], thickness=furnitureDepth200(it);
  for(const bath of r.items||[]){
    if(bath.type!=='bath')continue;
    const B=furnBox(bath), offset=35, z=(+bath.mount||0)+(+bath.h||byType.bath.h);
    for(const side of ['end-','end+','long-','long+']){
      const end=side.startsWith('end'), sign=side.endsWith('+')?1:-1;
      const along=end?B.v:B.u, across=end?B.u:B.v;
      const span=end?B.d:B.w, depth=end?B.w:B.d;
      // Keep glass on the flat portion of the rim, clear of the rounded corners.
      const maxW=span-2*Math.min(35,span*.05), width=allowResize?Math.min(+it.w||800,maxW):(+it.w||800);
      if(width>maxW+.01||width<100||depth<2*offset||thickness>70)continue;
      const x=it.x-bath.x,y=it.y-bath.y;
      const t=clamp(x*along[0]+y*along[1],-(maxW-width)/2,(maxW-width)/2);
      const q=sign*(depth/2-offset);
      const pose={...it,x:bath.x+along[0]*t+across[0]*q,y:bath.y+along[1]*t+across[1]*q,
        ang:Math.atan2(along[1],along[0])*180/Math.PI,w:width,mount:z};
      out.push({side,pose,distance:Math.hypot(pose.x-it.x,pose.y-it.y),bath});
    }
  }
  return out.sort((a,b)=>a.distance-b.distance);
}
function bathScreenPose286(r,it,side=null,auto=false){
  const poses=bathRimPoses286(r,it,true);
  return poses.find(q=>(!side||q.side===side)&&(!auto||q.distance<=140))?.pose||null;
}
function acceptFurniture257(r,it,c){''')
replace('''    if(nw && nw.dist<1200 && r.points.length>2){''','''    const rim=it.type==='bathscr'?bathScreenPose286(r,it,null,true):null;
    if(rim)Object.assign(it,rim);
    else if(it.type!=='bathscr' && nw && nw.dist<1200 && r.points.length>2){''')
# explicit placement, also for existing screens
replace('''      <p class="note" style="margin:-4px 0 8px">Стекло 8 мм. ${bs?"Высота — от борта ванны (поле «Высота установки»).":"Отражение (⇋) меняет сторону двери."} В 3D дверь открывается тапом.</p>`; }''','''      ${bs?`<div class="btnrow"><button class="btn" data-act="bathrim286" data-v="end-">Торец 1</button><button class="btn" data-act="bathrim286" data-v="end+">Торец 2</button></div><div class="btnrow"><button class="btn" data-act="bathrim286" data-v="long-">Борт 1</button><button class="btn" data-act="bathrim286" data-v="long+">Борт 2</button></div>`:""}
      <p class="note" style="margin:-4px 0 8px">Толщина стекла ${mm(thinD(it))} мм. ${bs?"Выберите борт ближайшей ванны: низ стекла будет на высоте борта от пола, ширина при необходимости уменьшится. Положение и размеры остаются редактируемыми.":"Отражение (⇋) меняет сторону двери."} В 3D дверь открывается тапом.</p>`; }''')
replace('  if(A==="bmixbath"){','''  if(A==="bathrim286"){
    const it=r&&S.sel&&r.items[S.sel.i];if(it?.type!=='bathscr'||S.ro||!layerEditable195(r,it))return;
    const pose=bathScreenPose286(r,it,act.v),p=S.project.netReady?S.project:{...S.project,rooms:[r]};
    if(!pose){hint('Нет подходящего борта ванны');return;}
    if(furnitureConflicts242(p,pose,it.id,null,r).length){hint('На выбранном борту есть препятствие',5000);return;}
    markHistory();Object.assign(it,pose);save();render();renderSheet();return;
  }
  if(A==="bmixbath"){''')
# selected screen automatically follows rim elevation only when explicitly attached
# Mixer component geometry from the existing fields; local +z is into room.
replace('const tropOf=it=>it.type==="smix"?it.trop!==false:!!it.trop;', '''const tropOf=it=>it.type==="smix"?it.trop!==false:!!it.trop;
function mixerGeo286(it,w,d,h,room){
  const back=-d/2, body=back+Math.min(75,d*.42), rail=back+45;
  const half=Math.min(w,300)/2, reflect=Math.max(12,Math.min(75,half-30)), spout=back+Math.max(90,d-12);
  const hy=clamp(+it.hsH||h*.75,Math.min(150,h*.4),Math.max(Math.min(150,h*.4),h-120));
  const A=Math.max(200,+it.tropA||350), D=Math.min(2*(A-3),Math.max(100,+it.tropD||250));
  const hand=[0,hy-105,rail+65], outlet=[-Math.min(45,half*.45),-40,body+3];
  // Keep the hanging loop above any nearby bathtub rim (and above floor).
  let floor=8-(+it.mount||0);
  if(room&&it.x!=null){
    const B=furnBox(it);
    for(const bath of room.items||[]){
      if(bath.type!=='bath')continue;
      const bb=furnBox(bath);
      // Conservative proximity check, in bathtub coordinates.
      const x=it.x-bath.x,y=it.y-bath.y;
      if(Math.abs(x*bb.u[0]+y*bb.u[1])<=bb.w/2+d+120 &&
         Math.abs(x*bb.v[0]+y*bb.v[1])<=bb.d/2+d+120)
        floor=Math.max(floor,(+bath.mount||0)+(+bath.h||600)+40-(+it.mount||0));
    }
  }
  const low=Math.min(outlet[1],hand[1])-Math.max(0,Math.min(300,Math.min(outlet[1],hand[1])-floor));
  return {back,body,rail,half,reflect,spout,hy,A,D,hand,outlet,low};
}''')
replace('''      o.push(R(-w*0.42,-hd,w*0.84,d*0.32,d*0.08)); o.push(L(0,-hd+d*0.32,0,hd*0.55)); o.push(C(0,-hd+d*0.16,Math.min(w,d)*0.07));''','''      const m=mixerGeo286(it,w,d,+it.h||1250);
      o.push(R(-m.half,m.body-24,m.half*2,48,8));
      for(const x of [-m.reflect,m.reflect]){o.push(L(x,m.back,x,m.body));o.push(C(x,m.back+4,10));}
      if(it.type==="bmix"){o.push(L(0,m.body,0,m.spout));o.push(C(0,m.spout,12));}
      o.push(C(0,m.rail,10));
      if(tropOf(it)){o.push(L(0,m.rail,0,m.back+m.A));o.push(C(0,m.back+m.A,m.D/2));}''')
replace('''else if(it.type==="bmix"||it.type==="smix"){ const m=(t1+t2)/2; o.push(ln(m,b+40,m,top)); o.push(rect(t1,b-30,t2,b+30)); if(tropOf(it)){ const rr=(+it.tropD||250)/2; o.push(ln(m-rr,top-10,m+rr,top-10)); } }''','''else if(it.type==="bmix"||it.type==="smix"){
    const m=(t1+t2)/2,q=mixerGeo286(it,+it.w||300,+it.d||200,top-b);
    o.push(ln(m,b+30,m,top),rect(m-q.half,b-26,m+q.half,b+26));
    o.push(ln(m,b+q.hy-105,m,b+q.hy+65),ln(m-40,b+q.hy+75,m+40,b+q.hy+75));
    o.push(`<path d="M ${X(m+q.outlet[0])} ${Y(b+q.outlet[1])} Q ${X(m-90)} ${Y(b+q.low)} ${X(m-30)} ${Y(b+q.low)} T ${X(m)} ${Y(b+q.hand[1])}" fill="none" stroke="${col}"/>`);
    if(it.type==="bmix")o.push(rect(m-12,b-45,m+12,b-20));
    if(tropOf(it))o.push(rect(m-q.D/2,top-58,m+q.D/2,top-50));
  }''')
a=s.index('    case "bmix": case "smix":{')
b=s.index('    case "console":{',a)
s=s[:a]+'''    case "bmix": case "smix":{
      const m=mixerGeo286(it,w,d,h,room), {back,body,rail,half,reflect,spout,hy,A,D,hand,outlet,low}=m;
      const chrome="chrome";
      // Cylinders are Y-axis by default; horizontal body/arms explicitly use X/Z.
      v3Cyl(g,26,26,Math.max(20,half*2-30),0,0,body,chrome,24,"x");
      for(const sx of [-1,1]){
        const plate=v3Cyl(g,30,30,8,sx*reflect,0,back+4,chrome,24,"z");
        plate.userData.mixerWall286=true;
        v3Cyl(g,11,11,body-back,sx*reflect,0,(back+body)/2,chrome,12,"z");
        v3Cyl(g,22,22,36,sx*(half-18),0,body,chrome,16,"x");
      }
      if(t==="bmix"){
        v3Cyl(g,13,13,spout-body,0,-24,(body+spout)/2,chrome,16,"z");
        v3Cyl(g,15,12,24,0,-36,spout,chrome,16);
      }
      v3Cyl(g,8,8,60,-half+18,30,body,chrome,12);
      v3Cyl(g,10,10,Math.max(1,h-30),0,(h+30)/2,rail,chrome,16);
      const bracket=v3Cyl(g,24,24,6,0,h-25,back+3,chrome,24,"z");bracket.userData.mixerWall286=true;
      v3B(g,-16,16,h-37,h-13,back+6,rail,chrome);
      v3B(g,-18,18,hy-20,hy+20,rail-10,rail+60,chrome);
      // The lower end of the handle is exactly the second hose endpoint.
      v3Cyl(g,13,16,170,hand[0],hand[1]+85,hand[2],chrome,16);
      v3Cyl(g,42,42,20,0,hand[1]+177,hand[2]+10,chrome,24,"z");
      v3Cyl(g,10,10,24,outlet[0],outlet[1]+12,outlet[2],chrome,16);
      const bend=Math.max(back+25,body+30,hand[2]+12), V=(x,y,z)=>new THREE.Vector3(x,y,z);
      const path=new THREE.CatmullRomCurve3([
        V(...outlet),V(outlet[0]-25,(outlet[1]+low)/2,bend),
        V(outlet[0]-35,low,bend+12),V(20,low,bend+22),
        V(34,low+(hand[1]-low)*.45,bend),V(0,hand[1]-25,hand[2]+8),V(...hand)
      ],false,"centripetal");
      const hose=v3Mesh(new THREE.TubeGeometry(path,48,5,8,false),v3M(chrome));hose.userData.hose286=true;g.add(hose);
      if(tropOf(it)){
        v3Cyl(g,10,10,A-45,0,h-10,back+(A+45)/2,chrome,16,"z");
        v3Cyl(g,12,12,40,0,h-30,back+A,chrome,16);
        const rain=v3Cyl(g,D/2,D/2,8,0,h-54,back+A,chrome,40);rain.userData.rain286=true;
      }
      break; }
'''+s[b:]
# Actual mounting plane, not the extremity of the hose or rain head.
replace('''const offset=Math.max(0,surface+.5-min);if(offset){g.position.x+=n[0]*offset;g.position.z+=n[1]*offset;}''','''const mixer=it.type==='bmix'||it.type==='smix';
 // For mixers anchor the rear faces of the reflectors, not the extremity of a decorative mesh.
 let contact=min;
 if(mixer){contact=Infinity;g.traverse(m=>{if(m.userData.mixerWall286)scan(m,q=>{contact=Math.min(contact,(q.x-a[0])*n[0]+(q.z-a[1])*n[1]);});});if(!Number.isFinite(contact))contact=min;}
 // Plan coordinates already include any intentional stand-off. Only close a small wall-snap gap.
 const offset=mixer?((Math.abs(contact)<=25)?surface+.5-contact:Math.max(0,surface+.5-contact)):Math.max(0,surface+.5-min);
 if(offset){g.position.x+=n[0]*offset;g.position.z+=n[1]*offset;}''')
# fix rotational transform when rooms have rotated but items without explicit angle (not global)
replace('''    if(it.ang!=null) o.ang=(+it.ang||0)+rot;''','''    if(it.ang!=null||it.type==='bmix'||it.type==='smix'||it.type==='bathscr') o.ang=(+it.ang||0)+rot;''')
# do not let initial snap to wall force a screen to the back wall
# bath screen thickness of the actual glass and geometry not cabinet default.
for path in ['index.html','obmerka-v286.html']:(root/path).write_text(s)
