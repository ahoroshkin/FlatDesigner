const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../obmerka-v278.html'),'utf8');
function grab(a,b){const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x);return html.slice(x,y);}
const S={project:{},outFolds278:{report:true},kitPt:10};
const ctx=vm.createContext({S,esc:x=>String(x??''),BUILD:'v278',storageOK:true});
vm.runInContext(grab('const REP_SEC=','document.addEventListener("toggle"')+grab('function outUI(){','const projectOpen261'),ctx);
const menu=vm.runInContext('outUI()',ctx);
assert.equal((menu.match(/data-act="print"/g)||[]).length,1);
assert(!menu.includes('data-act="pview"'));assert(menu.includes('Весь комплект для электрика'));
assert.equal((menu.match(/data-act="kitpdf"/g)||[]).length,9);
assert.equal((menu.match(/data-act="kitpng"/g)||[]).length,6);
assert.equal((menu.match(/data-repon=/g)||[]).length,30);
for(const act of ['objsheet','circsheet','pipesheet','lgsheet','csv','rofile','gocost','backup','json','import','saveproj'])assert(menu.includes('data-act="'+act+'"'),act);
assert(menu.includes('data-xlsx202'));assert(menu.includes('data-out-fold278="report" open'));
for(const k of ['printSettings','backup','object'])assert(menu.includes('data-out-fold278="'+k+'"'));
assert.match(html,/data-report215="elec">Для электрика/);assert.match(html,/data-report215="plumb">Для сантехника/);
console.log('PASS menu: one full PDF, two master packages, nine PDF selections, all 30 report toggles and unique actions retained');

const rooms=[{id:'roomA'},{id:'roomB'}],made=[];
const ctx2=vm.createContext({exportProject211:p=>p,circCalc:()=>({list:[]}),kitMarks:()=>[],KIT_CACHE:null,objRooms:()=>rooms,
 kitRoomSheet:(p,r,k)=>{made.push(k+'/'+r.id);return k==='elec'&&r.id==='roomB'?'':k+'-'+r.id;},
 routeSheet215:(p,r,k)=>'route-'+k+'-'+r.id});
vm.runInContext(grab('function reportParts215(project,discipline){','window.__reports215={build:reportParts215};'),ctx2);
const elec=vm.runInContext('reportParts215({},"elec")',ctx2);
assert(elec.includes('light-roomB'));assert(elec.includes('route-elec-roomB'));
assert(elec.includes('elec-roomA'));
assert.match(menu,/data-act="kitpdf" data-k="ksock,klight,circ,kelev,kspec"/);
assert(!html.includes("d.body.insertAdjacentHTML('beforeend',general+spec)"));
console.log('PASS distinct electric reports preserved; mounting package also retains lighting-only rooms');
