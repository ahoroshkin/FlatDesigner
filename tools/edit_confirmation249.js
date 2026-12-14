function confirmEdit249(options) {
  const {in3D=false,title,reason,mode,extra="",accept}=options;
  const panel=editPanel248(in3D);
  panel.innerHTML=`<p role="status"><b>${esc(title)}</b><br>${esc(reason)}</p>
    ${accept?`<p>Перейти в режим «${esc(mode)}»?</p>
    ${extra?`<p>${esc(extra)}</p>`:""}`:""}
    <div class="btnrow">${accept?'<button class="btn pri" data-edit-confirm249>Да</button>':""}
    <button class="btn" data-edit-route-close248>${accept?"Нет":"Закрыть"}</button></div>`;
  panel.querySelector("[data-edit-confirm249]")?.addEventListener("click",()=>{
    panel.hidden=true;
    accept();
  },{once:true});
  panel.hidden=false;
}

function ceilingEditHit249(r,it,c,sp) {
  if(S.mode!=="view"||!layerOnIt(r,it)) return false;
  const T=S.view;
  if(c.linear){
    const e=linEnds(it);
    return projSeg(sp,W2S(T,e.a),W2S(T,e.b)).dist<12;
  }
  const points=c.array&&isArr(it)?arrPts(it):[itemPos(r,it).pos];
  return points.some(q=>{
    const g=W2S(T,q);
    return Math.hypot(g[0]-sp[0],g[1]-sp[1])<16;
  });
}

function suggestStructure249(r,h,message) {
  if(!h||!r) return false;
  const p=S.project,walls=srcOf(p), fromSource=/^(srcwallE|srcnode)$/.test(h.kind);
  const old=fromSource||!walls||(h.kind==="netwall"?isOldWall(p,h.id):h.kind==="netnode"?isOldNode(p,h.id):true);
  const work=old?"src":"part", label=old?"Исходный план":"Новые перегородки";
  const layerLocked=S.editLayers195?.obmer===false;
  confirmEdit249({
    title:h.kind==="netnode"||h.kind==="srcnode"||h.kind==="vertex"?"Угол стены":"Стена",
    reason:message,
    mode:label,
    extra:layerLocked?"Правка слоя обмеров будет включена.":"",
    accept:S.ro||window.OBM_RO?null:()=>{
      if(S.uiMode==="field"&&work!=="src") applyMode("office");
      if(layerLocked){ S.editLayers195.obmer=true; policySave195(); }
      S.roomId=r.id; workPick(work); setVMode("plan");
      const source=srcOf(p);
      const isWall=h.kind==="netwall"||h.kind==="srcwallE";
      const isNode=h.kind==="netnode"||h.kind==="srcnode";
      const entries=isWall?source?.net.walls:source?.net.nodes;
      if(old&&(isWall||isNode)&&entries?.some(x=>x.id===h.id)){
        const kind=isWall?"srcwallE":"srcnode";
        S.sel={kind,id:h.id}; openSheet(kind); render();
      }else if(!old&&(isWall||isNode)){
        S.sel={kind:h.kind,id:h.id}; openSheet(h.kind); render();
      }
    }
  });
  return true;
}
