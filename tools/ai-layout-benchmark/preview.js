(() => {
  const editor=window.__aiLayoutEditor;
  if(!editor)return;
  const {byType,CAT,furnBox,polygonClipping,area242,furnitureConflicts242,uid}=editor;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn';
  button.textContent = 'ИИ-планировка';
  button.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:20';
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'width:min(720px,94vw);max-height:90vh;overflow:auto';
  const title = document.createElement('h2');
  title.textContent = 'ИИ-планировка';
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.multiple=true;
  file.setAttribute('aria-label','JSON экспериментального варианта');
  const scope = document.createElement('select');
  scope.setAttribute('aria-label','Область предпросмотра');
  const note = document.createElement('p');
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.style.cssText = 'width:100%;height:min(55vh,480px);background:#f7f7f7';
  const explanation = document.createElement('p');
  const close = document.createElement('button');
  close.textContent = 'Закрыть';
  close.onclick = () => dialog.close();
  const wishes = document.createElement('textarea');
  wishes.placeholder='Пожелания к планировке';
  wishes.maxLength=3000;
  const model=document.createElement('select');
  model.setAttribute('aria-label','Модель Gemini');
  const generate=document.createElement('button');
  generate.textContent='Сгенерировать';
  const apply=document.createElement('button');
  apply.textContent='Применить';
  apply.disabled=true;
  const progress=document.createElement('p');
  progress.setAttribute('role','status');
  const local=location.origin==='http://127.0.0.1:8764';
  for(const control of [wishes,model,generate]) control.hidden=!local;
  const furnishing=document.createElement('select');
  furnishing.setAttribute('aria-label','Способ комплектации');
  furnishing.replaceChildren(new Option('Смешанный режим','mixed'),new Option('Только готовая мебель','ready'),
    new Option('Приоритет мебели на заказ','custom'));
  function checkbox(title, checked=false){
    const label=document.createElement('label'), input=document.createElement('input');
    input.type='checkbox';input.checked=checked; label.append(input, title);
    return {label,input};
  }
  const replacements=checkbox('Разрешить замену моделей');
  const capacity=checkbox('Оптимизировать вместимость хранения',true);
  const mark=checkbox('Выделить мебель на заказ',true);
  const customOnly=checkbox('Только заказная мебель');
  const report=document.createElement('p');
  let furnitureProfiles={types:{}};
  const sheet=document.createElement('style');
  sheet.textContent=':root.ai-order-hide .ai-order-mark{display:none}:root.ai-order-only .ai-ready-furniture{display:none}';
  document.head.append(sheet);
  function refreshFilters(){
    document.documentElement.classList.toggle('ai-order-hide',!mark.input.checked);
    document.documentElement.classList.toggle('ai-order-only',customOnly.input.checked);
    draw();
  }
  for(const control of [mark,customOnly])control.input.onchange=refreshFilters;
  function customSizeValid(item,def){
    const spec=item.furnitureSpec, p=furnitureProfiles.types[item.type];
    return p && spec?.category==='custom' && !item.productId && !item.sku && !item.model &&
      spec.mountingGapMm===p.gap && ['w','d','h'].every(k=>{
        if(item[k]!==spec.final?.[k])return false;
        const axis=p.axes[k];
        if(item[k]===def[k])return true;
        return axis&&item[k]>=axis[0]&&item[k]<=axis[2]&&(item[k]-axis[0])%axis[3]===0;
      });
  }
  const alternatives=document.createElement('select');
  alternatives.setAttribute('aria-label','Вариант расстановки');
  alternatives.hidden=true;
  const classification=document.createElement('details');
  const classificationTitle=document.createElement('summary');
  classificationTitle.textContent='Категория и фиксация существующей мебели';
  const objectSelect=document.createElement('select');
  objectSelect.setAttribute('aria-label','Предмет мебели');
  const category=document.createElement('select');
  category.setAttribute('aria-label','Категория мебели');
  category.replaceChildren(new Option('Стандартная','standard'),new Option('Реальный товар','product'),
    new Option('Индивидуального изготовления','custom'),new Option('Модульная','modular'),new Option('Мебель заказчика','customer'));
  const dimensionsLock=checkbox('Сохранить размеры предмета');
  const positionLock=checkbox('Закрепить положение');
  const saveCategory=document.createElement('button');
  saveCategory.textContent='Сохранить категорию и фиксацию';
  classification.append(classificationTitle,objectSelect,category,dimensionsLock.label,positionLock.label,saveCategory);
  function selectedObject(project) {
    return project?.rooms.flatMap(r=>(r.items||[]).map(item=>({room:r,item})))
      .find(row=>row.item.id===objectSelect.value);
  }
  objectSelect.onchange=()=>{
    const row=selectedObject(source);
    if(!row)return;
    const {item}=row,spec=item.furnitureSpec||{};
    category.value=item.model?.m?'product':spec.category||'standard';
    dimensionsLock.input.checked=spec.resizable===false;
    positionLock.input.checked=Boolean(spec.lockedPosition||item.locked||item.fixed);
  };
  saveCategory.onclick=()=>{
    if(!source || source!==editor.project || window.OBM_RO)return;
    const before=JSON.stringify(source),next=JSON.parse(before);
    const row=selectedObject(next);
    if(!row)return;
    const {room,item}=row;
    if((category.value==='product')!==Boolean(item.model?.m)){
      progress.textContent='Категория товара определяется выбранной в каталоге моделью.';
      return;
    }
    const def=byType[item.type],size={w:item.w||def.w,d:item.d||def.d,h:item.h||def.h};
    const old=item.furnitureSpec||{};
    item.furnitureSpec={...old,id:item.id,room:room.id,name:old.name||def.n,category:category.value,
      original:old.original||size,final:size,resizable:!dimensionsLock.input.checked,lockedPosition:positionLock.input.checked,
      configuration:old.configuration||'rectangular',mountingGapMm:old.mountingGapMm??null,
      reason:old.reason||'Категория задана пользователем',constructionStatus:old.constructionStatus||'unknown',
      materials:old.materials??null,interior:old.interior??null,cost:old.cost??null,comments:old.comments||''};
    editor.apply(next,before);
    source=editor.project;proposal=null;draw();
    progress.textContent='Настройки предмета сохранены. Изменение можно отменить.';
  };
  let loaded=[];
  alternatives.onchange=()=>{proposal=loaded[Number(alternatives.value)]?.proposal||null;draw();};
  async function snapshot(project) {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(project)));
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const pick=(item,keys)=>Object.fromEntries(keys.filter(k=>item[k]!=null).map(k=>[k,item[k]]));
  function exportScene(project) {
    return {units:'mm',rooms:project.rooms.map((r,i)=>({
      ...pick(r,['points','ceiling','thickness','wallT','wopen','wids']),id:'R'+(i+1),
      fixed:(r.items||[]).map(it=>byType[it.type]?.furn&&Number.isFinite(it.x)&&Number.isFinite(it.y) ?
        {...pick(it,['type','x','y','ang','mount']),w:furnBox(it).w,d:furnBox(it).d,h:it.h||byType[it.type].h} :
        pick(it,['type','wall','wid','t','h','w','oh','d','hinge','swingDir','tref','wallGap']))
    })),products:editor.products(),catalog:CAT.filter(c=>c.furn&&c.w&&c.d&&c.h).map(c=>pick(c,['t','n','w','d','h','mount','built']))};
  }
  async function status() {
    const response=await fetch('/ai-layout/status',{cache:'no-store'});
    if(!response.ok) throw Error();
    return response.json();
  }
  generate.onclick=async()=>{
    if(!source || source!==editor.project) return;
    generate.disabled=true;
    apply.disabled=true;
    file.disabled=true;
    progress.textContent='Подготовка снимка';
    const interval=setInterval(async()=>{
      try {const state=await status(); if(state.stages.length) progress.textContent=state.stages.join(' → ');}
      catch {}
    },800);
    try {
      const frozen=JSON.parse(JSON.stringify(source));
      const digest=await snapshot(frozen);
      const response=await fetch('/ai-layout/generate',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({snapshot:digest,scene:exportScene(frozen),model:model.value,room:scope.value,wishes:wishes.value,sizing:{mode:furnishing.value,replaceModels:replacements.input.checked,capacity:capacity.input.checked}})});
      const result=await response.json();
      if(!response.ok) throw Error(result.error);
      proposal=result;
      draw();
      progress.textContent=result.stages.join(' → ');
    } catch (error) {
      progress.textContent=error.message||'Ошибка локального сервера.';
    } finally {clearInterval(interval);generate.disabled=false;file.disabled=false;}
  };
  apply.onclick=async()=>{
    const candidate=proposal, project=editor.project;
    if(window.OBM_RO || !candidate?.snapshot || !project || !candidate.items.length) return;
    const before=JSON.stringify(project);
    if(await snapshot(project)!==candidate.snapshot || editor.project!==project || JSON.stringify(project)!==before) {
      progress.textContent='Проект изменился. Сформируйте новый вариант.';
      return;
    }
    const next=JSON.parse(before);
    const added=[];
    for(const item of candidate.items) {
      const room=next.rooms[Number(item.room.slice(1))-1], def=byType[item.type];
      const custom=customSizeValid(item,def);
      const product=item.furnitureSpec?.category==='product';
      if(!room || !def?.furn || (!custom&&!product&&['w','d','h'].some(key=>item[key]!==def[key]))) {
        progress.textContent='Вариант содержит несовместимые предметы.';
        return;
      }
      const obj={...pick(item,['type','x','y','w','d','h','ang','mount']),id:uid(),free:true};
      if(product&&!editor.applyProduct(room,obj,item.productId)){
        progress.textContent='Каталожный товар или его размеры больше не совпадают.';
        return;
      }
      if(custom||product)obj.furnitureSpec={...item.furnitureSpec,id:obj.id,room:room.id,name:def.n};
      if(custom){
        const d=item.furnitureSpec.mountingGapMm;
        const envelope=furnBox({...item,w:item.w+2*d,d:item.d+2*d}).c;
        if(area242(polygonClipping.difference([envelope],[room.points]))>1){
          progress.textContent='Не выдержан монтажный зазор заказной мебели.';
          return;
        }
      }
      if(obj.mount<0 || obj.mount+obj.h>room.ceiling) {progress.textContent='Нарушена высота установки.';return;}
      room.items.push(obj);
      added.push({room,obj});
    }
    if(added.some(({room,obj})=>furnitureConflicts242(next,obj,obj.id,null,room).length)) {
      progress.textContent='Штатная проверка выявила пересечения. Применение остановлено.';
      return;
    }
    if(!confirm('Добавить '+added.length+' предметов одним действием?')) return;
    editor.apply(next,before);
    dialog.close();
  };
  dialog.append(title,file,alternatives,scope,classification,wishes,model,furnishing,replacements.label,capacity.label,generate,progress,
    mark.label,customOnly.label,note,svg,report,explanation,apply,close);
  document.body.append(button,dialog);

  let proposal = null;
  let source = null;
  function polygon(points, color, stroke) {
    const element = document.createElementNS(svg.namespaceURI,'polygon');
    element.setAttribute('points',points.map(p=>p.join(',')).join(' '));
    element.setAttribute('fill',color);
    element.setAttribute('stroke',stroke);
    element.setAttribute('vector-effect','non-scaling-stroke');
    svg.append(element);
  }

  function draw() {
    apply.disabled=!proposal?.snapshot || !proposal.items.length || Boolean(proposal.issues?.length);
    svg.replaceChildren();
    if(!source || source!==editor.project) {
      note.textContent = 'Откройте проект заново для предпросмотра.';
      return;
    }
    const rooms = source.rooms.map((room,i)=>({room,id:'R'+(i+1)}))
      .filter(({id})=>!scope.value||id===scope.value);
    const points = rooms.flatMap(({room})=>room.points);
    if(!points.length) return;
    const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys);
    svg.setAttribute('viewBox',[x-200,y-200,Math.max(...xs)-x+400,Math.max(...ys)-y+400].join(' '));
    for(const {room} of rooms) {
      polygon(room.points,'white','#484848');
      for(const item of room.items || []) {
        if(customOnly.input.checked&&item.furnitureSpec?.category!=='custom')continue;
        if(byType[item.type]?.furn && Number.isFinite(item.x) && Number.isFinite(item.y)) {
          polygon(furnBox(item).c,'#ced4da',item.furnitureSpec?.category==='custom'&&mark.input.checked?'#e77616':'#666');
        }
      }
    }
    const shown = proposal?.items.filter(item=>rooms.some(r=>r.id===item.room)) || [];
    for(const item of shown) {
      const custom=item.furnitureSpec?.category==='custom';
      if(customOnly.input.checked&&!custom)continue;
      const room=rooms.find(r=>r.id===item.room).room;
      const box=furnBox(item).c;
      const outside=area242(polygonClipping.difference([box],[room.points]))>1;
      const flagged=outside || (proposal?.issues||[]).some(issue=>item.id && (issue===item.room+': '+item.id || issue.startsWith(item.room+': '+item.id+' —')));
      polygon(box,flagged?'#f7a8a0aa':'#79c499aa',flagged?'#b42318':custom&&mark.input.checked?'#e77616':'#16734a');
      if(custom&&mark.input.checked){const tag=document.createElementNS(svg.namespaceURI,'text');tag.setAttribute('x',item.x);tag.setAttribute('y',item.y);tag.setAttribute('font-size','100');tag.setAttribute('fill','#a94a08');tag.textContent='З';svg.append(tag);}
    }
    note.textContent='Серый — исходная мебель. Зелёный — предложение. Красный — обнаружено нарушение. Предметов: '+shown.length+'.';
    const counts=proposal?.furniture?.counts||{ready:shown.filter(i=>!i.furnitureSpec||['standard','product'].includes(i.furnitureSpec.category)).length,
      custom:shown.filter(i=>i.furnitureSpec?.category==='custom').length,
      modular:shown.filter(i=>i.furnitureSpec?.category==='modular').length,
      customer:shown.filter(i=>i.furnitureSpec?.category==='customer').length};
    const summary=proposal?.furniture;
    const modifications=shown.filter(i=>i.furnitureSpec?.category==='custom').map(i=>{
      const s=i.furnitureSpec;
      return (byType[i.type]?.n||i.type)+' '+['w','d','h'].map(k=>s.original?.[k]).join('×')+' → '+['w','d','h'].map(k=>i[k]).join('×')+' мм. '+(s.reason||'');
    });
    report.textContent=shown.length?['Готовых '+counts.ready,'На заказ '+counts.custom,'Модульных '+counts.modular,
      'Заказчика '+counts.customer,summary?'Габаритный объём хранения '+summary.storageVolumeM3.toFixed(2)+' м³. Полезная вместимость не рассчитана.':'',...modifications].filter(Boolean).join(' · '):'';
    explanation.textContent=[proposal?.explanation,...(proposal?.issues||[]),...(proposal?.unknown||[])].filter(Boolean).join(' · ');
  }

  button.onclick = async () => {
    source=editor.project;
    proposal=null;
    loaded=[];
    alternatives.hidden=true;
    objectSelect.replaceChildren(...(source?.rooms||[]).flatMap(r=>(r.items||[]).filter(i=>byType[i.type]?.furn)
      .map(i=>new Option(r.name+' — '+(i.label||byType[i.type].n),i.id))));
    classification.hidden=!objectSelect.options.length;
    objectSelect.onchange();
    file.value='';
    scope.replaceChildren(new Option('Вся квартира',''));
    source?.rooms.forEach((room,i)=>scope.add(new Option(room.name,'R'+(i+1))));
    progress.textContent="";
    dialog.showModal();
    if(local) {try {const state=await status();furnitureProfiles=state.furnitureProfiles;model.replaceChildren(...state.models.map(name=>new Option(name,name)));} catch {progress.textContent="Локальный сервер недоступен.";}}
    draw();
  };
  scope.onchange=draw;
  file.onchange=async () => {
    try {
      const files=[...file.files];
      if(!files.length||files.length>8)throw Error();
      loaded=await Promise.all(files.map(async input=>{
        if(input.size>1000000)throw Error();
        const data=JSON.parse(await input.text());
        const items=Array.isArray(data)?data:data.items;
        if(!Array.isArray(items) || items.length>300 || items.some(item=>
          !item || !byType[item.type]?.furn || !/^R[1-9]\d*$/.test(item.room) ||
          !['x','y','w','d','h','ang','mount'].every(key=>Number.isFinite(item[key])) ||
          ['w','d','h'].some(key=>item[key]<=0))) throw Error();
        const count=items.filter(i=>i.furnitureSpec?.category==='custom').length;
        return {name:input.name+' · на заказ '+count,
          proposal:{items,furniture:data.furniture,explanation:typeof data.explanation==='string'?data.explanation:''}};
      }));
      alternatives.replaceChildren(...loaded.map(({name},i)=>new Option(name,String(i))));
      alternatives.hidden=loaded.length<2;
      proposal=loaded[0].proposal;
      draw();
    } catch {
      proposal=null;
      draw();
      note.textContent='Файл не соответствует формату экспериментальной планировки.';
    }
  };
})();
