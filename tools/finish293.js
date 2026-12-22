/* v293 — niche construction and shelf cladding in the box editor. */
function shelfValid293(G,s){
 return !!s&&typeof s.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(s.id)&&['gkl','glass','wood'].includes(s.material)&&[s.y,s.thick,s.depth].every(Number.isFinite)&&s.y>=1&&s.thick>=4&&s.thick<=200&&s.depth>=10&&s.depth<=G.nd&&s.y+s.thick<=G.nh-1;
}
function shelfSet293(it){
 const G=boxGeometry288(it),valid=[],invalid=[];
 if(!it.gkn)return {valid,invalid};
 for(const s of Array.isArray(it.gkShelves293)?it.gkShelves293:[]){
  if(!shelfValid293(G,s)||valid.some(q=>q.id===s.id||s.y<q.y+q.thick+1&&q.y<s.y+s.thick+1)){invalid.push(s);continue;}
  valid.push(s);
 }
 valid.sort((a,b)=>a.y-b.y);return {valid,invalid};
}
const boxFacesBefore293=boxFaces288;
boxFaces288=function(r,it){
 const G=boxGeometry288(it),F=boxFacesBefore293(r,it),shelves=shelfSet293(it).valid;
 if(!shelves.length)return F;
 const l=-G.w/2+G.x,z=G.d/2-G.nd;
 for(const f of F){
  for(const s of shelves){
   if(f.id==='nback')f.cuts.push(rect288(0,s.y,G.nw,s.y+s.thick));
   if(f.id==='nleft')f.cuts.push(rect288(0,s.y,s.depth,s.y+s.thick));
   if(f.id==='nright')f.cuts.push(rect288(G.nd-s.depth,s.y,G.nd,s.y+s.thick));
  }
 }
 for(const [i,s] of shelves.entries())if(s.material==='gkl'){
  const y=G.nb+s.y,name='Полка '+(i+1),f=(suffix,n,w,h,P)=>({id:'shelf293_'+s.id+'_'+suffix,n:name+' · '+n,w,h,P,cuts:[]});
  F.push(f('top','верх',G.nw,s.depth,(a,b)=>[l+a,y+s.thick+.35,z+s.depth-b]),f('bottom','низ',G.nw,s.depth,(a,b)=>[l+a,y-.35,z+b]),f('front','торец',G.nw,s.thick,(a,b)=>[l+a,y+b,z+s.depth+.35]));
 }
 return F;
};
function shelfColor293(s){return s.material==='wood'?'#b28b62':s.material==='glass'?'#b2d8de':'#d7d2c8';}
function boxShelves3D293(g,it,mat){
 const G=boxGeometry288(it),l=-G.w/2+G.x,z=G.d/2-G.nd;
 for(const s of shelfSet293(it).valid)v3B(g,l,l+G.nw,G.nb+s.y,G.nb+s.y+s.thick,z,z+s.depth,s.material==='wood'?'oak':s.material==='glass'?new THREE.MeshStandardMaterial({color:0xb8e0e5,transparent:true,opacity:.48,roughness:.2}):mat);
}
const boxElevationBefore293=boxElevation288;
boxElevation288=function(r,it,face,t1,t2,b,top,X,Y){
 const out=boxElevationBefore293(...arguments);if(face!=='front'||!it.gkn)return out;
 const G=boxGeometry288(it),faces=boxLayout288(r,it),px=x=>X(t1+x/G.w*(t2-t1)),py=y=>Y(b+y/G.h*(top-b));
 return out+shelfSet293(it).valid.map(s=>{
  const y=G.nb+s.y,x=G.x,C=faces.find(f=>f.id==='shelf293_'+s.id+'_front')?.C;
  return `<rect x="${px(x)}" y="${py(y+s.thick)}" width="${px(x+G.nw)-px(x)}" height="${py(y)-py(y+s.thick)}" fill="${shelfColor293(s)}" stroke="#777" stroke-width=".65"/>`+(C?C.cells.flatMap(c=>c.parts.map(q=>`<rect x="${px(x+q.t1)}" y="${py(y+q.h2)}" width="${px(x+q.t2)-px(x+q.t1)}" height="${py(y+q.h1)-py(y+q.h2)}" fill="${tcolHex(C.F.col,'#e8e4de')}" stroke="${gcolHex(C.F.gcol,'#999')}" stroke-width=".65"/>`)).join(''):'');
 }).join('');
};
function nicheApply293(it,key,value){
 const G=boxGeometry288(it);
 if(key==='gkn'){it.gkn=!!value;return true;}
 if(!['gknw','gknh','gknb','gknd'].includes(key)||String(value).trim()===''||!Number.isFinite(+value))return false;
 const n=Math.round(+value),temp={...it,[key]:n};
 const H=boxGeometry288(temp),actual={gknw:H.nw,gknh:H.nh,gknb:H.nb,gknd:H.nd};
 if(n!==actual[key]||H.nw>G.w-36||H.nh>G.h-36||H.nd>G.d-18||H.nw<100||H.nh<100||H.nd<50||H.nb+H.nh>H.h)return false;
 if(shelfSet293(temp).invalid.length>shelfSet293(it).invalid.length)return false;
 it[key]=n;return true;
}
function shelfChange293(it,action,id,key,val){
 const G=boxGeometry288(it),old=Array.isArray(it.gkShelves293)?it.gkShelves293:[],next=old.map(s=>({...s}));
 if(!it.gkn)return false;
 if(action==='add'){
  if(next.length>=20)return false;
  const valid=shelfSet293(it).valid,ends=[{y:0,thick:0},...valid,{y:G.nh,thick:0}],gaps=[];
  for(let i=1;i<ends.length;i++){const a=ends[i-1].y+ends[i-1].thick,b=ends[i].y;gaps.push({a,b});}
  const gap=gaps.sort((a,b)=>(b.b-b.a)-(a.b-a.a))[0];if(!gap||gap.b-gap.a<42)return false;
  next.push({id,material:'gkl',y:Math.round((gap.a+gap.b-36)/2),thick:36,depth:G.nd});
 }else if(action==='remove'){
  const i=next.findIndex(s=>s.id===id);if(i<0)return false;next.splice(i,1);
 }else if(action==='field'){
  const s=next.find(q=>q.id===id);if(!s)return false;
  if(key==='material'){if(!['gkl','wood','glass'].includes(val))return false;s.material=val;}
  else if(['y','thick','depth'].includes(key)&&String(val).trim()!==''&&Number.isFinite(+val))s[key]=Math.round(+val);
  else return false;
  if(!shelfValid293(G,s)||next.some(q=>q!==s&&shelfValid293(G,q)&&s.y<q.y+q.thick+1&&q.y<s.y+s.thick+1))return false;
 }else return false;
 it.gkShelves293=next;return true;
}
function nicheFields293(it){
 const G=boxGeometry288(it),num=(k,label,v)=>`<label class="field"><span>${label}</span><input type="number" step="1" value="${v}" data-niche-field293="${k}"></label>`;
 const rows=(Array.isArray(it.gkShelves293)?it.gkShelves293:[]).slice().sort((a,b)=>a.y-b.y);
 return `<label class="row"><input type="checkbox" data-niche-field293="gkn" ${it.gkn?'checked':''}> Ниша в коробе</label>${it.gkn?`<div class="row">${num('gknw','Ширина ниши, мм',G.nw)}${num('gknh','Высота ниши, мм',G.nh)}</div><div class="row">${num('gknd','Глубина, мм',G.nd)}${num('gknb','Низ ниши от низа короба, мм',G.nb)}</div><h3>Полки (${rows.length})</h3><button class="btn pri wide" data-shelf-add293>+ Добавить полку</button>${shelfSet293(it).invalid.length?'<p class="note">Некоторые полки не помещаются. Исправьте размеры или положение; до этого они не отображаются и не считаются.</p>':''}${rows.map((s,i)=>`<div style="border-top:1px solid var(--rule);padding:8px 0" data-shelf293="${esc(s.id)}"><b>Полка ${i+1}</b><label class="field"><span>Материал</span><select data-shelf-field293="material">${[['gkl','ГКЛ под облицовку'],['glass','Стекло'],['wood','Дерево']].map(([v,n])=>`<option value="${v}" ${v===s.material?'selected':''}>${n}</option>`).join('')}</select></label><div class="row">${[['y','Низ от дна ниши, мм'],['thick','Толщина, мм'],['depth','Глубина, мм']].map(([k,n])=>`<label class="field"><span>${n}</span><input type="number" step="1" data-shelf-field293="${k}" value="${s[k]}"></label>`).join('')}</div><p class="note">Ширина по нише: ${mm(G.nw)} мм. Высота от пола: ${mm((+it.mount||0)+G.nb+s.y)} мм.</p><button class="btn dgr" data-shelf-remove293>Удалить полку</button></div>`).join('')}`:'<p class="note">Включите нишу, чтобы добавить полки.</p>'}`;
}
function nicheTabs293(on){return `<div class="btnrow"><button class="btn ${!on?'pri':''}" data-niche-tab293="tile">Раскладка плитки</button><button class="btn ${on?'pri':''}" data-niche-tab293="niche">Ниша и полки</button></div>`;}
const uiBefore293=boxUI288;
boxUI288=function(r,it){
 let h=uiBefore293(r,it);if(!boxActive292(r,it))return h;
 const on=boxWork292.tab293==='niche',head='<h3>Редактор раскладки плитки</h3>';
 if(!on)return h.replace(head,head+nicheTabs293(false));
 const a=h.indexOf(head),b=h.indexOf('</section>',a);
 return a>=0&&b>a?h.slice(0,a)+head+nicheTabs293(true)+nicheFields293(it)+'<button class="btn" data-box-close292>Готово</button>'+h.slice(b):h;
};
function nicheDrawing293(it){
 const G=boxGeometry288(it),shelves=shelfSet293(it).valid,s=Math.min(410/G.w,580/G.h),w=G.w*s,h=G.h*s,px=x=>x*s+45,py=y=>(G.h-y)*s+22;
 const rect=(x,y,W,H,fill)=>`<rect x="${px(x)}" y="${py(y+H)}" width="${W*s}" height="${H*s}" fill="${fill}" stroke="#777" stroke-width="1"/>`;
 return `<svg viewBox="0 0 ${w+100} ${h+55}" style="height:100%;width:100%;display:block" aria-label="Конструкция ниши и полок">${rect(0,0,G.w,G.h,'#ddd8ce')}${it.gkn?rect(G.x,G.nb,G.nw,G.nh,'#f8f6f1'):''}${shelves.map((q,i)=>rect(G.x,G.nb+q.y,G.nw,q.thick,shelfColor293(q))+`<text x="${px(G.x+G.nw)+5}" y="${py(G.nb+q.y+q.thick/2)}" font-size="9" fill="currentColor">П${i+1} · ${mm(q.y)} мм</text>`).join('')}<text x="${px(G.w/2)}" y="13" text-anchor="middle" fill="currentColor" font-size="10">${mm(G.w)} мм</text><text x="20" y="${py(G.h/2)}" transform="rotate(-90 20 ${py(G.h/2)})" text-anchor="middle" fill="currentColor" font-size="10">${mm(G.h)} мм</text>${it.gkn?`<text x="${px(G.w/2)}" y="${py(G.nb+G.nh)+12}" font-size="9" text-anchor="middle" fill="#444">Ниша ${mm(G.nw)} × ${mm(G.nh)} мм</text>`:''}</svg>`;
}
const viewBefore293=boxWorkView292;
boxWorkView292=function(){
 viewBefore293();const a=boxWorkTarget292(),root=document.getElementById('boxWork292');if(!a||!root)return;
 const on=boxWork292.tab293==='niche',nav=root.querySelector('nav');nav?.insertAdjacentHTML('afterbegin',nicheTabs293(on));
 if(on){root.querySelector('header b').textContent='Конструкция ниши и полок';const c=root.querySelector('.box-canvas292');c.innerHTML=nicheDrawing293(a.it);root.querySelector('footer').textContent='Изменяйте размеры в правой панели. Полки ГКЛ входят в расчёт облицовки.';}
};
function commitNiche293(a,fn){
 const draft={...a.it,gkShelves293:(a.it.gkShelves293||[]).map(s=>({...s}))};
 if(!fn(draft)){hint('Размер или положение недопустимы: проверьте границы ниши и пересечения полок',3500);renderSheet();return;}
 markHistory();for(const k of ['gkn','gknw','gknh','gknb','gknd','gkShelves293'])if(Object.hasOwn(draft,k))a.it[k]=draft[k];
 refreshFinish291();
}
document.addEventListener('click',e=>{
 const a=boxWorkTarget292();if(!a)return;
 const b=e.target.closest('[data-niche-tab293]');if(b){boxWork292.tab293=b.dataset.nicheTab293;boxWork292.mode='isolated';render();renderSheet();return;}
 if(e.target.closest('[data-shelf-add293]'))commitNiche293(a,d=>shelfChange293(d,'add',uid()));
 if(e.target.closest('[data-shelf-remove293]')){const id=e.target.closest('[data-shelf293]')?.dataset.shelf293;commitNiche293(a,d=>shelfChange293(d,'remove',id));}
});
document.addEventListener('change',e=>{
 const a=boxWorkTarget292();if(!a)return;const t=e.target,d=t.dataset;
 if(d.nicheField293)commitNiche293(a,it=>nicheApply293(it,d.nicheField293,d.nicheField293==='gkn'?t.checked:t.value));
 if(d.shelfField293){const id=t.closest('[data-shelf293]')?.dataset.shelf293;commitNiche293(a,it=>shelfChange293(it,'field',id,d.shelfField293,t.value));}
});
const largeBefore293=boxLarge292;
boxLarge292=function(r,it,f){
 const h=largeBefore293(r,it,f);if(f.id!=='front'||!f.C||!it.gkn)return h;
 const G=boxGeometry288(it),s=Math.min(300/f.w,235/f.h),faces=boxLayout288(r,it);
 const extra=shelfSet293(it).valid.map(q=>{
  const y=G.nb+q.y,x=G.x,C=faces.find(a=>a.id==='shelf293_'+q.id+'_front')?.C;
  return `<rect x="${x*s}" y="${(G.h-y-q.thick)*s}" width="${G.nw*s}" height="${q.thick*s}" fill="${shelfColor293(q)}" stroke="#777" stroke-width=".55"/>`+(C?C.cells.flatMap(c=>c.parts.map(v=>`<rect x="${(x+v.t1)*s}" y="${(G.h-y-v.h2)*s}" width="${(v.t2-v.t1)*s}" height="${(v.h2-v.h1)*s}" fill="${tcolHex(C.F.col,'#e8e4de')}" stroke="${gcolHex(C.F.gcol,'#999')}" stroke-width=".55"/>`)).join(''):'');
 }).join('');
 return h.replace('</svg>',extra+'</svg>');
};
