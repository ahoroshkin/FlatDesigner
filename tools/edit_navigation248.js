function editDestination248(it) {
  const c=byType[it.type];
  if(c?.furn) return {work:"furn",label:"Мебель"};
  if(["socket","weak","cable"].includes(it.type)) return {work:"sock",label:"Розетки и выводы"};
  if(it.type==="switch") return {work:"sw",label:"Выключатели"};
  return null;
}

function editLocked248(r,it) {
  if(S.ro||window.OBM_RO) return "Копия открыта только для чтения.";
  if(!layerEditable195(r,it)) return "Правка этого слоя выключена.";
  if(S.uiMode==="field") return "В режиме «Объект» доступны замеры и проёмы.";
  if((S.stage||"final")!=="final") return "В этом режиме редактируется конструкция.";
  return "";
}

function flatEditHit248(sp) {
  if(!S.project?.netReady) return null;
  const active=room();
  const rooms=visibleRooms196().slice().sort((a,b)=>(b===active)-(a===active));
  for(const r of rooms){
    const hit=hitItemsIn0(r,sp,null,false,null);
    const it=hit?.kind==="item"&&r.items[hit.i];
    if(it&&layerOnIt(r,it)&&editDestination248(it)){
      return {kind:"editBlocked248",iid:it.id,reason:"Общий вид служит для обзора. Для перемещения откройте предмет на итоговом плане."};
    }
  }
  return null;
}

function editPanel248(in3D) {
  const host=in3D?$("#v3host"):stage.parentElement;
  let panel=host.querySelector(".edit-route248");
  if(!panel){
    panel=document.createElement("section");
    panel.className="edit-route248";
    panel.setAttribute("aria-label","Переход к редактированию");
    host.append(panel);
  }
  return panel;
}

function suggestEdit248(r,it,in3D=false,message="") {
  const destination=editDestination248(it);
  if(!destination) return false;
  const panel=editPanel248(in3D), reason=editLocked248(r,it)||message;
  const locked=!layerEditable195(r,it);
  const title=locked?"Разрешить правку и открыть «"+destination.label+"»":"Открыть «"+destination.label+"»";
  panel.innerHTML=`<p role="status"><b>${esc(byType[it.type].n)}</b> · ${esc(r.name)}<br>${esc(reason)}</p>
    <div class="btnrow">${S.ro||window.OBM_RO?"":`<button class="btn pri" data-edit-route-go248="${esc(it.id)}">${title}</button>`}
    <button class="btn" data-edit-route-close248>Закрыть</button></div>`;
  panel.hidden=false;
  return true;
}

function openEditFromMode248(iid) {
  const target=v3FindItem(iid);
  if(!target||S.ro||window.OBM_RO) return;
  const {r,it}=target, destination=editDestination248(it);
  if(!destination) return;
  document.querySelectorAll(".edit-route248").forEach(panel=>panel.hidden=true);
  if(V3.open) close3D();
  if(S.uiMode==="field") applyMode("office");
  if(!layerEditable195(r,it)){
    S.editLayers195[layerOfIt(r,it)]=true;
    policySave195();
  }
  S.roomId=r.id;
  workPick(destination.work);
  setVMode("plan");
  const layer=layerOfIt(r,it);
  if(!layerOnIt(r,it)){ S.layers[layer]=true; saveLayers(); }
  S.sel={kind:"item",i:r.items.indexOf(it)};
  renderRooms(); fitView(); openSheet("item"); render();
}

function updateEditPicker248() {
  let button=stage.parentElement.querySelector("[data-edit-picker248]");
  const relevant=S.project&&S.mode==="view"&&!S.ro&&!window.OBM_RO
    &&(S.uiMode==="field"||stageActive()||S.vmode==="flat"||planeMode());
  if(!button&&!relevant) return;
  if(!button){
    button=document.createElement("button");
    button.className="btn edit-picker248";
    button.dataset.editPicker248="";
    button.textContent="Переместить объект";
    stage.parentElement.append(button);
  }
  button.hidden=!relevant;
}

function showEditPicker248() {
  const panel=editPanel248(false);
  const rooms=visibleRooms196().slice().sort((a,b)=>(b.id===S.roomId)-(a.id===S.roomId));
  const options=rooms.map(r=>{
    const candidates=r.items.filter(editDestination248);
    if(!candidates.length) return "";
    return `<optgroup label="${esc(r.name)}">${candidates.map(it=>{
      const c=byType[it.type], name=it.label||markOf(it,c);
      const where=it.wall!=null?" · стена "+(it.wall+1):"";
      return `<option value="${esc(it.id)}">${esc(c.n+" · "+name+where)}</option>`;
    }).join("")}</optgroup>`;
  }).join("");
  panel.innerHTML=`<p role="status">${options?"Выберите предмет, чтобы открыть его на плане.":"В видимых помещениях нет розеток, выключателей или мебели."}</p>
    ${options?`<label class="field"><span>Предмет</span><select data-edit-choice248>${options}</select></label>`:""}
    <div class="btnrow">${options?`<button class="btn pri" data-edit-route-select248>Далее</button>`:""}
    <button class="btn" data-edit-route-close248>Закрыть</button></div>`;
  panel.hidden=false;
}

document.addEventListener("click", e=>{
  const b=e.target.closest("[data-edit-picker248],[data-edit-route-select248],[data-edit-route-go248],[data-edit-route-close248]");
  if(!b) return;
  if(b.hasAttribute("data-edit-picker248")) showEditPicker248();
  if(b.hasAttribute("data-edit-route-close248")) b.closest(".edit-route248").hidden=true;
  if(b.hasAttribute("data-edit-route-select248")){
    const F=v3FindItem(b.closest(".edit-route248").querySelector("[data-edit-choice248]").value);
    if(F) suggestEdit248(F.r,F.it,false,"Для перемещения откройте предмет на итоговом плане.");
  }
  if(b.dataset.editRouteGo248) openEditFromMode248(b.dataset.editRouteGo248);
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape") document.querySelectorAll(".edit-route248").forEach(panel=>panel.hidden=true);
});
const renderBeforeEdit248=render;
render=function(){const result=renderBeforeEdit248(...arguments); updateEditPicker248(); return result;};
const workBeforeEdit248=workPick;
workPick=function(){const panel=stage.parentElement.querySelector(".edit-route248"); if(panel) panel.hidden=true; return workBeforeEdit248(...arguments);};

function guide3DEdit248(h,viewOnly) {
  const F=h?.pick.kind==="item"&&v3FindItem(h.pick.iid);
  if(!F||!editDestination248(F.it)) return false;
  const reason=editLocked248(F.r,F.it);
  if(!viewOnly&&!reason) return false;
  return suggestEdit248(F.r,F.it,true,reason||"Сейчас открыт просмотр 3D. Для точного перемещения откройте предмет на плане.");
}

function updateMirrorView248() {
  const overview=V3.cam==="top"||V3.cam==="iso";
  for(const mirror of REF213.list) mirror.visible=!overview&&!mirror.userData.failed213;
}
