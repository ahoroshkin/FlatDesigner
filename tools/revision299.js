/* Обмерка v299 — workspace, catalogue and editable mouldings.
   Model: room.mouldings299[]; positions are anchored to a physical wall endpoint.
   No geometry is regenerated during printing. Old project schemas are untouched. */
const MOLD_TYPES299={frame:'Рамка',horizontal:'Горизонтальный профиль',vertical:'Вертикальный профиль'};
const MOLD_MATERIALS299=['Полиуретан','Дюрополимер','МДФ','Гипс','Дерево','Другой'];
const MOLD_COL299='#b5a99a';
function mouldings299(r){return Array.isArray(r?.mouldings299)?r.mouldings299:[];}
function edgeMatch299(r,m){
  const n=r.points?.length||0;
  if(!n)return -1;
  const eq=(a,b)=>a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<1;
  const candidates=Array.from({length:n},(_,i)=>i).filter(i=>m.wallId!=null&&r.wids?.[i]===m.wallId);
  if(candidates.length===1)return candidates[0];
  if(m.wallId!=null&&!candidates.length)return -1;
  const exact=(candidates.length?candidates:Array.from({length:n},(_,i)=>i)).filter(i=>eq(r.points[i],m.edgeStart)&&eq(r.points[(i+1)%n],m.edgeEnd));
  if(exact.length===1)return exact[0];
  return -1; // do not silently rebind to another wall
}
function mouldWallRef299(r,W,k,anchor){
 const edges=W.__edges[k],e=anchor==='right'?edges.at(-1):edges[0];
 return {wallId:r.wids?.[e]??null,edgeStart:r.points[e].slice(),edgeEnd:r.points[(e+1)%r.points.length].slice()};
}
function mouldResolve299(r,m,W=null){
 const src=r.__src0||r; W=W||((r.__src0&&r.__side)?r:wallRoom(src));
 const e=edgeMatch299(src,m); if(e<0||!W||W.__side[e]==null)return null;
 const i=W.__side[e],L=segLen(W.points,i),H=+(src.dropC>0&&src.dropC<(src.ceiling||2700)?src.dropC:src.ceiling)||2700;
 if(wallOpen(W,i))return null;
 const width=+m.width,height=+m.height,offset=+m.offset,bottom=+m.bottom,pw=+m.profileWidth,depth=+m.depth,stock=+m.stockLength;
 if(![width,height,offset,bottom,pw,depth,stock].every(Number.isFinite)||!Object.hasOwn(MOLD_TYPES299,m.kind)||!['left','right'].includes(m.anchor)||width<=0||height<=0||offset<0||bottom<0||pw<1||depth<1||stock<100||pw>Math.min(width,height))return null;
 if(m.kind==='frame'&&(width<=2*pw||height<=2*pw))return null;
 if(m.kind==='horizontal'&&Math.abs(height-pw)>0.01||m.kind==='vertical'&&Math.abs(width-pw)>0.01)return null;
 const x=m.anchor==='right'?L-offset-width:offset;
 const fits=x>=-.01&&x+width<=L+.01&&bottom+height<=H+.01;
 const rect=(t1,t2,h1,h2)=>({t1,t2,h1,h2});
 const seg=m.kind==='frame'?[rect(x,x+width,bottom,bottom+pw),rect(x,x+width,bottom+height-pw,bottom+height),rect(x,x+pw,bottom+pw,bottom+height-pw),rect(x+width-pw,x+width,bottom+pw,bottom+height-pw)]:[rect(x,x+width,bottom,bottom+height)];
 const cuts=m.kind==='frame'?[width,width,height,height]:[m.kind==='horizontal'?width:height];
 const net=m.kind==='frame'?2*(width+height-2*pw):cuts[0];
 return {m,i,e,L,H,x,bottom,width,height,pw,depth,stock,seg,cuts,net,fits,W};
}
function mouldOnWall299(W,i){const src=W.__src0||W,A=W.__src0?W:wallRoom(src);if(!A)return [];return mouldings299(src).map(m=>mouldResolve299(src,m,A)).filter(a=>a&&a.i===i);}
function overlapRect299(a,b){return Math.min(a.t2,b.t2)-Math.max(a.t1,b.t1)>.01&&Math.min(a.h2,b.h2)-Math.max(a.h1,b.h1)>.01;}
function mouldCheck299(r,m,others=mouldings299(r)){
 const a=mouldResolve299(r,m);if(!a)return {ok:false,errors:['Укажите существующую стену и корректные размеры.'],warnings:[]};
 const errors=[],warnings=[];
 if(!a.fits)errors.push('Профиль выходит за границы стены или чистового потолка.');
 for(const {it,c,p} of wallItems(a.W,a.i,true)){
   if(!c||!p||!Number.isFinite(+p.t))continue;
   if(c.opening){
     const t=+p.t,h=c.doorLike?0:(+it.h||0),w=+it.w||c.w||0,oh=+it.oh||c.oh||2100;
     if(a.seg.some(s=>overlapRect299(s,{t1:t,t2:t+w,h1:h,h2:h+oh})))errors.push('Пересечение с проёмом: '+c.n);
   }else if(!c.furn){
     const wide=!!c.wide,w=wide?(+it.w||c.w||86):86,h=wide?(+it.oh||c.oh||86):86,t=+p.t+(wide?0:-w/2),y=(+it.h||0)-(wide?0:h/2);
     if(a.seg.some(s=>overlapRect299(s,{t1:t,t2:t+w,h1:y,h2:y+h})))warnings.push('Проверьте точку: '+(it.mark||it.designCode||c.n));
   }
 }
 for(const it of a.W.items||[]){const c=byType[it.type];if(!c?.furn||c.deco||it.x==null)continue;try{if(furnWall(a.W,it)!==a.i)continue;const q=furnSpan(a.W,it,a.i);if(!q)continue;const bottom=+it.mount||0,top=bottom+(+it.h||c.h||0);if(a.seg.some(s=>overlapRect299(s,{t1:q.t1,t2:q.t2,h1:bottom,h2:top})))warnings.push('Проверьте мебель у стены: '+(it.label||c.n));}catch(e){}}
 for(const other of others){if(other.id===m.id)continue;const b=mouldResolve299(r,other,a.W);if(b?.i===a.i&&a.seg.some(s=>b.seg.some(t=>overlapRect299(s,t))))errors.push('Пересечение с молдингом '+other.mark);}
 if(a.cuts.some(x=>x>a.stock))warnings.push('Отрезок длиннее планки: понадобится стык.');
 return {ok:!errors.length,errors:[...new Set(errors)],warnings:[...new Set(warnings)],a};
}
function mouldNextMark299(p){const used=new Set((p.rooms||[]).flatMap(r=>mouldings299(r).map(m=>m.mark)));let n=1;while(used.has('МЛ-'+String(n).padStart(2,'0')))n++;return 'МЛ-'+String(n).padStart(2,'0');}
function mouldStock299(list,kerf=3){
 // First-fit decreasing, long-point lengths, surplus per stock bar; too-long segments explicitly flagged.
 const groups=new Map();
 for(const a of list){if(!a?.fits)continue;const m=a.m,k=JSON.stringify([m.material,m.profileWidth,m.depth,m.color,m.stockLength]);if(!groups.has(k))groups.set(k,{material:m.material,width:m.profileWidth,depth:m.depth,color:m.color,stock:a.stock,net:0,cuts:[]});const g=groups.get(k);g.net+=a.net;g.cuts.push(...a.cuts);}
 return [...groups.values()].map(g=>{const bars=[],oversize=[];for(const length of g.cuts.slice().sort((a,b)=>b-a)){if(length>g.stock){oversize.push(length);continue;}let b=bars.find(x=>x.remaining>=length+kerf);if(!b){b={cuts:[],remaining:g.stock};bars.push(b);}const use=length+(b.cuts.length?kerf:0);b.cuts.push(length);b.remaining-=use;}return {...g,bars,oversize,kerf};});
}
function mouldLabel299(a){return a.m.mark||'МЛ';}
let moldSelection299=null;
function mouldForm299(r){
 const W=wallRoom(r); if(!W)return '<p class="note">Сначала постройте контур помещения.</p>';
 const k=wrK(W),L=segLen(W.points,k),H=+(r.dropC>0&&r.dropC<r.ceiling?r.dropC:r.ceiling)||2700;
 if(wallOpen(W,k))return '<p class="note">Выберите закрытую стену.</p>'+wallChoices299(W,k);
 const found=mouldings299(r).find(m=>m.id===moldSelection299),a=found&&mouldResolve299(r,found,W),m=a?.i===k?found:null;
 const defaultPW=30,defaultW=Math.max(defaultPW,Math.min(900,Math.round(L-100))),defaultH=Math.max(defaultPW,Math.min(1200,H-200));
 const d=m||{kind:'frame',anchor:'left',offset:Math.max(0,Math.round((L-defaultW)/2)),bottom:Math.max(0,Math.round((H-defaultH)/2)),width:defaultW,height:defaultH,profileWidth:defaultPW,depth:12,stockLength:2000,material:'Полиуретан',color:MOLD_COL299};
 const options=(xs,v)=>xs.map(([id,n])=>'<option value="'+esc(id)+'"'+(id===v?' selected':'')+'>'+esc(n)+'</option>').join('');
 const number=(key,caption,val,min=0)=>'<label class="field"><span>'+caption+', мм</span><input type="number" step="1" min="'+min+'" data-mold-field299="'+key+'" value="'+esc(val)+'"></label>';
 const list=mouldOnWall299(W,k); const orphan=mouldings299(r).filter(x=>!mouldResolve299(r,x,W));
 const select='<div class="mold-list299">'+list.map(x=>'<button class="btn wide '+(m?.id===x.m.id?'pri':'')+'" data-mold-select299="'+esc(x.m.id)+'">'+esc(mouldLabel299(x))+' · '+esc(MOLD_TYPES299[x.m.kind])+' · '+Math.round(x.width)+' × '+Math.round(x.height)+'</button>').join('')+'</div>';
 const warnings=m?mouldCheck299(r,m):null;
 const readonly=S.ro||window.OBM_RO||S.editLayers195?.obmer===false;
 return wallChoices299(W,k)+'<p class="note">Стена '+esc(W.wlab[k])+' · '+Math.round(L)+' × '+Math.round(H)+' мм. Размеры по внешним граням профиля.</p>'+select+
 (orphan.length?'<p class="mold-warning299">Не привязаны к существующей стене: '+esc(orphan.map(x=>x.mark).join(', '))+'</p>'+orphan.map(x=>'<button class="btn wide" data-mold-rebind299="'+esc(x.id)+'">Перенести '+esc(x.mark)+' на выбранную стену</button>').join(''):'')+
 '<form id="moldForm299"><fieldset '+(readonly?'disabled':'')+'><legend>'+(m?esc(m.mark)+' · свойства':'Новый молдинг')+'</legend>'+
 '<label class="field"><span>Форма</span><select data-mold-field299="kind">'+options(Object.entries(MOLD_TYPES299),d.kind)+'</select></label>'+
 '<label class="field"><span>Угол отсчёта</span><select data-mold-field299="anchor">'+options([['left','Левый'],['right','Правый']],d.anchor)+'</select></label>'+
 '<div class="row">'+number('offset','От угла до края',d.offset)+number('bottom','От чистового пола',d.bottom)+'</div><div class="row">'+number('width','Ширина',d.width,1)+number('height','Высота',d.height,1)+'</div>'+
 '<div class="row">'+number('profileWidth','Ширина профиля',d.profileWidth,1)+number('depth','Выступ от стены',d.depth,1)+'</div>'+
 '<div class="row"><label class="field"><span>Материал</span><select data-mold-field299="material">'+options(MOLD_MATERIALS299.map(x=>[x,x]),d.material)+'</select></label><label class="field"><span>Цвет</span><input type="color" data-mold-field299="color" value="'+esc(/^#[0-9a-f]{6}$/i.test(d.color)?d.color:MOLD_COL299)+'"></label></div>'+
 number('stockLength','Длина планки',d.stockLength,100)+(m?'':'<div class="row"><label class="field"><span>Количество одинаковых</span><input type="number" min="1" max="30" step="1" data-mold-field299="count" value="1"></label>'+number('gap','Промежуток',200)+'</div>')+
 '<div class="btnrow"><button type="submit" class="btn pri">'+(m?'Сохранить параметры':'Установить')+'</button>'+(m?'<button type="button" class="btn" data-mold-new299>＋ Новый</button><button type="button" class="btn" data-mold-delete299="'+esc(m.id)+'">Удалить</button>':'')+'</div>'+
 (m?'<button type="button" class="btn wide" data-mold-copy299>Копировать как новый</button>':'')+
 '</fieldset></form>'+
 (warnings?[...warnings.errors,...warnings.warnings].map(x=>'<p class="mold-warning299">'+esc(x)+'</p>').join(''):'')+
 '<div data-mold-error299 role="status"></div><details><summary>Раскрой в помещении</summary>'+mouldCutHTML299(r)+'</details>';
}
function wallChoices299(W,k){return '<label class="field"><span>Стена</span><select data-mold-wall299>'+W.points.map((_,i)=>'<option value="'+i+'"'+(i===k?' selected':'')+(wallOpen(W,i)?' disabled':'')+'>Стена '+esc(W.wlab[i])+' · '+Math.round(segLen(W.points,i))+' мм</option>').join('')+'</select></label>';}
function mouldCutHTML299(r){
 const list=mouldings299(r).map(m=>mouldResolve299(r,m));
 return mouldStock299(list).map(g=>'<p><b>'+esc(g.material)+' '+g.width+' × '+g.depth+' мм</b> · '+(g.net/1000).toFixed(2)+' м · '+(g.bars.length)+' планок по '+g.stock+' мм. '+(g.oversize.length?'Не включены отрезки со стыками: '+esc(g.oversize.join(', '))+' мм.':'')+'</p><ul>'+g.bars.map((b,i)=>'<li>Планка '+(i+1)+': '+esc(b.cuts.join(' + '))+' мм; остаток '+Math.round(b.remaining)+' мм</li>').join('')+'</ul>').join('')||'<p class="note">Молдинги не установлены.</p>';
}
function canMouldEdit299(){return !S.ro&&!window.OBM_RO&&S.editLayers195?.obmer!==false;}
function refreshMould299(){save();render();renderSheet();refresh239(true);if(V3.open)v3Rebuild();}
function moldError299(msg){const el=document.querySelector('[data-mold-error299]');if(el){el.textContent=msg;el.classList.add('mold-warning299');}hint(msg,4500);}
function mouldSubmit299(form){
 if(!canMouldEdit299())return;
 const r=room(),W=r&&wallRoom(r);if(!W)return;
 const k=wrK(W),fields={};form.querySelectorAll('[data-mold-field299]').forEach(x=>fields[x.dataset.moldField299]=x.type==='number'?(x.value.trim()===''?NaN:+x.value):x.value);
 if(fields.kind==='horizontal')fields.height=fields.profileWidth;
 if(fields.kind==='vertical')fields.width=fields.profileWidth;
 const old=mouldings299(r).find(m=>m.id===moldSelection299&&mouldResolve299(r,m,W)?.i===k),count=old?1:fields.count;
 if(!Number.isInteger(count)||count<1||count>30||!old&&(!Number.isFinite(fields.gap)||fields.gap<0))return moldError299('Проверьте количество и промежуток.');
 const pending=mouldings299(r).filter(m=>m!==old),created=[],used=new Set((S.project.rooms||[]).flatMap(r=>mouldings299(r).map(m=>m.mark)));let num=1;
 const nextMark=()=>{let m;do{m='МЛ-'+String(num++).padStart(2,'0');}while(used.has(m));used.add(m);return m;};
 const {count:_count,gap,...props}=fields;
 for(let i=0;i<count;i++){
   const m={...props,...mouldWallRef299(r,W,k,props.anchor),offset:props.offset+i*(props.width+(gap||0)),id:old?.id||uid(),mark:old?.mark||nextMark()};
   const check=mouldCheck299(r,m,pending.concat(created));if(!check.ok)return moldError299(check.errors.join(' '));
   created.push(m);
 }
 markHistory();r.mouldings299=pending.concat(created);moldSelection299=created[0].id;refreshMould299();
 const warns=created.flatMap(m=>mouldCheck299(r,m).warnings);if(warns.length)hint([...new Set(warns)].join(' · '),5000);
}
function mouldGraphic299(W,i,x0,yF,s,P,opt){
 const A=W.__src0?W:wallRoom(W);if(!A)return '';const k=W.__src0?i:A.__side[i],off=W.__src0?0:A.__off[i],edgeLen=segLen(W.points,i);
 const X=t=>x0+(t-off)*s,Y=h=>yF-h*s,out=[],print=!!opt?.print;
 for(const a of mouldOnWall299(A,k)){
  if(!a.fits)continue;
  const sel=!print&&S.work==='moulding299'&&moldSelection299===a.m.id;
  const fill=print?'#8f8271':(/^#[0-9a-f]{6}$/i.test(a.m.color)?a.m.color:MOLD_COL299),line=sel?P.accent:print?'#665b4c':'#77695b';
  out.push('<g data-moulding299="'+esc(a.m.id)+'" data-mould-mark299="'+esc(a.m.mark)+'">');
  for(const z of a.seg){const l=Math.max(z.t1,off),r=Math.min(z.t2,off+edgeLen);if(r-l<=.01)continue;out.push('<rect x="'+X(l)+'" y="'+Y(z.h2)+'" width="'+Math.max(.7,(r-l)*s)+'" height="'+Math.max(.7,(z.h2-z.h1)*s)+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+(sel?1.8:.65)+'"/>');}
  if((print||S.work==='moulding299')&&a.x+a.width/2>=off&&a.x+a.width/2<=off+edgeLen)out.push('<text x="'+X(a.x+a.width/2)+'" y="'+(Y(a.bottom+a.height)-5)+'" text-anchor="middle" font-size="'+(print?9:11)+'" font-weight="600" fill="'+line+'" paint-order="stroke" stroke="'+(print?'white':P.paper)+'" stroke-width="2.4">'+esc(a.m.mark)+'</text>');
  out.push('</g>');
 }
 return out.join('');
}
function mouldPrintRows299(W,indices){
 const rows=[],groups=new Map();
 for(const i of indices)for(const a of mouldOnWall299(W,i)){
  const corner=a.x>(a.L-a.x-a.width)?'справа':'слева',dist=Math.round(Math.min(a.x,a.L-a.x-a.width));
  const k=JSON.stringify([i,a.m.kind,a.width,a.height,a.bottom,a.m.material,a.pw,a.depth,a.fits,corner]);
  if(!groups.has(k))groups.set(k,{a,i,corner,placements:[]});
  groups.get(k).placements.push({mark:a.m.mark,dist});
 }
 for(const {a,i,corner,placements} of groups.values()){
  const marks=placements.map(x=>esc(x.mark)).join(' / '),pos=placements.map(x=>x.dist).join(' / ')+' '+corner;
  rows.push('<tr><td>'+marks+'</td><td>'+esc(W.wlab?.[i]||i+1)+'</td><td>'+esc(MOLD_TYPES299[a.m.kind])+'</td><td>'+Math.round(a.width)+' × '+Math.round(a.height)+'</td><td>'+pos+'</td><td>'+Math.round(a.bottom)+'</td><td>'+esc(a.m.material)+' '+a.pw+'×'+a.depth+'</td><td>'+esc(a.m.kind==='frame'?'2×'+Math.round(a.width)+'; 2×'+Math.round(a.height):String(Math.round(a.cuts[0])))+'</td><td>'+(a.fits?'—':'Проверить границы')+'</td></tr>');
 }
 return rows.length?'<div class="mold-print299"><h3>Молдинги · монтажные размеры, мм</h3><table class="ktable"><thead><tr><th>Марка</th><th>Стена</th><th>Форма</th><th>Ш×В</th><th>От угла до края</th><th>Низ от пола</th><th>Профиль</th><th>Раскрой одной рамки/профиля</th><th>Контроль</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><small>Углы рамок — запил 45°. Габариты и привязки — по внешней грани. Марки и отступы — в одинаковом порядке.</small></div>':'';
}
function mould3D299(b,root){
 const r=b.__src||b,W=wallRoom(r);if(!W)return;
 const Hc=V3.walls==='low'?Math.min(r.ceiling||2700,1050):(r.ceiling||2700);
 for(const a of mouldings299(r).map(m=>mouldResolve299(r,m,W)).filter(a=>a?.fits)){
  for(const e of W.__edges[a.i]){
   const off=W.__off[e],L=segLen(b.points,e),d=segDir(b.points,e),n=outNormal(b.points,e).map(x=>-x),p=b.points[e];
   const grp=root.userData.wallHosts244?.find(h=>h.rid===r.id&&h.i===e)?.group;if(!grp)continue;
   const material=v3Plain(/^#[0-9a-f]{6}$/i.test(a.m.color)?a.m.color:MOLD_COL299,.65),pt=(t,o)=>[p[0]+d[0]*t+n[0]*o,p[1]+d[1]*t+n[1]*o];
   for(const z of a.seg){const t1=Math.max(0,z.t1-off),t2=Math.min(L,z.t2-off),h2=Math.min(Hc,z.h2);if(t2-t1<.5||h2-z.h1<.5)continue;
    const mesh=v3Mesh(v3Prism([pt(t1,3),pt(t2,3),pt(t2,3+a.depth),pt(t1,3+a.depth)],z.h1,h2),material);mesh.userData.moulding299=a.m.id;grp.add(mesh);}
  }
 }
}
function freeArrange299(){try{return localStorage.getItem('obmerka-free-arrange299')!=='0';}catch(e){return true;}}
function freeEligible299(it){const c=byType[it?.type];return !!(c?.furn&&isFree(c)&&it.x!=null&&!['gkbox','slpart','inst','shscr','bathscr','bcurt'].includes(it.type));}
function allowArrange299(it){return freeArrange299()&&freeEligible299(it);}
function freeControl299(){return '<label class="free-arrange299"><input type="checkbox" data-free-arrange299 '+(freeArrange299()?'checked':'')+'> Свободная расстановка</label><p class="note">Перемещение и поворот без блокировки пересечениями. Стены и конструктивные объекты — отдельно. Проверка проекта сохраняется.</p>';}
/* Every existing category remains available. Only catalog grouping/routing changes. */
const CATALOG_GROUPS299=[
 ['Кухня · модули',['kmod','kmodw','kcorn','kcornw','kblind266','kpen','kpenov','kpenfr','island','penins','bar']],
 ['Кухня · техника и мойки',['sink','hob','oven','coffeem','fridge','freezer','winecab','dish','kettle','hood','hoodtel','hooddome','hoodslant','hoodflat','hoodcorner','hoodisl','hoodceil','hooddown']],
 ['Столовая',['dtable','dtableR','chair','table','dinbench','dincorner','bstool']],
 ['Санузел · сантехнические приборы',['wc','smartWCFloor297','smartWCFloorRoca','smartWCHaitec951e','smartWCHang297','smartWCHangSela','inst','basin','bath','bmix','smix','shower','shscr','bathscr','bcurt','ldrain','towel','bidet']],
 ['Санузел · мебель и аксессуары',['vansm','mirrcab','tallbath','hamper']],
 ['Постирочная и бытовая техника',['wash','dryer','washcol','washpen','dryw','dryc','robot']],
 ['Спальня',['bed1','bed2','nstand','dresser','vanity','wardVanity']],
 ['Гостиная',['sofa','sofaL','armchair','rocker','pouf','wseat','coffee','coffeeR','tv','tvst','tvwall','pscreen','proj','console']],
 ['Гардеробная и хранение',['wsys','wardrobe','wardsh','ward1','sliding','shelf','bookcase']],
 ['Детская и кабинет',['bunk','crib','chgtab','desk','swed']],
 ['Прихожая',['hall','shoes','hook','banq','keyh','mirror','mirrfull']],
 ['Камины',['woodfirehidden268','woodfirecornerhidden268','woodfire266','woodfirecorner266','efire']],
 ['Декор и текстиль',['curt','tulle','rollb','blinds','rug','pict','wshelf','floorlamp','tablelamp','plant']],
 ['Водонагреватели',['boiler','flowh']],
 ['Конструкции и свои предметы',['slpart','box','efloor']]
];
const CATALOG_BY299=new Map(CATALOG_GROUPS299.flatMap(([n,ids])=>ids.map(id=>[id,n])));
function catalogGroup299(c){return CATALOG_BY299.get(c.t)||null;}
const catalogGroupBase299=catalogueGroup253;
catalogueGroup253=function(c){
 if(S.work==='plumb'){if(c.t==='sink')return 'Кухня · мойки';if(c.g==='Сантехника')return ['water','sewer','drain','riser','hygsh'].includes(c.t)?'Инженерные выводы и трапы':/collector|filt/.test(c.t)?'Коллекторы и фильтры':'Сантехнические приборы';}
 return catalogGroup299(c)||catalogGroupBase299(c);
};
const titleBase299=title239;
title239=function(){return titleBase299();};
const finishGroup299=WORK_GROUPS.find(g=>g.k==='finish'),furnGroup299=WORK_GROUPS.find(g=>g.k==='furn'),sumGroup299=WORK_GROUPS.find(g=>g.k==='sum');
sumGroup299.n='Чертежи и смета';
finishGroup299.items=[['screed','Пол · стяжка'],['hf','Пол · тёплый пол'],['cover','Пол · покрытия'],['baseboard','Пол · плинтус'],['plast','Стены · штукатурка'],['wallfin','Стены · плитка и ГКЛ'],['obj','Стены · обои и площади'],['moulding299','Стены · молдинги'],['ceilw','Потолки']];
furnGroup299.n='Мебель и оснащение';furnGroup299.items=[['furn','Каталог по помещениям'],['furnAI299','ИИ-планировщик (эксперимент)']];
WORK239.moulding299='moulding299';SECTION_ACTION240.moulding299='Молдинги на развёртке';
const workBefore299=workPick;
workPick=function(id){
 if(!S.project)return;
 if(id==='furnAI299'){hint('ИИ-планировщик пока не готов к надёжной работе. Используйте ручную расстановку и проверку проекта.',5000);return;}
 if(id==='moulding299'){
  if(!room()?.points?.length)return hint('Выберите помещение с построенными стенами.');
  workBefore299('wallfin');S.work=id;S.sel=null;moldSelection299=null;S.mode='view';WS239.fold=true;setVMode('wall');openSheet('moulding299');renderRooms();render();refresh239(true);navigation242();return;
 }
 workBefore299(id);
 if(id==='ceilw'&&room()?.points?.length){openSheet('ceilcfg');refresh239(true);}
};
const renderSheetBase299=renderSheet;
renderSheet=function(){
 if(S.sheet==='moulding299'){
  const r=room();document.getElementById('sheetTitle').textContent='Молдинги · '+(r?.name||'');document.getElementById('sheetBody').innerHTML=r?mouldForm299(r):'<p>Выберите помещение.</p>';return;
 }
 return renderSheetBase299(...arguments);
};
const toolsBase299=panelTools239;
panelTools239=function(){
 if(S.work==='moulding299')return '<button class="btn wide" data-ws-sheet239="moulding299">Молдинги на развёртке</button>';
 const h=toolsBase299();if(S.work!=='furn')return h;
 const wrapper=document.createElement('div');wrapper.innerHTML=h;const host=wrapper.querySelector('.ws-catalog239');
 if(host){const order=new Map(CATALOG_GROUPS299.map(([n],i)=>[n,i]));[...host.children].sort((a,b)=>(order.get(a.dataset.catalogue253)??999)-(order.get(b.dataset.catalogue253)??999)).forEach(x=>host.append(x));}
 return freeControl299()+wrapper.innerHTML;
};
const typesBase299=types215;
types215=function(){
 if(S.work==='furn')return typesBase299().filter(c=>c.t!=='gkbox');
 if(S.work==='ceilw')return CAT.filter(c=>!c.hide&&['cornice','hatch'].includes(c.t));
 return typesBase299();
};
const searchBase299=searchEntries256;
searchEntries256=function(){return searchBase299().map(x=>x.kind==='item'&&catalogGroup299(x.c)?{...x,path:'Мебель и оснащение → '+catalogGroup299(x.c),aliases:(x.aliases||'')+' '+catalogGroup299(x.c),work:'furn'}:x);};
const itemBefore299=itemUI;
itemUI=function(r){const it=r?.items[S.sel?.i];let h=itemBefore299(r);if(!it||!freeEligible299(it))return h;let warn='';try{const hits=furnitureConflicts242(S.project,it,it.id,null,r,false);if(hits.length)warn='<p class="mold-warning299">Есть пересечения. Откройте «Проверить» перед выпуском рабочих чертежей.</p>';}catch(e){}return freeControl299()+warn+h;};
document.addEventListener('submit',e=>{if(e.target.id!=='moldForm299')return;e.preventDefault();mouldSubmit299(e.target);});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.matches('[data-free-arrange299]')){try{localStorage.setItem('obmerka-free-arrange299',t.checked?'1':'0');}catch(e){}document.querySelectorAll('[data-free-arrange299]').forEach(x=>x.checked=t.checked);hint(t.checked?'Свободная расстановка включена. Пересечения проверяются отдельно.':'Строгая расстановка включена.',2400);return;}
 if(t.matches('[data-mold-wall299]')){const r=room(),W=r&&wallRoom(r),k=+t.value;if(!W?.__edges[k])return;S.wall=W.__edges[k][0];S.elevWall=S.wall;moldSelection299=null;fitView();render();renderRooms();renderSheet();return;}
 if(t.matches('[data-mold-field299="kind"],[data-mold-field299="profileWidth"]')){const f=t.closest('form'),v=f?.querySelector('[data-mold-field299="kind"]')?.value,p=f?.querySelector('[data-mold-field299="profileWidth"]')?.value;if(v==='horizontal')f.querySelector('[data-mold-field299="height"]').value=p;if(v==='vertical')f.querySelector('[data-mold-field299="width"]').value=p;}
});
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-mold-select299],[data-mold-new299],[data-mold-delete299],[data-mold-copy299],[data-mold-rebind299]');if(!t)return;
 const r=room();if(!r)return;
 if(t.hasAttribute('data-mold-select299')){moldSelection299=t.dataset.moldSelect299;render();renderSheet();}
 else if(t.hasAttribute('data-mold-new299')){moldSelection299=null;renderSheet();render();}
 else if(t.hasAttribute('data-mold-copy299')&&canMouldEdit299()){const form=document.getElementById('moldForm299'),values=[...form.querySelectorAll('[data-mold-field299]')].map(x=>[x.dataset.moldField299,x.value]);moldSelection299=null;renderSheet();const f=document.getElementById('moldForm299');for(const [k,v] of values){const el=f.querySelector('[data-mold-field299="'+k+'"]');if(el)el.value=v;}hint('Укажите новое смещение и нажмите «Установить».');}
 else if(t.hasAttribute('data-mold-delete299')&&canMouldEdit299()){markHistory();r.mouldings299=mouldings299(r).filter(x=>x.id!==t.dataset.moldDelete299);moldSelection299=null;refreshMould299();}
 else if(t.hasAttribute('data-mold-rebind299')&&canMouldEdit299()){
  const m=mouldings299(r).find(x=>x.id===t.dataset.moldRebind299),W=wallRoom(r),k=wrK(W);if(!m||wallOpen(W,k))return;
  const next={...m,...mouldWallRef299(r,W,k,m.anchor)},c=mouldCheck299(r,next);if(!c.ok)return moldError299(c.errors.join(' '));markHistory();Object.assign(m,next);moldSelection299=m.id;refreshMould299();
 }
});
/* Add invalid wall anchors to existing project checks; do not silently relocate. */
const issuesBefore299=projectIssues;
projectIssues=function(p){
 const out=issuesBefore299(p);
 for(const r of p.rooms||[])for(const m of mouldings299(r)){const c=mouldCheck299(r,m);for(const txt of [...c.errors,...c.warnings])out.push({lvl:c.errors.includes(txt)?'err':'warn',text:r.name+' · '+m.mark+': '+txt,go:()=>{S.roomId=r.id;workPick('moulding299');const W=wallRoom(r),a=mouldResolve299(r,m,W);if(a){S.wall=W.__edges[a.i][0];moldSelection299=m.id;fitView();render();renderSheet();}}});}
 return out;
};
window.__v299={version:APP_VER,resolve:mouldResolve299,check:mouldCheck299,reference:mouldWallRef299,stock:mouldStock299,catalogGroup:catalogGroup299,freeArrange:freeArrange299,freeEligible:freeEligible299,graphic:mouldGraphic299,printRows:mouldPrintRows299};
const elevWithMouldBase299=elevPanel;
elevPanel=function(r,i,x,y,s,P,opt){return elevWithMouldBase299.apply(this,arguments)+mouldGraphic299(r,i,x,y,s,P,opt);};
const room3Base299=v3Room;
v3Room=function(b,root,...rest){const result=room3Base299.call(this,b,root,...rest);try{mould3D299(b,root);}catch(e){console.warn('3D молдинги:',e);}return result;};
const catalogueWorkBase299=catalogueWork256;
catalogueWork256=function(c){return c.furn&&catalogGroup299(c)&&c.t!=='efloor'?'furn':catalogueWorkBase299(c);};
function mouldProcurementHTML299(r){
 const g=mouldStock299(mouldings299(r).map(m=>mouldResolve299(r,m)));
 return g.length?'<p class="mold-stock299"><b>Молдинги — закупка на помещение:</b> '+g.map(x=>esc(x.material)+' '+x.width+'×'+x.depth+' — '+x.bars.length+' шт. по '+x.stock+' мм ('+(x.net/1000).toFixed(2)+' пог. м; пропил '+x.kerf+' мм'+(x.oversize.length?'; длинные отрезки со стыками не включены: '+esc(x.oversize.join(', '))+' мм':'')+')').join(' · ')+'</p>':'';
}
// Desktop navigation is a dedicated column. The property/catalog pane takes the other side.
// Keep existing compact UI for narrow displays and field measurements.
let navCollapsed299=false;try{navCollapsed299=localStorage.getItem('obmerka-nav-collapsed299')==='1';}catch(e){}
const navBase299=navigation242;
navigation242=function(){
 navBase299();
 const desktop=S.uiMode!=='field'&&innerWidth>=1120&&!!S.project;
 document.body.classList.toggle('desktop299',desktop);
 document.body.classList.toggle('nav-collapsed299',desktop&&navCollapsed299);
 const nav=document.getElementById('taskNav242'),btn=document.getElementById('sections251');
 if(desktop&&nav&&btn){
  nav.hidden=navCollapsed299;btn.hidden=false;btn.setAttribute('aria-expanded',String(!navCollapsed299));
  const top=Math.max(42,Math.round(document.querySelector('.stage')?.getBoundingClientRect().top||86));document.body.style.setProperty('--nav-top299',top+'px');
 }
};
const navSearchBase299=renderNavSearch256;
renderNavSearch256=function(nav=document.getElementById('taskNav242')){
 navSearchBase299(nav);
 if(!nav||NAVSEARCH256.query.trim())return;
 // Finish/ceiling stays discoverable, and unavailable AI is marked honestly.
 const ai=nav.querySelector('[data-task242="furnAI299"]');if(ai){ai.disabled=true;ai.title='Планировщик ещё не готов';}
 const finish=nav.querySelector('[data-task242="ceilw"]')?.closest('details');if(finish&&!nav.querySelector('[data-task242="moulding299"]')?.closest('details')?.open&&S.work==='ceilw')finish.open=true;
};
document.addEventListener('click',e=>{
 if(!document.body.classList.contains('desktop299'))return;
 const control=e.target.closest('#sections251,[data-nav-close242]');if(!control)return;
 e.preventDefault();e.stopImmediatePropagation();
 navCollapsed299=control.id==='sections251'?!navCollapsed299:true;
 try{localStorage.setItem('obmerka-nav-collapsed299',navCollapsed299?'1':'0');}catch(e){}
 navigation242();render();
},true);
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(!S.project||!document.body.classList.contains('desktop299'))return;render();navigation242();});const stageEl=document.querySelector('.stage');if(stageEl)observer.observe(stageEl);}

const v3EditBase299=v3EditPanel;
v3EditPanel=function(){v3EditBase299.apply(this,arguments);const F=V3E.on&&v3EditSel(),host=document.getElementById('v3pnt');if(F&&freeEligible299(F.it)&&host&&!host.querySelector('[data-free-arrange299]'))host.insertAdjacentHTML('beforeend',freeControl299());};
