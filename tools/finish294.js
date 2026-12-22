/* v294 — exact facade tile edge / niche or shelf edge alignment. */
function snapTargets294(it){
 if(!it.gkn)return [];
 const G=boxGeometry288(it),out=[{id:'niche:bottom',label:'Дно ниши — верхняя кромка',y:G.nb},{id:'niche:top',label:'Верх ниши — нижняя кромка',y:G.nb+G.nh}];
 for(const [i,s] of shelfSet293(it).valid.entries()){
  out.push({id:'shelf:'+s.id+':top',label:'Полка '+(i+1)+' — верхняя кромка',y:G.nb+s.y+s.thick,shelf:s.id,edge:'top'},{id:'shelf:'+s.id+':bottom',label:'Полка '+(i+1)+' — нижняя кромка',y:G.nb+s.y,shelf:s.id,edge:'bottom'});
 }return out;
}
function snapEdge294(C,y,kind='nearest'){
 if(!C||!Number.isFinite(y))return null;
 const h=C.zh,H=h+C.F.gap,y0=C.y0||0;
 if(!(H>0&&Number.isFinite(H)))return null;
 const choices=kind==='bottom'?[[0,'bottom']]:kind==='top'?[[h,'top']]:kind==='joint'?[[h+C.F.gap/2,'joint']]:[[0,'bottom'],[h,'top']];
 const candidates=choices.map(([d,k])=>{const edge=y0+Math.round((y-y0-d)/H)*H+d;return {kind:k,edge,delta:y-edge};});
 return candidates.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))[0];
}
function snapContext294(r,it,targetId,kind='nearest'){
 const targets=snapTargets294(it),target=targets.find(t=>t.id===targetId)||targets.find(t=>t.shelf&&t.edge==='top')||targets[0],face=boxLayout288(r,it).find(f=>f.id==='front');
 return {targets,target,face,snap:target&&face?.C?snapEdge294(face.C,target.y,kind):null};
}
function alignFacade294(r,it,targetId,kind){
 const {face,target,snap}=snapContext294(r,it,targetId,kind);if(!face?.C||!target||!snap)return false;
 const C=face.C,base={...face.mat,off:0,offY291:0,phase291:true};delete base.gridX291;delete base.gridY291;
 const zero=layout288({...base,t1:0,t2:face.w,h1:0,h2:face.h},face.cuts);
 const mat={...face.mat,off:(C.x0||0)-(zero.x0||0),offY291:(C.y0||0)+snap.delta-(zero.y0||0),phase291:true};
 delete mat.gridX291;delete mat.gridY291;
 it.finish288={...(it.finish288||{}),faces:{...(it.finish288?.faces||{}),front:mat}};
 return true;
}
function alignShelf294(r,it,targetId,kind){
 const {target,snap}=snapContext294(r,it,targetId,kind),G=boxGeometry288(it);
 if(!target?.shelf||!snap)return false;
 const s=it.gkShelves293?.find(q=>q.id===target.shelf);if(!s)return false;
 // Keep the selected edge exactly on the tile, including fractional grout widths.
 const nextY=snap.edge-G.nb-(target.edge==='top'?s.thick:0),next={...s,y:nextY};
 if(!shelfValid293(G,next)||it.gkShelves293.some(q=>q.id!==s.id&&shelfValid293(G,q)&&next.y<q.y+q.thick+1&&q.y<next.y+next.thick+1))return false;
 it.gkShelves293=it.gkShelves293.map(q=>q.id===s.id?next:q);return true;
}
const snapRound294=n=>String(Math.round(n*100)/100).replace('.',',');
function snapPanel294(r,it){
 const kind=boxWork292.snapKind294||'nearest',C=snapContext294(r,it,boxWork292.snapTarget294,kind);
 if(!C.targets.length)return '';
 const {target,snap}=C;
 return `<div class="finish288" style="border-top:1px solid var(--rule);padding-top:8px;margin-top:8px"><h3>Совмещение фасада с полкой</h3><label class="field"><span>Кромка конструкции</span><select data-snap-target294>${C.targets.map(q=>`<option value="${esc(q.id)}" ${q.id===target.id?'selected':''}>${esc(q.label)}</option>`).join('')}</select></label><label class="field"><span>Совместить с</span><select data-snap-kind294>${[['nearest','Ближайшей кромкой плитки'],['top','Верхней кромкой плитки'],['bottom','Нижней кромкой плитки'],['joint','Серединой шва']].map(([v,n])=>`<option value="${v}" ${v===kind?'selected':''}>${n}</option>`).join('')}</select></label>${snap?`<p class="note">Отметка кромки от пола: <b>${snapRound294((+it.mount||0)+target.y)} мм</b>. ${Math.abs(snap.delta)<.005?'Кромки совмещены.':'Расхождение: '+snapRound294(Math.abs(snap.delta))+' мм.'}</p><div class="btnrow"><button class="btn pri wide" data-snap-action294="tile">Совместить фасадную плитку с кромкой</button>${target.shelf?`<button class="btn wide" data-snap-action294="shelf">Передвинуть полку к кромке плитки</button>`:''}</div><p class="note">При первом действии меняется только раскладка фасада. Голубой пунктир — кромка полки, оранжевый — ближайшая кромка плитки. После изменения размеров проверьте совмещение снова.</p>`:'<p class="note">Назначьте плитку на фасад короба.</p>'}</div>`;
}
const snapUIBefore294=boxUI288;
boxUI288=function(r,it){
 const html=snapUIBefore294(r,it);if(!boxActive292(r,it))return html;
 const p=snapPanel294(r,it),a=html.indexOf('<section class="finish288" data-box292='),b=html.indexOf('</section>',a);
 const tabs=html.indexOf('data-niche-tab293=',a),endTabs=html.indexOf('</div>',tabs);
 return a>=0&&b>a&&tabs>=a&&endTabs>tabs&&endTabs<b?html.slice(0,endTabs+6)+p+html.slice(endTabs+6):a>=0&&b>a?html.slice(0,b)+p+html.slice(b):html;
};
function snapLines294(r,it,f){
 if(f.id!=='front'||!f.C||!boxActive292(r,it))return '';
 const z=snapContext294(r,it,boxWork292.snapTarget294,boxWork292.snapKind294||'nearest'),s=Math.min(300/f.w,235/f.h);
 if(!z.snap||!z.target)return '';
 const y=(f.h-z.target.y)*s,ey=(f.h-z.snap.edge)*s,W=f.w*s,aligned=Math.abs(z.snap.delta)<.005;
 return `<g pointer-events="none"><line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#007d8f" stroke-width="1" stroke-dasharray="3 2"/>${!aligned?`<line x1="0" x2="${W}" y1="${ey}" y2="${ey}" stroke="#bc6240" stroke-width=".8" stroke-dasharray="2 2"/>`:''}</g>`;
}
const largeBefore294=boxLarge292;
boxLarge292=function(r,it,f){return largeBefore294(r,it,f).replace('</svg>',snapLines294(r,it,f)+'</svg>');};
document.addEventListener('change',e=>{
 const a=boxWorkTarget292();if(!a)return;const d=e.target.dataset;
 if('snapTarget294'in d)boxWork292.snapTarget294=e.target.value;
 else if('snapKind294'in d)boxWork292.snapKind294=e.target.value;
 else return;
 boxWork292.face='front';boxWork292.tab293='tile';render();renderSheet();
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-snap-action294]'),a=boxWorkTarget292();if(!b||!a)return;
 const t={...a.it,gkShelves293:(a.it.gkShelves293||[]).map(s=>({...s}))},kind=boxWork292.snapKind294||'nearest',id=boxWork292.snapTarget294;
 const ok=b.dataset.snapAction294==='tile'?alignFacade294(a.r,t,id,kind):alignShelf294(a.r,t,id,kind);
 if(!ok){hint('Не удалось совместить: проверьте материал фасада, границы ниши и соседние полки',3300);return;}
 markHistory();a.it.finish288=t.finish288;if(b.dataset.snapAction294==='shelf')a.it.gkShelves293=t.gkShelves293;
 boxWork292.face='front';boxWork292.tab293='tile';refreshFinish291();
});

const mainBefore294=boxMain292;
boxMain292=function(r,it,t1,t2,b,top,X,Y,opt){
 const h=mainBefore294(...arguments);
 if(!h||boxWork292?.face!=='front')return h;
 const z=snapContext294(r,it,boxWork292.snapTarget294,boxWork292.snapKind294||'nearest'),G=boxGeometry288(it);
 if(!z.target||!z.snap)return h;
 const line=(y,c)=>`<line x1="0" x2="${G.w}" y1="${G.h-y}" y2="${G.h-y}" stroke="${c}" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="4 3" pointer-events="none"/>`;
 const extra=line(z.target.y,'#007d8f')+(Math.abs(z.snap.delta)>.005?line(z.snap.edge,'#bc6240'):'');
 const i=h.lastIndexOf('</g>');return h.slice(0,i)+extra+h.slice(i);
};
