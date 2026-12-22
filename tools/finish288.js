/* v288: one catalogue, independent finish faces and shared takeoff. */
const FINISH288 = [
 ['por600','Керамогранит 600×600',600,600,2,9,5.5],
 ['por1200','Керамогранит 1200×600',1200,600,2,10,6],
 ['por800','Керамогранит 800×800',800,800,2,10,6],
 ['por1212','Керамогранит 1200×1200',1200,1200,2,11,6],
 ['cer3030','Керамическая плитка 300×300',300,300,2,8,4.5],
 ['cer3060','Керамическая плитка 600×300',600,300,2,9,5],
 ['cer2030','Керамическая плитка 300×200',300,200,2,8,4.5],
 ['cer2540','Керамическая плитка 400×250',400,250,2,8,4.5],
 ['cer2060','Керамическая плитка 600×200',600,200,2,9,5],
 ['cer1260','Реечная плитка 600×120',600,120,2,9,5],
 ['mos3030','Мозаика листом 300×300',300,300,2,6,4]
].map(([id,n,w,h,gap,thick,glue])=>({k:'finish288_'+id,n,w,h,gap,thick,glue}));
for(const m of FINISH288){WTILES.push(m);FLOOR_KINDS.push({...m,glue:undefined,g:'Общий каталог плитки и керамогранита',th:m.thick,tileLike:true});}
const rect288=(t1,h1,t2,h2)=>({t1,h1,t2,h2});
const areaRect288=q=>Math.max(0,q.t2-q.t1)*Math.max(0,q.h2-q.h1);
function subtract288(rects,cuts){return cuts.reduce((a,c)=>a.flatMap(q=>v3RectSub(q,c)),rects);}
function intersect288(a,b){return rect288(Math.max(a.t1,b.t1),Math.max(a.h1,b.h1),Math.min(a.t2,b.t2),Math.min(a.h2,b.h2));}
function layout288(z,cuts=[],baseH=0){
 const L=tileLay(z,baseH),F=L.F,region=subtract288([L.zone],cuts),area=region.reduce((a,q)=>a+areaRect288(q),0);
 let full=0,cut=0;
 for(const c of L.cells){
  c.parts=region.map(q=>intersect288(c,q)).filter(q=>areaRect288(q)>.01);
  const a=c.parts.reduce((n,q)=>n+areaRect288(q),0);
  c.skip=a<.01;c.whole=!c.skip&&Math.abs(a-areaRect288(c))<.01;
  if(!c.skip){if(c.whole)full++;else cut++;}
 }
 const need=full+cut,withRes=Math.ceil(need*(1+F.reserve/100));
 return {...L,cuts,region,area,full,cut,need,withRes,one:L.zw*L.zh/1e6,boxes:F.perBox>0?Math.ceil(withRes/F.perBox):0,
  groutKg:(L.zw+L.zh)/(L.zw*L.zh)*F.gap*F.thick*1.6*area/1e6,glueKg:F.glue*area/1e6};
}
function boxGeometry288(it){
 const w=Math.max(50,+it.w||600),h=Math.max(20,+it.h||2700),d=Math.max(50,+it.d||250);
 const nw=Math.min(w-2,Math.max(1,+it.gknw||Math.min(500,w-36))),nh=Math.min(h-2,Math.max(1,+it.gknh||400));
 const nb=clamp(it.gknb==null?900:+it.gknb||0,0,h-nh),nd=clamp(+it.gknd||d-36,1,d-1);
 return {w,h,d,nw,nh,nb,nd,x:(w-nw)/2};
}
// Wall contact uses actual segment overlap, not the broad furniture snapping radius.
function contact288(r,it,i){
 if(it.x==null||it.y==null||wallOpen(r,i))return [];
 const a=r.points[i],b=r.points[(i+1)%r.points.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)return [];
 const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],B=furnBox(it),dot=p=>[(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],(p[0]-a[0])*u[1]-(p[1]-a[1])*u[0]];
 return B.c.flatMap((p,k)=>{const q=B.c[(k+1)%4],A=dot(p),D=dot(q);if(Math.max(Math.abs(A[1]),Math.abs(D[1]))>12)return [];
 const lo=Math.max(0,Math.min(A[0],D[0])),hi=Math.min(L,Math.max(A[0],D[0]));return hi>lo?[{k,lo,hi,span:Math.hypot(q[0]-p[0],q[1]-p[1])}]:[];});
}
function boxCuts288(r,i){
 return (r.items||[]).filter(it=>it.type==='gkbox').flatMap(it=>contact288(r,it,i).map(c=>rect288(c.lo,Math.max(0,+it.mount||0),c.hi,Math.min(+r.ceiling||2700,(+it.mount||0)+boxGeometry288(it).h)))).filter(q=>areaRect288(q)>0);
}
const boxNames288={front:'Фасад',left:'Левая сторона',right:'Правая сторона',top:'Верх',back:'Задняя сторона',bottom:'Низ',nback:'Задняя стенка ниши',nleft:'Левая боковина ниши',nright:'Правая боковина ниши',ntop:'Верх ниши',nbottom:'Дно ниши'};
function boxFaces288(r,it){
 const {w,h,d,nw,nh,nb,nd,x}=boxGeometry288(it),l=-w/2,z=d/2;
 const hide=new Set();
 if(it.x!=null&&r?.points?.length)for(let i=0;i<r.points.length;i++)for(const c of contact288(r,it,i))if(c.hi-c.lo>=c.span-12)hide.add(['back','right','front','left'][c.k]);
 if((+it.mount||0)+h>=(+r?.ceiling||2700)-1)hide.add('top');
 if((+it.mount||0)<=1)hide.add('bottom');
 const hole=it.gkn?[rect288(x,nb,x+nw,nb+nh)]:[];
 const f=(id,W,H,P,cuts=[])=>({id,n:boxNames288[id],w:W,h:H,P,cuts});
 const faces=[f('front',w,h,(a,b)=>[l+a,b,z+.35],hole),f('left',d,h,(a,b)=>[l-.35,b,-z+a]),f('right',d,h,(a,b)=>[-l+.35,b,z-a]),f('top',w,d,(a,b)=>[l+a,h+.35,z-b]),f('back',w,h,(a,b)=>[-l-a,b,-z-.35]),f('bottom',w,d,(a,b)=>[l+a,-.35,-z+b])];
 if(it.gkn)faces.push(f('nback',nw,nh,(a,b)=>[l+x+a,nb+b,z-nd+.35]),f('nleft',nd,nh,(a,b)=>[l+x+.35,nb+b,z-nd+a]),f('nright',nd,nh,(a,b)=>[l+x+nw-.35,nb+b,z-a]),f('ntop',nw,nd,(a,b)=>[l+x+a,nb+nh-.35,z-b]),f('nbottom',nw,nd,(a,b)=>[l+x+a,nb+.35,z-b]));
 return faces.filter(q=>!hide.has(q.id));
}
function inherited288(r,it){
 if(it.finish288?.base!==undefined)return it.finish288.base;
 // Existing boxes follow the material of a tiled wall they actually touch.
 if(!r?.points?.length||!r.tiles?.length)return null;
 const W=wallRoom(r);if(!W)return null;
 for(const z of W.tiles||[]){const i=+z.wall||0;if(contact288(W,it,i).some(c=>rectHit(rect288(c.lo,+it.mount||0,c.hi,(+it.mount||0)+boxGeometry288(it).h),z)))return tileCfg(z);}
 return null;
}
function boxLayout288(r,it){
 const base=inherited288(r,it),over=it.finish288?.faces||{};
 return boxFaces288(r,it).map(f=>{const mat=Object.hasOwn(over,f.id)?over[f.id]:base;return {...f,mat,C:mat?layout288({...mat,t1:0,t2:f.w,h1:0,h2:f.h},f.cuts):null};});
}
function wallLayout288(r,z){
 const TS=tileSideOf(r,+z.wall||0);let baseH=0;
 if(z.startY==='bath')baseH=(r.items||[]).filter(it=>/^(bath|shower)$/.test(it.type)&&(furnWall(TS.W,it)===TS.k||furnTouches(TS.W,it,TS.k))).reduce((a,it)=>Math.max(a,(+it.mount||0)+(+it.h||0)),0);
 return layout288(z,[...wallCuts(TS.W,TS.k),...boxCuts288(TS.W,TS.k)],baseH);
}
tileCalc=wallLayout288;
function material288(key){const m=FINISH288.find(x=>x.k===key)||WTILES.find(x=>x.k===key);return m?{kind:m.k,name:m.n,w:m.w,h:m.h,gap:m.gap,thick:m.thick,glue:m.glue,reserve:7,dir:'h',shift:0,col:'',gcol:''}:null;}
function options288(value){return '<option value="">Без облицовки</option>'+FINISH288.map(m=>`<option value="${m.k}"${m.k===value?' selected':''}>${esc(m.n)}</option>`).join('')+(value&&!FINISH288.some(m=>m.k===value)?`<option selected value="${esc(value)}">Текущий материал</option>`:'');}
function faceSvg288(f){
 const C=f.C;if(!C)return '';const s=Math.min(300/f.w,170/f.h),W=f.w*s,H=f.h*s;
 const draw=(q,col,stroke)=>`<rect x="${q.t1*s}" y="${H-q.h2*s}" width="${(q.t2-q.t1)*s}" height="${(q.h2-q.h1)*s}" fill="${col}" stroke="${stroke}" stroke-width=".5"/>`;
 return `<svg viewBox="-1 -1 ${W+2} ${H+2}" style="display:block;width:100%;height:auto;max-height:180px" aria-label="${esc(f.n)}">${C.region.map(q=>draw(q,gcolHex(C.F.gcol,'#b4b1ac'),'none')).join('')}${C.cells.flatMap(c=>c.parts.map(q=>draw(q,tcolHex(C.F.col,'#e8e4de'),'#999'))).join('')}</svg>`;
}
function boxUI288(r,it){
 const base=inherited288(r,it),faces=boxLayout288(r,it),total=faces.reduce((a,f)=>a+(f.C?.area||0),0),sum=k=>faces.reduce((a,f)=>a+(f.C?.[k]||0),0),disabled=S.ro||!layerEditable195(r,it);
 return `<section class="finish288" data-box288="${esc(it.id)}"><h3>Облицовка короба и ниши</h3><fieldset ${disabled?'disabled':''} style="border:0;padding:0;margin:0"><label class="field"><span>Материал всех видимых поверхностей</span><select data-box-base288>${options288(base?.kind)}</select></label><div class="btnrow"><button class="btn" data-box-auto288>Как на примыкающей стене</button></div><p class="note">Площадь: ${m2(total)} м² · ${sum('full')} целых + ${sum('cut')} подрезка · ${sum('withRes')} шт с запасом. Клей ${sum('glueKg').toFixed(2)} кг, затирка ${sum('groutKg').toFixed(2)} кг. Полностью закрытые стеной, полом и потолком грани исключаются.</p>${faces.map(f=>`<details><summary>${f.n} · ${m2(f.C?.area||0)} м²</summary><label class="field"><span>Материал поверхности</span><select data-box-face288="${f.id}">${options288(f.mat?.kind)}</select></label><button class="btn" data-box-inherit288="${f.id}">Как на всём коробе</button>${f.C?`<div class="row"><label class="field"><span>Направление</span><select data-box-dir288="${f.id}"><option value="h" ${f.C.F.dir==='h'?'selected':''}>Горизонтально</option><option value="v" ${f.C.F.dir==='v'?'selected':''}>Вертикально</option></select></label><label class="field"><span>Смещение рядов</span><select data-box-shift288="${f.id}">${[0,.5,1/3,.25].map(v=>`<option value="${v}" ${Math.abs(f.C.F.shift-v)<.001?'selected':''}>${Math.round(v*100)}%</option>`).join('')}</select></label></div><label class="field"><span>Запас, %</span><input type="number" min="0" max="100" value="${f.C.F.reserve}" data-box-res288="${f.id}"></label>${faceSvg288(f)}<p class="note">${f.C.full} целых + ${f.C.cut} с подрезкой · ${f.C.withRes} шт с запасом · клей ${f.C.glueKg.toFixed(2)} кг · затирка ${f.C.groutKg.toFixed(2)} кг</p>`:''}</details>`).join('')}</fieldset></section>`;
}
const extra288=extraUI;extraUI=function(it,c,r){return extra288(...arguments)+(it.type==='gkbox'?boxUI288(r,it):'');};
const floorBefore288=floorUI;floorUI=function(r){return '<div class="btnrow"><button class="btn" data-finish-wall288>Стены и короба ГКЛ · общий каталог</button></div>'+floorBefore288(r);};
const finishBefore288=finishUI239;finishUI239=function(r){return `<h3>Отделка и покрытия</h3><div class="btnrow"><button class="btn" data-finish-floor288>Пол · общий каталог</button></div><p class="note">Плитка и керамогранит из общего каталога доступны для пола, стен и ГКЛ.</p>`+finishBefore288(r)+(r.items||[]).filter(it=>it.type==='gkbox').map(it=>boxUI288(r,it)).join('');};
function boxEdit288(e){const t=e.target,host=t.closest('[data-box288]');if(!host||S.ro)return;const r=room(),it=r.items.find(x=>x.id===host.dataset.box288);if(!it||!layerEditable195(r,it))return;
 const d=t.dataset;if(!Object.keys(d).some(k=>k.startsWith('box')&&k.endsWith('288')))return;
 const state=it.finish288||(it.finish288={}),faces=state.faces||(state.faces={});
 if('boxBase288'in d){state.base=material288(t.value);state.faces={};}
 else if('boxAuto288'in d){delete state.base;state.faces={};}
 else if('boxFace288'in d)faces[d.boxFace288]=material288(t.value);
 else if('boxInherit288'in d)delete faces[d.boxInherit288];
 else {const k=d.boxDir288||d.boxShift288||d.boxRes288,f=boxLayout288(r,it).find(x=>x.id===k);if(!f?.mat)return;faces[k]={...f.mat,...(d.boxDir288?{dir:t.value}:d.boxShift288?{shift:+t.value}:{reserve:clamp(+t.value||0,0,100)})};}
 const open=[...host.querySelectorAll('details')].map(x=>x.open);save();render();renderSheet();const now=[...document.querySelectorAll('[data-box288]')].find(x=>x.dataset.box288===it.id);now?.querySelectorAll('details').forEach((x,i)=>x.open=!!open[i]);if(V3.open)v3Rebuild();
}
document.addEventListener('change',e=>boxEdit288(e));
document.addEventListener('click',e=>{if(e.target.closest('[data-finish-wall288]')){workPick('wallfin');return;}if(e.target.closest('[data-finish-floor288]')){workPick('cover');openSheet('floor');return;}if(e.target.matches('[data-box-auto288],[data-box-inherit288]'))boxEdit288(e);});
function boxMesh288(g,r,it){
 const source=r.__src||r, original=source.items?.find(q=>q.id===it.id)||it;
 for(const f of boxLayout288(source,original)){if(!f.C)continue;const C=f.C,F=C.F,pat=v3TilePat(C.zw,C.zh,F.gap,F.shift,tcolHex(F.col,'#ebe7df'),gcolHex(F.gcol,'#c9c6c0'),F.col==='marble',false),pos=[],uv=[];
 for(const q of C.region){for(const [a,b] of [[q.t1,q.h1],[q.t2,q.h1],[q.t2,q.h2],[q.t1,q.h1],[q.t2,q.h2],[q.t1,q.h2]]){pos.push(...f.P(a,b));uv.push((a-(C.x0||0))/pat.W,(b-(C.y0||0))/pat.H);}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();g.add(v3Mesh(geo,pat.mat,false));
 }
}
function boxElevation288(r,it,face,t1,t2,b,top,X,Y){
 const faces=boxLayout288(r,it),G=boxGeometry288(it);
 const draw=(f,fx,fy,fw,fh)=>{if(!f?.C)return '';const C=f.C;
  const px=a=>X(t1+(fx+a/f.w*fw)*(t2-t1)),py=a=>Y(b+(fy+a/f.h*fh)*(top-b));
  return C.cells.flatMap(c=>c.parts.map(q=>`<rect x="${px(q.t1)}" y="${py(q.h2)}" width="${px(q.t2)-px(q.t1)}" height="${py(q.h1)-py(q.h2)}" fill="${tcolHex(C.F.col,'#e8e4de')}" stroke="${gcolHex(C.F.gcol,'#999')}" stroke-width=".65"/>`)).join('');};
 const f=faces.find(q=>q.id===face);
 return (face==='front'&&it.gkn?draw(faces.find(q=>q.id==='nback'),G.x/G.w,G.nb/G.h,G.nw/G.w,G.nh/G.h):'')+draw(f,0,0,1,1);
}
function boxReport288(r,stamp){
 const boxes=(r.items||[]).filter(it=>it.type==='gkbox');
 return boxes.flatMap((it,i)=>boxLayout288(r,it).filter(f=>f.C).map(f=>`<section class="sheetpg" data-report-key273="tile"><h1>Раскладка плитки — короб ГКЛ ${i+1}, ${esc(f.n)}</h1>${stamp}<h3>${esc(r.name)} · ${mm(f.w)} × ${mm(f.h)} мм · ${esc(f.C.F.name)}</h3><div style="width:60%;margin:auto">${faceSvg288(f)}</div><table class="t"><tr><th>Площадь, м²</th><th>Целых</th><th>Подрезка</th><th>С запасом, шт</th><th>Клей, кг</th><th>Затирка, кг</th></tr><tr><td>${m2(f.C.area)}</td><td>${f.C.full}</td><td>${f.C.cut}</td><td>${f.C.withRes}</td><td>${f.C.glueKg.toFixed(2)}</td><td>${f.C.groutKg.toFixed(2)}</td></tr></table></section>`));
}
// Move the original controls into a normal-flow toolbar, never on the drawing.
const profileRender288=render;render=function(){const result=profileRender288(...arguments);const bar=document.getElementById('profile239');if(bar){bar.style.cssText='display:'+(S.vmode==='wall'?'flex':'none')+';gap:4px;flex-wrap:wrap;padding:4px 8px;align-items:center;justify-content:flex-start;background:var(--panel);border-bottom:1px solid var(--rule);flex-shrink:0';const stage=document.querySelector('.stage');if(stage&&bar.parentNode!==stage.parentNode)stage.before(bar);}return result;};
window.__finish288={catalog:FINISH288,boxGeometry:boxGeometry288,faces:boxLayout288,wall:wallLayout288,layout:layout288,contact:contact288};
