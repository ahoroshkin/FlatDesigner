import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Worker} from 'node:worker_threads';
const root=new URL('../../../',import.meta.url);
const html=fs.readFileSync(new URL('index.html',root),'utf8');
const sw=fs.readFileSync(new URL('sw.js',root),'utf8');
assert.match(html,/import\('\.\/src\/solver-local\/browser-panel\.mjs\?rev='\+APP_VER\)/);
assert.match(html,/if\(!await saveCurrent299\(\)\)return false;draft\.updated=Date\.now\(\);await putProject\(draft\);await activateProject299\(draft\)/);
assert.match(html,/draftFileName:\(project,index\)=>exportTitle319\(project,/);
assert.match(sw,/obmerka-v331/);
for(const name of fs.readdirSync(new URL('src/solver-local/',root))){
 if(/\.(mjs|json)$/.test(name))assert(sw.includes('src/solver-local/'+name),name+' missing from cache manifest');
}
// Exercise the real browser worker message handler, not a second implementation.
const workerModule=new URL('src/solver-local/browser-worker.mjs',root).href;
const bridge=`import {parentPort} from 'node:worker_threads'; globalThis.self={postMessage:m=>parentPort.postMessage(m)}; await import(${JSON.stringify(workerModule)}); parentPort.on('message', data=>self.onmessage({data}));`;
const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(bridge)),{type:'module'});
const room=id=>({id,name:id,points:[[0,0],[4500,0],[4500,3500],[0,3500]],ceiling:2700,items:[]});
const catalog=[{t:'bath',w:1600,d:700,h:600},{t:'wc',w:400,d:700,h:500},{t:'basin',w:600,d:450,h:850},{t:'fridge',w:600,d:600,h:2000},{t:'kmod',w:600,d:600,h:850},{t:'sink',w:600,d:600,h:850},{t:'hob',w:600,d:600,h:850},{t:'bed2',w:1600,d:2000,h:500},{t:'wardrobe',w:1200,d:600,h:2200},{t:'dtable',w:1200,d:800,h:750},{t:'chair',w:450,d:450,h:900},{t:'socket',h:300}];
try{
 const message=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.postMessage({project:{id:'qa',name:'QA',rooms:[room('bath'),room('kitchen'),room('bed')]},catalog,settings:{scenario:'rental',roomRoles:{bath:['bathroom'],kitchen:['kitchen'],bed:['adult-bedroom']},options:{maxVariants:2}}});});
 assert.equal(message.ok,true, message.error);
 assert.equal(message.result.status,'ready');assert.equal(message.result.variants.length,2);
} finally {await worker.terminate();}
console.log('PASS v331 editor integration, file naming, module cache manifest and real worker message protocol');
