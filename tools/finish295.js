/* Release v293 — true cut-piece outlines and dimensioning a niche from the tile grid. */
function tilePieces295(parts){
 const eps=1e-5,over=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)>eps;
 const adjacent=(a,b)=>((Math.abs(a.t2-b.t1)<eps||Math.abs(b.t2-a.t1)<eps)&&over(a.h1,a.h2,b.h1,b.h2))||((Math.abs(a.h2-b.h1)<eps||Math.abs(b.h2-a.h1)<eps)&&over(a.t1,a.t2,b.t1,b.t2));
 const left=(parts||[]).slice(),out=[];
 while(left.length){const group=[left.pop()];for(let i=0;i<group.length;i++)for(let j=left.length-1;j>=0;j--)if(adjacent(group[i],left[j]))group.push(left.splice(j,1)[0]);
  const b={t1:Math.min(...group.map(q=>q.t1)),t2:Math.max(...group.map(q=>q.t2)),h1:Math.min(...group.map(q=>q.h1)),h2:Math.max(...group.map(q=>q.h2))};
  // Opposite coincident edge intervals cancel; retain only the physical outline.
  const lines=new Map(),add=(axis,fixed,a,b,sign)=>{const k=axis+':'+fixed.toFixed(5);if(!lines.has(k))lines.set(k,{axis,fixed,e:[]});lines.get(k).e.push([a,b,sign]);};
  for(const q of group){add('x',q.t1,q.h1,q.h2,-1);add('x',q.t2,q.h1,q.h2,1);add('y',q.h1,q.t1,q.t2,-1);add('y',q.h2,q.t1,q.t2,1);}
  const edges=[];for(const {axis,fixed,e} of lines.values()){
   const p=[...new Set(e.flatMap(q=>[q[0],q[1]]))].sort((a,b)=>a-b);
   for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],m=(a+b)/2;if(b-a<eps||!e.reduce((n,q)=>n+(m>q[0]&&m<q[1]?q[2]:0),0))continue;
    edges.push(axis==='x'?[fixed,a,fixed,b]:[a,fixed,b,fixed]);}
  }
  out.push({parts:group,b,edges,rectangular:Math.abs(group.reduce((n,q)=>n+areaRect288(q),0)-areaRect288(b))<.01});
 }return out;
}
function pieceGraphic295(C,X,Y,opts={}){
 const col=tcolHex(C.F.col,'#e8e4de'),gr=gcolHex(C.F.gcol,'#b4b1ac'),stroke=opts.stroke||'.65';
 const rect=(q,fill)=>`<rect x="${X(q.t1)}" y="${Y(q.h2)}" width="${X(q.t2)-X(q.t1)}" height="${Y(q.h1)-Y(q.h2)}" fill="${fill}" stroke="none"/>`;
 const lines=p=>p.edges.map(([a,b,c,d])=>`M${X(a)} ${Y(b)}L${X(c)} ${Y(d)}`).join('');
 return (C.region||[C.zone]).map(q=>rect(q,gr)).join('')+C.cells.flatMap(c=>(c.pieces295||tilePieces295(c.parts)).map(p=>{
  const q=p.b,w=q.t2-q.t1,h=q.h2-q.h1,txt=`${Math.round(w)} × ${Math.round(h)}`,lx=X(q.t2)-X(q.t1),ly=Y(q.h1)-Y(q.h2),cut=!c.whole;
  const label=p.rectangular?txt:txt+' · фигурная';
  return `<g><title>${label} мм${cut?' · подрезка':''}</title>${p.parts.map(v=>rect(v,col)).join('')}<path d="${lines(p)}" fill="none" stroke="${cut?'#a56e43':'#999'}" stroke-width="${stroke}" vector-effect="non-scaling-stroke"/>${opts.dims&&cut&&p.rectangular&&lx>38&&ly>14?`<text x="${(X(q.t1)+X(q.t2))/2}" y="${(Y(q.h1)+Y(q.h2))/2+2}" text-anchor="middle" font-size="${opts.font||7}" fill="#513b2b" pointer-events="none">${txt}</text>`:''}</g>`;
 })).join('');
}
function splitFacade295(C,xs){
 const originalArea=C.cells.reduce((n,c)=>n+(c.parts||[]).reduce((a,q)=>a+areaRect288(q),0),0);
 const half=Math.max(0,+C.F.gap||0)/2,stripCuts=xs.map(x=>rect288(x-half,C.zone.h1,x+half,C.zone.h2));
 for(const c of C.cells){
  // Separate by the two actual cuts, even for an intentional zero-width seam.
  const limits=[C.zone.t1,...xs,C.zone.t2],pieces=[];
  for(let i=1;i<limits.length;i++){
   const l=limits[i-1]+(i>1?half:0),r=limits[i]-(i<limits.length-1?half:0);
   const p=(c.parts||[]).map(q=>intersect288(q,rect288(l,C.zone.h1,r,C.zone.h2))).filter(q=>areaRect288(q)>.01);
   pieces.push(...tilePieces295(p));
  }
  c.pieces295=pieces;c.parts=pieces.flatMap(p=>p.parts);
  if(pieces.length!==1||Math.abs(c.parts.reduce((n,q)=>n+areaRect288(q),0)-areaRect288(c))>.01)c.whole=false;
  c.skip=!pieces.length;
 }
 C.full=C.cells.filter(c=>!c.skip&&c.whole).length;C.cut=C.cells.filter(c=>!c.skip&&!c.whole).length;C.need=C.full+C.cut;C.withRes=Math.ceil(C.need*(1+C.F.reserve/100));C.boxes=C.F.perBox>0?Math.ceil(C.withRes/C.F.perBox):0;
 const afterArea=C.cells.reduce((n,c)=>n+(c.parts||[]).reduce((a,q)=>a+areaRect288(q),0),0);C.groutKg+=Math.max(0,originalArea-afterArea)*C.F.thick*1.6/1e6;
 C.splitXs295=xs;C.splitStrips295=stripCuts;
 return C;
}
const layoutBefore295=boxLayout288;
boxLayout288=function(r,it){
 const F=layoutBefore295(r,it),G=boxGeometry288(it);
 for(const f of F)if(f.C){
  if(f.id==='front'&&it.gkn&&it.finish288?.splitFacade295)splitFacade295(f.C,[G.x,G.x+G.nw]);
  for(const c of f.C.cells)if(!c.pieces295)c.pieces295=tilePieces295(c.parts);
  f.C.pieceCount295=f.C.cells.reduce((n,c)=>n+c.pieces295.length,0);
 }return F;
};
surfaceSvg291=function(C,label,attrs='',showDims=true){
 if(!C)return '<p class="note">На поверхности нет плитки.</p>';
 const Z=C.zone,w=Z.t2-Z.t1,h=Z.h2-Z.h1;if(w<=0||h<=0)return '';
 const size=Math.min(300/w,235/h),W=w*size,H=h*size;
 return `<svg viewBox="-1 -1 ${W+2} ${H+2}" style="display:block;width:100%;height:auto;max-height:240px;touch-action:${attrs?'none':'auto'};cursor:${attrs?'grab':'default'}" aria-label="${esc(label)}" ${attrs} data-mm291="${1/size}">${pieceGraphic295(C,x=>(x-Z.t1)*size,y=>(Z.h2-y)*size,{dims:showDims})}</svg>`;
};
boxMainGraphic292=function(C,w,h,sx,sy){return pieceGraphic295(C,x=>x,y=>h-y,{dims:false,stroke:'1'});};
boxElevation288=function(r,it,face,t1,t2,b,top,X,Y,opt={}){
 const F=boxLayout288(r,it),G=boxGeometry288(it),px=a=>X(t1+a/G.w*(t2-t1)),py=a=>Y(b+a/G.h*(top-b));
 const draw=(id,dx=0,dy=0)=>{const C=F.find(f=>f.id===id)?.C;return C?pieceGraphic295(C,a=>px(dx+a),a=>py(dy+a),{print:!!opt.print,dims:opt.dims!==false,showWholeDims:!!opt.print}):'';};
 if(face!=='front')return draw(face);
 return (it.gkn?draw('nback',G.x,G.nb):'')+draw('front')+shelfSet293(it).valid.map(s=>{
  const y=G.nb+s.y,x=G.x;return `<rect x="${px(x)}" y="${py(y+s.thick)}" width="${px(x+G.nw)-px(x)}" height="${py(y)-py(y+s.thick)}" fill="${shelfColor293(s)}" stroke="#777" stroke-width=".65"/>`+draw('shelf293_'+s.id+'_front',x,y);
 }).join('');
};
const meshBefore295=boxMesh288;
boxMesh288=function(g,r,it){
 meshBefore295(...arguments);const source=r.__src||r,original=source.items?.find(q=>q.id===it.id)||it,front=boxLayout288(source,original).find(f=>f.id==='front');
 if(!front?.C?.splitStrips295)return;const pos=[];
 for(const a of front.C.region)for(const cut of front.C.splitStrips295){const q=intersect288(a,cut);if(areaRect288(q)<.01)continue;for(const [x,y] of [[q.t1,q.h1],[q.t2,q.h1],[q.t2,q.h2],[q.t1,q.h1],[q.t2,q.h2],[q.t1,q.h2]]){const P=front.P(x,y);P[2]+=.15;pos.push(...P);}}
 if(!pos.length)return;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
 g.add(v3Mesh(geo,new THREE.MeshStandardMaterial({color:new THREE.Color(gcolHex(front.C.F.gcol,'#b4b1ac')),side:THREE.DoubleSide}),false));
};
const geomBefore295=boxGeometry288;
boxGeometry288=function(it){const G=geomBefore295(it);if(Number.isFinite(it.gknx295))G.x=clamp(it.gknx295,18,Math.max(18,G.w-G.nw-18));return G;};
function nicheEdges295(it,front,kind='edge'){
 if(!front?.C)return [];
 const C=front.C,h=C.zh,H=h+C.F.gap,y0=C.y0||0,vals=[];
 if(!(H>0))return vals;
 for(let i=Math.floor((0-y0)/H)-1;i<=Math.ceil((front.h-y0)/H)+1&&vals.length<5000;i++){
  const y=y0+i*H;for(const x of kind==='joint'?[y+h+C.F.gap/2]:[y,y+h])if(x>=18&&x<=front.h-18)vals.push(x);
 }return [...new Set(vals)].sort((a,b)=>a-b);
}
function nicheEdgesX295(front,kind='edge'){
 const C=front?.C;if(!C||C.F.shift!==0)return [];const w=C.zw,W=w+C.F.gap,x0=C.x0||0,vals=[];if(!(W>0))return vals;
 for(let i=Math.floor(-x0/W)-1;i<=Math.ceil((front.w-x0)/W)+1&&vals.length<5000;i++){const x=x0+i*W;for(const p of kind==='joint'?[x+w+C.F.gap/2]:[x,x+w])if(p>=18&&p<=front.w-18)vals.push(p);}
 return [...new Set(vals)].sort((a,b)=>a-b);
}
function nicheChange295(it,low,high,x1,x2){
 const G=boxGeometry288(it);
 if(![low,high,x1,x2].every(Number.isFinite)||low<18||high>G.h-18||high-low<100||x1<18||x2>G.w-18||x2-x1<100)return false;
 const temp={...it,gkn:true,gknb:low,gknh:high-low,gknw:x2-x1,gknx295:x1,gkShelves293:(it.gkShelves293||[]).map(s=>({...s,y:s.y+G.nb-low}))};
 if(shelfSet293(temp).invalid.length>shelfSet293(it).invalid.length)return false;
 Object.assign(it,temp);return true;
}
function snapNiche295(r,it,which='both',kind='edge'){
 const G=boxGeometry288(it),f=boxLayout288(r,it).find(q=>q.id==='front'),ys=nicheEdges295(it,f,kind);if(!ys.length)return false;
 const lo=which==='top'?[G.nb]:ys,hi=which==='bottom'?[G.nb+G.nh]:ys;
 const rank=(a,b)=>(a-G.nb)**2+(b-G.nb-G.nh)**2;
 let best=null,score=Infinity;
 for(const a of lo)for(const b of hi)if(b-a>=100&&rank(a,b)<score){
  const copy={...it};if(nicheChange295(copy,a,b,G.x,G.x+G.nw)){best=copy;score=rank(a,b);}
 }if(!best)return false;Object.assign(it,best);return true;
}
function gridNicheDrawing295(r,it){
 const G=boxGeometry288(it),f=boxLayout288(r,it).find(q=>q.id==='front'),C=f?.C,s=Math.min(410/G.w,580/G.h),w=G.w*s,h=G.h*s,px=x=>45+x*s,py=y=>22+(G.h-y)*s;
 const rect=(x,y,W,H,fill)=>`<rect x="${px(x)}" y="${py(y+H)}" width="${W*s}" height="${H*s}" fill="${fill}" stroke="#777" stroke-width="1"/>`;
 const edges=nicheEdges295(it,f,boxWork292?.nicheSnapKind295||'edge');
 const verticals=nicheEdgesX295(f,boxWork292?.nicheSnapKind295||'edge');
 const guidesX=verticals.map(x=>`<line x1="${px(x)}" y1="${py(0)}" x2="${px(x)}" y2="${py(G.h)}" stroke="#15909c" stroke-width=".7" stroke-dasharray="3 2" opacity=".8"/>`).join('');
 const guides=edges.map(y=>`<line x1="${px(0)}" y1="${py(y)}" x2="${px(G.w)}" y2="${py(y)}" stroke="#15909c" stroke-width=".7" stroke-dasharray="3 2" opacity=".8"/>`).join('');
 const handle=(id,x1,y1,x2,y2)=>`<line data-niche-edge295="${id}" x1="${px(x1)}" y1="${py(y1)}" x2="${px(x2)}" y2="${py(y2)}" stroke="#147c90" stroke-width="8" stroke-opacity=".65" style="cursor:${['top','bottom'].includes(id)?'ns-resize':'ew-resize'};touch-action:none"><title>Перетащите границу ниши</title></line>`;
 return `<svg data-niche-draw295 data-scale295="${s}" viewBox="0 0 ${w+100} ${h+55}" style="height:100%;width:100%;display:block;touch-action:none" aria-label="Ниша и направляющие плиточной сетки">${rect(0,0,G.w,G.h,'#ddd8ce')}${it.gkn?rect(G.x,G.nb,G.nw,G.nh,'#f8f6f1'):''}${guides}${guidesX}${shelfSet293(it).valid.map((q,i)=>rect(G.x,G.nb+q.y,G.nw,q.thick,shelfColor293(q))).join('')}${it.gkn?handle('bottom',G.x,G.nb,G.x+G.nw,G.nb)+handle('top',G.x,G.nb+G.nh,G.x+G.nw,G.nb+G.nh)+handle('left',G.x,G.nb,G.x,G.nb+G.nh)+handle('right',G.x+G.nw,G.nb,G.x+G.nw,G.nb+G.nh):''}<text x="${px(G.w/2)}" y="13" text-anchor="middle" fill="currentColor" font-size="10">${mm(G.w)} мм</text><text x="20" y="${py(G.h/2)}" transform="rotate(-90 20 ${py(G.h/2)})" text-anchor="middle" fill="currentColor" font-size="10">${mm(G.h)} мм</text>${it.gkn?`<text x="${px(G.x+G.nw/2)}" y="${py(G.nb+G.nh)+15}" font-size="10" text-anchor="middle" fill="#444">${mm(G.nw)} × ${mm(G.nh)} мм</text><text x="${px(G.x+G.nw/2)}" y="${py(G.nb)-8}" font-size="9" text-anchor="middle" fill="#444">Низ ${mm(G.nb)} мм</text>`:''}</svg>`;
}
const oldNicheView295=boxWorkView292;
boxWorkView292=function(){
 oldNicheView295();const a=boxWorkTarget292(),root=document.getElementById('boxWork292');if(!a||!root)return;
 if(boxWork292.tab293==='niche'){
  root.querySelector('.box-canvas292').innerHTML=gridNicheDrawing295(a.r,a.it);
  root.querySelector('footer').textContent='Перетащите границы ниши. Голубые пунктиры — кромки существующей плиточной сетки.';
 }else{const f=boxFace292(a.r,a.it,boxWork292.face);if(f?.C&&f.C.pieceCount295!=null)root.querySelector('footer').insertAdjacentHTML('beforeend',`<span>Деталей раскроя: <b>${f.C.pieceCount295}</b></span>`);}
};
const oldUI295=boxUI288;
boxUI288=function(r,it){
 let h=oldUI295(r,it);
 if(!it.gkn)return h;
 const active=boxActive292(r,it),G=boxGeometry288(it),front=boxLayout288(r,it).find(f=>f.id==='front');
 const check=`<label class="row"><input type="checkbox" data-split-facade295 ${it.finish288?.splitFacade295?'checked':''} ${S.ro||!layerEditable195(r,it)?'disabled':''}> Вертикальные швы по краям ниши (отдельные боковые полосы)</label><p class="note">Без галочки рисуются только реальные кромки цельной детали. ${front?.C?'Деталей фасада: '+front.C.pieceCount295+'; плиток-заготовок: '+front.C.need+'.':''}</p>`;
 const a=h.indexOf('<section class="finish288" data-box292='),b=h.indexOf('</section>',a);if(a<0||b<a)return h;
 let p=check;
 if(active&&boxWork292.tab293==='niche'){
  p+=`<label class="field"><span>Отступ ниши слева, мм</span><input type="number" step="1" value="${G.x}" data-niche-x295></label><h3>Подгонка ниши под плитку</h3><label class="row"><input type="checkbox" data-niche-snap295 ${boxWork292.nicheSnap295!==false?'checked':''}> Притягивать границы к кромкам плитки</label><label class="field"><span>Привязка</span><select data-niche-kind295><option value="edge" ${boxWork292.nicheSnapKind295!=='joint'?'selected':''}>Кромка плитки</option><option value="joint" ${boxWork292.nicheSnapKind295==='joint'?'selected':''}>Середина шва</option></select></label><div class="btnrow"><button class="btn" data-niche-fit295="bottom">Подогнать низ</button><button class="btn" data-niche-fit295="top">Подогнать верх</button><button class="btn pri" data-niche-fit295="both">Подогнать оба края</button></div><p class="note">Раскладка фасада остаётся на месте. Полки сохраняют высоту от пола; размер короба не меняется.</p>`;
 }
 const head=h.indexOf('</h3>',a)+5;return h.slice(0,head)+p+h.slice(head);
};
function commitGridNiche295(a,d){
 markHistory();for(const k of ['gkn','gknw','gknh','gknb','gknd','gknx295','gkShelves293'])if(Object.hasOwn(d,k))a.it[k]=d[k];refreshFinish291();
}
document.addEventListener('change',e=>{
 const t=e.target,d=t.dataset;
 if('splitFacade295'in d){const r=room(),it=r?.items.find(i=>i.id===t.closest('[data-box292]')?.dataset.box292);if(!it||S.ro||!layerEditable195(r,it))return;markHistory();it.finish288={...(it.finish288||{}),splitFacade295:t.checked};refreshFinish291();return;}
 const a=boxWorkTarget292();if(!a)return;
 if('nicheSnap295'in d){boxWork292.nicheSnap295=t.checked;return;}
 if('nicheKind295'in d){boxWork292.nicheSnapKind295=t.value;render();renderSheet();return;}
 if('nicheX295'in d){const G=boxGeometry288(a.it),x=+t.value,copy={...a.it};if(nicheChange295(copy,G.nb,G.nb+G.nh,x,x+G.nw))commitGridNiche295(a,copy);else {hint('Ниша должна помещаться внутри короба',1800);renderSheet();}}
});
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-niche-fit295]'),a=boxWorkTarget292();if(!t||!a)return;const d={...a.it};
 if(snapNiche295(a.r,d,t.dataset.nicheFit295,boxWork292.nicheSnapKind295||'edge'))commitGridNiche295(a,d);else hint('Нет подходящей кромки плитки с учётом размеров ниши и полок',3000);
});
let nicheDrag295=null;
document.addEventListener('pointerdown',e=>{
 const edge=e.target.closest?.('[data-niche-edge295]'),a=boxWorkTarget292();if(!edge||!a||e.button!==0)return;
 const svg=edge.ownerSVGElement,M=svg.getScreenCTM();if(!M)return;
 const s=+svg.dataset.scale295; if(!(s>0))return;
 nicheDrag295={a,svg,G:boxGeometry288(a.it),edge:edge.dataset.nicheEdge295,id:e.pointerId,x:e.clientX,y:e.clientY,kx:1/(s*Math.hypot(M.a,M.b)),ky:1/(s*Math.hypot(M.c,M.d)),front:boxLayout288(a.r,a.it).find(f=>f.id==='front')};
 try{svg.setPointerCapture(e.pointerId);}catch(err){}e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener('pointermove',e=>{
 const D=nicheDrag295;if(!D||D.id!==e.pointerId)return;const G=D.G,dx=(e.clientX-D.x)*D.kx,dy=(D.y-e.clientY)*D.ky;
 if(Math.abs(dx)+Math.abs(dy)<2&&!D.draft)return;
 let low=G.nb,high=G.nb+G.nh,l=G.x,r=G.x+G.nw;
 const snap=y=>{if(boxWork292.nicheSnap295===false)return Math.round(y);const ys=nicheEdges295(D.a.it,D.front,boxWork292.nicheSnapKind295||'edge');return ys.sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0]??Math.round(y);};
 if(D.edge==='bottom')low=snap(low+dy);if(D.edge==='top')high=snap(high+dy);
 const snapX=x=>{if(boxWork292.nicheSnap295===false)return Math.round(x);const xs=nicheEdgesX295(D.front,boxWork292.nicheSnapKind295||'edge');return xs.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0]??Math.round(x);};
 if(D.edge==='left')l=snapX(l+dx);if(D.edge==='right')r=snapX(r+dx);
 const d={...D.a.it};if(nicheChange295(d,low,high,l,r)){D.draft=d;const html=gridNicheDrawing295(D.a.r,d);D.svg.innerHTML=html.slice(html.indexOf('>')+1,html.lastIndexOf('</svg>'));}
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener('pointerup',e=>{const D=nicheDrag295;if(!D||D.id!==e.pointerId)return;nicheDrag295=null;if(D.draft)commitGridNiche295(D.a,D.draft);e.preventDefault();e.stopImmediatePropagation();},true);
document.addEventListener('pointercancel',e=>{if(nicheDrag295?.id===e.pointerId){nicheDrag295=null;render();}},true);
const reportBefore295=boxReport288;
boxReport288=function(r,stamp){
 const counts=(r.items||[]).filter(it=>it.type==='gkbox').flatMap(it=>boxLayout288(r,it).filter(f=>f.C).map(f=>f.C.pieceCount295));
 return reportBefore295(r,stamp).map((page,i)=>page.replace('</section>',`<p>Деталей раскроя: ${counts[i]??'—'}. Количество плиток — заготовки, а не число отдельных деталей.</p></section>`));
};
