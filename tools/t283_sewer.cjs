const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v283.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));assert.match(html,/const APP_VER="v283"/);
const grab=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);};
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];for(const s of scripts)new vm.Script(s[1]);
const ctx=vm.createContext({console,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),esc:String,W2S:(T,p)=>p.map(x=>x*T.s),itemPos:(r,it)=>({pos:[100,200],nrm:[0,1],dir:[1,0]}),objRooms:p=>p.rooms,byType:{sewer:{h:200},riser:{free:true},drain:{free:true}},isFree:c=>!!c.free,mm:String,man:(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]),markOf:it=>'К',PIPE_MAT:{ppr:{n:'PPR',d:20,dd:16}},pipeCfg:()=>({mat:'ppr',mode:'tee'}),NORMF:{},normNear:()=>{throw Error('must not infer sewer purpose from nearby furniture')},NORMS:{}});
const run=x=>vm.runInContext(x,ctx);
run(scripts[0][1]);run('function v3M(){return new THREE.MeshStandardMaterial({color:0x888888})}');
run(grab('const SEWER_USE283=','function normRange(')+grab('function normSewer(','/* освещённость')+grab('function pipeCalc(p){','function pipeOverlay(')+grab('function v3Mesh(','// коробка в локальных координатах')+grab('function sewer3D283(','function v3WallItem('));
for(const [use,d] of [['wash',50],['dish',50],['wc',110],['basin',50],['general',50]]){
 ctx.it={type:'sewer',sewerUse283:use,h:600,sewerProjection283:80};
 assert.equal(run('sewerDia283(it)'),d);assert.equal(run('normKey({},it)'),'s_'+use);
 assert(run('sewerUI283(it)').includes('Ø'+d));
 const elevation=run('sewerElev283(it,20,30,1,"blue",{paper:"white"})');
 assert(elevation.includes('r="'+d/2+'"'));
 const model=run('(()=>{const g=new THREE.Group();sewer3D283(g,it,it.h);g.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g);return {z:b.max.z,mesh:g.children.length,types:g.children.map(o=>o.geometry.type)}})()');
 assert(Math.abs(model.z-80)<.01);assert(model.types.includes('RingGeometry'));assert(model.mesh>4);
}
ctx.it={type:'sewer',use:'стиральная машина',mark:'К Ø110',sewerDia283:'auto',h:600,sewerProjection283:80,sewerEnd283:'hose'};assert.equal(run('sewerDia283(it)'),50);
assert.equal(run('normKey({},it)'),'s_wash');
assert.equal(run('sewerDia283({...it,sewerDia283:75})'),75);
assert.equal(run('sewerDia283({mark:"К Ø110"})'),110);
assert.equal(run('sewerDia283({mark:"К Ø110",sewerUse283:"dish"})'),50);
const hose=run('(()=>{const g=new THREE.Group();sewer3D283(g,it,600);return new THREE.Box3().setFromObject(g).max.z})()');assert(Math.abs(hose-80)<.01);
for(const dir of ['up','down','angle','floor']){ctx.it.sewerDir283=dir;const b=run('(()=>{const g=new THREE.Group();sewer3D283(g,it,600);return new THREE.Box3().setFromObject(g)})()');assert(Number.isFinite(b.min.y)&&Number.isFinite(b.max.z));}
assert.deepEqual(Array.from(run('sewerAxisPlan283({},it)')),[100,280]);
ctx.p={rooms:[{id:'room',name:'test',items:[{type:'riser',x:200,y:300},{type:'sewer',wall:0,h:600,sewerUse283:'wash'},{type:'sewer',wall:0,h:200,sewerUse283:'wc'},{type:'sewer',wall:0,h:500,sewerDia283:40}]}]};
const calc=run('pipeCalc(p)');assert.deepEqual(Array.from(calc.sew.map(x=>x.d)),[50,110,40]);assert.deepEqual(Array.from(calc.rows.map(x=>x.k)),['s40','s50','s110']);
console.log('PASS purpose, independent automatic/manual diameter, actual Three.js hollow geometry and projection, directions and diameter quantities');
run(grab('const NORMS={','const NORM_LUX=')+grab('function normRange(','/* ---- v87:')+grab('function normItem(','/* пара ГВС/ХВС'));
ctx.r=ctx.p.rooms[0];ctx.it=ctx.r.items[1];ctx.NORM_HEAVY=new Set();
let rec=run('normItem(p,r,it,null)');assert.equal(rec.key,'s_wash');assert.equal(rec.R,null);assert(rec.out.some(o=>o.t.includes('по инструкции')));
ctx.it=ctx.r.items[2];rec=run('normItem(p,r,it,null)');assert.equal(rec.key,'s_wc');assert(rec.R);
console.log('PASS actual recommendation table and no invented washing-machine installation height');
