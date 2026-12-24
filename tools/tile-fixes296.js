/* FlatDesigner v296 targeted fixes. Loaded after the preserved v295 application. */
(()=>{
'use strict';
const say=m=>{try{hint(m,2600)}catch(e){}};
const baseSave=save;
save=function(){
  try{for(const r of S.project?.rooms||[])for(const z of r.tiles||[]){
    if(!z.wid&&r.wids?.[z.wall])z.wid=r.wids[z.wall];
  }}catch(e){}
  return baseSave.apply(this,arguments);
};
// Re-resolve every wall finish by stable wall ID before the legacy collinear-wall normalizer.
const baseTileNorm=tileNorm;
tileNorm=function(r){
  if(r?.wids)for(const z of r.tiles||[]){if(z.wid){const i=r.wids.indexOf(z.wid);if(i>=0)z.wall=i;}}
  return baseTileNorm.apply(this,arguments);
};
// Intercept duplicate before the old numeric-index-only handler can lose the wall identity.
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a="tdup"]');if(!b)return;
 const r=room(),z=tilesOf(r).find(x=>x.id===S.sel?.id);if(!r||!z||S.ro)return;
 e.preventDefault();e.stopImmediatePropagation();
 tileNorm(r);const W=wallRoom(r),k=W.__side[+z.wall||0],nk=(k+1)%W.__edges.length,nw=W.__edges[nk][0],L=segLen(W.points,nk);
 const cp=JSON.parse(JSON.stringify(z));cp.id=uid();cp.wall=nw;
 if(r.wids?.[nw])cp.wid=r.wids[nw];else delete cp.wid;
 cp.t1=clamp(+z.t1||0,0,L);cp.t2=clamp(+z.t2||0,0,L);
 if(Math.abs(cp.t2-cp.t1)<100){cp.t1=0;cp.t2=L;}
 tilesOf(r).push(cp);S.sel={kind:'tile',id:cp.id};S.wall=nw;S.elevWall=nw;
 save();render();renderSheet();say('Копия закреплена за стеной '+(W.wlab[nk]||nk+1));
},true);
// Floor tile quantities are already calculated by covCalc/covUnits and floorSheet.
// Make the floor tile's procurement line explicit in the floor report.
const floorSheetBase296=floorSheet;
floorSheet=function(p,r,stamp,pal){
 const html=floorSheetBase296.apply(this,arguments),C=covCalc(p,r),F=C.F,k=kindOf(F.kind)||{};
 if(!F.tileLike&&!k.tileLike)return html;
 return html.replace('<h3>Сколько заказывать</h3>','<p style="font-size:9pt;color:#245b46;margin:0 0 2mm"><b>Напольная плитка включена в расчёт закупки:</b> '+C.need+' шт по раскладке, '+C.withRes+' шт с запасом'+(C.boxes?', '+C.boxes+' упаковок':'')+'.</p><h3>Сколько заказывать</h3>');
};
// Bathtub cladding uses the same tile layout engine and is saved on the bath object.
function bathFaces(it){
 const st=it?.bathTile296;if(!st?.kind)return [];
 const mat=material288(st.kind);if(!mat)return [];
 const rim=70,h=Math.max(80,Math.min(+st.height||(+it.h||600)-150,(+it.h||600)-80));
 const w=Math.max(100,(+it.w||1700)-2*rim),d=Math.max(100,(+it.d||700)-2*rim),sel=st.faces||{front:true};
 return [{id:'front',name:'Длинная сторона',w,h,on:sel.front!==false},{id:'left',name:'Левый торец',w:d,h,on:!!sel.left},{id:'right',name:'Правый торец',w:d,h,on:!!sel.right}].filter(x=>x.on).map(f=>({...f,mat,C:layout288({...mat,t1:0,t2:f.w,h1:0,h2:f.h},[])}));
}
function bathCalc(it){const faces=bathFaces(it),sum=k=>faces.reduce((a,f)=>a+(f.C?.[k]||0),0);return{faces,area:faces.reduce((a,f)=>a+(f.C?.area||0),0),full:sum('full'),cut:sum('cut'),need:sum('need'),withRes:sum('withRes'),glue:sum('glueKg'),grout:sum('groutKg')};}
const itemUIBase296=itemUI;
itemUI=function(r){
 let html=itemUIBase296.apply(this,arguments);const it=r?.items?.[S.sel?.i];if(it?.type!=='bath')return html;
 const st=it.bathTile296||{},C=bathCalc(it),disabled=S.ro||!layerEditable195(r,it);
 const opts=options288(st.kind),checks=[['front','Длинная сторона'],['left','Левый торец'],['right','Правый торец']];
 const preview=C.faces.map(f=>'<div style="margin:8px 0"><b>'+esc(f.name)+'</b>'+surfaceSvg291(f.C,f.name)+'</div>').join('');
 return html+'<section class="finish288" data-bath-tile296="'+esc(it.id)+'"><h3>Облицовка ванны плиткой</h3><fieldset '+(disabled?'disabled':'')+' style="border:0;padding:0;margin:0"><label class="field"><span>Материал</span><select data-bath-kind296>'+opts+'</select></label><label class="field"><span>Высота облицовки, мм</span><input type="number" min="80" max="'+Math.max(80,(+it.h||600)-80)+'" value="'+(st.height||Math.max(80,(+it.h||600)-150))+'" data-bath-height296></label><div class="row">'+checks.map(([k,n])=>'<label class="row"><input type="checkbox" data-bath-face296="'+k+'" '+((st.faces?.[k]??(k==='front'))?'checked':'')+'> '+n+'</label>').join('')+'</div></fieldset><p class="note">Облицовываются выбранные вертикальные экраны. Бортик и внутренняя чаша не облицовываются.</p><p><b>'+m2(C.area)+' м² · '+C.full+' целых · '+C.cut+' подрезок · '+C.withRes+' шт с запасом</b></p>'+preview+'</section>';
};
function updateBath(el){
 const r=room(),it=r?.items?.[S.sel?.i],root=el.closest('[data-bath-tile296]');if(!it||it.type!=='bath'||!root||S.ro||!layerEditable195(r,it))return;
 const st={...(it.bathTile296||{}),faces:{front:true,left:false,right:false,...(it.bathTile296?.faces||{})}};
 const kind=root.querySelector('[data-bath-kind296]')?.value||'';if(kind)st.kind=kind;else delete st.kind;
 const h=root.querySelector('[data-bath-height296]')?.value;if(h!=null&&Number.isFinite(+h))st.height=+h;
 root.querySelectorAll('[data-bath-face296]').forEach(x=>st.faces[x.dataset.bathFace296]=x.checked);
 markHistory();it.bathTile296=st;save();render();renderSheet();if(V3.open)v3Rebuild();
}
document.addEventListener('change',e=>{if(e.target.matches('[data-bath-kind296],[data-bath-height296],[data-bath-face296]'))updateBath(e.target);});
// Apply a real tiled surface to the bath's exposed vertical apron faces in 3D.
const v3FurnBase296=v3Furn;
v3Furn=function(it,c,r){
 const g=v3FurnBase296.apply(this,arguments);if(it?.type!=='bath'||!it.bathTile296?.kind)return g;
 const F=tileCfg({...material288(it.bathTile296.kind),...it.bathTile296}),pat=v3TilePat(F.w,F.h,F.gap,0,tcolHex(F.col,'#e8e4de'),gcolHex(F.gcol,'#b5b0a8'),F.col==='marble',false);
 const w=Math.max(50,+it.w||c.w||1700),d=Math.max(50,+it.d||c.d||700),h=Math.max(80,Math.min(+it.bathTile296.height||(+it.h||600)-150,(+it.h||600)-80)),rim=70,y=150+h/2;
 const add=(width,height,pos,rot=0)=>{const geo=new THREE.PlaneGeometry(width,height),uv=geo.attributes.uv,pa=geo.attributes.position;for(let i=0;i<pa.count;i++)uv.setXY(i,(pa.getX(i)+width/2)/pat.W,(pa.getY(i)+height/2)/pat.H);uv.needsUpdate=true;const m=new THREE.Mesh(geo,pat.mat);m.position.set(...pos);m.rotation.y=rot;m.receiveShadow=true;g.add(m);};
 const f=it.bathTile296.faces||{front:true};if(f.front!==false)add(w-2*rim,h,[0,y,d/2+1]);if(f.left)add(d-2*rim,h,[-w/2-1,y,0],Math.PI/2);if(f.right)add(d-2*rim,h,[w/2+1,y,0],Math.PI/2);
 return g;
};
// Add vector browser-print option alongside the compressed raster PDF.
const showBase296=show;
show=function(blob){
 showBase296.apply(this,arguments);const modal=document.getElementById('pdf238');if(!modal||modal.querySelector('[data-vector-print296]'))return;
 const b=document.createElement('button');b.className='btn';b.dataset.vectorPrint296='1';b.textContent='Векторная печать / Сохранить как PDF';
 modal.querySelector('header')?.insertBefore(b,modal.querySelector('[data-pdf-open238]'));
 b.onclick=()=>{const w=window.open('','_blank');if(!w){say('Разрешите всплывающее окно для векторной печати');return;}
 const css=[...document.querySelectorAll('style')].map(x=>x.outerHTML).join(''),source=document.getElementById('print').outerHTML;
 w.document.open();w.document.write('<!doctype html><html class="pv-on" lang="ru"><head><meta charset="utf-8">'+css+'<style>@page{size:auto;margin:8mm}html,body{height:auto!important;overflow:visible!important;background:#fff!important}#print{overflow:visible!important;transform:none!important}.sheetpg{break-after:page;page-break-after:always;box-shadow:none!important;outline:none!important}.sheetpg:last-child{break-after:auto;page-break-after:auto}svg{max-width:100%}</style></head><body class="pv-on">'+source+'</body></html>');w.document.close();w.addEventListener('load',()=>setTimeout(()=>w.print(),700),{once:true});};
};
const buildPrintBase296=buildPrint;
buildPrint=async function(){
 const result=await buildPrintBase296.apply(this,arguments),p=exportProject211(S.project),rows=[];
 for(const r of p.rooms||[])for(const it of r.items||[])if(it.type==='bath'&&it.bathTile296?.kind){
  const C=bathCalc(it),F=tileCfg({...material288(it.bathTile296.kind),...it.bathTile296});
  for(const face of C.faces)rows.push('<section class="sheetpg"><h1>Облицовка ванны плиткой — '+esc(r.name)+'</h1><h3>'+esc(it.label||'Ванна')+' · '+esc(face.name)+'</h3>'+surfaceSvg291(face.C,face.name)+'<table class="t"><tr><th>Материал</th><th>Формат, мм</th><th>Шов, мм</th><th>Площадь, м²</th><th>Целых</th><th>Подрезка</th><th>К закупке</th></tr><tr><td>'+esc(F.name)+'</td><td>'+F.w+'×'+F.h+'</td><td>'+F.gap+'</td><td>'+m2(face.C.area)+'</td><td>'+face.C.full+'</td><td>'+face.C.cut+'</td><td>'+face.C.withRes+'</td></tr></table></section>');
 }
 if(rows.length)document.getElementById('print')?.insertAdjacentHTML('beforeend',rows.join(''));
 return result;
};
window.__tileFixes296={bathFaces,bathCalc,version:'296'};
})();
