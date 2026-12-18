const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'obmerka-v278.html'), 'utf8');
assert.equal(html, fs.readFileSync(path.join(root, 'obmerka-v278.html'), 'utf8'));
assert.match(html, /const APP_VER="v278"/);
const grab = (start,end) => {
  const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
  assert(a>=0&&b>a,start); return html.slice(a,b);
};
const handler = grab('  if(A==="print" || A==="pview"){','  if(A==="png")');
const selectedHandler=grab('  if(A==="kitpdf"){','  if(A==="kitpng")');
const shared=grab('let reportBusy278=false;','/* ===== B18:');
const labels = grab('const REP_SEC=','function repUI(');
const kitParts=grab('function reportTag273(','function reportParts215(');
const section=kind=>'<section class="sheetpg"><h1>'+kind+'</h1></section>';
const selections=['ksock','klight','kplumb','kceil','kelev','kspec','circ','kwater','ksock,klight,circ,kelev,kspec'];
(async()=>{
  const seen=[], hints=[], S={repOnly:null};
  const ctx=vm.createContext({S,hint:x=>hints.push(x),console:{error(){}},previewOpen:async()=>seen.push(S.repOnly?[...S.repOnly].join(','):'all')});
  vm.runInContext(shared,ctx);
  for(const A of ['print','pview']){
    ctx.A=A;await vm.runInContext('(async()=>{'+handler+'})()',ctx);
  }
  for(const key of selections){ctx.A='kitpdf';ctx.act={k:key};await vm.runInContext('(async()=>{'+selectedHandler+'})()',ctx);assert.equal(S.repOnly,null);}
  assert.deepEqual(seen,['all','all',...selections]);
  ctx.previewOpen=async()=>{throw Error('test failure');};
  await vm.runInContext("openReport278(['ksock'])",ctx);assert.equal(S.repOnly,null);assert.match(hints.at(-1),/test failure/);
  let release;ctx.previewOpen=()=>new Promise(r=>release=r);
  const first=vm.runInContext("openReport278(['ksock'])",ctx);
  await vm.runInContext("openReport278(['kceil'])",ctx);assert.equal(S.repOnly.has('ksock'),true);release();await first;assert.equal(S.repOnly,null);
  console.log('PASS full report and all 9 selected routes; error and concurrent-click handling');

  const calls=[],rt={id:'r'},ss={repOnly:null};
  const pc=vm.createContext({S:ss,kitParts0(){},kitSetK(){},KIT_CACHE:null,circCalc:()=>({}),kitMarks:()=>[],objRooms:()=>[rt],
    kitRoomSheet:(p,r,k)=>{calls.push(k);return section(k);},routeSheet215:(p,r,k)=>section(k+' route'),
    kitCeilSheet:()=>section('ceil'),elevSheets215:()=>section('elev'),kitSpecSheet:()=>section('spec'),
    DOMParser:class{parseFromString(h){return{body:{firstElementChild:{outerHTML:h}}};}}});
  vm.runInContext(labels+kitParts,pc);
  for(const key of selections){
    ss.repOnly=new Set(key.split(','));calls.length=0;
    const out=vm.runInContext('repApply({},kitParts0({},""))',pc);
    const keys=[...out].map(x=>/data-report-key273="([^"]+)"/.exec(x)[1]);
    assert(keys.length>0,key);
    assert([...ss.repOnly].every(k=>keys.includes(k)),key);
    assert(keys.every(k=>ss.repOnly.has(k)),key);
    if(key==='kceil'||key==='kspec'||key==='circ'||key==='kwater')assert.equal(calls.length,0,key);
  }
  console.log('PASS all nine PDF selections produce only matching tagged sheets with overview separate');

  const imgCalls=[],downloads=[],svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1200"></svg>';
  const pic=vm.createContext({S:{project:{}},room:()=>({id:'r',name:'Test',points:[[0,0],[1,0],[1,1]]}),
    hint:m=>{throw Error(m);},kitCeilSheet:()=>{imgCalls.push('ceil');return svg;},
    circCalc:()=>({P:true,list:[{pts:[{r:{id:'r'}}]}]}),circRoomSVG:()=>{imgCalls.push('circ');return svg;},
    pipeRoomSVG:()=>{imgCalls.push('water');return svg;},kitRoomSheet:(p,r,k)=>{imgCalls.push(k);return svg;},kitMarks:()=>[],
    Image:class{set src(s){assert(s.startsWith('data:image/svg+xml'));this.onload();}},
    document:{createElement:()=>({getContext:()=>({fillRect(){},scale(){},fillText(){},drawImage(){}}),toBlob:cb=>cb({})})},
    fname:s=>s,offer:(name,b,mime)=>{assert.equal(mime,'image/png');downloads.push(name);}});
  vm.runInContext(grab('function kitPNG(kind){','function exportLgPNG_old()'),pic);
  const kinds=['sock','light','plumb','ceil','circ','water'];
  for(const k of kinds)vm.runInContext('kitPNG('+JSON.stringify(k)+')',pic);
  assert.deepEqual(imgCalls,kinds);assert.equal(downloads.length,6);
  console.log('PASS all six master PNG routes reach the matching renderer and download callback (mock canvas)');

  for(const [a,fn] of Object.entries({png:'exportPNG',pngflat:'exportFlatPNG',lgsheet:'openSheet',objsheet:'openSheet',circsheet:'openSheet',pipesheet:'openSheet',csv:'exportCSV',rofile:'roFile',gocost:'openSheet',json:'exportJSON',backup:'exportBackup',import:'click'})){
    const line=html.split('\n').find(l=>l.includes('if(A==="'+a+'")')&&l.includes(fn+'('));assert(line,a);
  }
  assert.match(html,/getElementById\('btnRoutes'\)\.addEventListener\('click',serviceOpen\)/);
  assert.match(html,/closest\('\[data-xlsx202\]'\)\)exportEstimate202\(\)/);
  assert.match(html,/closest\('\[data-pv="print"\]'\)[\s\S]{0,400}__pdf238\.show\(await __pdf238\.generate/);
  assert.match(html,/closest\('\[data-pv215="print"\]'\)[\s\S]{0,600}show\(await generate/);
  console.log('PASS links for both master sets, PDF generation, PNG, engineering panels, XLSX, CSV and backup');
})().catch(err=>{console.error(err);process.exitCode=1;});
