/* v292 — a real layout workspace, not a furniture preview. */
let boxWork292=null,boxDrag292=null;
function boxActive292(r,it){return !!(boxWork292&&r&&it&&boxWork292.rid===r.id&&boxWork292.iid===it.id);}
function boxWorkTarget292(){
 const r=room(),it=r?.items.find(i=>i.id===boxWork292?.iid);
 return boxActive292(r,it)&&!S.ro&&layerEditable195(r,it)?{r,it}:null;
}
function boxFace292(r,it,id){const faces=boxLayout288(r,it);return faces.find(f=>f.id===id)||faces.find(f=>f.id==='front')||faces[0];}
function boxPhase292(f,dx,dy){
 const C=f.C,base={...f.mat,off:0,offY291:0,phase291:true};
 delete base.gridX291;delete base.gridY291;
 const zero=layout288({...base,t1:0,t2:f.w,h1:0,h2:f.h},f.cuts);
 return {...f.mat,off:Math.round((C.x0||0)+dx-(zero.x0||0)),offY291:Math.round((C.y0||0)+dy-(zero.y0||0)),phase291:true};
}
function boxUpdate292(r,it,id,action,key,value){
 const f=boxFace292(r,it,id),base=inherited288(r,it);if(!f)return false;
 const st={...(it.finish288||{}),faces:{...(it.finish288?.faces||{})}};
 if(action==='reset'){delete st.faces[f.id];}
 else if(action==='all'){st.faces={};}
 else if(action==='move'){
  if(!f.C||!Number.isFinite(value.dx)||!Number.isFinite(value.dy))return false;
  st.faces[f.id]=boxPhase292(f,value.dx,value.dy);
 }else if(action==='field'){
  if(!f.mat)return false;
  let m;if(key==='offY291'){if(String(value).trim()===''||!Number.isFinite(+value)||Math.abs(+value)>100000)return false;m={...f.mat,offY291:+value,phase291:true};}
  else {m=boxMaterialValue290(f.mat,key,value);if(!m)return false;if(key==='off')m.phase291=true;}
  st.faces[f.id]=m;
 }else if(action==='material'){
  const m=material288(value);if(value&&!m)return false;st.faces[f.id]=m;
 }else return false;
 it.finish288=st;return true;
}
function boxSet292(action,key,value){
 const a=boxWorkTarget292();if(!a)return;
 const before=a.it.finish288;
 if(!boxUpdate292(a.r,a.it,boxWork292.face,action,key,value))return;
 const after=a.it.finish288;a.it.finish288=before;markHistory();a.it.finish288=after;
 refreshFinish291();
}
function boxOpen292(r,it,id,mode='isolated'){
 if(S.ro||!layerEditable195(r,it))return;
 const face=boxFace292(r,it,mode==='wall'&&!['front','nback'].includes(id)?'front':id);
 if(!face)return;
 boxWork292={rid:r.id,iid:it.id,face:face.id,mode,zoom:1};
 BOX_PREVIEW290.set(r.id+'|'+it.id,face.id);
 render();renderSheet();
}
function boxClose292(){boxWork292=null;render();renderSheet();}
function boxEditorFields292(f){
 const F=f.C?.F;if(!F)return '<p class="note">Выберите материал для поверхности.</p>';
 const n=(k,label,v)=>`<label class="field"><span>${label}</span><input type="number" step="1" data-actual-field292="${k}" value="${v}"></label>`;
 const s=(k,label,v,options)=>`<label class="field"><span>${label}</span><select data-actual-field292="${k}">${options.map(([a,b])=>`<option value="${a}" ${String(a)===String(v)?'selected':''}>${b}</option>`).join('')}</select></label>`;
 return `<div class="row">${n('w','Сторона 1, мм',F.w)}${n('h','Сторона 2, мм',F.h)}${n('gap','Шов, мм',F.gap)}</div><div class="row">${s('dir','Направление',F.dir,[['h','Горизонтально'],['v','Вертикально']])}${s('shift','Сдвиг рядов',F.shift,[[0,'Нет'],[.25,'¼'],[1/3,'⅓'],[.5,'½']])}</div><div class="row">${s('startX','Начало по ширине',F.startX,[['left','Слева'],['center','По центру'],['right','Справа']])}${s('startY','Начало по высоте',F.startY,[['floor','Снизу'],['ceil','Сверху']])}</div><div class="row">${n('off','Сдвиг X, мм',F.off)}${n('offY291','Сдвиг Y, мм',F.offY291||0)}</div>`;
}
const oldBoxUI292=boxUI288;
boxUI288=function(r,it){
 const f=boxFace292(r,it,boxActive292(r,it)?boxWork292.face:BOX_PREVIEW290.get(r.id+'|'+it.id)),active=boxActive292(r,it);
 const n=Object.keys(it.finish288?.faces||{}).length;
 const controls=`<section class="finish288" data-box292="${esc(it.id)}"><h3>Редактор раскладки плитки</h3>${active?`<p><b>${esc(f.n)}</b> · ${Object.hasOwn(it.finish288?.faces||{},f.id)?'индивидуальная раскладка':'общая раскладка'}</p><label class="field"><span>Поверхность</span><select data-box-surface292>${boxLayout288(r,it).map(q=>`<option value="${q.id}" ${q.id===f.id?'selected':''}>${esc(q.n)}</option>`).join('')}</select></label><label class="field"><span>Материал поверхности</span><select data-actual-material292>${options288(f.mat?.kind)}</select></label>${boxEditorFields292(f)}<div class="btnrow"><button class="btn" data-box-reset292>Как на всём коробе</button>${n?`<button class="btn" data-box-all292>Общая раскладка на все грани</button>`: ''}<button class="btn" data-box-close292>Готово</button></div><p class="note">Изменения относятся к выбранной грани. Общие параметры ниже.</p>`:`<div class="btnrow"><button class="btn pri wide" data-box-open292="isolated">Открыть большой редактор плитки</button>${S.vmode==='wall'?'<button class="btn wide" data-box-open292="wall">Укладка на развёртке стены</button>':''}</div>${n?`<p class="note">Индивидуальные настройки: ${n}. Они имеют приоритет над общими.</p><button class="btn" data-box-all292>Сбросить исключения — общая раскладка на все грани</button>`:''}`}</section>`;
 return controls+oldBoxUI292(r,it);
};
// Put the entry at the very top of the selected object card, before dimensions.
const itemUIBefore292=itemUI;
itemUI=function(r){const it=r.items[S.sel?.i],h=itemUIBefore292(r);if(it?.type!=='gkbox')return h;
 const i=h.indexOf('<section class="finish288" data-box292='),j=h.indexOf('</section>',i);
 return i>=0&&j>i?h.slice(i,j+10)+h.slice(0,i)+h.slice(j+10):h;
};
function boxLarge292(r,it,f){
 if(!f.C)return '<p class="note">Назначьте материал в правой панели.</p>';
 const z=Math.max(1,boxWork292?.zoom||1)*100;
 return surfaceSvg291(f.C,f.n,`data-large-face292="${f.id}"`).replace('width:100%;height:auto;max-height:240px',`width:${z}%;height:${z}%;max-height:none;max-width:none`);
}
function boxWorkView292(){
 const stage=document.querySelector('.stage'),a=boxWorkTarget292();let root=document.getElementById('boxWork292');
 if(!a||boxWork292.mode!=='isolated'){root?.remove();return;}
 if(!root){root=document.createElement('section');root.id='boxWork292';stage.append(root);}
 const f=boxFace292(a.r,a.it,boxWork292.face);if(!f){root.remove();return;}
 const C=f.C;
 root.innerHTML=`<header><div><b>Раскладка плитки · ${esc(f.n)}</b><small>${mm(f.w)} × ${mm(f.h)} мм</small></div><div class="btnrow"><button class="btn" data-box-zoom292="-1" aria-label="Уменьшить">−</button><button class="btn" data-box-zoom292="0">Вписать</button><button class="btn" data-box-zoom292="1" aria-label="Увеличить">+</button><button class="btn" data-box-close292>Вернуться к чертежу</button></div></header><nav>${boxLayout288(a.r,a.it).map(q=>`<button class="btn ${q.id===f.id?'pri':''}" data-large-pick292="${q.id}">${esc(q.n)}</button>`).join('')}</nav><div class="box-canvas292">${boxLarge292(a.r,a.it,f)}</div><footer>${C?`<b>${C.full} целых · ${C.cut} подрезок · ${C.withRes} с запасом</b> <span>Перетаскивайте швы на чертеже. Размеры короба не изменяются.</span>`:''}</footer>`;
}
const renderBefore292=render;
render=function(){const t=renderBefore292(...arguments);boxWorkView292();return t;};
const closeSheetBefore292=closeSheet;
closeSheet=function(){boxWork292=null;return closeSheetBefore292(...arguments);};
document.addEventListener('click',e=>{
 const open=e.target.closest('[data-box-open292]');
 if(open){const r=room(),it=r?.items.find(q=>q.id===open.closest('[data-box292]')?.dataset.box292);if(it)boxOpen292(r,it,BOX_PREVIEW290.get(r.id+'|'+it.id),open.dataset.boxOpen292);return;}
 if(e.target.closest('[data-box-close292]')){boxClose292();return;}
 if(e.target.closest('[data-box-reset292]')){boxSet292('reset');return;}
 const all=e.target.closest('[data-box-all292]');if(all){
  const r=room(),it=r?.items.find(i=>i.id===all.closest('[data-box292]')?.dataset.box292);
  if(!it||S.ro||!layerEditable195(r,it))return;
  markHistory();it.finish288={...(it.finish288||{}),faces:{}};refreshFinish291();return;
 }
 const z=e.target.closest('[data-box-zoom292]');if(z&&boxWorkTarget292()){const n=+z.dataset.boxZoom292;boxWork292.zoom=n?clamp((boxWork292.zoom||1)+n*.5,1,4):1;boxWorkView292();return;}
 const p=e.target.closest('[data-large-pick292]');if(p&&boxWorkTarget292()){boxWork292.face=p.dataset.largePick292;render();renderSheet();}
});
document.addEventListener('change',e=>{
 const t=e.target,d=t.dataset;if(!boxWorkTarget292())return;
 if('boxSurface292'in d){boxWork292.face=t.value;if(boxWork292.mode==='wall'&&!['front','nback'].includes(t.value))boxWork292.mode='isolated';render();renderSheet();}
 if('actualField292'in d)boxSet292('field',d.actualField292,t.value);
 if('actualMaterial292'in d)boxSet292('material',null,t.value);
});
function boxMainGraphic292(C,w,h,sx,sy){
 const rect=(q,col,stroke)=>`<rect x="${q.t1}" y="${h-q.h2}" width="${q.t2-q.t1}" height="${q.h2-q.h1}" fill="${col}" stroke="${stroke}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
 return C.region.map(q=>rect(q,gcolHex(C.F.gcol,'#b4b1ac'),'none')).join('')+C.cells.flatMap(c=>c.parts.map(q=>{
  const a=q.t2-q.t1,b=q.h2-q.h1,txt=`${Math.round(a)} × ${Math.round(b)}`;
  return `<g><title>${txt} мм</title>${rect(q,tcolHex(C.F.col,'#e8e4de'),c.whole?'#888':'#aa7047')}${!c.whole&&a*sx>48&&b*sy>16?`<text x="${q.t1+a/2}" y="${h-q.h2+b/2+3/sy}" font-size="${9/sy}" fill="#513b2b" text-anchor="middle" pointer-events="none">${txt}</text>`:''}</g>`;
 })).join('');
}
function boxMain292(r,it,t1,t2,b,top,X,Y,opt){
 if(opt.print||!boxActive292(r,it)||boxWork292.mode!=='wall'||S.vmode!=='wall')return '';
 const f=boxFace292(r,it,boxWork292.face),G=boxGeometry288(it);if(!f?.C||!['front','nback'].includes(f.id))return '';
 let x=X(t1),y=Y(top),w=X(t2)-x,h=Y(b)-y;
 if(f.id==='nback'){x+=w*G.x/G.w;y+=h*(G.h-G.nb-G.nh)/G.h;w*=G.nw/G.w;h*=G.nh/G.h;}
 const sx=w/f.w,sy=h/f.h;if(!(sx>0&&sy>0))return '';
 return `<g data-main-face292="${f.id}" transform="translate(${x} ${y}) scale(${sx} ${sy})" style="cursor:grab;touch-action:none"><g data-main-art292>${boxMainGraphic292(f.C,f.w,f.h,sx,sy)}</g><rect x="0" y="0" width="${f.w}" height="${f.h}" fill="transparent" stroke="#1489a5" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="all"/></g>`;
}
function boxDragStart292(e){
 const el=e.target.closest?.('[data-main-face292],[data-large-face292]');if(!el||e.button!==0)return;
 const a=boxWorkTarget292(),id=el.dataset.mainFace292||el.dataset.largeFace292;if(!a)return;
 const f=boxFace292(a.r,a.it,id);if(!f?.C)return;
 const m=el.getScreenCTM(),main='mainFace292'in el.dataset;
 if(!m)return;
 // In the main group, coordinates are in millimetres. In the large SVG, use its drawing scale.
 const k=main?1:+el.dataset.mm291;
 boxDrag292={el,main,f,C:f.C,x:e.clientX,y:e.clientY,id:e.pointerId,kx:k/Math.hypot(m.a,m.b),ky:k/Math.hypot(m.c,m.d),a};
 try{el.setPointerCapture(e.pointerId);}catch(err){}
 e.preventDefault();e.stopImmediatePropagation();
}
document.addEventListener('pointerdown',boxDragStart292,true);
document.addEventListener('pointermove',e=>{
 const D=boxDrag292;if(!D||D.id!==e.pointerId)return;
 D.dx=Math.round((e.clientX-D.x)*D.kx);D.dy=Math.round((D.y-e.clientY)*D.ky);
 if(Math.abs(D.dx)+Math.abs(D.dy)<2&&!D.moved)return;D.moved=true;
 const {C,f}=D,Z=C.zone,shifted=layout288({...C.F,t1:Z.t1,t2:Z.t2,h1:Z.h1,h2:Z.h2,gridX291:(C.x0||0)+D.dx,gridY291:(C.y0||0)+D.dy},C.cuts);
 if(D.main){D.el.querySelector('[data-main-art292]').innerHTML=boxMainGraphic292(shifted,f.w,f.h,1/D.kx,1/D.ky);}
 else {const h=surfaceSvg291(shifted,f.n);D.el.innerHTML=h.slice(h.indexOf('>')+1,h.lastIndexOf('</svg>'));}
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener('pointerup',e=>{
 const D=boxDrag292;if(!D||D.id!==e.pointerId)return;boxDrag292=null;
 if(D.moved&&boxActive292(D.a.r,D.a.it)){boxWork292.face=D.f.id;boxSet292('move',null,{dx:D.dx,dy:D.dy});}
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener('pointercancel',e=>{if(boxDrag292?.id===e.pointerId){boxDrag292=null;render();}},true);
