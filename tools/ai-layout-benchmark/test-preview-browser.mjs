import assert from 'node:assert/strict';
const targets=await (await fetch('http://127.0.0.1:9227/json/list')).json();
const socket=new WebSocket(targets[0].webSocketDebuggerUrl);
await new Promise(r=>socket.onopen=r);
let counter=0;
function send(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++counter;
    const listen=e=>{const data=JSON.parse(e.data);if(data.id!==id)return;
      socket.removeEventListener('message',listen);if(data.error)reject(data.error);else resolve(data.result);};
    socket.addEventListener('message',listen);
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
 const reply=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(reply.exceptionDetails)throw Error(JSON.stringify(reply.exceptionDetails));
 return reply.result.value;
}
await send('Page.navigate',{url:'http://127.0.0.1:8764/'});
for(let i=0;i<60;i++){
 if(await evaluate("!!window.__obmTest?.S.project && !!document.querySelector('dialog textarea')"))break;
 await new Promise(r=>setTimeout(r,150));
}
const state=await evaluate(`(async()=>{
  const {S,newProject,undo,allProjects}=window.__obmTest; const plan=newProject('Синтетический тест');
  if(!plan || !plan.rooms)throw Error('newProject result');
  plan.rooms[0].points=[[0,0],[4000,0],[4000,4000],[0,4000]];
  plan.netReady=false;plan.rooms[0].ceiling=2800;plan.rooms[0].items=[];
  S.project=plan;S.roomId=plan.rooms[0].id;
  await [...document.querySelectorAll('button')].find(b=>b.textContent==='ИИ-планировка').onclick();
  const panel=document.querySelector('dialog textarea').closest('dialog');
  const get=label=>[...panel.querySelectorAll('button')].find(b=>b.textContent===label);
  await get('Сгенерировать').onclick();
  if(get('Применить').disabled)throw Error(panel.textContent);
  S.project.rooms[0].ceiling+=1;
  await get('Применить').onclick();
  if(S.project.rooms[0].items.length)throw Error('Изменённый снимок принят');
  S.project.rooms[0].ceiling-=1;
  await get('Сгенерировать').onclick();
  const before=JSON.stringify(S.project);
  const old=window.confirm;window.confirm=()=>true;
  try {await get('Применить').onclick();} finally {window.confirm=old;}
  const added=S.project.rooms[0].items.length;
  if(!added)throw Error(panel.querySelector("[role=status]").textContent);
  await new Promise(resolve=>setTimeout(resolve,900));
  const saved=(await allProjects()).find(p=>p.id===plan.id);
  const stored=saved?.rooms[0].items[0]?.furnitureSpec?.category==='custom';
  const marked=[...panel.querySelectorAll('svg text')].some(label=>label.textContent==='З');
  const controls=[...panel.querySelectorAll('label')];
  const mark=controls.find(label=>label.textContent.includes('Выделить мебель')).querySelector('input');
  mark.checked=false;mark.onchange();
  const hidden=![...panel.querySelectorAll('svg text')].some(label=>label.textContent==='З');
  undo();
  await new Promise(resolve=>setTimeout(resolve,300));
  const recovered=(await allProjects()).find(p=>p.id===plan.id);
  return {added,stored,marked,hidden,restored:JSON.stringify(recovered)===before&&S.project.rooms[0].items.length===0};
})()`);
assert.deepEqual(state,{added:1,stored:true,marked:true,hidden:true,restored:true});
socket.close();
console.log(state);
