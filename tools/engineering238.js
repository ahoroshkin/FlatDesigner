/* v238: physical installation points and saved plumbing geometry. */
function workItemMatch238(it,work=S.work){
 if(work==='sock')return elecMatch(it,'sock');
 if(work==='sw')return it.type==='switch'&&swPosts(it).some(p=>p.t==='sw');
 return types215().some(c=>c.t===it.type);
}
const WATER238=new Set(['cold','hot','sewer']);
const ROUTE_NAMES238={cold:'ХВС',hot:'ГВС',sewer:'Канализация'};
function waterRoutes238(p){return serviceRoutes(p).filter(r=>WATER238.has(r.type)&&Array.isArray(r.points)&&r.points.length>1&&r.points.every(q=>q.length>=2&&q.slice(0,2).every(Number.isFinite)));}
function waterSummary238(p){return waterRoutes238(p).map(r=>({route:r,...serviceStats(r)}));}
function routeRoom238(p,r){const q=r.points.at(-1);return objRooms(p).find(x=>inPoly(q,x.points))||objRooms(p)[0];}
// Saved plumbing geometry is authoritative once present. Do not mix it with automatically guessed paths.
const pipeCalcBase238=pipeCalc;
pipeCalc=function(p){const old=pipeCalcBase238(p),saved=waterSummary238(p);if(!saved.length)return old;
 const types=new Set(['cold','hot','sewer']),manualLines=saved.filter(x=>x.route.type!=='sewer').map(x=>({k:x.route.type,pl:x.points,rid:routeRoom238(p,x.route)?.id,manual238:true})),manualSew=saved.filter(x=>x.route.type==='sewer').map(x=>({k:'sew',pl:x.points,rid:routeRoom238(p,x.route)?.id,d:+x.route.diameter238||null,len:x.length,need:x.drop,ok:x.end>=0,manual238:true,slope238:+x.route.slope||0}));
 const replaced=new Set([...types].flatMap(k=>k==='sewer'?['s50','s110']: [k]));
 old.warns.push('Трубы: длины считаются только по сохранённым трассам. Проверьте полноту ветвей; арматура отдельно.');
 const rows=old.rows.filter(x=>!replaced.has(x.k)&&!['elb','tee','coll'].includes(x.k));
 for(const x of saved)rows.push({k:'saved238:'+x.route.id,n:ROUTE_NAMES238[x.route.type]+' · '+(x.route.name||'трасса')+(+x.route.diameter238?' Ø'+x.route.diameter238:''),u:'м',q:Math.round(x.length)/1000,note:'По сохранённым точкам, без запаса'+(x.route.spec?' · '+x.route.spec:'')});
 return {...old,lines:old.lines.filter(x=>!types.has(x.k)).concat(manualLines),sew:(types.has('sewer')?[]:old.sew).concat(manualSew),rows,saved238:saved};
};
// Keep legacy calculated overlay for water points; draw saved paths separately, without guessed diameters.
const pipeOverlayBase238=pipeOverlay;
pipeOverlay=function(p,T,W0,rid){const saved=(W0.saved238||[]).filter(x=>!rid||routeRoom238(p,x.route)?.id===rid),base=pipeOverlayBase238(p,T,{...W0,lines:W0.lines.filter(x=>!x.manual238),sew:W0.sew.filter(x=>!x.manual238)},rid);return base+saved.map(x=>routePath238(x.route,T)).join('');};
function routePath238(r,T){const pts=r.points.map(q=>W2S(T,q)),col=r.type==='hot'?'#c93643':r.type==='cold'?'#216ab4':'#655345';return `<g data-water-route238="${esc(r.id)}"><polyline points="${pts.map(q=>q.join(',')).join(' ')}" fill="none" stroke="white" stroke-width="6"/><polyline points="${pts.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="2.5"${r.type==='sewer'?' stroke-dasharray="8 4"':''}/></g>`;}
const routeSheetBase238=routeSheet215;
routeSheet215=function(p,r,kind,L,M){if(kind!=='plumb')return routeSheetBase238(...arguments);if(waterRoutes238(p).length)return '';const c=pipeCalc(p),svg=pipeRoomSVG(p,r,1000);if(!svg)return '';return `<section class="sheetpg draft214 plan214 route215" data-calculated238>${kitHeader214(p,r,'Расчётная схема водоснабжения и канализации','ВК-Т')}<div class="drawing214">${svg}</div><footer><p>Расчётная схема по размещённым точкам. ХВС — синий, ГВС — красный, канализация — пунктир.</p></footer></section>`;};
function waterSheets238(p){const routes=waterSummary238(p);if(!routes.length)return '';const rooms=objRooms(p),poly=rooms.flatMap(r=>outerPoints(r));if(!poly.length)return '';const W=1000,H=1230,T=fitBox(poly,W,H,{l:75,r:75,t:70,b:70}),base=rooms.map(r=>planSVG(r,T,W,H,PRINT_PAL,{labels:false,grid:false,dims:false,area:false,routes:false,layer:new Set(['obmer','furn']),objectDims197:false})).join('');
 const rows=routes.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.route.name||ROUTE_NAMES238[x.route.type])}</td><td>${ROUTE_NAMES238[x.route.type]}</td><td>${+x.route.diameter238?'Ø'+x.route.diameter238:'—'}</td><td>${(x.length/1000).toFixed(3)}</td><td>${Math.round(x.points[0][2])} → ${Math.round(x.end)}</td><td>${x.route.type==='sewer'?(+x.route.slope||0):'—'}</td></tr>`);
 const labels=routes.map((x,i)=>{const q=W2S(T,x.points[Math.floor(x.points.length/2)]);return `<text x="${q[0]+8}" y="${q[1]-8}" font-size="16" fill="#18232b" stroke="white" stroke-width="4" paint-order="stroke">${i+1}</text>`;}).join('');
 const plan=`<section class="sheetpg draft214 plan214 route215" data-saved-water238>${kitHeader214(p,{name:'Общий план квартиры'},'Сохранённые трассы воды и канализации','ВК-Т')}<div class="drawing214"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${base}${routes.map(x=>routePath238(x.route,T)).join('')}${labels}</svg></div><footer><p>Трубы по полу. ХВС — синий, ГВС — красный, канализация — пунктир. Номера соответствуют ведомости.</p></footer></section>`;
 let table='';for(let j=0;j<rows.length;j+=16)table+=`<section class="sheetpg draft214 schedule214" data-water-schedule238>${kitHeader214(p,{name:'Общий план квартиры'},'Ведомость сохранённых трасс','ВК-ТВ')}<table class="t"><thead><tr><th>№</th><th>Трасса</th><th>Тип</th><th>Диаметр</th><th>Длина, м</th><th>Начало → конец, мм</th><th>Уклон, мм/м</th></tr></thead><tbody>${rows.slice(j,j+16).join('')}</tbody></table><footer><p>Длины по сохранённой геометрии, без запаса. «—» — параметр не задан. Высоты от пола.</p></footer></section>`;return plan+table;
}
const serviceUIBase238=serviceUI;
serviceUI=function(){serviceUIBase238();const r=S.serviceDraft||serviceCurrent();if(!r||!WATER238.has(r.type))return;const el=document.getElementById('servicePanel'),field=el.querySelector('fieldset');if(!field)return;const label=document.createElement('label');label.className='field';label.innerHTML='<span>Диаметр трубы, мм</span><input type="number" min="1" max="1000" step="1" data-service-field="diameter238" value="'+(+r.diameter238||'')+'" placeholder="Не задан">';field.prepend(label);const note=document.createElement('p');note.className='note';note.textContent='Длины в ведомости — только по сохранённым трассам, без запаса. Добавьте все ветви ХВС, ГВС и канализации.';field.prepend(note);};
// Final document assembly: saved plumbing paths and stable sheet numbers after all layout operations.
const reportBase238=reportParts215;
reportParts215=function(p,kind){const html=reportBase238(...arguments),d=new DOMParser().parseFromString(html,'text/html');if(kind==='plumb')d.body.insertAdjacentHTML('beforeend',waterSheets238(exportProject211(p)));const pages=[...d.body.children].filter(x=>x.classList.contains('sheetpg'));pages.forEach((el,i)=>el.dataset.sheetno229=`${i+1} из ${pages.length}`);return d.body.innerHTML;};
window.__reports215.build=reportParts215;
window.__engineering238={workItemMatch:workItemMatch238,waterRoutes:waterRoutes238,waterSummary:waterSummary238,pipeCalc,routeSheet:routeSheet215};
