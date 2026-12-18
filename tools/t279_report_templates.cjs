const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'obmerka-v279.html'),'utf8'));
assert.match(html,/const APP_VER="v279"/);
function grab(a,b){const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);}
const data={},rooms=[{id:'one',name:'Кухня',points:[[0,0],[1,0],[1,1]]},{id:'two',name:'Спальня',points:[[0,0],[1,0],[1,1]]}];
const p={id:'test',rooms,report:{order:['rooms','plan'],off:{photo:1}}},S={project:p};
const section=(cls,title)=>'<section class="sheetpg '+cls+'"><h1>'+title+'</h1></section>';
class DOMParser{parseFromString(s){return {body:{children:[...s.matchAll(/<section class="([^"]*)"[^>]*>[\s\S]*?<\/section>/g)].map(m=>({outerHTML:m[0],classList:{contains:x=>m[1].split(' ').includes(x)}}))}};}}
const ctx=vm.createContext({S,localStorage:{getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v},document:{addEventListener(){}},
  esc:x=>String(x??''),hint(){},KIT_CACHE:null,kitSetK(){},circCalc:()=>({list:[]}),kitMarks:()=>[],objRooms:p=>p.rooms,exportProject211:p=>structuredClone(p),
  DOMParser,overview216:()=>section('plan214','overview'),routeSheet215:(p,r,k)=>section('route',k+' route '+r.id),
  kitRoomSheet:(p,r,k)=>section('plan214',k+' plan '+r.id)+section('elev215',k+' elevation '+r.id)+section('schedule214',k+' schedule '+r.id),
  kitSpecSheet:()=>section('schedule214','specification'),lgNames:()=>['G1'],lgTableHTML:()=>'<table/>',waterSheets238:()=>section('plan214','saved water'),compact219:x=>x,cleanSheet218:x=>x,
  reportBusy278:false,__paper237:{set(){}},openReport278:async()=>{}});
vm.runInContext(grab('const REP_SEC=','function repUI(')+grab('/* Configurable report presets.','/* ===== B18:'),ctx);
const evalx=s=>vm.runInContext(s,ctx);
const presets=evalx('Object.keys(REPORT_PRESETS279)');
assert.equal(presets.length,6);
assert.deepEqual(Array.from(evalx('reportDefaults279("electric").selected')),['overview','ksock','kelev','epoints','klight','lpoints','circ']);
assert.deepEqual(Array.from(evalx('reportDefaults279("electricFull").selected')),['overview','ksock','klight','circ','cglobal','kelev','kspec']);
assert.equal(evalx('reportDefaults279("general").selected.includes("photo")'),false);
assert.deepEqual(Array.from(evalx('reportDefaults279("general").order.slice(0,2)')),['rooms','plan']);
const x=evalx('normalizeReport279({order:["ksock","ksock","bad"],selected:["ksock","bad"],paper:"A3",quality:"high",economy:true},"electric")');
assert.equal(x.order[0],'ksock');assert.equal(x.selected.length,1);assert.equal(x.paper,'A3');assert(x.economy);
evalx('let cfg=normalizeReport279({selected:["epoints","ksock","overview"],order:["epoints","overview","ksock"],rooms:["one"]},"electric");activeReport279=cfg;');
const before=JSON.stringify(p),out=evalx('reportMaster279(S.project,cfg)');
assert(out.includes('elec schedule one'));assert(out.includes('elec plan one'));assert(out.includes('overview'));assert(!out.includes('two'));assert(!out.includes('elevation'));assert(!out.includes('light plan'));
assert(out.indexOf('elec schedule')<out.indexOf('overview'));assert(out.indexOf('overview')<out.indexOf('elec plan'));
assert.equal(JSON.stringify(p),before);assert.equal(evalx('reportRoom279({id:"two"})'),false);
evalx('cfg.customId="custom1";cfg.name="Мой монтаж";rememberReport279(cfg)');
assert.equal(evalx('reportStorage279().custom.custom1.name'),'Мой монтаж');assert.equal(evalx('reportStorage279().rooms.test["custom:custom1"][0]'),'one');
assert.equal(evalx('reportStorage279().custom.custom1.rooms'),null);
const filtered=evalx('activeReport279={selected:["furn","plan"],order:["furn","plan"],rooms:null};repApply(S.project,["<section><h1>План квартиры</h1></section>","<section><h1>Развёртки стен</h1></section>","<section><h1>Расстановка мебели</h1></section>"])');
assert.equal(filtered.length,2);assert(filtered[0].includes('data-report-key273="furn"'));assert(filtered[1].includes('data-report-key273="plan"'));
assert.equal(evalx('repKey(tagReportSections279("<section><h1>3D-виды</h1></section>","v3"))'),'v3');
evalx('activeReport279=null');
assert.equal(evalx('reportRoom279({id:"two"})'),true);
for(const id of ['general','electric','electricFull','plumb','finish','furniture'])assert(html.includes('data-report-template279="'+id+'"'),id);
assert.match(html,/data-act="finalplanpdf" data-k="room">PDF/);assert.match(html,/data-act="pngflat">PNG/);
assert.match(html,/data-act="kitpdf" data-k="\$\{k\}"\$\{k.includes\(","\)/);
console.log('PASS six presets, independent defaults, saved custom presets, room scoping, ordering, exact selection, no project mutation, fast exports retained');
(async()=>{
 const host={innerHTML:'',replaceChildren(){this.innerHTML='';},insertAdjacentHTML(pos,h){this.innerHTML=pos==='afterbegin'?h+this.innerHTML:this.innerHTML+h;},querySelectorAll(){return[];},append(){}},opened=[];
 ctx.$=()=>host;ctx.buildPrint=async()=>{host.innerHTML='<section class="sheetpg"><h1>Сформированный отчёт</h1></section>';};
 ctx.openReport278=async(keys,builder)=>{opened.push(keys?Array.from(keys):null);await builder();};
 let mount=evalx('normalizeReport279({selected:["ksock"],rooms:["one"],paper:"A3",quality:"high",economy:true},"electric")');
 await ctx.createConfiguredReport279(mount);
 assert(host.innerHTML.includes("elec plan one"));assert(!host.innerHTML.includes("two"));
 assert.equal(data['obmerka-paper237'],'A3');assert.equal(data['obmerka-pdf-quality269'],'high');assert.equal(data['obmerka-economy274'],'1');
 assert.equal(evalx('activeReport279'),null);
 let full=evalx('normalizeReport279({selected:["overview","cglobal","epoints"],order:["overview","cglobal","epoints"],rooms:["one"]},"electricFull")');
 await ctx.createConfiguredReport279(full);
 assert(host.innerHTML.includes("overview"));assert(host.innerHTML.includes("elec schedule one"));assert(!host.innerHTML.includes("elec schedule two"));
 assert.deepEqual(opened,[null,['cglobal','epoints']]);assert.equal(evalx('activeReport279'),null);
 assert.equal(JSON.stringify(p),before);console.log('PASS mounting and full presets invoke correct builder, apply format/quality, and clear transient room scope');
})().catch(err=>{console.error(err);process.exitCode=1;});
