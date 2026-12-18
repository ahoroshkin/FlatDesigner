const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v281.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));
assert.match(html,/const APP_VER="v281"/);
const grab=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);};
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
for(const s of scripts)if(!s[0].startsWith('<script type="text/x-lib3d"'))new vm.Script(s[1]);
const hints=[],S={project:null},byType=Object.fromEntries(['bed1','bed2','sofa','armchair','ward1','wardsh','dresser'].map(k=>[k,{furn:true}]));
const ctx=vm.createContext({S,byType,structuredClone,thinT:()=>false,openingsOf:()=>[],hint:m=>hints.push(m),partitionResize262(){},setTimeout(){},esc:s=>String(s)});
vm.runInContext(scripts[1][1],ctx);
vm.runInContext(grab('function polyArea(','function projSeg(')+grab('function wallOpen(r,i){','\n')+'\n'+grab('function furnitureDepth200(','/* Привязка к стене')+
grab('function area242(','\n')+'\n'+grab('function region242(','\n')+'\n'+grab('const collision242=','const saveCollisionBefore242=')+
grab('function furnitureBound246(','function furnitureWallFootprint246(')+grab('function furnitureMoveGuard246(','function furnitureSweep246(')+
grab('const DIVAN_MODELS=','const dvImg=')+grab('const SHAPE_KEYS=','function shapeUI(')+grab('function divanPick(','function itemUI('),ctx);
const run=x=>vm.runInContext(x,ctx);
const models=run('DIVAN_MODELS');
const types={bed:['bed1','bed2'],sofa:['sofa'],armchair:['armchair'],wardrobe:['ward1','wardsh'],dresser:['dresser']};
function room(it,others=[],W=9000,H=9000){const r={id:'r',points:[[0,0],[W,0],[W,H],[0,H]],items:[it,...others]};S.project={rooms:[r],netReady:true};ctx.r=r;ctx.it=it;run('seedCollision242(S.project)');return r}
function apply(m,k=0){ctx.m=m;ctx.k=k;return run('divanApply280(r,it,m,k)')}
const item=(type='bed2',x=4500,y=4500,ang=0)=>({id:'i',type,x,y,w:1600,d:2000,h:500,mount:0,ang});
for(const m of models)for(const t of types[m.cat]){
 const it=item(t);room(it);assert(apply(m),m.name);run('guardFurniture242()');
 assert.equal(it.w,m.w);assert.equal(it.d,m.d);assert.equal(it.h,m.h||500);assert.equal(it.model.m,m.name);
 const box=run('furnBox(it)');assert.equal(box.w,m.w);assert.equal(box.d,m.d);
 assert.equal(run('furnitureConflicts242(S.project,it).length'),0);
 assert.equal(it.foldL,m.fold);
 const round=JSON.parse(JSON.stringify(it));assert.equal(round.w,m.w);assert.equal(round.d,m.d);
}
const eva=models.find(m=>m.art==='357948');assert(eva);
for(const [x,y,a] of [[2500,1000,0],[1000,2500,270],[800,1000,0]]){
 const it=item('bed2',x,y,a);room(it,[],5000,5000);assert(apply(eva));run('guardFurniture242()');
 assert.deepEqual([it.w,it.d,it.h],[1780,2190,1110]);assert.equal(run('furnitureConflicts242(S.project,it).length'),0);
 if(a===270)assert(Math.abs(it.x-1095)<.05);else assert(Math.abs(it.y-1095)<.05);
 if(x===800)assert(Math.abs(it.x-890)<.05);
}
const tiny=item('bed2',800,1000);tiny.model={m:'Старая'};tiny.bHead=900;tiny.fin='#aaa';room(tiny,[],1600,2000);
let before=JSON.stringify(tiny);assert.equal(apply(eva),false);assert.equal(JSON.stringify(tiny),before);assert(hints.at(-1).includes('не помещается'));
const i=item('bed2',2000,1000),other={id:'other',type:'dresser',x:2000,y:2200,w:2000,d:400,h:1000,ang:0};room(i,[other],4000,4000);
assert(apply(eva));run('guardFurniture242()');assert.deepEqual([i.w,i.d,i.h],[1780,2190,1110]);assert.equal(run('divanOverlap281(S.project,r,it).length'),1);assert(run('divanOverlap281(S.project,r,it)[0].polys.length>0'));assert.equal(other.y,2200);
const legacy=item();room(legacy);legacy.model={m:eva.name,col:eva.colors[2].n};assert(apply(eva,2));assert.equal(legacy.model.col,eva.colors[2].n);assert.equal(legacy.w,1780);
ctx.m=eva;run('divanPick(it,m,0)');assert.equal(legacy.w,1780);assert.equal(legacy.d,2190);
assert.match(html,/data-act="dvsize280"/);assert.match(html,/if\(divanApply280\(r,it,m,Math.max\(0,k0\)\)\)save\(\)/);
console.log('PASS all',models.length,'catalog models / seven furniture types, real collision geometry, rotation and wall/corner contact, blocked selection atomic, repair + color, persistence, JS syntax');

// Regression: slightly skewed wall / neighboring nightstand, based on the
// geometry of a previously saved project. Coordinates are normalized.
Object.assign(byType,run('('+grab('const CAT = [','const byType =').slice('const CAT = '.length).trim().replace(/;$/,'')+').reduce((o,c)=>(o[c.t]=c,o),{})'));
const bed={id:"bed",type:"bed2",x:1020,y:2395,w:1600,d:2000,h:500,ang:270,model:{m:eva.name,col:eva.colors[0].n}};
const nightstand={id:"nightstand",type:"nstand",x:216,y:1349,w:450,d:400,h:500,ang:270};
const fitted=room(bed,[nightstand]);
fitted.points=[[2102,-10],[3446,-16],[3440,2730],[3432,3447],[2961,3418],[1970,4318],[1989,4397],[40,4398],[0,0]];
run('seedCollision242(S.project)');
ctx.m=eva;
assert(run('furnitureConflicts242(S.project,{...it,...divanDimensions280(m)}).some(h=>h.key==="nightstand")'));
assert(apply(eva),hints.at(-1));run('guardFurniture242()');
assert.deepEqual([bed.w,bed.d,bed.h,bed.ang],[1780,2190,1110,270]);
assert(Math.abs(bed.y-2395)<2);assert(Math.hypot(bed.x-1020,bed.y-2395)<=350);
assert.equal(run('furnitureConflicts242(S.project,it).some(h=>h.key==="wall")'),false);
assert.equal(run('divanOverlap281(S.project,r,it)[0].key'),"nightstand");
assert.deepEqual([nightstand.x,nightstand.y],[216,1349]);
assert(run('divanNotice281.get(it).includes("Габариты применены")'));
nightstand.y-=200;assert.equal(run("divanOverlap281(S.project,r,it).length"),0);
console.log("PASS skewed wall + nightstand: exact size, wall-safe, overlap polygon shown and disappears after obstacle moves",bed.x,bed.y);
// Test the live SVG overlay and persistence across a JSON reload.
const restored=JSON.parse(JSON.stringify(bed));
const obstacle={...nightstand,y:1349};
room(restored,[obstacle]);ctx.r.points=fitted.points;
run('seedCollision242(S.project)');
ctx.room=()=>ctx.r;ctx.layerOnIt=()=>true;ctx.W2S=(v,p)=>p;ctx.render=()=>{};
class Elem {
 constructor(tag){this.tag=tag;this.namespaceURI="http://www.w3.org/2000/svg";this.dataset={};this.attrs={};this.childNodes=[];}
 setAttribute(k,v){this.attrs[k]=v;}
 append(x){x.parent=this;this.childNodes.push(x);}
 remove(){this.parent.childNodes=this.parent.childNodes.filter(x=>x!==this);}
 querySelector(){return this.childNodes.find(x=>Object.hasOwn(x.dataset,'catalogOverlap281'));}
}
const svg=new Elem('svg');
ctx.document={getElementById:()=>svg,createElementNS:(ns,tag)=>new Elem(tag),documentElement:{classList:{contains:()=>false}}};
S.vmode="plan";S.view={};S.roomsAll=false;
run(grab('/* Live catalog overlap regions,','/* Plan occlusion never removes'));
run('render()');
let group=svg.querySelector();assert(group);assert.equal(group.childNodes[0].tag,'path');
assert.equal(group.childNodes[0].attrs.fill,'#e53646');
assert(group.childNodes[0].attrs.d.includes('Z'));
obstacle.y-=200;run('render()');assert.equal(svg.querySelector(),undefined);
console.log('PASS actual SVG path overlay restored from saved project and removed after resolving collision');
