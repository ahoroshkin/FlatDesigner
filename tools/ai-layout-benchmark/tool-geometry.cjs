const {withSharedPortals}=require('./portals.cjs');
const {operatingZones} = require('./opening-zones.cjs');
const fs = require('node:fs');
const {findPositions} = require('./positions.cjs');
const {repairLayout} = require('./repair.cjs');
const {footprint, outsideArea, collision} = require('./geometry-core.cjs');
const {scene, inventory, operations} = JSON.parse(fs.readFileSync(0,'utf8'));
const rooms = withSharedPortals(scene.rooms);
const items = inventory.map(item=>({...item}));
const responses = [];
function valid(room, item, others) {
  const box = footprint(item);
  return item.mount>=0 && item.mount+item.h<=room.ceiling &&
    outsideArea(box,room.points)<=1 && others.every(o=>!collision(item,o,box));
}
for(const op of operations.slice(0,32)) {
  const room = rooms.find(r=>r.id===op.room);
  const local = items.filter(i=>i.room===op.room);
  const fixed = (room?.fixed || []).filter(o=>['x','y','w','d','h'].every(k=>Number.isFinite(o[k])))
    .map(o=>({mount:0,ang:0,...o}));
  const index = items.findIndex(i=>i.id===op.id);
  const old = items[index];
  const entry = scene.catalog.find(c=>c.t===op.type);
  const coordinates = Object.fromEntries(["x","y","ang"].filter(k=>Number.isFinite(op.pose?.[k])).map(k=>[k,op.pose[k]]));
  const pose = entry && {type:entry.t, room:op.room,w:entry.w,d:entry.d,h:entry.h,mount:entry.mount||0, ...coordinates};
  if(op.action==='project') responses.push(scene);
  else if(op.action==='catalog') responses.push(scene.catalog.filter(c=>!op.type||c.t.includes(op.type)).slice(0,40));
  else if(!room) responses.push({error:'unknown room'});
  else if(op.action==='room') responses.push({room,items:local});
  else if(op.action==='openings') responses.push(operatingZones(room,items));
  else if(op.action==='validate') responses.push(local.filter(i=>!valid(room,i,[...fixed,...local.filter(o=>o!==i)])).map(i=>i.id));
  else if(op.action==='repair'){
    const result=repairLayout(room,local);
    for(const change of result.changes) items[items.indexOf(local[change.index])]=change.after;
    responses.push(result.changes);
  } else if(op.action==='find' && pose) responses.push(findPositions(room,pose,local,{limit:5,access:true}));
  else if(op.action==='place_best' && pose && op.id && !old) {
    const alternatives=findPositions(room,pose,local,{limit:8,access:true});
    const best=alternatives.find(p=>valid(room,p,[...fixed,...local]) &&
      !operatingZones(room,[...local,{...p,id:op.id}]).issues.some(issue=>issue.item===op.id || issue.blocking===op.id));
    if(best) {items.push({...best,id:op.id});responses.push({placed:best});}
    else responses.push({error:'no feasible position in sample'});
  }
  else if(op.action==='remove'  && old?.room===op.room && !old.locked && !old.fixed) {
    items.splice(index,1);
    responses.push({ok:true});
  } else if(op.action==='place' || op.action==='move'){
    const candidate=op.action==='place' && !old && pose ? {...pose,id:op.id} :
      op.action==='move' && old?.room===op.room && !old.locked && !old.fixed ? {...old,...coordinates} : null;
    if(!candidate || !op.id || !['x','y','ang'].every(k=>Number.isFinite(candidate[k])) ||
      !valid(room,candidate,[...fixed,...local.filter(o=>o!==old)])) responses.push({error:'invalid pose or locked item'});
    else {
      if(old) items[index]=candidate;
      else items.push(candidate);
      responses.push({ok:true});
    }
  } else responses.push({error:'invalid operation'});
}
console.log(JSON.stringify({items,responses}));
