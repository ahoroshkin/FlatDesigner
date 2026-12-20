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
 if(await evaluate("!!window.__obmTest && !!document.querySelector('dialog textarea')"))break;
 await new Promise(r=>setTimeout(r,150));
}
const state=await evaluate(`(async()=>{
  const {S,newProject,undo}=window.__obmTest; const plan=newProject('Синтетический тест');
  if(!plan || !plan.rooms)throw Error('newProject result');
  plan.rooms[0].points=[[0,0],[4000,0],[4000,4000],[0,4000]];
  plan.netReady=false;plan.rooms[0].ceiling=2800;plan.rooms[0].items=[];
  S.project=plan;S.roomId=plan.rooms[0].id;
  const before=JSON.stringify(plan);
  await [...document.querySelectorAll('button')].find(b=>b.textContent==='ИИ-планировка').onclick();
  const panel=document.querySelector('dialog textarea').closest('dialog');
  const get=label=>[...panel.querySelectorAll('button')].find(b=>b.textContent===label);
  await get('Сгенерировать').onclick();
  if(get('Применить').disabled)throw Error(panel.textContent);
  plan.rooms[0].ceiling+=1;
  await get('Применить').onclick();
  if(S.project.rooms[0].items.length)throw Error('Изменённый снимок принят');
  plan.rooms[0].ceiling-=1;
  const old=window.confirm;window.confirm=()=>true;
  try {await get('Применить').onclick();} finally {window.confirm=old;}
  const added=S.project.rooms[0].items.length;
  undo();
  return {added,restored:JSON.stringify(S.project)===before};
})()`);
assert.deepEqual(state,{added:1,restored:true});
socket.close();
console.log(state);
