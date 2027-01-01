/* An explicitly selected hallway can share the room polygon with a kitchen
 * and living area. Limit placements to the entry vicinity rather than treating
 * the whole room as a hallway. Distances are adjustable planning heuristics. */
import {boxPolygon,validBox,wallsOf} from './geometry.mjs';
export const HALLWAY_RADIUS_MM=3000;
const same=(i,r)=>String(i.roomId)===String(r);
export function hallwayAnchor(room,openings,shared){
 const portals=openings.filter(o=>same(o,room.id)&&o.kind==='portal'&&validBox(o));
 const entrance=portals.filter(o=>o.external===true);
 const source=entrance.length?entrance:shared?[]:portals;
 // A shared room with ambiguous/missing entrance requires a zone selection,
 // not a guessed coordinate. Separate hallways can use their whole polygon.
 if(shared&&source.length!==1)return null;
 if(!source.length)return null;
 const o=source[0],a=Number(o.ang??o.rot??0)*Math.PI/180;
 return {id:o.id,x:o.x+Math.sin(a)*o.d/2,y:o.y-Math.cos(a)*o.d/2};
}
export function hallwayPlacement(room,pose,zones,constraints){
 const shared=constraints.hallwayShared===true,anchor=hallwayAnchor(room,zones,shared);
 if(shared&&!anchor)return null;
 const distance=anchor?Math.hypot(pose.x-anchor.x,pose.y-anchor.y):0;
 if(shared&&boxPolygon(pose).some(([x,y])=>Math.hypot(x-anchor.x,y-anchor.y)>HALLWAY_RADIUS_MM))return null;
 return {score:distance/1500,meta:{hallwayRole:pose.semanticType,hallwayShared:shared,hallwayEntryId:anchor?.id??null}};
}
export function validateHallwayPlacements(scene,items,requirements=[]){
 const issues=[];
 for(const i of items.filter(i=>i&&!i.plannerFixed&&(i.hallwayRole||requirements.some(r=>r.id===i.requirementId&&r.constraints?.hallway)))){
  const room=(scene.rooms??[]).find(r=>same(i,r.id)),req=requirements.find(r=>r.id===i.requirementId);
  const shared=req?.constraints?.hallwayShared??i.hallwayShared;
  if(!room||!validBox(i)||i.hallwayRole!==i.semanticType||i.hallwayShared!==(shared===true)||!hallwayPlacement(room,i,scene.openings??[],{hallwayShared:shared})||!wallsOf(room).some(w=>w.i===i.wallIndex&&!w.open)){issues.push({code:'hallway_placement_invalid',item:i.id});continue;}
  const wall=wallsOf(room).find(w=>w.i===i.wallIndex),dx=i.x-wall.a[0],dy=i.y-wall.a[1],t=dx*wall.u[0]+dy*wall.u[1],depth=dx*wall.n[0]+dy*wall.n[1];
  const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180;
  if(Math.abs(depth-i.d/2-3)>1||t<i.w/2-1||t>wall.len-i.w/2+1||Math.hypot(-Math.sin(a)-wall.n[0],Math.cos(a)-wall.n[1])>1e-4)issues.push({code:'hallway_wall_attachment_invalid',item:i.id});
  const anchor=hallwayAnchor(room,scene.openings??[],shared===true);
  if((anchor?.id??null)!==i.hallwayEntryId)issues.push({code:'hallway_entry_mismatch',item:i.id});
 }
 return issues;
}
