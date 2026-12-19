const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v286.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];for(const s of scripts)new vm.Script(s[1]);
const grab=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);};
const line=a=>{const x=html.split('\n').find(l=>l.startsWith(a));assert(x,a);return x;};
const ctx=vm.createContext({console,structuredClone,setTimeout:()=>{},V3FIN:{},V3WOOD:{},v3Hex:()=>null,V3:{movers:[]},S:{ro:false},hint:()=>{},render:()=>{}});
const run=x=>vm.runInContext(x,ctx);
run(scripts[0][1]);run(scripts[1][1]);run('function v3M(){return new THREE.MeshStandardMaterial()}');
run(grab('const CAT = [','const byType =')+line('const byType ='));
run(line('const clamp=')+grab('function polyArea(','function projSeg(')+line('function wallOpen('));
run(grab('function furnitureDepth200(','/* Привязка к стене')+line('function thinT(')+line('function thinD('));
run(grab('const tropOf=','const COL3T='));
run(grab('function bathRimPoses286(','function acceptFurniture257('));
run(line('function area242(')+line('function region242('));
run('function openingsOf(){return []}'); // synthetic room contains no openings
run(grab('const collision242=','const saveCollisionBefore242='));
run(grab('function furnitureBound246(','function furnitureWallFootprint246('));
run(line('function partitionResize262(')+line('function conflictMessage262(')+'let conflict262=null;');
run(grab('function v3Mesh(','// группа, у которой локальная')+grab('function v3Frame(','/* ---- мебель и сантехника')+grab('function v3Furn(','const V3LINE='));
run(grab('const WALL_FURN244=','window.__wallMount244='));
run(`const r={id:'r',points:[[0,0],[3600,0],[3600,3000],[0,3000]],items:[]};
const p={rooms:[r],netReady:false};S.project=p;S.roomId=r.id;
const bath={id:'bath',type:'bath',x:1100,y:400,w:1700,d:800,h:650,mount:0,ang:0};r.items=[bath];
const scr={id:'screen',type:'bathscr',x:300,y:400,w:800,d:8,h:1400,mount:600,ang:0};
const end=bathScreenPose286(r,scr,'end-'),long=bathScreenPose286(r,{...scr,x:1000,y:775},'long+');
function hit(o){return furnitureConflicts242(p,o,o.id,null,r).map(x=>x.key)}
`);
assert.deepEqual(JSON.parse(run('JSON.stringify([hit(end),hit(long)])')),[[],[]]);
assert(run("['end-','end+','long-','long+'].every(side=>!hit(bathScreenPose286(r,scr,side)).length)"));
assert.equal(run('end.mount'),650);assert.equal(run('end.w'),730);assert.equal(run('long.w'),800);assert.equal(run('furnBox({...scr,d:100}).d'),8);
assert(run('hit({...end,mount:500}).includes("bath")'));assert(run('hit({...end,x:-200}).includes("wall")'));
run('r.items.push({id:"obstacle",type:"dresser",x:end.x,y:end.y,w:300,d:300,h:1800,mount:0,ang:0})');
assert(run('hit(end).includes("obstacle")'));
run('r.items.pop();r.items.push(end);seedCollision242(p);end.w-=100;end.y+=15;guardFurniture242()');
assert.equal(run('end.w'),630);run('end.mount=500;guardFurniture242()');assert(run("['end-','end+','long-','long+'].every(side=>!hit(bathScreenPose286(r,scr,side)).length)"));
assert.equal(run('end.mount'),650);
assert.equal(run('JSON.parse(JSON.stringify(p)).rooms[0].items[1].mount'),650);
assert(run('bathScreenPose286(r,scr,null,true).ang===90'));
const res=run(`(()=>{
const results=[];
for(const a of [0,90,180,270,37]){
 const rad=a*Math.PI/180,u=[Math.cos(rad),Math.sin(rad)],n=[-u[1],u[0]],base=[1000,1000];
 const R={id:'r',points:[base,[base[0]+u[0]*3000,base[1]+u[1]*3000],[base[0]+u[0]*3000+n[0]*2000,base[1]+u[1]*3000+n[1]*2000],[base[0]+n[0]*2000,base[1]+n[1]*2000]],items:[]};
 for(const type of ['bmix','smix'])for(const h of [1000,1250,1500]){
 const it={id:'mix',type,w:300,d:220,h,mount:850,ang:a,x:base[0]+u[0]*1000+n[0]*110,y:base[1]+u[1]*1000+n[1]*110,trop:true,tropD:300,tropA:400,hsH:h*.75};
 const root=new THREE.Group(),wallG=new THREE.Group();root.add(wallG);root.userData.wallHosts244=[{rid:R.id,i:0,group:wallG}];
 const tile=v3Frame(base,n,0);wallG.add(tile);v3B(tile,0,3000,0,2700,0,14,'white').userData.pick={kind:'tile'};
 const g=v3Frame([it.x,it.y],furnBox(it).v,it.mount),obj=v3Furn(it,byType[type],R);g.add(obj);attachWallFurniture244(g,R,it,byType[type],root);
 const hose=obj.children.find(o=>o.userData.hose286),q=mixerGeo286(it,it.w,it.d,it.h,R),curve=hose.geometry.parameters.path,pts=curve.getPoints(128);
 const rain=obj.children.find(o=>o.userData.rain286),off=v3Furn({...it,trop:false},byType[type],R).children.some(o=>o.userData.rain286);
 const plate=obj.children.filter(o=>o.userData.mixerWall286);
 results.push({a,type,h,host:g.userData.wallMount244,ends:[curve.getPoint(0).toArray(),curve.getPoint(1).toArray()],expected:[q.outlet,q.hand],minZ:Math.min(...pts.map(v=>v.z)),back:q.back,low:Math.min(...pts.map(v=>v.y)),rain:[rain.geometry.parameters.radiusTop,rain.position.z],rainExpected:[150,q.back+400],off,plates:plate.length});
 }}
 return JSON.stringify(results)
})()`);
for(const m of JSON.parse(res)){
 assert(m.host&&Math.abs(m.host.surface-14)<.1,JSON.stringify(m));
 assert(m.ends.every((v,i)=>v.every((n,j)=>Math.abs(n-m.expected[i][j])<1e-6)));assert(m.minZ>m.back+5);assert(m.low<-50);
 assert.deepEqual(m.rain,m.rainExpected);assert(!m.off);assert.equal(m.plates,3);
}
// With the bath nearby the loop stays above the actual top of its rim.
const hose=JSON.parse(run(`JSON.stringify((()=>{
 const it={type:'bmix',w:300,d:200,h:1250,mount:850,ang:0,x:1000,y:100};
 const model=v3Furn(it,byType.bmix,r),mesh=model.children.find(o=>o.userData.hose286);
 return {low:Math.min(...mesh.geometry.parameters.path.getPoints(256).map(v=>v.y))+it.mount,top:r.items[0].h};
})())`));
assert(hose.low-5>=hose.top,JSON.stringify(hose));
console.log('PASS syntax, four rim poses, actual glass thickness, overlap guard and rollback, JSON round-trip, 30 wall/mixer/height combinations, hose endpoints and tub clearance, rain toggle and diameter');
