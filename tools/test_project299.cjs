/* Tests actual project-manager functions, using a delayed fake IndexedDB. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const a=html.indexOf('/* v299: project switching and local saves.'),b=html.indexOf('const statusProjectBase299=',a);assert(a>=0&&b>a);
const db=new Map(),written=[],meta=new Map();const pause=ms=>new Promise(r=>setTimeout(r,ms));
const project=(id,name)=>({id,name,updated:1,rooms:[{id:'room-'+id,items:[{id:'f',x:10}],mouldings299:[{id:'m'}]}]});
const A=project('a','Кв. 109'),B=project('b','Кв. 110');db.set(A.id,structuredClone(A));db.set(B.id,structuredClone(B));
const s={project:A,roomId:A.rooms[0].id,layers:{furn:true}};let error=false,renderCount=0,nextId=0;
const ctx=vm.createContext({console,setTimeout,clearTimeout,S:s,window:{prompt:()=> 'Кв. 109 — отделка',confirm:()=>true},storageOK:true,HIST:[1],HISTL:[1],REDO:[1],histPrev:'',moldSelection299:'old',LAYERS:[['furn']],loadProjects(){},putProject:async p=>{await pause(15);if(error)throw Error('test write error');db.set(p.id,structuredClone(p));written.push([p.id,p.rooms[0].items[0]?.x]);},setMeta:async(k,v)=>meta.set(k,v),syncSoon(){},saveStatus195(){},hint(){},updateHistBtn(){},ensureFlat(){},migrateNet(){},closeSheet(){},cancelOperation242(){},fitView(){},renderRooms(){},render(){renderCount++},document:{getElementById:()=>null},$:()=>({value:''}),allProjects:async()=>[...db.values()].map(x=>structuredClone(x)),newProject:name=>project('created'+(++nextId),name),uid:()=> 'copy'+(++nextId),projectObject264:x=>x.split(' — ')[0],projectVariant264:p=>p.name,projectDate261:()=> '29.12.2026'});
vm.runInContext(html.slice(a,b)+'\nObject.assign(globalThis,{scheduleProjectSave299,saveCurrent299,openProject299,createProject299,projectFilter299,activateProject299});',ctx);
(async()=>{
 let count=0;const pass=n=>{count++;console.log('PASS',n)};
 A.rooms[0].items[0].x=111;ctx.scheduleProjectSave299(A);A.rooms[0].items[0].x=222;s.project=B;await pause(310);assert.equal(db.get('a').rooms[0].items[0].x,111);assert.equal(db.get('b').rooms[0].items[0].x,10);assert.notEqual(meta.get('last'),'a');pass('delayed save retains original project ID and captured content');
 B.rooms[0].items[0].x=333;ctx.scheduleProjectSave299(B);await ctx.openProject299('a');assert.equal(db.get('b').rooms[0].items[0].x,333);assert.equal(s.project.id,'a');assert.equal(meta.get('last'),'a');assert.equal(ctx.HIST.length,0);assert.equal(ctx.REDO.length,0);pass('switch flushes pending edits and isolates undo history');
 await pause(300);assert.equal(db.get('b').rooms[0].items[0].x,333);pass('stale timer cannot overwrite project after switch');
 s.project.rooms[0].items[0].x=444;ctx.scheduleProjectSave299(s.project);error=true;await ctx.openProject299('b');assert.equal(s.project.id,'a');assert.equal(s.localError195,true);error=false;await ctx.saveCurrent299();assert.equal(db.get('a').rooms[0].items[0].x,444);pass('failed save prevents switch and allows retry');
 await ctx.createProject299(true);assert(s.project.id.startsWith('copy'));assert.equal(s.project.rooms[0].mouldings299[0].id,'m');s.project.rooms[0].items[0].x=999;await ctx.saveCurrent299();assert.equal(db.get('a').rooms[0].items[0].x,444);assert.equal(db.get(s.project.id).rooms[0].items[0].x,999);pass('copy preserves nested anchors but edits do not affect original');
 assert.equal(ctx.projectFilter299([...db.values()],'отделка').length,1);assert.equal(ctx.projectFilter299([...db.values()],'109').length,2);pass('search supports project and variant name');
 assert(html.includes('id="saveLocal299"')&&html.includes('id="projectSearch299"')&&html.includes('data-project-copy299'));assert(html.includes('scheduleProjectSave299(S.project)')&&!html.includes('saveT=setTimeout(async()=>{const p=JSON.parse(JSON.stringify(S.project))'));pass('real toolbar and corrected autosave are embedded');
 console.log(count+' project-management checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
