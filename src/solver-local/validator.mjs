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
  const unresolved = [...(Array.isArray(candidate.unresolved) ? candidate.unresolved : [])];
  const counted=new Set();for(const r of requirements.filter(r=>r.priority!=='optional')){const found=items.filter(i=>!counted.has(i.id)&&(i.requirementId?i.requirementId===r.id:String(i.semanticType??i.type)===r.semanticType)&&(r.roomId==null||String(i.roomId)===r.roomId));for(const i of found.slice(0,r.quantity))counted.add(i.id);if(found.length<r.quantity&&!unresolved.some(u=>u.requirementId===r.id))unresolved.push({code:'required_inventory_missing',requirementId:r.id,expected:r.quantity,actual:found.length});}
  return {valid: issues.length === 0 && (!strict || unresolved.length === 0), issues,
    warnings: Array.isArray(candidate.warnings) ? candidate.warnings : [], unresolved};
}
