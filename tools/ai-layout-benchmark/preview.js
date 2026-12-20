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
    })),catalog:CAT.filter(c=>c.furn&&c.w&&c.d&&c.h).map(c=>pick(c,['t','n','w','d','h','mount','built']))};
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
        body:JSON.stringify({snapshot:digest,scene:exportScene(frozen),model:model.value,room:scope.value,wishes:wishes.value})});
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
      if(!room || !def?.furn || ['w','d','h'].some(key=>item[key]!==def[key])) {
        progress.textContent='Вариант содержит несовместимые предметы.';
        return;
      }
      const obj={...pick(item,['type','x','y','w','d','h','ang','mount']),id:uid(),free:true};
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
  dialog.append(title,file,scope,wishes,model,generate,progress,note,svg,explanation,apply,close);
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
        if(byType[item.type]?.furn && Number.isFinite(item.x) && Number.isFinite(item.y)) {
          polygon(furnBox(item).c,'#ced4da','#666');
        }
      }
    }
    const shown = proposal?.items.filter(item=>rooms.some(r=>r.id===item.room)) || [];
    for(const item of shown) {
      const room=rooms.find(r=>r.id===item.room).room;
      const box=furnBox(item).c;
      const outside=area242(polygonClipping.difference([box],[room.points]))>1;
      const flagged=outside || (proposal?.issues||[]).some(issue=>item.id && (issue===item.room+': '+item.id || issue.startsWith(item.room+': '+item.id+' —')));
      polygon(box,flagged?'#f7a8a0aa':'#79c499aa',flagged?'#b42318':'#16734a');
    }
    note.textContent='Серый — исходная мебель. Зелёный — предложение. Красный — обнаружено нарушение. Предметов: '+shown.length+'.';
    explanation.textContent=[proposal?.explanation,...(proposal?.issues||[]),...(proposal?.unknown||[])].filter(Boolean).join(' · ');
  }

  button.onclick = async () => {
    source=editor.project;
    proposal=null;
    file.value='';
    scope.replaceChildren(new Option('Вся квартира',''));
    source?.rooms.forEach((room,i)=>scope.add(new Option(room.name,'R'+(i+1))));
    progress.textContent="";
    dialog.showModal();
    if(local) {try {model.replaceChildren(...(await status()).models.map(name=>new Option(name,name)));} catch {progress.textContent="Локальный сервер недоступен.";}}
    draw();
  };
  scope.onchange=draw;
  file.onchange=async () => {
    try {
      const input=file.files[0];
      if(!input || input.size>1000000) throw Error();
      const data=JSON.parse(await input.text());
      const items=Array.isArray(data)?data:data.items;
      if(!Array.isArray(items) || items.length>300 || items.some(item=>
        !item || !byType[item.type]?.furn || !/^R[1-9]\d*$/.test(item.room) ||
        !['x','y','w','d','h','ang','mount'].every(key=>Number.isFinite(item[key])) ||
        ['w','d','h'].some(key=>item[key]<=0))) throw Error();
      proposal={items,explanation:typeof data.explanation==='string'?data.explanation:''};
      draw();
    } catch {
      proposal=null;
      draw();
      note.textContent='Файл не соответствует формату экспериментальной планировки.';
    }
  };
})();
