/* v295: conservative purchase worksheet, using the existing per-surface takeoff. */
function tilePurchase299(p){
 const map=new Map(),warnings=[],seenFloor=new Set();
 const add=(C,room,where)=>{
  if(!C||C.roll||!(C.need>=0)||!(C.withRes>=0))return;const F=C.F,a=Math.min(F.w,F.h),b=Math.max(F.w,F.h),th=+(F.thick||F.th)||0,color=tcolHex(F.col,'#e8e4de'),pack=+F.perBox||0,areaBox=+F.areaBox||0;
  if(!(a>0&&b>0))return;
  const key=JSON.stringify([F.name,a,b,th,color,pack,areaBox]);let v=map.get(key);
  if(!v){v={name:F.name,a,b,th,color,pack,areaBox,area:0,full:0,cut:0,qty:0,rooms:new Set(),where:new Set()};map.set(key,v);}
  v.area+=C.area||0;v.full+=C.full||0;v.cut+=C.cut||0;v.qty+=C.withRes;v.rooms.add(room);v.where.add(where);
 };
 for(const r of objRooms(p)){
  if(r.points.length<3)continue;
  const normalized=(r.tiles||[]).map(z=>tileZoneOnSide297(r,z));
  for(let i=0;i<normalized.length;i++)for(let j=i+1;j<normalized.length;j++){
   const a=normalized[i],b=normalized[j];if(a.wall===b.wall&&rectHit({t1:Math.min(a.t1,a.t2),t2:Math.max(a.t1,a.t2),h1:Math.min(a.h1,a.h2),h2:Math.max(a.h1,a.h2)},{t1:Math.min(b.t1,b.t2),t2:Math.max(b.t1,b.t2),h1:Math.min(b.h1,b.h2),h2:Math.max(b.h1,b.h2)}))warnings.push(r.name);
  }
  for(const z of normalized)add(tileCalc(r,z),r.name,'Стены');
  for(const it of r.items||[])if(it.type==='gkbox')for(const f of boxLayout288(r,it))add(f.C,r.name,'Короба и ниши');
  const t=covTarget(p,r);if(t.z){const key=t.z.id;if(seenFloor.has(key))continue;seenFloor.add(key);const C=covCalc(p,r);if(kindOf(C.F.kind)?.tileLike)add(C,t.rooms.map(x=>x.name).join(', '),'Пол');}
  else if(r.floor||(r.cuts||[]).length){for(const pt of floorParts(p,r)){const C=covCalc(p,r,pt);if(kindOf(C.F.kind)?.tileLike)add(C,r.name,'Пол');}}
 }
 return {groups:[...map.values()].map(v=>({...v,rooms:[...v.rooms],where:[...v.where],boxes:v.pack>0?Math.ceil(v.qty/v.pack):v.areaBox>0?Math.ceil(v.qty*v.a*v.b/1e6/v.areaBox):null})),warnings:[...new Set(warnings)]};
}
function tilePurchaseSheet299(p,stamp){
 const {groups,warnings}=tilePurchase299(p);if(!groups.length)return '';
 const sheets=[];for(let i=0;i<groups.length;i+=9){const g=groups.slice(i,i+9);
 sheets.push(`<section class="sheetpg" data-report-key273="tile"><h1>Раскладка плитки — сводная закупка</h1>${stamp}<p>Стены, пол и короба ГКЛ. Количество с запасом суммируется по поверхностям без повторного использования обрезков. Совпадающие позиции объединяются только по названию, формату, толщине, цвету и упаковке; проверьте артикулы перед заказом.</p>${warnings.length?`<p style="color:#a52a2a"><b>Внимание: пересечение зон облицовки в ${warnings.map(esc).join(', ')}.</b> Количество может быть завышено до устранения пересечений.</p>`:''}<table class="t"><thead><tr><th>Материал</th><th>Где</th><th>Площадь, м²</th><th>Целых</th><th>Подрезаемых заготовок</th><th>К закупке, шт</th><th>Упаковок</th></tr></thead><tbody>${g.map(v=>`<tr><td>${esc(v.name)}<br>${v.a} × ${v.b} мм${v.th?' · '+v.th+' мм':''}<br>${esc(v.color)}</td><td>${v.rooms.map(esc).join(', ')}<br>${v.where.map(esc).join(', ')}</td><td>${m2(v.area)}</td><td>${v.full}</td><td>${v.cut}</td><td><b>${v.qty}</b></td><td>${v.boxes??'—'}</td></tr>`).join('')}</tbody></table><p>«К закупке» — плитки с учётом установленного запаса, до округления на целые коробки. Если известна упаковка, заказывайте указанное количество коробок.</p></section>`);
 }return sheets.join('');
}
