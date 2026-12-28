/* v297 — room tile direction, live takeoff, 3D tile colours and tiled bath apron. */
(function(){
"use strict";
const css=`<style data-room-tile-ux297>
#tileOrderButton297{position:fixed;z-index:79;width:max-content;max-width:calc(100vw - 16px);margin:0;padding:7px 10px;border:1px solid var(--rule);border-radius:8px;background:var(--panel);color:var(--ink);font:inherit;text-align:left;cursor:pointer}
#tileOrderButton297[hidden]{display:none}
#tileOrder297{position:fixed;z-index:120;display:none;width:min(340px,calc(100vw - 24px));max-height:55vh;overflow:auto;box-sizing:border-box;padding:12px;background:var(--panel);color:var(--ink);border:1px solid var(--rule);border-radius:12px;box-shadow:var(--shadow)}
#tileOrder297.open{display:block}#tileOrder297 h3{margin:0 0 8px;font-size:15px}#tileOrder297 .row297{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid var(--rule)}#tileOrder297 .row297:last-child{border:0}#tileOrder297 small{color:var(--ink-3)}
.tileSummary297{margin:0 0 10px;padding:10px;border:1px solid var(--rule);border-radius:9px;background:var(--panel)}.tileSummary297 b{color:var(--accent)}.tileSummary297 .row297{display:flex;justify-content:space-between;gap:12px;padding:4px 0}.tileBulk297{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px;padding:8px;border:1px solid var(--rule);border-radius:8px;background:var(--panel)}.tileBulk297 b{margin-right:auto}.bathScreen297{padding:10px;border:1px solid var(--rule);border-radius:9px;margin:8px 0}
</style>`;
if(!document.querySelector('[data-room-tile-ux297]'))document.head.insertAdjacentHTML('beforeend',css);
const htmlEsc=s=>typeof esc==='function'?esc(s):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const activeRoom=()=>typeof room==='function'?room():S.project?.rooms?.find(r=>r.id===S.roomId);
function bathScreenWall297(r,it){
 const B=furnBox(it);
 let best=null;
 for(let i=0;i<r.points.length;i++){
   if(wallOpen(r,i))continue;
   const a=r.points[i], b=r.points[(i+1)%r.points.length], d=segDir(r.points,i);
   if(Math.abs(d[0]*B.u[0]+d[1]*B.u[1])<.98)continue;
   for(const side of [-1,1]){
     const mid=[it.x+B.v[0]*B.d*side/2,it.y+B.v[1]*B.d*side/2];
     const hit=projSeg(mid,a,b);
     if(hit.dist>150||hit.t<1||hit.t>segLen(r.points,i)-1)continue;
     if(!best||hit.dist<best.dist)best={i,dist:hit.dist,front:-side};
   }
 }
 return best;
}
const bathSpec=(it)=>({...it.bathScreen297,enabled:!!it.bathScreen297?.enabled,dir:it.bathScreen297?.dir||it.bathScreen297?.material?.dir||'h',height:+it.bathScreen297?.height||(+it.h||600),w:+it.bathScreen297?.w||it.bathScreen297?.material?.w||300,h:+it.bathScreen297?.h||it.bathScreen297?.material?.h||300,gap:+it.bathScreen297?.gap||it.bathScreen297?.material?.gap||2,col:it.bathScreen297?.col||it.bathScreen297?.material?.col||'#e8e4de',gcol:it.bathScreen297?.gcol||it.bathScreen297?.material?.gcol||'#b4b1ac'});
function roomTakeoff297(r){
 if(!r||!window.__v296?.buildV296TakeoffFromProject)return {qty:null,groups:[]};
 const mode=S.cuttingMode296||localStorage.getItem('obmerka-cutting-mode296')||window.__v296.CUTTING_MODES.OPTIMIZED;
 const takeoff296=window.__v296.buildV296TakeoffFromProject(S.project,{
   onlyRoomIds:new Set([r.id]),mode,isTileLikeFloor:fl=>!!fl&&!fl.roll&&!!kindOf(fl.kind)?.tileLike
 });
 const groups=takeoff296.groups.map(g=>({
   name:g.material.name,where:g.where,qty:g.summary.purchaseTiles,reused:g.summary.reusedOffcuts,
   net:g.summary.netStockTiles,reserve:g.summary.reserveTiles
 }));
 return {qty:groups.reduce((n,g)=>n+g.qty,0),groups,takeoff296};
}
function whereText297(v){return Array.isArray(v)?v.join(', '):v instanceof Set?[...v].join(', '):typeof v==='string'?v:'';}
function roomSummaryHTML297(r){const t=roomTakeoff297(r);
 return `<section class="tileSummary297" id="roomTileSummary297"><b>Плитка к закупке · ${htmlEsc(r.name||'Помещение')}</b><div class="row297"><span>Текущий расчёт со всеми поверхностями</span><strong>${t.qty==null?"—":t.qty+" шт."}</strong></div>${t.groups.map(g=>`<div class="row297"><span>${htmlEsc(g.name||'Плитка')} <small>${htmlEsc(whereText297(g.where))}${g.reused?` · использовано обрезков: ${g.reused}`:''}</small></span><strong>${g.qty} шт.<br><small>${g.net} + ${g.reserve} запас</small></strong></div>`).join('')}<small>Обрезок учитывается только в своей группе материала и только при достаточных размерах детали.</small></section>`;
}
function tileMode297(r){
 if(!r||V3.open)return false;
 if(S.work==='wallfin')return true;
 if(S.work!=='cover')return false;
 const target=covTarget(S.project,r,curPart(S.project,r));
 return !target.cfg.roll&&!!kindOf(target.cfg.kind)?.tileLike;
}
function tileEditorActive297(r){
 return tileMode297(r)&&(!S.sheet||['floor','item','finish239'].includes(S.sheet));
}
function addTileEditor297(){const r=activeRoom(),body=document.getElementById('sheetBody');if(!body)return;body.querySelectorAll('.tileSummary297,.tileBulk297').forEach(x=>x.remove());if(!tileEditorActive297(r))return;
 const bulk=document.createElement('section');bulk.className='tileBulk297';bulk.innerHTML=`<b>Раскладка плитки в помещении</b><button class="btn" data-tile-dir297="h">Всю плитку горизонтально</button><button class="btn" data-tile-dir297="v">Всю плитку вертикально</button>`;
 if(S.sheet!=="item"){
   const baths=(r.items||[]).map((it,i)=>({it,i})).filter(({it})=>it.type==="bath");
   for(const {i} of baths){
     const link=document.createElement("button");
     link.className="btn";link.textContent="Настроить экран ванны";
     link.addEventListener("click",()=>{S.sel={kind:"item",i};openSheet("item");});
     bulk.append(link);
   }
 }
 if(S.work==="wallfin")bulk.insertAdjacentHTML("beforeend",seamControls297());
 body.prepend(bulk);body.insertBefore(Object.assign(document.createElement('div'),{innerHTML:roomSummaryHTML297(r)}).firstElementChild,bulk.nextSibling);
}
const renderSheetBase297=renderSheet;renderSheet=function(){const z=renderSheetBase297.apply(this,arguments);requestAnimationFrame(addTileEditor297);return z;};
function posPopup297(){const b=document.getElementById('tileOrderButton297'),p=document.getElementById('tileOrder297');if(!b||!p)return;const q=b.getBoundingClientRect();p.style.left=Math.max(8,Math.min(q.left,innerWidth-p.offsetWidth-8))+'px';p.style.top=Math.min(innerHeight-p.offsetHeight-8,q.bottom+6)+'px';}
function popup297(){let p=document.getElementById('tileOrder297');if(!p){p=document.createElement('aside');p.id='tileOrder297';p.setAttribute('aria-live','polite');document.body.append(p);}const r=activeRoom(),t=roomTakeoff297(r);p.innerHTML=`<h3>К заказу плитки · ${htmlEsc(r?.name||'Помещение')}</h3>${t.groups.length?t.groups.map(g=>`<div class="row297"><span>${htmlEsc(g.name||'Плитка')}<br><small>${htmlEsc(whereText297(g.where))}${g.reused?` · использовано обрезков: ${g.reused}`:''}</small></span><b>${g.qty} шт.<br><small>${g.net} + ${g.reserve} запас</small></b></div>`).join(''):'<small>Для помещения пока нет рассчитанного плиточного покрытия.</small>'}<div class="row297"><span>Всего к заказу</span><b>${t.qty==null?"—":t.qty+" шт."}</b></div>`;const baths=(r?.items||[]).map((it,i)=>({it,i})).filter(({it})=>it.type==="bath");
 for(const {i} of baths){
   const link=document.createElement("button");
   link.className="btn";link.textContent="Настроить экран ванны";
   link.addEventListener("click",()=>{
     p.classList.remove("open");
     document.getElementById("tileOrderButton297")?.setAttribute("aria-expanded","false");
     S.sel={kind:"item",i};openSheet("item");
   });
   p.append(link);
 }
 posPopup297();}
function installOrderButton297(){const b=document.getElementById('sections251')?.getClientRects().length ? document.getElementById('sections251') : [...document.querySelectorAll('[data-nav-open242]')].find(el=>el.getClientRects().length);let q=document.getElementById('tileOrderButton297');if(!tileMode297(activeRoom())||!b||b.hidden||!b.getClientRects().length){
 if(q){q.hidden=true;q.setAttribute('aria-expanded','false');}
 document.getElementById('tileOrder297')?.classList.remove('open');
 return;
 }if(!q){q=document.createElement('button');q.id='tileOrderButton297';q.type='button';q.textContent='▦ К заказу плитки';q.setAttribute('aria-expanded','false');b.insertAdjacentElement('afterend',q);q.addEventListener('click',()=>{popup297();const p=document.getElementById('tileOrder297'),open=!p.classList.contains('open');p.classList.toggle('open',open);q.setAttribute('aria-expanded',String(open));posPopup297();});}else if(q.previousElementSibling!==b)b.insertAdjacentElement('afterend',q);const rect=b.getBoundingClientRect();q.hidden=false;q.style.left=rect.left+'px';q.style.top=(rect.bottom+5)+'px';
}
setInterval(installOrderButton297,500);
const renderBase297=render;render=function(){const z=renderBase297.apply(this,arguments);requestAnimationFrame(()=>{installOrderButton297();if(document.getElementById('tileOrder297')?.classList.contains('open'))popup297();});return z;};
window.addEventListener('resize',posPopup297);window.addEventListener('scroll',posPopup297,true);
document.addEventListener('click',e=>{if(e.target.closest('#tileOrder297,#tileOrderButton297'))return;document.getElementById('tileOrder297')?.classList.remove('open');document.getElementById('tileOrderButton297')?.setAttribute('aria-expanded','false');});
function setRoomDirection297(r,dir){
 if(!r||!['h','v'].includes(dir)||S.ro)return;
 if(typeof markHistory==='function')markHistory();
 const p=S.project,z=p.zones?.find(q=>(q.rooms||[]).includes(r.id));
 if(z?.cov&&!z.cov.roll&&kindOf(z.cov.kind)?.tileLike)z.cov={...z.cov,dir};else {const parts=floorParts(p,r).filter(q=>!q.single);if(parts.length){for(const q of parts){const c=partCov(r,q.poly,true);if(c&&!c.cfg.roll&&kindOf(c.cfg.kind)?.tileLike)c.cfg={...c.cfg,ang:dir==='h'?0:90};}}else if(r.floor&&!r.floor.roll&&kindOf(r.floor.kind)?.tileLike)r.floor={...r.floor,ang:dir==='h'?0:90};}
 (r.tiles||[]).forEach(q=>{q.dir=dir;});
 (r.items||[]).filter(i=>i.type==='gkbox').forEach(it=>{const base=inherited288(r,it);if(!base)return;const st={...(it.finish288||{}),base:{...base,dir},faces:{...(it.finish288?.faces||{})}};for(const [id,m]of Object.entries(st.faces))if(m)st.faces[id]={...m,dir};it.finish288=st;});
 (r.items||[]).forEach(it=>{if(it.type==='shower'&&it.tray==='tile'&&it.tileDir297!==dir){const w=+it.ttw||300;it.ttw=+it.tth||300;it.tth=w;it.tileDir297=dir;}if(it.type==='bath'&&bathSpec(it).enabled&&bathSpec(it).dir!==dir){const bs={...bathSpec(it)},w=+bs.w||300;bs.w=+bs.h||300;bs.h=w;bs.dir=dir;bs.material={...(bs.material||{}),w:bs.w,h:bs.h,dir};it.bathScreen297=bs;}});
 save();render();renderSheet();if(V3.open)v3Rebuild();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tile-dir297]');if(b)setRoomDirection297(activeRoom(),b.dataset.tileDir297);});
function floorTarget297(r){
 const parts=floorParts(S.project,r);
 const index=V3P.pk?.part297;
 const part=Number.isInteger(index)?parts[index]:curPart(S.project,r);
 return covTarget(S.project,r,part);
}
function updateBoxFace297(X,key,value){const f=X.boxFace;if(!f?.mat)return;const next=boxMaterialValue290(f.mat,key,value);if(!next)return;const st={...(X.f.it.finish288||{}),faces:{...(X.f.it.finish288?.faces||{}),[f.id]:next}};X.f.it.finish288=st;save();v3Rebuild();v3PaintUI();renderSheet();}
const v3CtxBase297=v3Ctx;v3Ctx=function(){const pk=V3P.pk;
 if(pk?.bathScreen297){const f=v3FindItem(pk.iid);if(f)return {f,bathTile:true,title:'Плитка экрана ванны · '+f.r.name};}
 const X=v3CtxBase297.apply(this,arguments);if(!X)return X;
 if(pk?.kind==='item'&&X.f?.it?.type==='gkbox'){const face=boxLayout288(X.f.r,X.f.it).find(f=>f.id===pk.boxFace291)||boxLayout288(X.f.r,X.f.it).find(f=>f.id==='front');return {...X,boxFace:face,slots:null,title:`Короб ГКЛ · ${face?.n||''} · ${X.f.r.name}`};}
 if(pk?.kind==='floor'){try{const T=floorTarget297(X.r);return {...X,floorCfg:T.cfg,floorTile:!!kindOf(T.cfg.kind)?.tileLike};}catch(e){}}
 return X;};
const v3PaintUIBase297=v3PaintUI;v3PaintUI=function(){const X=v3Ctx();if(X?.bathTile){
 const F=bathSpec(X.f.it),p=document.getElementById('v3pnt');if(!p)return;
 p.innerHTML=`<div class="v3ph"><b>${htmlEsc(X.title)}</b><span style="flex:1"></span><button data-p="undo">↶</button><button data-p="close">Готово</button></div><div class="row"><label class="field"><span>Цвет плитки</span><input type="color" data-bath-3d297="col" value="${tcolHex(F.col,'#e8e4de')}"></label><label class="field"><span>Цвет шва</span><input type="color" data-bath-3d297="gcol" value="${gcolHex(F.gcol,'#b4b1ac')}"></label></div>`;
 p.hidden=false;return;
 }if(X?.boxFace){const F=X.boxFace.C?.F||X.boxFace.mat||{};const p=document.getElementById('v3pnt');if(!p)return;p.innerHTML=`<div class="v3ph"><b>${htmlEsc(X.title)}</b><span style="flex:1"></span><button data-p="undo">↶</button><button data-p="close">Готово</button></div><p class="v3pn">Цвет выбранной грани короба. Сохраняется в раскладке этой грани.</p><div class="row"><label class="field"><span>Цвет плитки</span><input type="color" data-box-3d297="col" value="${tcolHex(F.col,'#e8e4de')}"></label><label class="field"><span>Цвет шва</span><input type="color" data-box-3d297="gcol" value="${gcolHex(F.gcol,'#b4b1ac')}"></label></div>`;p.hidden=false;return;}
 if(X?.floorTile){const F=X.floorCfg,p=document.getElementById('v3pnt');if(!p)return;p.innerHTML=`<div class="v3ph"><b>${htmlEsc(X.title)}</b><span style="flex:1"></span><button data-p="undo">↶</button><button data-p="close">Готово</button></div><p class="v3pn">Цвет плитки и шва пола в помещении «${htmlEsc(X.r.name)}».</p><div class="row"><label class="field"><span>Цвет плитки</span><input type="color" data-floor-3d297="col" value="${tcolHex(F.col,'#e8e4de')}"></label><label class="field"><span>Цвет шва</span><input type="color" data-floor-3d297="gcol" value="${gcolHex(F.gcol,'#b4b1ac')}"></label></div>`;p.hidden=false;return;}
 return v3PaintUIBase297.apply(this,arguments);};
const v3PaintTapBase297=v3PaintTap;v3PaintTap=function(cx,cy){const hit=v3PickHit(cx,cy);if(hit?.pick?.bathScreen297){
 V3P.pk=hit.pick;V3P.slot=null;v3PaintMark();v3PaintUI();return;
 }if(hit?.pick?.kind==='item'&&V3P.mode!=='pip'){const f=v3FindItem(hit.pick.iid);if(f?.it.type==='gkbox'){V3P.pk={...hit.pick,boxFace291:hit.pick.boxFace291||'front'};V3P.slot=null;v3PaintMark();v3PaintUI();return;}}return v3PaintTapBase297.apply(this,arguments);};
const v3PaintApplyBase297=v3PaintApply;v3PaintApply=function(raw){const X=v3Ctx();if(X?.boxFace||X?.bathTile)return;return v3PaintApplyBase297.apply(this,arguments);};
document.addEventListener('change',e=>{const k=e.target.getAttribute("data-box-3d297");if(k&&!S.ro){const X=v3Ctx();if(X?.boxFace)updateBoxFace297(X,k,e.target.value);return;}const fk=e.target.getAttribute("data-floor-3d297");if(fk&&!S.ro){const X=v3Ctx();if(!X?.floorCfg)return;const r=X.r,T=floorTarget297(r),F={...T.cfg,[fk==='col'?'col':'gcol']:e.target.value};if(T.z)T.z.cov=F;else if(T.part&&!T.part.single)partCov(r,T.part.poly,true).cfg=F;else r.floor=F;save();v3Rebuild();v3PaintUI();renderSheet();}});
document.addEventListener('change',e=>{
 const key=e.target.getAttribute('data-bath-3d297');
 if(S.ro||!['col','gcol'].includes(key))return;
 const X=v3Ctx();if(!X?.bathTile)return;
 const spec=X.f.it.bathScreen297;
 markHistory();
 X.f.it.bathScreen297={...spec,[key]:e.target.value,material:{...spec.material,[key]:e.target.value}};
 save();v3Rebuild();v3PaintUI();renderSheet();
});
function bathFaceLayout297(it){
 const V=window.__v296;if(!V?.layoutZoneWithRegion)return null;
 const F=bathSpec(it),w=+it.w||1700,h=Math.min(F.height,+it.h||600),n=V.bathToeNiche(it);
 const cuts=[...(F.cuts||[]),...V.bathAccessCuts(it)];
 if(n)cuts.push({t1:n.x,t2:n.x+n.width,h1:0,h2:n.height});
 return V.layoutZoneWithRegion({...F.material,...F,t1:0,t2:w,h1:0,h2:h},null,cuts,{piecePrefix:'ЭВ'});
}
function bathTileSources297(r){const out=[];for(const [i,z]of(r.tiles||[]).entries()){const F=tileCfg(z);if(F?.w&&F?.h)out.push({key:'wall:'+String(z.id||i),label:`Стена ${(+z.wall||0)+1} · ${F.name||'плитка'}`,config:F});}if(r.floor&&kindOf(r.floor.kind)?.tileLike){const F={...r.floor,name:r.floor.name||'Плитка пола'};out.push({key:'floor',label:`Пол · ${F.name}`,config:F});}for(const it of(r.items||[]).filter(q=>q.type==='gkbox'))for(const f of boxLayout288(r,it))if(f.mat){out.push({key:`box:${it.id}:${f.id}`,label:`Короб · ${f.n} · ${f.mat.name||'плитка'}`,config:{...f.mat}});}return out;}
function bathScreenCard297(r,it){const F=bathSpec(it),take=roomTakeoff297(r),surface=take.takeoff296?.surfaceResults?.find(x=>x.kind==='bath_screen'&&x.bathId===it.id),group=surface&&take.takeoff296.groups.find(x=>x.groupKey===surface.groupKey),L=surface?.layout,sources=bathTileSources297(r);const sourceOpts=[`<option value="" ${!F.source?'selected':''}>Отдельный материал экрана</option>`,...sources.map(q=>`<option value="${htmlEsc(q.key)}" ${F.source===q.key?'selected':''}>${htmlEsc(q.label)}</option>`)].join('');const stat=L?`<div class="row297"><span>Раскладка экрана</span><strong>${L.full} целых + ${L.cut} подрезанных · ${L.pieceCount295} деталей</strong></div>${group?`<div class="row297"><span>К закупке по этой плитке во всём помещении</span><strong>${group.summary.purchaseTiles} шт.</strong></div><div class="row297"><span>Обрезки этой плитки, вошедшие в раскрой</span><strong>${group.summary.reusedOffcuts}</strong></div>`:''}`:'<p class="note">Выберите материал. Количество рассчитается автоматически.</p>';return `<section class="bathScreen297"><h3>Экран ванны из плитки</h3><label class="chk"><input type="checkbox" data-bath-screen297="enabled" ${F.enabled?'checked':''}> Облицевать фронт ванны плиткой</label>${F.enabled?`<label class="field"><span>Материал</span><select data-bath-screen297="source">${sourceOpts}</select></label><label class="field"><span>Направление плитки</span><select data-bath-screen297="dir"><option value="h" ${F.dir==='h'?'selected':''}>Горизонтально</option><option value="v" ${F.dir==='v'?'selected':''}>Вертикально</option></select></label><div class="row"><label class="field"><span>Высота экрана, мм</span><input type="number" min="100" max="1000" data-bath-screen297="height" value="${F.height}"></label><label class="field"><span>Плитка, мм</span><span class="row"><input type="number" min="20" max="1500" data-bath-screen297="w" value="${F.w}"><input type="number" min="20" max="1500" data-bath-screen297="h" value="${F.h}"></span></label></div><div class="row"><label class="field"><span>Шов, мм</span><input type="number" min="0" max="20" data-bath-screen297="gap" value="${F.gap}"></label><label class="field"><span>Цвет плитки</span><input type="color" data-bath-screen297="col" value="${F.col}"></label><label class="field"><span>Цвет шва</span><input type="color" data-bath-screen297="gcol" value="${F.gcol}"></label></div><div class="row"><label class="field"><span>Начало сетки по ширине, мм</span><input type="number" step="any" data-bath-screen297="gridX291" value="${F.gridX291??0}"></label>
<label class="field"><span>Высота опорного шва, мм</span><input type="number" step="any" data-bath-screen297="gridY291" value="${F.gridY291??0}"></label></div><div class="tileSummary297">${stat}<small>Обрезки берутся только из одинаковой группы материала и только если реальные ширина и высота детали помещаются в остаток. Запас и упаковка учитываются по настройкам выбранной плитки.</small></div>`:''}</section>`;}
function bathNicheCard297(it){
 if(!it.bathScreen297?.enabled)return '';
 const spec=it.bathScreen297.niche||{};
 const n=window.__v296?.bathToeNiche({...it,bathScreen297:{...it.bathScreen297,niche:{...spec,enabled:true}}});
 if(!n)return '';
 const field=(k,label,value)=>`<label class="field"><span>${label}, мм</span><input type="number" min="0" data-bath-niche297="${k}" value="${value}"></label>`;
 return `<fieldset class="bathScreen297"><legend>Ниша для ног</legend>
 <label class="chk"><input type="checkbox" data-bath-niche297="enabled" ${spec.enabled?'checked':''}> Сделать углубление под экраном</label>
 ${spec.enabled?`<div class="row">${field('width','Ширина',n.width)}${field('height','Высота',n.height)}</div>
 <div class="row">${field('depth','Глубина',n.depth)}${field('x','От края ванны',n.x)}</div>
 <label class="chk"><input type="checkbox" data-bath-niche297="tiled" ${n.tiled?'checked':''}> Облицевать внутренние грани плиткой</label>`:''}</fieldset>`;
}
document.addEventListener('change',e=>{
 const key=e.target.getAttribute('data-bath-niche297');
 if(!key||S.ro)return;
 const it=activeRoom()?.items?.[S.sel?.i];
 if(it?.type!=='bath'||!it.bathScreen297?.enabled)return;
 markHistory();
 const value=e.target.type==='checkbox'?e.target.checked:Number(e.target.value);
 it.bathScreen297.niche={...it.bathScreen297.niche,[key]:value};
 save();render();renderSheet();if(V3.open)v3Rebuild();
});
function bathAccessCard297(it){
 if(!it.bathScreen297?.enabled)return '';
 const spec=it.bathScreen297.hatch||{};
 const q=window.__v296?.bathAccessHatch({...it,bathScreen297:{...it.bathScreen297,hatch:{...spec,enabled:true}}});
 if(!q)return '';
 const field=(k,label)=>`<label class="field"><span>${label}, мм</span><input type="number" step="any" min="0" data-bath-hatch297="${k}" value="${q[k]}"></label>`;
 return `<fieldset class="bathScreen297"><legend>Ревизионный люк</legend>
 <label class="chk"><input type="checkbox" data-bath-hatch297="enabled" ${spec.enabled?'checked':''}> Люк под плитку</label>
 ${spec.enabled?`<div class="row">${field('width','Ширина')}${field('height','Высота')}</div>
 <div class="row">${field('x','От края ванны')}${field('y','Низ от пола')}${field('gap','Зазор')}</div>`:''}</fieldset>`;
}
document.addEventListener('change',e=>{
 const key=e.target.getAttribute('data-bath-hatch297');
 if(!key||S.ro)return;
 const it=activeRoom()?.items?.[S.sel?.i];
 if(it?.type!=='bath'||!it.bathScreen297?.enabled)return;
 markHistory();
 it.bathScreen297.hatch={...it.bathScreen297.hatch,[key]:e.target.type==='checkbox'?e.target.checked:Number(e.target.value)};
 save();render();renderSheet();if(V3.open)v3Rebuild();
});
function seamControls297(){
 return `<div class="row"><label class="field"><span>Высота опорного шва от пола, мм</span><input type="number" min="0" data-room-seam-height value="1200"></label>
 <button type="button" class="btn" data-room-seam-align>Выровнять шов по периметру</button></div>`;
}
function alignRoomSeam297(r,height){
 markHistory();
 for(const zone of r.tiles||[])zone.gridY291=height;
 for(const it of r.items||[]){
   if(it.type==='gkbox'){
     const finish=it.finish288||{},faces={...finish.faces};
     for(const face of boxLayout288(r,it)){
       if(face.mat&&['front','back','left','right','nback','nleft','nright'].includes(face.id))
         faces[face.id]={...face.mat,gridY291:height-(+it.mount||0)-(face.id.startsWith('n')?boxGeometry288(it).nb:0)};
     }
     it.finish288={...finish,faces};
   }
   if(it.type==='bath'&&it.bathScreen297?.enabled)it.bathScreen297.gridY291=height-(+it.mount||0);
 }
 save();render();renderSheet();if(V3.open)v3Rebuild();
}
function openElevationTile297(target){
 const r=activeRoom(),id=target.dataset.bathScreenElevation297||target.dataset.boxElevItem;
 const i=r?.items?.findIndex(it=>it.id===id)??-1;
 if(i<0||S.ro)return;
 S.sel={kind:'item',i};
 openSheet('item');
 if(target.dataset.boxElevFace)boxOpen292(r,r.items[i],target.dataset.boxElevFace,'isolated');
 else document.querySelector('#sheetBody .bathScreen297')?.scrollIntoView({block:'nearest'});
}
const renderElevationTiles297=render;
render=function(){
 const result=renderElevationTiles297.apply(this,arguments);
 const plan=document.getElementById('plan'),toolbar=document.getElementById('elevToolbar207');
 toolbar?.querySelector('[data-elevation-tile-actions297]')?.remove();
 if(!plan||S.vmode!=='wall'||S.ro||document.getElementById('boxWork292'))return result;
 const tools=document.createElement('span');
 tools.dataset.elevationTileActions297='';
 tools.style.cssText='display:inline-flex;gap:4px;flex-wrap:wrap';
 const layer=document.createElementNS(plan.namespaceURI,'g');
 layer.dataset.elevationTileHits297='';
 const root=plan.getScreenCTM()?.inverse();
 for(const target of plan.querySelectorAll('[data-bath-screen-elevation297],[data-box-elev-item][data-box-elev-face]')){
   const rect=target.querySelector(':scope > rect[aria-label]'),matrix=rect?.getScreenCTM();
   if(!rect||!matrix||!root)continue;
   const hit=rect.cloneNode();
   const {a,b,c,d,e,f}=root.multiply(matrix);
   hit.setAttribute('transform','matrix('+[a,b,c,d,e,f].join(' ')+')');
   hit.style.cursor='pointer';
   hit.dataset.elevationTileFace297=target.dataset.boxElevFace||'bath';
   hit.addEventListener('pointerdown',event=>{
     if(event.button!==0)return;
     event.preventDefault();event.stopPropagation();
     openElevationTile297(target);
   });
   layer.append(hit);
   const button=document.createElement('button');
   button.type='button';button.className='btn';
   const face=target.dataset.boxElevFace;
   button.textContent=face?({left:'Левый торец ГКЛ',right:'Правый торец ГКЛ',back:'Задняя грань ГКЛ'}[face]||'Плитка короба'):'Плитка экрана ванны';
   button.addEventListener('click',()=>openElevationTile297(target));
   tools.append(button);
 }
 if(tools.childElementCount){plan.append(layer);toolbar?.append(tools);}
 return result;
};
document.addEventListener('click',e=>{
 const hit=e.target.closest?.('[data-room-seam-align],[data-floor-hb-rotate]');
 if(!hit||S.ro)return;
 const r=activeRoom();if(!r)return;
 if(hit.hasAttribute('data-floor-hb-rotate')){
   const input=document.getElementById('fl_ang');
   if(input){input.value=(Number(input.value)+90)%360;input.dispatchEvent(new Event('change',{bubbles:true}));}
   return;
 }
 const input=hit.parentElement.querySelector('[data-room-seam-height]');
 if(input?.checkValidity()&&input.value!=='')alignRoomSeam297(r,Number(input.value));
},true);
document.addEventListener('change',e=>{
 const key=e.target.hasAttribute('data-vanity-angle')?'vanityAngle':e.target.getAttribute('data-vanity-field');
 if(!key||S.ro)return;
 const r=activeRoom(),it=r?.items?.[S.sel?.i];if(it?.type!=='wardVanity')return;
 const value=key==='vanityDoor'||key==='flip'?e.target.value==='1':key==='vanityHinge'?e.target.value:Number(e.target.value);
 const next={...it,[key]:value};
 if(['vanityAngle','vanityReach','vanityDepth','vanityHeight','flip'].includes(key)){
   const check=furnitureMoveGuard246(S.project,r,it,true);
   const allowed=new Map(check(it).map(hit=>[hit.key,hit.area]));
   if(!furnitureFits246(check,next,allowed)){
     hint('Столик пересекается со стеной. Уменьшите вылет или переместите шкаф.',4500);
     renderSheet();return;
   }
 }
 markHistory();it[key]=value;
 save();render();renderSheet();if(V3.open)v3Rebuild();
});
const itemUIBase297=itemUI;itemUI=function(r){let h=itemUIBase297.apply(this,arguments);const it=r.items[S.sel?.i];if(it?.type==='bath')h=bathScreenCard297(r,it)+bathNicheCard297(it)+bathAccessCard297(it)+h;return h;};
const elevPanelBase297=elevPanel;elevPanel=function(r,i,x0,yF,s,P,opt){let out=elevPanelBase297.apply(this,arguments);
 const W=wallRoom(r), k=W?.__side?.[i];
 if(k!=null&&S.show.tile!==false){
   const off=W.__off[i]||0, length=segLen(r.points,i);
   for(const z of r.tiles||[]){
     if(W.__side[+z.wall||0]!==k)continue;
     const C=tileCalc(r,z), x=C.x0-off, y=C.y0;
     if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>length||y<0||y>(r.ceiling||2700))continue;
     const px=x0+x*s, py=yF-y*s;
     out+=`<g data-tile-origin297="" pointer-events="none"><circle cx="${px}" cy="${py}" r="3" fill="#176b84"/><text x="${px+5}" y="${py-4}" font-size="8" fill="#176b84">Начало раскладки</text></g>`;
   }
 }
 if(S.show.tile===false&&!(opt&&opt.print))return out;const baths=(r.items||[]).filter(it=>it.type==='bath'&&it.bathScreen297?.enabled&&it.onElev!==false&&bathScreenWall297(r,it)?.i===i);if(!baths.length)return out;const X=v=>+(x0+v*s).toFixed(1),Y=v=>+(yF-v*s).toFixed(1),parts=baths.map(it=>{const span=furnSpan(r,it,i);if(!span)return '';const x=Math.max(0,span.t1),w=Math.max(0,Math.min(span.t2,segLen(r.points,i))-x),z=it.bathScreen297,h=Math.min(+z.height||+it.h||600,+it.h||600),tw=+z.w||+z.material?.w||300,th=+z.h||+z.material?.h||300;if(w<=0||h<=0)return '';const n=window.__v296?.bathToeNiche(it);
 const B=furnBox(it), dir=segDir(r.points,i);
 const forward=B.u[0]*dir[0]+B.u[1]*dir[1]>=0;
 const from=n?(forward?n.x:(+it.w||w)-n.x-n.width):0;
 const nx=Math.max(x,span.t1+from), nw=n?Math.min(x+w,nx+n.width)-nx:0;
 const ni=n&&nw>0&&n.height<h;
 const note=ni?`<g data-bath-niche-elevation297=""><path d="M${X(nx)} ${Y(0)}V${Y(n.height)}H${X(nx+nw)}V${Y(0)}" fill="#f3f5f6" stroke="#176b84"/><text x="${X(nx+nw/2)}" y="${Y(n.height)+10}" text-anchor="middle" font-size="8" fill="#176b84">Ниша ${Math.round(n.width)} × ${Math.round(n.height)} · глубина ${Math.round(n.depth)} мм</text></g>`:'';
 const bathW=+it.w||1700,layout=bathFaceLayout297(it);
 if(!layout)return note;
 const px=t=>X(span.t1+(forward?t:bathW-t));
 const graphic=pieceGraphic295(layout,px,Y,{
   dims:opt?.dims!==false,print:!!opt?.print,showWholeDims:true,pxPerMm:s
 });
 return `<g data-bath-screen-elevation297="${htmlEsc(it.id)}"${opt?.print?"":' style="cursor:pointer"'}>${graphic}${note}${opt?.print?"":`<rect x="${X(x)}" y="${Y(h)}" width="${X(x+w)-X(x)}" height="${Y(0)-Y(h)}" fill="transparent" pointer-events="all" aria-label="Открыть раскладку экрана ванны"/>`}
   <text x="${X(x+w/2)}" y="${Y(h)+12}" text-anchor="middle" font-size="9" fill="#176b84">ЭКРАН ВАННЫ · ${Math.round(w)} × ${Math.round(h)} мм</text></g>`;
 }).join('');
 return out+parts;
};

document.addEventListener('change',e=>{const k=e.target.dataset.bathScreen297;if(!k)return;const r=activeRoom(),it=r?.items?.[S.sel?.i];if(!it||it.type!=='bath'||S.ro)return;if(typeof markHistory==='function')markHistory();const F={...bathSpec(it),enabled:it.bathScreen297?.enabled};if(k==='gridX291'||k==='gridY291'){F[k]=+e.target.value||0;}else if(k==='source'){F.source=e.target.value;const src=bathTileSources297(r).find(q=>q.key===F.source);if(src){F.material={...src.config};F.dir=src.config.dir||'h';F.name=src.config.name;F.w=+src.config.w||300;F.h=+src.config.h||300;F.gap=+src.config.gap||0;F.col=src.config.col||src.config.colorHex||'#e8e4de';F.gcol=src.config.gcol||'#b4b1ac';}else{F.name='Плитка экрана ванны';F.material={name:F.name,w:F.w,h:F.h,gap:F.gap,col:F.col,gcol:F.gcol,thick:10,glue:6,reserve:7};}}else F[k]=e.target.type==='checkbox'?e.target.checked:(['height','w','h','gap'].includes(k)?Math.max(0,+e.target.value||0):e.target.value);F.material={...(F.material||{}),name:F.name||F.material?.name||'Плитка экрана ванны',w:F.w,h:F.h,gap:F.gap,col:F.col,gcol:F.gcol,dir:F.dir||'h'};it.bathScreen297=F;save();render();renderSheet();if(V3.open)v3Rebuild();});
const v3FurnBase297=v3Furn;
v3Furn=function(it,c,r){
 const g=v3FurnBase297.apply(this,arguments);
 if(it?.type!=='bath'||!bathSpec(it).enabled)return g;
 const F=bathSpec(it),w=+it.w||1700,d=+it.d||750,h=Math.min(F.height,+it.h||600);
 const pat=v3TilePat(F.w,F.h,F.gap,0,tcolHex(F.col,"#e8e4de"),gcolHex(F.gcol,"#b4b1ac"),false,false);
 const front=r?.points&&Number.isFinite(it.x)?bathScreenWall297(r,it)?.front||1:1;
 const z=front*(d/2+1), n=window.__v296?.bathToeNiche(it);
 const plain=n&&!n.tiled?v3Plain('#d9d5ce',.8):pat.mat;
 const face=(width,height,x,y,depth,rotX,rotY,material,u=0,v=0)=>{
   const geo=new THREE.PlaneGeometry(width,height),uv=geo.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,(u+uv.getX(i)*width-(F.gridX291||0))/pat.W,(v+uv.getY(i)*height-(F.gridY291||0))/pat.H);
   const mesh=new THREE.Mesh(geo,material);
   mesh.position.set(x,y,depth);mesh.rotation.set(rotX,rotY,0);
   mesh.userData.pick={kind:'item',rid:r?.id,iid:it.id,bathScreen297:true};
   mesh.receiveShadow=true;g.add(mesh);
 };
 const tile=v3Plain(tcolHex(F.col,'#e8e4de'),.86);
 const grout=v3Plain(gcolHex(F.gcol,'#b4b1ac'),.9);
 const fascia=(left,right,bottom,top,material,offset=0)=>{
   if(right-left<=.01||top-bottom<=.01)return;
   face(right-left,top-bottom,(left+right-w)/2,(bottom+top)/2,z+front*offset,0,front<0?Math.PI:0,material);
 };
 if(n){
   const left=n.x-w/2,right=left+n.width,back=z-front*n.depth;
   fascia(0,n.x,0,h,grout);fascia(n.x,n.x+n.width,n.height,h,grout);fascia(n.x+n.width,w,0,h,grout);
   face(n.width,n.height,(left+right)/2,n.height/2,back,0,front<0?Math.PI:0,plain);
   face(n.width,n.depth,(left+right)/2,n.height,(z+back)/2,Math.PI/2,0,plain);
   if(n.x>.01)face(n.depth,n.height,left,n.height/2,(z+back)/2,0,Math.PI/2,plain);
   if(w-n.x-n.width>.01)face(n.depth,n.height,right,n.height/2,(z+back)/2,0,-Math.PI/2,plain);
 }else fascia(0,w,0,h,grout);
 for(const cell of bathFaceLayout297(it)?.cells||[])for(const q of cell.parts)
   fascia(q.t1,q.t2,q.h1,q.h2,tile,.35);
 return g;
};
})();
