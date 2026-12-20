const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const section = (a,b) => {
  const start = html.indexOf(a), end = html.indexOf(b,start+1);
  if(start<0 || end<0) throw Error('Несовместимая версия index.html');
  return html.slice(start,end);
};
const catalog = vm.runInNewContext(section('const CAT = [','const byType =')+';CAT');
const source = section('function inPoly(','function outNormal(')+section('function segX(','function polyHitSeg(')+section('function polyOv(','const shrinkP=')+section('function furnBox(','/* Привязка к стене');
const {inPoly,segX,polyOv,furnBox} = vm.runInNewContext(source+';({inPoly,segX,polyOv,furnBox})',{furnitureDepth200:it=>it.d});
const oneLine = name => html.split('\n').find(line=>line.startsWith('function '+name+'('));
const {seatUnder242,furnitureSolid242} = vm.runInNewContext(
  ['seatUnder242','furnitureZ242','furnitureSolid242'].map(oneLine).join('\n')+';({seatUnder242,furnitureSolid242})',
  {byType:Object.fromEntries(catalog.map(c=>[c.t,c]))});
const input = JSON.parse(fs.readFileSync(0,'utf8'));
if(process.argv[2]==='export'){
  const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>k in o).map(k=>[k,o[k]]));
  const rooms=input.rooms.map((r,j)=>({...pick(r,['points','ceiling','thickness','wallT','wopen','wids']),id:'R'+(j+1),
    fixed:r.items.map(it=>pick(it,['type','wall','wid','t','h','w','oh','d','x','y','mount','hinge','swingDir','tref','wallGap','bodyHeightProvisional']))}));
  console.log(JSON.stringify({units:'mm',rooms,walls:input.net.walls.map(w=>pick(w,['a','b','id','t'])),nodes:input.net.nodes.map(n=>pick(n,['id','x','y'])),
    catalog:catalog.filter(c=>c.furn&&c.w&&c.d&&c.h).map(c=>pick(c,['t','n','w','d','h','mount','built']))}));
} else {
  const {scene,plan}=input, errors=[], placed=[];
  if (!plan || typeof plan !== "object" || typeof plan.explanation !== "string") errors.push(["missing explanation"]);
  if(!Array.isArray(plan?.items)||!plan.items.length) errors.push('empty inventory');
  for(const [i,it] of (Array.isArray(plan?.items)?plan.items:[]).entries()){
    if (!it || typeof it!=="object") {errors.push([i,"schema"]);continue;}
    const room=scene.rooms.find(r=>r.id===it.room), c=scene.catalog.find(c=>c.t===it.type);
    if(!room||!c||!['x','y','ang','w','d','h','mount'].every(k=>Number.isFinite(it[k]))){errors.push([i,'schema']);continue;}
    if(['w','d','h'].some(k=>it[k]!==c[k])) errors.push([i,'catalog dimensions']);
    if(it.mount<0||it.mount+it.h>room.ceiling)errors.push([i,'height']);
    const box=furnBox(it).c, ring=room.points;
    const onEdge=(p,a,b)=>Math.abs(Math.hypot(p[0]-a[0],p[1]-a[1])+Math.hypot(p[0]-b[0],p[1]-b[1])-Math.hypot(a[0]-b[0],a[1]-b[1]))<1e-7;
    if(box.some(p=>!inPoly(p,ring)&&!ring.some((a,j)=>onEdge(p,a,ring[(j+1)%ring.length])))||
      box.some((p,k)=>ring.some((a,j)=>segX(p,box[(k+1)%4],a,ring[(j+1)%ring.length]))))errors.push([i,'outside']);
    for(const prev of placed)if(prev.room===room.id && prev.z<it.mount+it.h && it.mount<prev.top && polyOv(box,prev.box))errors.push([prev.i,i,'overlap requires review']);
    placed.push({i,room:room.id,z:it.mount,top:it.mount+it.h,box});
  }
  for(const room of scene.rooms)if(!placed.some(p=>p.room===room.id))errors.push([room.id,'empty room']);
  const confirmed = errors.filter(issue=>{
    if(issue[2]!=='overlap requires review') return true;
    const a=plan.items[issue[0]], b=plan.items[issue[1]];
    return furnitureSolid242(a) && furnitureSolid242(b) && !seatUnder242(a,b);
  });
  console.log(JSON.stringify({errors,confirmed,placed}));
}
