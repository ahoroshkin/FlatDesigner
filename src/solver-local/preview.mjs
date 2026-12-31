/* A read-only plan preview for the local solver. Coordinates and envelopes
 * come from the result, not from an illustrative furniture image. */
import {roomPolygon,boxPolygon,validBox} from './geometry.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number.isFinite(n)?Number(n.toFixed(2)):0;
const type=i=>String(i.semanticType??i.type??'');
const names={bed:'Кровать',wardrobe:'Шкаф',desk:'Рабочий стол',sofa:'Диван',tv:'Телевизор',table:'Стол',chair:'Стул',bath:'Ванна',toilet:'Унитаз',sink:'Раковина','washing-machine':'Стиральная машина','base-cabinet':'Тумба',refrigerator:'Холодильник','kitchen-sink':'Мойка',dishwasher:'ПММ',cooktop:'Варочная','corner-cabinet':'Угловая тумба'};
const codes={bed:'КР',wardrobe:'ШК',desk:'РС',sofa:'ДИВ',tv:'ТВ',table:'СТ',chair:'С',bath:'ВАН',toilet:'УН',sink:'РАК','washing-machine':'СМ','base-cabinet':'КУХ',refrigerator:'ХОЛ','kitchen-sink':'МОЙ',dishwasher:'ПММ',cooktop:'ВАР','corner-cabinet':'УГЛ'};
const warningNames={viewing_group_not_placed:"Не найдено подходящее место для ТВ напротив дивана",dining_group_not_placed:"Обеденная группа с необходимым количеством мест не поместилась",electrical_point_obstructed:"Мебель перекрывает электроточку",kitchen_service_unverified:'Не указаны точки воды или канализации',kitchen_service_route_unverified:'Трассы воды и канализации требуют проверки',kitchen_corner_measurement_required:'Требуется замер и проверка углового модуля',custom_furniture_measurement_required:'Требуется замер заказной мебели',furniture_envelope_confirmation_required:'Эскизная мебель: подтвердите внешний габарит реальной модели',shared_kitchen_sleeping_review:'Спальное место в кухне-гостиной: подтвердите зонирование, приватность и допустимость',optional_not_placed:'Дополнительный предмет не поместился',optional_catalog_or_room_missing:'Нет дополнительной позиции в каталоге',apartment_entry_not_defined:'Вход в квартиру не обозначен',room_portal_not_defined:'Проём помещения не обозначен'};
const label=i=>i.n||i.name||names[type(i)]||type(i)||'Предмет';
const size=i=>[i.w,i.d].map(n=>Math.round(n)).join('×');
const affine=r=>{const a=(Number(r.pos?.rot)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=Number(r.pos?.x)||0,y=Number(r.pos?.y)||0;return p=>[x+p[0]*c-p[1]*s,y+p[0]*s+p[1]*c];};
const poly=(points)=>points.map(p=>p.map(fmt).join(',')).join(' ');
export function renderPlanSvg(scene,variant){
 const rooms=(scene.rooms??[]).filter(r=>roomPolygon(r).length>=3),pts=rooms.flatMap(r=>roomPolygon(r).map(affine(r)));
 if(!pts.length)return '<p>Нет контура помещений.</p>';
 const x0=Math.min(...pts.map(p=>p[0]))-200,y0=Math.min(...pts.map(p=>p[1]))-200,w=Math.max(...pts.map(p=>p[0]))-x0+200,h=Math.max(...pts.map(p=>p[1]))-y0+200;
 const drawing=[];
 for(const r of rooms){
   const f=affine(r),p=roomPolygon(r);
   drawing.push('<polygon points="'+poly(p.map(f))+'" fill="#f3f0e9" stroke="#334155" stroke-width="42"><title>'+esc(r.name)+'</title></polygon>');
 }
 for(const r of rooms){
   const f=affine(r),items=(variant.items??[]).filter(i=>String(i.roomId)===String(r.id)&&validBox(i));
   for(const o of (scene.openings??[]).filter(i=>String(i.roomId)===String(r.id)&&validBox(i))){
     drawing.push('<polygon points="'+poly(boxPolygon(o).map(f))+'" fill="#dbeafe" fill-opacity=".72" stroke="#4d7fa4" stroke-width="20" stroke-dasharray="55 28"><title>'+esc(o.kind==='portal'?'Зона проёма':o.kind)+'</title></polygon>');
   }
   for(const i of items){
     const t=type(i),isBed=['bed','bed1','bed2'].includes(t),kitchen=!!i.kitchenGroup,fill=i.plannerFixed?'#aab2b8':i.planningTemplate?'#f5d6a5':i.customFurniture?'#d7c6e8':kitchen?'#c3dcd4':isBed?'#e1d8ce':'#d5e0e9',a=(Number(i.ang??i.rot??i.rotation??0))*Math.PI/180;
     const local=(u,v)=>f([i.x+u*Math.cos(a)-v*Math.sin(a),i.y+u*Math.sin(a)+v*Math.cos(a)]);
     drawing.push('<g data-item="'+esc(i.id)+'"><title>'+esc(label(i)+' · '+size(i)+' мм'+(i.mattressWidthMm?' · матрас '+i.mattressWidthMm+'×'+i.mattressLengthMm:''))+'</title><polygon points="'+poly(boxPolygon(i).map(f))+'" fill="'+fill+'" stroke="#526778" stroke-width="18"'+(i.planningTemplate?' stroke-dasharray="45 20"':'')+'/>');
     if(isBed){
       const mw=Math.min(i.w-60,i.mattressWidthMm??i.w-100),md=Math.min(i.d-60,i.mattressLengthMm??i.d-100),top=-i.d/2+Math.min(90,(i.d-md)/2);
       drawing.push('<polygon points="'+poly([local(-mw/2,top),local(mw/2,top),local(mw/2,top+md),local(-mw/2,top+md)])+'" fill="#fffdf7" stroke="#9a8b7b" stroke-width="14"/>');
       const count=mw>1200?2:1,unit=mw/count;
       for(let j=0;j<count;j++){const x=-mw/2+j*unit+50;drawing.push('<polygon points="'+poly([local(x,top+55),local(x+unit-100,top+55),local(x+unit-100,top+365),local(x,top+365)])+'" fill="#eee7da" stroke="#9a8b7b" stroke-width="12"/>');}
     }
     if(i.kitchenCorner)drawing.push('<path d="M '+poly([local(i.w/2,i.d/6),local(i.w/6,i.d/2)]).replace(' ',' L ')+'" fill="none" stroke="#526778" stroke-width="32"/>');
     const c=f([i.x,i.y]);drawing.push('<text x="'+fmt(c[0])+'" y="'+fmt(c[1])+'" font-size="'+Math.min(150,Math.max(85,Math.min(i.w,i.d)/3))+'" text-anchor="middle" dominant-baseline="middle" fill="#172f40" font-weight="650">'+esc(codes[t]??(i.plannerFixed?'●':'•'))+'</text></g>');
   }
 }
 // Meter bar in the same model coordinates as the room drawing.
 const sx=x0+150,sy=y0+h-95;drawing.push('<path d="M '+fmt(sx)+' '+fmt(sy)+' h1000 m-1000 -35 v70 m1000 -70 v70" stroke="#334155" stroke-width="20" fill="none"/><text x="'+fmt(sx+500)+'" y="'+fmt(sy-48)+'" font-size="110" text-anchor="middle">1 м</text>');
 return '<svg role="img" aria-label="План варианта меблировки в миллиметрах" viewBox="'+[x0,y0,w,h].map(fmt).join(' ')+'" xmlns="http://www.w3.org/2000/svg">'+drawing.join('')+'</svg>';
}
export function renderPlannerPreview(scene,result,{title='Предпросмотр автопланировщика',showTabs=true}={}){
 const variants=result.variants??[],sections=variants.map((v,n)=>{
   const items=(v.items??[]).filter(i=>!i.plannerFixed),warnings=[...new Set((v.warnings??[]).map(w=>w.code==='electrical_point_obstructed'?`${warningNames[w.code]} ${w.mark||w.pointId} · ${scene.rooms.find(r=>String(r.id)===String(w.roomId))?.name||w.roomId}`:warningNames[w.code]??w.code))];
   const dining=items.filter(i=>i.diningRole==='chair').length;const tv=items.filter(i=>i.viewingRole==='tv'&&Number.isFinite(i.viewingDistanceMm));const kitchen=items.find(i=>i.kitchenGroup)?.kitchenLayout;const kitchenLabel=kitchen==='L'?'Г-образная кухня':kitchen==='straight'?'Прямая кухня':'';
   const rows=items.map(i=>'<tr><td>'+esc((scene.rooms??[]).find(r=>String(r.id)===String(i.roomId))?.name??i.roomId)+'</td><td>'+esc(label(i))+(i.planningTemplate?' <span class="tag">Эскиз</span>':i.customFurniture?' <span class="tag">На заказ</span>':'')+'</td><td>'+esc(size(i))+'</td><td>'+esc(i.mattressWidthMm?i.mattressWidthMm+'×'+i.mattressLengthMm:'—')+'</td></tr>').join('');
   return '<section class="variant" id="variant-'+n+'"'+(n?' hidden':'')+'><div class="summary"><strong>'+items.length+' предметов</strong>'+(kitchenLabel?'<span>'+kitchenLabel+'</span>':'')+(dining?'<span>Обеденных мест: '+dining+'</span>':'')+(tv.length?'<span>Дистанция до ТВ: '+tv.map(i=>fmt(i.viewingDistanceMm/1000)+' м').join(' / ')+'</span>':'')+'<span>'+ (v.access?.valid?'Проверка проходов пройдена':'Проходы не подтверждены')+'</span><span class="'+(v.requiresReview?'review':'ok')+'">'+(v.requiresReview?'Требует проверки':'Геометрически допустим')+'</span></div><div class="layout"><div class="plan">'+renderPlanSvg(scene,v)+'<div class="legend"><span>Пунктир синий — зона проёма</span><span>Пунктир охры — эскизная мебель</span></div></div><div class="info"><h2>Состав мебели</h2><table><thead><tr><th>Помещение</th><th>Предмет</th><th>Габарит, мм</th><th>Матрас, мм</th></tr></thead><tbody>'+rows+'</tbody></table>'+(warnings.length?'<h2>Что проверить</h2><ul>'+warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+'</div></div></section>';
 }).join('');
 const tabs=showTabs?variants.map((v,n)=>'<button type="button" aria-pressed="'+(n===0)+'" data-variant="'+n+'">Вариант '+(n+1)+'</button>').join(''):'';
 return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style> *{box-sizing:border-box}body{margin:0;background:#f3f5f6;color:#233644;font:15px system-ui,sans-serif}main{max-width:1600px;margin:auto;padding:22px}h1{font-size:24px;margin:0 0 6px}h2{font-size:16px;margin:0 0 12px}.lead{color:#536879;margin:0 0 18px}.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}button{font:inherit;border:1px solid #becad1;background:white;padding:10px 18px;border-radius:7px;cursor:pointer}button[aria-pressed=true]{background:#086a6c;color:white;border-color:#086a6c}.summary{display:flex;gap:18px;flex-wrap:wrap;padding:12px 0}.review,.tag{color:#815218;background:#f9edda;padding:2px 6px;border-radius:4px}.ok{color:#166457}.layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px}.plan,.info{background:white;border:1px solid #d5dde0;border-radius:10px;padding:14px;min-width:0}.plan svg{display:block;width:100%;height:auto;max-height:76vh}.legend{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:#526778;margin:10px 0}.info{overflow:auto}table{border-collapse:collapse;width:100%;font-size:12px}th,td{text-align:left;padding:9px 5px;border-bottom:1px solid #dee5e8;vertical-align:top}th{color:#536879}td:nth-child(n+3){white-space:nowrap}ul{padding-left:18px;line-height:1.55}.info h2:not(:first-child){margin-top:20px}@media(max-width:900px){.layout{grid-template-columns:1fr}main{padding:10px}}[hidden]{display:none!important}</style><main><h1>'+esc(title)+'</h1><p class="lead">Локальный расчёт · эскиз планировки · проект не изменяется</p>'+ (showTabs?'<nav class="tabs" aria-label="Варианты">'+tabs+'</nav>':'')+(sections||'<p>Допустимый вариант не найден.</p><ul>'+(result.unresolved??[]).map(w=>'<li>'+esc(w.code)+'</li>').join('')+'</ul>')+'</main>'+ (showTabs?'<script>document.querySelectorAll("[data-variant]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-variant]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));document.querySelectorAll(".variant").forEach(s=>s.hidden=s.id!=="variant-"+b.dataset.variant)}))</script>':'')+'</html>';
}
