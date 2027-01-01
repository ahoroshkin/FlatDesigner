/* Complete a newly generated kitchen without moving accepted floor modules.
 * All dimensions come from editor stock; appliance-specific installation,
 * ventilation and electrical connection still require review. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap,validBox} from './geometry.mjs';
import {kitchenLengthIssues} from './kitchen-row.mjs';
import {wallInterval} from './custom-fit.mjs';
import {checkApartmentAccess} from './access-routes.mjs';
import {electricalObstructions} from './electrical-access.mjs';
const types={upper:'kmodw',hood:'hood',tower:'kpenov'};
const semantics={upper:'upper-cabinet',hood:'hood',tower:'kitchen-oven-tall'};
const same=(i,r)=>String(i.roomId)===String(r);
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const project=(wall,i)=>{const x=i.x-wall.a[0],y=i.y-wall.a[1],t=x*wall.u[0]+y*wall.u[1];return {lo:t-i.w/2,hi:t+i.w/2,back:x*wall.n[0]+y*wall.n[1]-i.d/2};};
const angle=(i,w)=>Math.abs(((Number(i.ang??i.rot??0)-w.ang+540)%360+360)%360-180)<.001;
const base=i=>i.kitchenGroup&&!i.kitchenCompletionRole&&!i.kitchenCorner&&!i.plannerFixed&&!(Number(i.mount)>0);
const usable=(p,room,items,zones)=>validBox(p)&&boxInRoom(p,room)&&Number(p.mount??0)>=0&&(!(room.ceiling>0)||Number(p.mount??0)+p.h<=room.ceiling)&&!items.some(i=>overlap(p,i))&&!zones.some(z=>boxesOverlap(p,z));
const towerFront=p=>{const a=p.ang*Math.PI/180,z=(p.d+1000)/2;return {...p,x:p.x-Math.sin(a)*z,y:p.y+Math.cos(a)*z,d:1000,h:1800,mount:0};};
function validRelation(p,host,wall,group){
 if(!host||!wall||wall.open||p.kitchenGroup!==host.kitchenGroup||p.kitchenLayout!==host.kitchenLayout||p.wallIndex!==host.wallIndex||!angle(p,wall)||!angle(host,wall)||!base(host)||p.type!==types[p.kitchenCompletionRole]||p.semanticType!==semantics[p.kitchenCompletionRole])return false;
 const a=project(wall,p),b=project(wall,host),role=p.kitchenCompletionRole,top=Number(host.mount??0)+host.h;
 if(Math.abs(a.back-b.back)>1||a.lo<6-1e-5||a.hi>wall.len-6+1e-5)return false;
 if(role==='upper'||role==='hood'){
  if(role==='upper'&&!['prep','wet','dish'].includes(host.kitchenRole)||role==='hood'&&host.kitchenRole!=='cook')return false;
  const clearance=Number(p.mount)-top;
  return Math.abs(a.lo+a.hi-b.lo-b.hi)<.01&&p.w<=host.w+1e-5&&p.d<=host.d+1e-5&&clearance>=(role==='hood'?650:500);
 }
 if(role==='tower'){
  if(Number(p.mount??0)!==0||host.kitchenRole==='cook'||Math.min(Math.abs(a.hi-b.lo),Math.abs(a.lo-b.hi))>.01)return false;
  const leg=group.filter(i=>base(i)&&i.wallIndex===wall.i).map(i=>project(wall,i)),lo=Math.min(...leg.map(i=>i.lo)),hi=Math.max(...leg.map(i=>i.hi));
  return Math.abs(a.hi-lo)<.01||Math.abs(a.lo-hi)<.01;
 }
 return false;
}
export function validateKitchenCompletion(scene,items,requirements=[]){
 const added=items.filter(i=>i.kitchenCompletionRole&&!i.plannerFixed),issues=[],keys=new Set();
 for(const p of added){
  const host=items.find(i=>String(i.id)===String(p.kitchenCompletionHostId)&&same(i,p.roomId)),room=scene.rooms.find(r=>same(p,r.id)),wall=room&&wallsOf(room).find(w=>w.i===p.wallIndex);
  const key=p.kitchenCompletionRole==='tower'?p.kitchenGroup+':tower':p.kitchenCompletionHostId+':'+p.kitchenCompletionRole;
  const req=host&&requirements.find(r=>r.id===host.requirementId),span=wall&&wallInterval(wall,req??{});
  const peers=items.filter(i=>i!==p&&same(i,p.roomId)),zones=(scene.openings??[]).filter(z=>same(z,p.roomId));
  const fits=room&&wall&&span&&project(wall,p).lo>=span[0]-1e-5&&project(wall,p).hi<=span[1]+1e-5;
  if(keys.has(key)||!fits||!validRelation(p,host,wall,peers.filter(i=>i.kitchenGroup===p.kitchenGroup))||!usable(p,room,peers,zones)||(p.kitchenCompletionRole==='tower'&&(!boxInRoom(towerFront(p),room)||peers.some(i=>overlap(towerFront(p),i))))){
   issues.push({code:'kitchen_completion_invalid',item:p.id});
  }
  keys.add(key);
 }
 return issues;
}
export function completeKitchenVariant(request,variant,config={}){
 if(!request.options.completeKitchen||!variant.access?.valid)return variant;
 const scene=request.projectSnapshot,items=variant.items.map(i=>i.type==='kpenov'&&i.kitchenRole==='tall'&&!i.plannerFixed?{...i,ovOn:true,mwOn:true}:i),warnings=[...variant.warnings],catalog=config.catalog??[];
 const models=Object.fromEntries(Object.entries(types).map(([k,t])=>[k,catalog.find(i=>i.type===t&&[i.w,i.d,i.h].every(n=>Number.isFinite(n)&&n>0))]));
 let access=variant.access,added=0;
 for(const room of scene.rooms){
  const floor=items.filter(i=>same(i,room.id)&&base(i)),groups=[...new Set(floor.map(i=>i.kitchenGroup))];
  for(const group of groups){
   const hosts=floor.filter(i=>i.kitchenGroup===group),zones=(scene.openings??[]).filter(z=>same(z,room.id)),walls=wallsOf(room);
   const make=(role,host,wall,start,model)=>({...model,...wallBox(wall,start,model.w,model.d,project(wall,host).back),id:'local-kitchen-completion-'+role+'-'+host.id,rot:wall.ang,rotation:wall.ang,catalogId:model.id,roomId:room.id,semanticType:semantics[role],kitchenGroup:group,kitchenLayout:host.kitchenLayout,wallIndex:wall.i,kitchenCompletionRole:role,kitchenCompletionHostId:host.id,generatedBy:'local-planner',...(role==='tower'?{mount:0,ovOn:true,mwOn:true,frontClearance:1000}:{})});
   const accept=p=>{
    const trial=[...items,p];
    if(items.some(i=>i.id===p.id)||kitchenLengthIssues(scene,trial,request.requirements).length||validateKitchenCompletion(scene,trial,request.requirements).length||electricalObstructions([p],scene.electricalPoints??[]).length)return false;
    const next=checkApartmentAccess(scene,trial,{width:config.routeWidth??650,bathroomWidth:config.bathroomRouteWidth??550});
    if(!next.valid)return false;
    items.push(p);access=next;added++;return true;
   };
   // Hood first; do not put a storage cabinet above the hob.
   for(const role of ['hood','upper']){
    const model=models[role],eligible=hosts.filter(i=>role==='hood'?i.kitchenRole==='cook':['prep','wet','dish'].includes(i.kitchenRole));
    let placed=0;
    for(const host of eligible){
     const wall=walls.find(w=>w.i===host.wallIndex);if(!model||!wall||!angle(host,wall))continue;
     const b=project(wall,host),p=make(role,host,wall,(b.lo+b.hi-model.w)/2,model);
     if(accept(p))placed++;
    }
    if(placed<eligible.length)warnings.push({code:role==='hood'?'kitchen_hood_not_placed':'kitchen_upper_storage_partial',roomId:room.id,expected:eligible.length,actual:placed});
   }
   // The oven/microwave tower is one editor assembly, not duplicate solids.
   // Only extend the confirmed row at a free end; exact measured spans still apply.
   let tower=hosts.some(i=>i.kitchenRole==='tall'&&i.type==='kpenov');
   if(!tower&&models.tower)outer:for(const wall of walls){
    const leg=hosts.filter(i=>i.wallIndex===wall.i&&angle(i,wall)).map(i=>({i,...project(wall,i)})).sort((a,b)=>a.lo-b.lo);
    if(!leg.length)continue;
    for(const [host,start] of [[leg[0].i,leg[0].lo-models.tower.w],[leg.at(-1).i,leg.at(-1).hi]]){
     const p=make('tower',host,wall,start,models.tower);
     if(accept(p)){tower=true;break outer;}
    }
   }
   if(!tower)warnings.push({code:'kitchen_oven_tower_not_placed',roomId:room.id});
   warnings.push({code:'kitchen_completion_installation_review',roomId:room.id});
  }
 }
 if(!added&&warnings.length===variant.warnings.length)return variant;
 return {...variant,items,access,warnings,requiresReview:true,acceptedForProject:false};
}
