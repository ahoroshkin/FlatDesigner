/* Supplement one unambiguous existing anchor without modifying any saved object.
 * Counts/clearances are sketch heuristics, not construction standards. */
import {validBox,boxInRoom,boxesOverlap,heightOverlap} from './geometry.mjs';
import {bedside,dining,viewing} from './manual-groups.mjs';
import {diningPullout} from './dining-group.mjs';
import {generateViewingGroups,inspectViewingPair} from './viewing-group.mjs';
import {furnitureType} from './furniture-types.mjs';
import {hasLocalApproaches,roomRouteWidth} from './access-routes.mjs';
import {DEFAULT_ROUTE_WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH} from './baseline.mjs';
const types={bedroom:['bed','nightstand'],dining:['table','chair'],viewing:['sofa','tv']};
const type=i=>furnitureType({...i,semanticType:undefined});
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const norm=a=>((a%360)+360)%360;
const local=(i,x,y)=>{const a=angle(i)*Math.PI/180;return [i.x+x*Math.cos(a)-y*Math.sin(a),i.y+x*Math.sin(a)+y*Math.cos(a)];};
const side=(a,b)=>Math.sign((b.x-a.x)*Math.cos(angle(a)*Math.PI/180)+(b.y-a.y)*Math.sin(angle(a)*Math.PI/180));
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const same=(i,r)=>String(i.roomId)===String(r);
const valid=i=>validBox(i)&&Number.isFinite(i.h)&&i.h>0;
const related=(kind,a,b,room,items,zones)=>kind==='bedroom'?bedside(a,b):kind==='dining'?dining(a,b):viewing(room,a,b,items,zones);
export function companionSpec(r){
 const c=r.constraints??{};
 return c.bedsideCount?{kind:'bedroom',desired:c.bedsideCount}:c.diningSeats?{kind:'dining',desired:c.diningSeats}:c.viewingTV===true?{kind:'viewing',desired:1}:null;
}
export function identifyGroupExtension(room,fixed,zones,kind,desired){
 const pair=types[kind];if(!pair||!Number.isInteger(desired)||desired<1||desired>(kind==='bedroom'?2:kind==='dining'?8:1))return null;
 const anchors=fixed.filter(i=>type(i)===pair[0]),members=fixed.filter(i=>type(i)===pair[1]);
 if(anchors.length!==1)return null;
 const anchor=anchors[0];
 if(!valid(anchor)||!boxInRoom(anchor,room)||Number(anchor.mount)>0||
   kind==='dining'&&(anchor.h<650||anchor.h>900))return null;
 if(members.some(i=>!valid(i)||!boxInRoom(i,room)||!related(kind,anchor,i,room,fixed,zones)||i[kind+'Group']!=null&&String(i[kind+'Group'])!==String(anchor.id)||i.groupExtensionAnchorId!=null&&String(i.groupExtensionAnchorId)!==String(anchor.id)))return null;
 if(kind==='bedroom'&&new Set(members.map(i=>side(anchor,i))).size!==members.length||kind==='viewing'&&members.length>1)return null;
 return {anchor,members,kind,desired,missing:Math.max(0,desired-members.length),semanticType:pair[1]};
}
// A chair extension uses the same pull-out envelope as generated dining chairs,
// but virtual roles are never persisted as explicit group metadata.
export function extensionPullout(i){return i.groupExtension==='dining'?diningPullout({...i,diningRole:'chair'}):null;}
function diningPoses(a,i){
 const poses=[];
 for(const sign of [-1,1])for(const axis of ['x','y']){
  const length=axis==='x'?a.d:a.w,edge=(axis==='x'?a.w:a.d)/2+i.d/2+20;
  const max=(length-i.w)/2;if(max<0)continue;
  const offsets=new Set([0,-max,max]);for(let t=-max;t<=max;t+=150)offsets.add(t);
  for(const t of offsets){
   const [x,y]=axis==='x'?local(a,sign*edge,t):local(a,t,sign*edge);
   const ang=norm(angle(a)+(axis==='x'?sign*90:sign===1?180:0));poses.push({...i,x,y,ang,rot:ang,rotation:ang});
  }
 }
 return poses;
}
function verify(room,g,items,others,zones){
 if(items.length>g.missing)return false;
 const all=[...others,...items],members=[...g.members,...items];
 for(const i of items){
  if(!valid(i)||type(i)!==g.semanticType||i.semanticType!==g.semanticType||!boxInRoom(i,room)||room.ceiling>0&&(Number(i.mount)||0)+i.h>room.ceiling||zones.some(z=>boxesOverlap(i,z))||all.some(o=>o!==i&&overlap(i,o)))return false;
  if(g.kind==='viewing'){
   if(!inspectViewingPair(room,g.anchor,i,all,zones).valid)return false;
  }else if(Number(i.mount)>0||!related(g.kind,g.anchor,i,room,all,zones))return false;
 }
 if(g.kind==='bedroom'&&new Set(members.map(i=>side(g.anchor,i))).size!==members.length)return false;
 if(g.kind==='dining'){
  const reserve=i=>diningPullout({...i,diningRole:'chair'});
  for(const i of members){const r=reserve(i);if(!r)return false;
   // Do not worsen a pre-existing chair's reserve; new seats must fully fit.
   if(items.includes(i)&&(!boxInRoom(r,room)||zones.some(z=>boxesOverlap(r,z))||all.some(o=>o!==i&&overlap(o,r))||members.some(o=>o!==i&&overlap(reserve(o),r))))return false;
   if(!items.includes(i)&&all.some(o=>o!==i&&!o.plannerFixed&&overlap(o,r)))return false;
  }
 }
 return hasLocalApproaches(room,all,zones,roomRouteWidth(room,DEFAULT_ROUTE_WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH));
}
export function generateGroupExtension(room,req,item,occupied,zones,clearances=[]){
 const c=req.constraints,g=identifyGroupExtension(room,occupied.filter(i=>i.plannerFixed),zones,c.anchoredGroupExtension,c.groupDesired);
 if(!g||String(g.anchor.id)!==String(c.groupAnchorId)||g.missing!==req.quantity||g.semanticType!==req.semanticType)return [];
 const previous=occupied.filter(i=>!i.plannerFixed&&i.requirementId===req.id);
 const a=g.anchor,base={...item,groupExtension:g.kind,groupExtensionAnchorId:String(a.id)};
 let candidates=[];
 if(g.kind==='bedroom'){
  if(item.d>a.d/2||Number(item.mount)>0)return [];
  for(const s of [-1,1]){const [x,y]=local(a,s*(a.w/2+30+item.w/2),-a.d/2+item.d/2),ang=norm(angle(a));candidates.push({pose:{...base,x,y,ang,rot:ang,rotation:ang},score:0});}
 }else if(g.kind==='dining')candidates=diningPoses(a,base).map(p=>({pose:p,score:0}));
 else candidates=generateViewingGroups(room,a,[base],occupied,zones,{clearances}).map(v=>{const t=v.items[1];return {pose:{...base,x:t.x,y:t.y,ang:t.ang,rot:t.ang,rotation:t.ang,wallIndex:t.wallIndex},score:v.score};});
 return candidates.filter(({pose})=>!clearances.some(r=>overlap(pose,r))&&verify(room,g,[...previous,pose],occupied.filter(i=>!previous.includes(i)),zones)).slice(0,24);
}
export function validateGroupExtensions(scene,requirements,added){
 const reqs=requirements.filter(r=>r.constraints?.anchoredGroupExtension),ids=new Set(reqs.map(r=>r.id));
 if(added.some(i=>i.groupExtension&&!ids.has(i.requirementId)))return false;
 for(const r of reqs){
  const c=r.constraints,room=scene.rooms.find(s=>same(r,s.id));if(!room)return false;
  const fixed=scene.items.filter(i=>same(i,r.roomId)),zones=scene.openings.filter(i=>same(i,r.roomId));
  const g=identifyGroupExtension(room,fixed,zones,c.anchoredGroupExtension,c.groupDesired);
  if(!g||String(g.anchor.id)!==String(c.groupAnchorId)||g.missing!==r.quantity||g.semanticType!==r.semanticType)return false;
  const items=added.filter(i=>i.requirementId===r.id);
  if(items.some(i=>!same(i,r.roomId)||i.groupExtension!==g.kind||String(i.groupExtensionAnchorId)!==String(g.anchor.id))||items.length>r.quantity)return false;
  if(items.length&&!verify(room,g,items,[...fixed,...added.filter(i=>same(i,r.roomId)&&!items.includes(i))],zones))return false;
 }
 return true;
}
