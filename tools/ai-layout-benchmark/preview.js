(() => {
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
  dialog.append(title,file,scope,note,svg,explanation,close);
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
    svg.replaceChildren();
    if(!source || source!==S.project) {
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
      polygon(box,outside?'#f7a8a0aa':'#79c499aa',outside?'#b42318':'#16734a');
    }
    note.textContent='Серый — исходная мебель. Зелёный — предложение. Красный — выход за контур. Предметов: '+shown.length+'.';
    explanation.textContent=proposal?.explanation||'';
  }

  button.onclick = () => {
    source=S.project;
    proposal=null;
    file.value='';
    scope.replaceChildren(new Option('Вся квартира',''));
    source?.rooms.forEach((room,i)=>scope.add(new Option(room.name,'R'+(i+1))));
    dialog.showModal();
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
