import {kitchenLegLimit} from './kitchen-row.mjs';
/* Extend a measured, unambiguous straight run without editing its saved units.
 * These are conservative planning tolerances, not construction standards. */
import {wallsOf,wallBox,validBox,boxInRoom,boxesOverlap,heightOverlap} from './geometry.mjs';
import {wallInterval} from './custom-fit.mjs';
import {kitchenRole} from './kitchen-row.mjs';
import {furnitureType} from './furniture-types.mjs';
const eps=1e-4,GAP=15;
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const role=i=>kitchenRole(i);
const same=(i,r)=>String(i.roomId)===String(r);
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const delta=(a,b)=>Math.abs(((a-b+540)%360+360)%360-180);
const range=(wall,i)=>{
 const x=i.x-wall.a[0],y=i.y-wall.a[1],t=x*wall.u[0]+y*wall.u[1];
 return {item:i,lo:t-i.w/2,hi:t+i.w/2,back:x*wall.n[0]+y*wall.n[1]-i.d/2};
};
const front=i=>{const a=angle(i)*Math.PI/180,z=(i.d+1000)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:1000,mount:0,h:1800};};
const connected=row=>row.every((r,i)=>!i||r.lo-row[i-1].hi>=-eps&&r.lo-row[i-1].hi<=GAP);
function workOrder(row){
 const wet=row.findIndex(r=>role(r.item)==='wet'),cook=row.findIndex(r=>role(r.item)==='cook');
 return wet>=0&&cook>=0&&row.slice(Math.min(wet,cook)+1,Math.max(wet,cook)).filter(r=>role(r.item)==='prep').reduce((s,r)=>s+r.item.w,0)>=300;
}
export function identifyStraightKitchen(room,items){
 const base=items.filter(i=>role(i)||i.semanticType==='corner-cabinet');
 if(base.length<4||base.some(i=>!validBox(i)||!boxInRoom(i,room)||i.semanticType==='corner-cabinet'||i.kitchenCorner||i.kitchenLayout==='L'||Number(i.mount)>0))return null;
 if(!['cold','wet','cook'].every(k=>base.filter(i=>role(i)===k).length===1))return null;
 const matches=[];
 for(const wall of wallsOf(room)){
  if(wall.open||base.some(i=>delta(angle(i),wall.ang)>.1))continue;
  const row=base.map(i=>range(wall,i)).sort((a,b)=>a.lo-b.lo),backs=row.map(r=>r.back);
  if(row.some(r=>r.lo<-eps||r.hi>wall.len+eps||r.back< -eps||r.back>30)||Math.max(...backs)-Math.min(...backs)>GAP||!connected(row)||!workOrder(row))continue;
  matches.push({wall,row,back:Math.max(0,Math.min(...backs)),ids:row.map(r=>String(r.item.id))});
 }
 return matches.length===1?matches[0]:null;
}
export function canExtendKitchen(req){
 const c=req.constraints??{};
 return ['prep','dish'].includes(role(req))&&!c.fitWidth&&!c.fillSpan&&!c.wallRangesMm&&c.kitchenLayout!=='L';
}
function serviceReview(room,row,anchors,tasks){
 const dishes=row.filter(r=>role(r.item)==='dish'&&!r.item.plannerFixed);
 if(!dishes.length)return [];
 if(dishes.length!==1)return null;
 const [dish]=dishes;
 const wet=row.findIndex(r=>role(r.item)==='wet'),di=row.indexOf(dish);
 if(Math.abs(wet-di)!==1)return null;
 const p=dish.item,a=angle(p)*Math.PI/180,back=[p.x+Math.sin(a)*p.d/2,p.y-Math.cos(a)*p.d/2];
 const ds=['water','sewer'].map(k=>anchors.filter(o=>[k,'wet'].includes(o.kind)&&Number.isFinite(o.x)&&Number.isFinite(o.y)).map(o=>Math.hypot(o.x-back[0],o.y-back[1])));
 const distance=ds.some(d=>d.length)?Math.max(...ds.filter(d=>d.length).map(d=>Math.min(...d))):null;
 const limits=tasks.filter(t=>role(t.req)==='dish').map(t=>t.req.constraints?.maxServiceDistanceMm).filter(n=>Number.isFinite(n)&&n>=0);
 if(distance!==null&&limits.length&&distance>Math.min(...limits))return null;
 return [{code:ds.every(d=>d.length)?'kitchen_service_route_unverified':'kitchen_service_unverified',roomId:room.id,distanceMm:distance===null?null:Math.round(distance)}];
}
function verify(room,anchor,items,occupied,reserved,anchors,tasks){
 const row=[...anchor.row,...items.map(i=>range(anchor.wall,i))].sort((a,b)=>a.lo-b.lo);
 if(!connected(row)||!workOrder(row)||Math.max(...row.map(r=>r.hi))-Math.min(...row.map(r=>r.lo))>kitchenLegLimit(tasks.map(t=>t.req))+1e-5)return null;
 for(const i of items){
  const t=tasks.find(t=>t.req.id===i.requirementId),span=t&&wallInterval(anchor.wall,t.req),r=range(anchor.wall,i);
  if(!t||!span||!canExtendKitchen(t.req)||!validBox(i)||!Number.isFinite(i.h)||i.h<=0||i.semanticType!==t.req.semanticType||furnitureType({...i,semanticType:undefined})!==t.req.semanticType||i.wallIndex!==anchor.wall.i||delta(angle(i),anchor.wall.ang)>.001||Math.abs(r.back-anchor.back)>eps||r.lo<span[0]-eps||r.hi>span[1]+eps||!boxInRoom(i,room)||room.ceiling>0&&i.h>room.ceiling||Number(i.mount)>0)return null;
  if(!boxInRoom(front(i),room)||occupied.some(o=>overlap(i,o)||overlap(front(i),o))||reserved.some(z=>boxesOverlap(i,z))||items.some(o=>o!==i&&(overlap(i,o)||overlap(front(i),o)))||anchor.row.some(r=>overlap(i,front(r.item))))return null;
 }
 return serviceReview(room,row,anchors,tasks);
}
export function generateKitchenExtensions(room,tasks,occupied,reserved,anchors){
 const anchor=identifyStraightKitchen(room,occupied);
 if(!anchor||!tasks.every(t=>canExtendKitchen(t.req)))return [];
 let states=[{items:[],score:0}];
 // Dishwasher first: a later prep unit must not consume the only sink-side slot.
 for(const t of [...tasks].sort((a,b)=>Number(role(b.req)==='dish')-Number(role(a.req)==='dish'))){
  const next=[];
  for(const s of states){
   const spans=[...anchor.row,...s.items.map(i=>range(anchor.wall,i))],lo=Math.min(...spans.map(r=>r.lo)),hi=Math.max(...spans.map(r=>r.hi));
   for(const src of t.matches.slice(0,8)){
    if(Number(src.mount)>0)continue;
    for(const start of [lo-src.w,hi]){
     const item={...src,...wallBox(anchor.wall,start,src.w,src.d,anchor.back),id:'local-'+t.req.id+'-'+(t.j+1),catalogId:src.id,roomId:room.id,semanticType:t.req.semanticType,requirementId:t.req.id,kitchenRole:role(t.req),kitchenExtension:true,kitchenExtensionAnchorIds:anchor.ids,wallIndex:anchor.wall.i,frontClearance:1000,generatedBy:'local-planner'};
     item.rot=item.rotation=item.ang;
     const items=[...s.items,item],warnings=verify(room,anchor,items,occupied,reserved,anchors,tasks);
     if(warnings)next.push({items,score:s.score+Math.abs(src.d-anchor.row[0].item.d)/1000,warnings});
    }
   }
  }
  states=next.sort((a,b)=>a.score-b.score).slice(0,32);if(!states.length)return [];
 }
 return states.map(s=>({...s,wall:anchor.wall.i,layout:'extension',warnings:[...s.warnings,{code:'kitchen_extension_review',roomId:room.id}]}));
}

// Export boundary: independently reconstruct the row from the saved project.
export function validateKitchenExtensions(scene,requirements,added){
 const reqs=requirements.filter(r=>r.constraints?.anchoredKitchenExtension);
 const ids=new Set(reqs.map(r=>r.id));
 if(added.some(i=>i.kitchenExtension&&!ids.has(i.requirementId)))return false;
 for(const roomId of new Set(reqs.map(r=>r.roomId))){
  const planned=reqs.filter(r=>r.roomId===roomId),items=added.filter(i=>ids.has(i.requirementId)&&same(i,roomId));
  if(planned.some(r=>{const n=items.filter(i=>i.requirementId===r.id).length;return n>r.quantity||(r.priority!=='optional'&&n!==r.quantity);}))return false;
  if(!items.length)continue;
  const room=scene.rooms.find(r=>String(r.id)===String(roomId));if(!room)return false;
  const fixed=scene.items.filter(i=>same(i,roomId)).map(i=>({...i,semanticType:furnitureType({...i,semanticType:undefined})??i.semanticType}));
  const anchor=identifyStraightKitchen(room,fixed);if(!anchor)return false;
  if(items.some(i=>i.kitchenExtension!==true||!Array.isArray(i.kitchenExtensionAnchorIds)||JSON.stringify(i.kitchenExtensionAnchorIds)!==JSON.stringify(anchor.ids)))return false;
  const others=added.filter(i=>same(i,roomId)&&!items.includes(i));
  if(!verify(room,anchor,items,[...fixed,...others],scene.openings.filter(o=>same(o,roomId)),scene.serviceAnchors.filter(o=>same(o,roomId)),planned.map(req=>({req}))))return false;
 }
 return !added.some(i=>ids.has(i.requirementId)&&!reqs.some(r=>r.id===i.requirementId&&same(i,r.roomId)));
}
