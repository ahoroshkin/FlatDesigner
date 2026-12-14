from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v248.html").read_text()

def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)

replace('const APP_VER="v248", APP_DATE="14.12.2026"',
        'const APP_VER="v249", APP_DATE="14.12.2026"')

replace('function editDestination248(it) {\n  const c=byType[it.type];',
        '''function editDestination248(it,r=room()) {
  const c=byType[it.type];
  if(!c) return null;
  if(c.opening){
    const wid=it.wid||r?.wids?.[it.wall];
    const isNew=!!srcOf(S.project)&&wid!=null&&!isOldWall(S.project,wid);
    return isNew?{work:"part",label:"Новые перегородки"}:{work:"src",label:"Исходный план"};
  }
  if(itemPlane(r,it)==="ceiling") return {work:"lite",view:"ceil",label:"Потолок"};
  if(itemPlane(r,it)==="floor") return {work:"rooms",view:"floor",label:"Пол"};''')
replace('  if(it.type==="switch") return {work:"sw",label:"Выключатели"};\n  return null;',
        '''  if(it.type==="switch") return {work:"sw",label:"Выключатели"};
  if(it.type==="panel") return {work:"panel",label:"Щиток"};
  if(c.g==="Сантехника") return {work:"plumb",label:"Сантехника"};
  if(c.g==="Инженерия") return {work:"rad",label:"Радиаторы и климат"};
  return {work:"rooms",label:"Итоговый план"};''')

replace('''  const destination=editDestination248(it);
  if(!destination) return false;
  const panel=editPanel248(in3D), reason=editLocked248(r,it)||message;
  const locked=!layerEditable195(r,it);
  const title=locked?"Разрешить правку и открыть «"+destination.label+"»":"Открыть «"+destination.label+"»";
  panel.innerHTML=`<p role="status"><b>${esc(byType[it.type].n)}</b> · ${esc(r.name)}<br>${esc(reason)}</p>
    <div class="btnrow">${S.ro||window.OBM_RO?"":`<button class="btn pri" data-edit-route-go248="${esc(it.id)}">${title}</button>`}
    <button class="btn" data-edit-route-close248>Закрыть</button></div>`;
  panel.hidden=false;
  return true;''',
        '''  const destination=editDestination248(it,r);
  if(!destination) return false;
  confirmEdit249({
    in3D,
    title:byType[it.type].n+" · "+r.name,
    reason:editLocked248(r,it)||message||"В текущем виде предмет недоступен для перемещения.",
    mode:destination.label,
    extra:!layerEditable195(r,it)?"Правка слоя будет включена.":"",
    accept:S.ro||window.OBM_RO?null:()=>openEditFromMode248(it.id)
  });
  return true;''')
replace('  const {r,it}=target, destination=editDestination248(it);',
        '  const {r,it}=target, destination=editDestination248(it,r);')
replace('  workPick(destination.work);\n  setVMode("plan");',
        '  workPick(destination.work);\n  setVMode(destination.view||"plan");')
replace('const candidates=r.items.filter(editDestination248);','const candidates=r.items.filter(it=>editDestination248(it,r));')
replace('Выберите предмет, чтобы открыть его на плане.','Выберите предмет, чтобы перейти к его редактированию.')
replace('В видимых помещениях нет розеток, выключателей или мебели.','В видимых помещениях нет объектов для редактирования.')
replace('Общий вид служит для обзора. Для перемещения откройте предмет на итоговом плане.','В общем виде предметы доступны для обзора.')
replace('suggestEdit248(F.r,F.it,false,"Для перемещения откройте предмет на итоговом плане.")','suggestEdit248(F.r,F.it,false,"Для перемещения нужен другой вид.")')
replace('  if(!viewOnly&&!reason) return false;', '  if(!viewOnly&&!reason&&(v3Movable({...F,c:byType[F.it.type]})||v3WallMovable({...F,c:byType[F.it.type]}))) return false;')
replace('Сейчас открыт просмотр 3D. Для точного перемещения откройте предмет на плане.','Для редактирования этого предмета откройте его на чертеже.')
replace('    if(!only&&S.vmode!=="ceil"&&isFree(c)&&!c.furn&&itemPlane(r,it)==="ceiling"&&!(lightPlan196()&&lightItem198(it))){      // свет и всё потолочное — только в режиме «Потолок»\n      const pts=c.linear?(()=>{ const e=linEnds(it); return [e.a,e.b,[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]]; })():(c.array&&isArr(it))?arrPts(it):[[+it.x||0,+it.y||0]];\n      if(pts.some(q=>{ const g=W2S(T,q); return Math.hypot(g[0]-sp[0],g[1]-sp[1])<R; })&&(!S._chT||Date.now()-S._chT>4000)){\n        S._chT=Date.now(); hint("Свет и всё на потолке правится в режиме «Потолок» — кнопка вверху",2800); }\n      continue; }',
        '''    if(!only&&S.vmode!=="ceil"&&isFree(c)&&!c.furn&&itemPlane(r,it)==="ceiling"&&!(lightPlan196()&&lightItem198(it))){
      if(ceilingEditHit249(r,it,c,sp)) return {kind:"editBlocked248",iid:it.id,reason:"Потолочные объекты редактируются в виде «Потолок»."};
      continue;
    }''')
replace('      if(hh){ selectLightRoom196(rr.id);', '      if(hh?.kind==="editBlocked248") return hh;\n      if(hh){ selectLightRoom196(rr.id);')
replace('    const it=hit?.kind==="item"&&r.items[hit.i];',
        '    if(hit?.kind==="editBlocked248") return hit;\n    const it=hit?.kind==="item"&&r.items[hit.i];')
replace('if(!h.__lk){ h.__lk=1; hint(sgm,3600); }\n    if(gesture&&downPt){ S.view.ox=gesture.ox+(sp[0]-downPt[0]); S.view.oy=gesture.oy+(sp[1]-downPt[1]); render(); }',
        'if(!h.__lk){ h.__lk=1; suggestStructure249(r,h,sgm); }')
replace('if(ol){ if(!h.__lk){ h.__lk=1; hint(ol,3400); } if(gesture&&downPt){ S.view.ox=gesture.ox+(sp[0]-downPt[0]); S.view.oy=gesture.oy+(sp[1]-downPt[1]); render(); } return; }',
        'if(ol){ if(!h.__lk){ h.__lk=1; suggestEdit248(r,oi,false,ol); } return; }')
replace('if(lk){ if(!h.__lk){ h.__lk=1; hint(lk,3400); } return; }',
        'if(lk){ if(!h.__lk){ h.__lk=1; suggestEdit248(r,it,false,lk); } return; }')
replace('    if(!h.__lk){ h.__lk=1; hint(STRUCT_MSG,3000); }\n    if(gesture&&downPt&&S.vmode!=="wall"){ S.view.ox=gesture.ox+(sp[0]-downPt[0]); S.view.oy=gesture.oy+(sp[1]-downPt[1]); render(); }',
        '    if(!h.__lk){ h.__lk=1; suggestStructure249(r,h,STRUCT_MSG); }')
anchor = 'document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor, (root / "tools/edit_confirmation249.js").read_text() + "\n" + anchor)
replace('<section id="h1">', '<section id="h1"><p><b>v249.</b> Когда объект редактируется в другом режиме, нажмите «Да» для перехода к нему или «Нет», чтобы остаться на текущем виде.</p>')
(root / "index.html").write_text(source)
(root / "obmerka-v249.html").write_text(source)
