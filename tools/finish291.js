/* v291 — common surface preview, drag phase, cut sizes and optional grid continuity. */
const mod291=(x,n)=>((x%n)+n)%n;
const tileLayBefore291=tileLay;
tileLay=function(z,baseH){
 const F=tileCfg(z),zw=F.dir==='v'?Math.min(F.w,F.h):Math.max(F.w,F.h),zh=F.dir==='v'?Math.max(F.w,F.h):Math.min(F.w,F.h),W=zw+F.gap,H=zh+F.gap;
 if(!(W>0&&H>0&&Number.isFinite(W+H)))return tileLayBefore291(z,baseH);
 const hasX=Number.isFinite(z.gridX291),hasY=Number.isFinite(z.gridY291),offY=Number.isFinite(z.offY291)?z.offY291:0;
 if(!hasX&&!hasY&&!offY&&!z.phase291&&Math.abs(F.off)<=W)return tileLayBefore291(z,baseH);
 // Derive the original anchors without iterating any excess offset.
 const L=tileLayBefore291({...z,off:0},baseH),Z=L.zone,x0=hasX?z.gridX291:(L.x0||0)+F.off,y0=hasY?z.gridY291:(L.y0||0)+offY;
 const cells=[];
 const minRow=Math.floor((Z.h1-y0)/H),maxRow=Math.ceil((Z.h2-y0)/H);
 for(let row=minRow;row<maxRow&&cells.length<2400;row++){
  const y=y0+row*H;if(y+zh<=Z.h1+.5)continue;
  const start=x0-mod291(F.shift*zw*row,W),first=Math.floor((Z.t1-start)/W);
  for(let col=first,x=start+col*W;x<Z.t2-.5&&cells.length<2400;col++,x=start+col*W){
   if(x+zw<=Z.t1+.5)continue;
   cells.push({t1:x,t2:x+zw,h1:y,h2:y+zh});
  }
 }
 return {...L,F,cells,x0,y0,zw,zh};
};
const tileCfgBefore291=tileCfg;
tileCfg=function(z){return {...tileCfgBefore291(z),offY291:Number.isFinite(z.offY291)?z.offY291:0};};
function boxGrid291(r,it,face,mat,base){
 const G=boxGeometry288(it),state=it.finish288||{},mount=+it.mount||0;
 if(!state.align291||Object.hasOwn(state.faces||{},face.id)||!base)return mat;
 const front=layout288({...base,t1:0,t2:G.w,h1:0,h2:G.h});
 const dist={front:0,right:G.w,back:G.w+G.d,left:G.w*2+G.d,nback:G.x, nright:G.x+G.nw,nleft:G.x-G.nd};
 if(!Object.hasOwn(dist,face.id))return mat;
 let yWorld=mount+(front.y0||0);
 const src=(r.tiles||[]).find(z=>z.id===state.wallRef291);
 if(src){
  const C=wallLayout288(r,src);
  if(C.zw===front.zw&&C.zh===front.zh&&C.F.gap===front.F.gap&&C.F.shift===front.F.shift)yWorld=C.y0||0;
 }
 const yBase=mount+(['nback','nright','nleft'].includes(face.id)?G.nb:0);
 return {...mat,gridX291:(front.x0||0)-dist[face.id],gridY291:yWorld-yBase};
}
boxLayout288=function(r,it){
 const base=inherited288(r,it),over=it.finish288?.faces||{};
 return boxFaces288(r,it).map(f=>{const mat=Object.hasOwn(over,f.id)?over[f.id]:base;
  return {...f,mat,C:mat?layout288({...boxGrid291(r,it,f,mat,base),t1:0,t2:f.w,h1:0,h2:f.h},f.cuts):null};});
};
function surfaceSvg291(C,label,attrs='',showDims=true){
 if(!C)return '<p class="note">На поверхности нет плитки.</p>';
 const Z=C.zone,w=Z.t2-Z.t1,h=Z.h2-Z.h1;if(w<=0||h<=0)return '';
 const size=Math.min(300/w,235/h),W=w*size,H=h*size;
 const bounds=q=>[(q.t1-Z.t1)*size,(Z.h2-q.h2)*size,(q.t2-q.t1)*size,(q.h2-q.h1)*size];
 const rect=(q,col,stroke)=>{const [x,y,a,b]=bounds(q);return `<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${col}" stroke="${stroke}" stroke-width=".55"/>`;};
 const fills=(C.region||[Z]).map(q=>rect(q,gcolHex(C.F.gcol,'#b4b1ac'),'none')).join('');
 const cells=C.cells.flatMap(c=>(c.parts||[]).map(q=>{
  const [x,y,a,b]=bounds(q),cut=!c.whole,txt=`${Math.round(q.t2-q.t1)} × ${Math.round(q.h2-q.h1)}`;
  return `<g><title>${txt} мм${cut?' · подрезка':''}</title>${rect(q,tcolHex(C.F.col,'#e8e4de'),cut?'#a56e43':'#999')}${showDims&&cut&&a>=38&&b>=14?`<text x="${x+a/2}" y="${y+b/2+2}" text-anchor="middle" font-size="7" fill="#513b2b" pointer-events="none">${txt}</text>`:''}</g>`;
 })).join('');
 return `<svg viewBox="-1 -1 ${W+2} ${H+2}" style="display:block;width:100%;height:auto;max-height:240px;touch-action:${attrs?'none':'auto'};cursor:${attrs?'grab':'default'}" aria-label="${esc(label)}" ${attrs} data-mm291="${1/size}">${fills}${cells}</svg>`;
}
faceSvg288=function(f){return surfaceSvg291(f.C,f.n,`data-surface291="box" data-face291="${f.id}"`);};
const prevBoxUI291=boxUI288;
boxUI288=function(r,it){
 let h=prevBoxUI291(r,it);const state=it.finish288||{},F=inherited288(r,it);
 if(!F)return h;
 const FF=tileCfg(F),compatible=z=>{const Z=tileCfg(z);return Z.w===FF.w&&Z.h===FF.h&&Z.dir===FF.dir&&Z.gap===FF.gap&&Z.shift===FF.shift;};
 const refs=(r.tiles||[]).filter(compatible).map(z=>`<option value="${esc(z.id)}" ${state.wallRef291===z.id?'selected':''}>Стена ${(+z.wall||0)+1} · ${esc(tileCfg(z).name)}</option>`).join('');
 const add=`<label class="field"><span>Сдвиг по высоте, мм</span><input type="number" step="1" value="${F.offY291||0}" data-box-y291></label><label class="row"><input type="checkbox" data-box-align291 ${state.align291?'checked':''}> Согласовать ряды на вертикальных гранях</label>${state.align291&&refs?`<label class="field"><span>Высота швов как на стене (тот же формат и шов)</span><select data-box-ref291><option value="">По фасаду короба</option>${refs}</select></label>`:''}<p class="note">Перетащите рисунок плитки для подгонки выбранной грани. Подрезки отмечены размерами; наведите на мелкую плитку для размера.</p>`;
 return h.replace('<div class="row"><label class="field"><span>Предпросмотр поверхности</span>',add+'<div class="row"><label class="field"><span>Предпросмотр поверхности</span>');
};
const wallUIBefore291=tileUI;
tileUI=function(r){
 const z=tilesOf(r).find(x=>x.id===S.sel?.id);if(!z)return wallUIBefore291(r);
 const C=tileCalc(r,z),F=C.F,disabled=S.ro||S.editLayers195?.obmer===false;
 const preview=`<section class="finish288"><h3>Предпросмотр раскладки стены</h3>${surfaceSvg291(C,'Стена',disabled?'':'data-surface291="wall"')}<p class="note">При перетаскивании сдвигаются швы, а не границы зоны. Подрезки отмечены размерами; наведите на маленькую плитку для размера.</p><fieldset ${disabled?'disabled':''} style="padding:0;border:0;margin:0"><div class="btnrow"><button class="btn" data-wall-quick291="center">По центру</button><button class="btn" data-wall-quick291="corner">От угла</button></div><label class="field"><span>Сдвиг по высоте, мм</span><input type="number" step="1" value="${F.offY291||0}" data-wall-y291></label></fieldset></section>`;
 // Keep the original controls and event IDs; collapse the duplicate visual catalogue and zone bounds.
 let h=wallUIBefore291(r);
 const i=h.indexOf('<div class="rooms"'),j=h.indexOf(wallKindChips(F),i);
 if(i>=0&&j>i)h=h.slice(0,i)+'<details><summary>Границы облицовки и проёмы</summary>'+h.slice(i,j)+'</details>'+h.slice(j);
 h=h.replace(wallKindChips(F),'<details><summary>Каталог плитки</summary>'+wallKindChips(F)+'</details>');
 return preview+h;
};
function refreshFinish291(){save();render();renderSheet();if(V3.open)v3Rebuild();}
function boxTarget291(el){const id=el.closest('[data-box288]')?.dataset.box288,r=room(),it=r?.items.find(i=>i.id===id);return it&&layerEditable195(r,it)&&!S.ro?{r,it}:null;}
function wallTarget291(){const r=room(),z=r&&tilesOf(r).find(x=>x.id===S.sel?.id);return z&&!S.ro&&S.editLayers195?.obmer!==false?{r,z}:null;}
document.addEventListener('change',e=>{
 const d=e.target.dataset;
 if('wallY291'in d){const a=wallTarget291(),v=+e.target.value;if(a&&Number.isFinite(v)&&Math.abs(v)<=100000){markHistory();a.z.offY291=v;refreshFinish291();}return;}
 if(!('boxY291'in d||'boxAlign291'in d||'boxRef291'in d))return;
 const a=boxTarget291(e.target);if(!a)return;const {r,it}=a,F=inherited288(r,it),state=it.finish288||(it.finish288={});
 if(!F)return;markHistory();
 if('boxY291'in d){const v=+e.target.value;if(!Number.isFinite(v)||Math.abs(v)>100000)return;state.base={...F,offY291:v};}
 if('boxAlign291'in d)state.align291=e.target.checked;
 if('boxRef291'in d)state.wallRef291=e.target.value;
 refreshFinish291();
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-wall-quick291]');if(!b)return;const a=wallTarget291();if(!a)return;markHistory();
 Object.assign(a.z,{startX:b.dataset.wallQuick291==='center'?'center':'left',startY:'floor',off:0,offY291:0});refreshFinish291();
});
let dragSurface291=null;
document.addEventListener('pointerdown',e=>{
 const svg=e.target.closest('svg[data-surface291]');if(!svg||e.button!==0)return;
 const a=svg.dataset.surface291==='box'?boxTarget291(svg):wallTarget291();if(!a)return;
 const face=a.it?boxLayout288(a.r,a.it).find(f=>f.id===svg.dataset.face291):null;
 const C=face?.C||(!a.it?tileCalc(a.r,a.z):null);if(!C)return;
 const m=svg.getScreenCTM();if(!m)return;
 dragSurface291={svg,a,face,C,x:e.clientX,y:e.clientY,id:e.pointerId,kx:+svg.dataset.mm291/Math.hypot(m.a,m.b),ky:+svg.dataset.mm291/Math.hypot(m.c,m.d)};
 svg.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
},true);
document.addEventListener('pointermove',e=>{
 const D=dragSurface291;if(!D||D.id!==e.pointerId)return;
 const dx=Math.round((e.clientX-D.x)*D.kx),dy=Math.round((D.y-e.clientY)*D.ky);
 if(Math.abs(dx)+Math.abs(dy)<2)return;
 D.moved=true;D.dx=dx;D.dy=dy;
 const C=D.C,Z=C.zone,shifted=layout288({...C.F,t1:Z.t1,t2:Z.t2,h1:Z.h1,h2:Z.h2,gridX291:(C.x0||0)+dx,gridY291:(C.y0||0)+dy},C.cuts);
 const html=surfaceSvg291(shifted,'Раскладка');const k=html.indexOf('>');D.svg.innerHTML=html.slice(k+1,html.lastIndexOf('</svg>'));
 e.preventDefault();
},true);
document.addEventListener('pointerup',e=>{
 const D=dragSurface291;if(!D||D.id!==e.pointerId)return;dragSurface291=null;if(!D.moved)return;markHistory();
 const {a,C,face}=D;
 // Store an equivalent relative phase; preserve original start and zone bounds.
 const orig=face?layout288({...face.mat,t1:0,t2:face.w,h1:0,h2:face.h,off:0,offY291:0},face.cuts):wallLayout288(a.r,{...a.z,off:0,offY291:0});
 // Keep a precise anchor for staggered rows (phase is not just modulo a pitch).
 const gridX291=(C.x0||0)+D.dx,gridY291=(C.y0||0)+D.dy;
 const off=Math.round(gridX291-(orig.x0||0)),offY291=Math.round(gridY291-(orig.y0||0));
 if(face){const st=a.it.finish288||(a.it.finish288={}),over=st.faces||(st.faces={});over[face.id]={...face.mat,off,offY291,phase291:true};}
 else Object.assign(a.z,{off,offY291,phase291:true});
 refreshFinish291();e.preventDefault();
},true);
document.addEventListener('pointercancel',e=>{if(dragSurface291?.id===e.pointerId){dragSurface291=null;renderSheet();}},true);
/* Explicit 3D surface picking mode; exits to the actual 2D editor. */
let pickFinish291=false;
function finishPickMode291(on){
 pickFinish291=!!on;const b=document.getElementById('v3finish291');if(b)b.classList.toggle('on',pickFinish291);
 if(on){v3PaintOff();v3EditOff();hint('Выберите грань короба или стену в 3D',2400);}
}
document.getElementById('v3finish291').addEventListener('click',()=>finishPickMode291(!pickFinish291));
const close3DBefore291=close3D;
close3D=function(){finishPickMode291(false);return close3DBefore291(...arguments);};
function finishPickTap291(cx,cy){
 if(!pickFinish291||!V3.open)return false;
 const pk=v3PickHit(cx,cy)?.pick;
 if(!pk)return true;
 const r=S.project.rooms.find(x=>x.id===pk.rid);if(!r)return true;
 if(pk.kind==='item'){
  const i=r.items.findIndex(x=>x.id===pk.iid&&x.type==='gkbox');if(i<0){hint('Выберите короб ГКЛ или стену',1600);return true;}
  close3D();S.roomId=r.id;setVMode('plan');S.sel={kind:'item',i};
  const it=r.items[i];if(pk.boxFace291)BOX_PREVIEW290.set(r.id+'|'+it.id,pk.boxFace291);
  fitView();renderRooms();render();openSheet('item');return true;
 }
 if(pk.kind==='wall'||pk.kind==='tile'){
  const wi=pk.wi||0,z=pk.kind==='tile'?(r.tiles||[]).find(x=>x.id===pk.zid):null;
  close3D();S.roomId=r.id;S.wall=z?+z.wall||0:wi;S.elevWall=S.wall;S.finishWall239=S.wall;setVMode('wall');fitView();renderRooms();render();
  if(z){S.sel={kind:'tile',id:z.id};openSheet('tile');}else openSheet('finish239');
  return true;
 }
 hint('Выберите короб ГКЛ или стену',1600);return true;
}
