import {kitchenLengthIssues} from './kitchen-row.mjs';
import {validateKitchenCompletion} from './kitchen-completion.mjs';
import {validateHallwayPlacements} from './hallway-zone.mjs';
import {validateBedroomGroups} from './bedroom-group.mjs';
import {validateViewingGroups} from './viewing-group.mjs';
import {diningPullout} from './dining-group.mjs';
import {validBox,boxInRoom,boxesOverlap,heightOverlap,roomPolygon} from './geometry.mjs';
const finite = n => Number.isFinite(n);
const sameRoom=(a,b)=>a.roomId==null||b.roomId==null||String(a.roomId)===String(b.roomId);
export function validateCandidate(candidate = {}, snapshot = {}, {strict = true,requirements=[]} = {}) {
  const items = Array.isArray(candidate.items) ? candidate.items : [], issues = [], seen = new Set();
  const rooms=new Map((snapshot.rooms||[]).map(r=>[String(r.id),r]));
  for (const i of items) {
    if (!i || !i.id || seen.has(i.id)) issues.push({code:'duplicate_or_missing_id', item:i?.id ?? null});
    seen.add(i?.id);
    if (!validBox(i)||!finite(i.h)||i.h<=0)
      issues.push({code:'invalid_dimensions', item:i?.id ?? null});
    if(i?.plannerFixed)continue;
    const room=rooms.get(String(i?.roomId));
    if(rooms.size&&!room)issues.push({code:'unknown_room',item:i?.id??null});
    if(room&&roomPolygon(room).length>=3&&!boxInRoom(i,room))issues.push({code:'outside_room',item:i.id,roomId:i.roomId});
    if(room?.ceiling>0&&(Number(i.mount)||0)+i.h>room.ceiling)issues.push({code:'above_ceiling',item:i.id});
  }
  for (let a=0;a<items.length;a++) for (let b=a+1;b<items.length;b++)
    if (!(items[a]?.plannerFixed&&items[b]?.plannerFixed)&&sameRoom(items[a],items[b])&&boxesOverlap(items[a],items[b])&&heightOverlap(items[a],items[b])) issues.push({code:'physical_collision', items:[items[a].id,items[b].id]});
  for (const i of items) for (const o of Array.isArray(snapshot.openings) ? snapshot.openings : [])
    if (!i.plannerFixed&&sameRoom(i,o)&&boxesOverlap(i,o)) issues.push({code:'opening_overlap', items:[i.id,o.id ?? null]});
  // Independently verify the dining group, including the reserved chair pull-out.
  const proposed=items.filter(i=>i&&!i.plannerFixed);
  for(const i of proposed.filter(i=>i.workplaceClearanceMm!=null||requirements.some(r=>r.id===i.requirementId&&r.constraints?.bedroomWorkplace))){
    const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180,z=(i.d+700)/2;
    const reserve={...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:700};
    if(i.semanticType!=='desk'||i.workplaceClearanceMm!==700||i.frontClearance!==700||!rooms.has(String(i.roomId))||!boxInRoom(reserve,rooms.get(String(i.roomId)))||items.some(o=>o!==i&&sameRoom(o,i)&&heightOverlap(o,reserve)&&boxesOverlap(o,reserve))||(snapshot.openings??[]).some(o=>o.kind==='portal'&&sameRoom(o,i)&&boxesOverlap(o,reserve)))issues.push({code:'workplace_clearance_obstructed',item:i.id});
  }
  for(const i of proposed.filter(i=>requirements.some(r=>r.id===i.requirementId&&r.constraints?.integratedFridge&&r.semanticType==='refrigerator'))){
    if(i.type!=='kpenfr'||i.integratedFridge!==true||i.planningTemplate!==true||i.planningTemplateId!=='template-integrated-fridge'||i.catalogId!=null)issues.push({code:'invalid_integrated_fridge_template',item:i.id});
  }
  for(const table of proposed.filter(i=>i.diningRole==='table'||requirements.some(r=>r.id===i.requirementId&&r.constraints?.diningSeats))){
    const expected=requirements.find(r=>r.id===table.requirementId)?.constraints?.diningSeats??table.diningSeatCount;
    const seats=proposed.filter(i=>i.diningRole==='chair'&&i.diningGroup===table.id&&sameRoom(i,table));
    if(table.diningRole!=='table'||table.diningGroup!==table.id||!Number.isInteger(expected)||expected<1||seats.length!==expected||table.diningSeatCount!==expected)issues.push({code:'incomplete_dining_group',item:table.id,expected,actual:seats.length});
    for(const seat of seats){
      const a=Number(seat.ang??seat.rot??seat.rotation??0)*Math.PI/180;
      if((table.x-seat.x)*-Math.sin(a)+(table.y-seat.y)*Math.cos(a)<=0)issues.push({code:'dining_chair_orientation',item:seat.id});
    }
  }
  for(const seat of proposed.filter(i=>i.diningRole==='chair')){
    const table=proposed.find(i=>i.id===seat.diningGroup&&i.diningRole==='table'&&sameRoom(i,seat));
    if(!table)issues.push({code:'orphan_dining_chair',item:seat.id});
    const reserve=diningPullout(seat),room=rooms.get(String(seat.roomId));
    if(!reserve||!room||!boxInRoom(reserve,room)||items.some(o=>o&&o!==seat&&sameRoom(o,seat)&&heightOverlap(o,reserve)&&boxesOverlap(o,reserve))||(snapshot.openings??[]).some(o=>sameRoom(o,seat)&&boxesOverlap(o,reserve))||proposed.some(o=>o!==seat&&sameRoom(o,seat)&&diningPullout(o)&&heightOverlap(o,reserve)&&boxesOverlap(diningPullout(o),reserve)))issues.push({code:'dining_pullout_obstructed',item:seat.id});
  }
  issues.push(...kitchenLengthIssues(snapshot,items,requirements),...validateKitchenCompletion(snapshot,items,requirements),...validateHallwayPlacements(snapshot,items,requirements),...validateViewingGroups(snapshot,items).issues,...validateBedroomGroups(snapshot,items,requirements).issues);
  const unresolved = [...(Array.isArray(candidate.unresolved) ? candidate.unresolved : [])];
  const counted=new Set();for(const r of requirements.filter(r=>r.priority!=='optional')){const found=items.filter(i=>!counted.has(i.id)&&(!r.constraints?.newItemsOnly||!i.plannerFixed)&&(i.requirementId?i.requirementId===r.id:String(i.semanticType??i.type)===r.semanticType)&&(r.roomId==null||String(i.roomId)===r.roomId));for(const i of found.slice(0,r.quantity))counted.add(i.id);if(found.length<r.quantity&&!unresolved.some(u=>u.requirementId===r.id))unresolved.push({code:'required_inventory_missing',requirementId:r.id,expected:r.quantity,actual:found.length});}
  return {valid: issues.length === 0 && (!strict || unresolved.length === 0), issues,
    warnings: Array.isArray(candidate.warnings) ? candidate.warnings : [], unresolved};
}
