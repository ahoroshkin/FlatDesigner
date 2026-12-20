const assert = require('node:assert/strict');
const {footprint, outsideArea, collision} = require('./geometry-core.cjs');
const scene = require('./results/scene.json');
const item = {type:'bed2', x:0, y:0, w:100, d:100, h:100, mount:0, ang:27};
for (const room of scene.rooms) {
  assert.equal(outsideArea(room.points, room.points), 0);
}
const notch = [[0,0],[900,0],[900,900],[600,900],[600,300],[300,300],[300,900],[0,900]];
assert(outsideArea(footprint({...item,x:450,y:650,w:600,ang:0}), notch)>1);
assert(collision(item,{...item,type:'column'}));
assert(!collision(item,{...item,mount:100}));
assert(!collision({...item,type:'chair'}, {...item,type:'dtable',h:750}));
const {findPositions} = require('./positions.cjs');
for (const room of scene.rooms) {
  const sample = {...item,w:500,d:400};
  const poses = findPositions(room,sample,[],{limit:3});
  assert.equal(poses.length,3);
  assert(poses.every(p=>outsideArea(footprint(p),room.points)<=1));
  assert.deepEqual(findPositions(room,{...sample,w:30000},[],{limit:1}),[]);
  const locked={...poses[0],id:'locked'};
  const before=JSON.stringify(locked);
  assert(findPositions(room,sample,[locked],{limit:3}).every(p=>!collision(p,locked)));
  assert.equal(JSON.stringify(locked),before);
}
const {repairLayout} = require('./repair.cjs');
const rect={ceiling:2500,points:[[0,0],[1000,0],[1000,1000],[0,1000]]};
const original={...item,x:25,y:500,ang:0};
const repaired=repairLayout(rect,[original]);
assert.equal(repaired.changes.length,1);
assert.equal(repaired.items[0].w,original.w);
assert.equal(original.x,25);
assert.equal(repairLayout(rect,[{...original,locked:true}]).changes.length,0);
assert.equal(repairLayout(rect,[{...original,w:3000}]).changes.length,0);
const {operatingZones}=require('./opening-zones.cjs');
const bay={...rect,id:'R',fixed:[{type:'door',wall:0,t:100,w:400,oh:2100}]};
const cabinet={...item,id:'cab',room:'R',type:'ward1',x:300,y:300,ang:0};
const obstacle={...item,id:'blocker',room:'R',x:300,y:550};
const zones=operatingZones(bay,[cabinet,obstacle]);
assert(zones.issues.some(v=>v.code==='door_approach_or_sweep'));
assert(zones.issues.some(v=>v.code==='operating_clearance'));
assert(zones.unknown.some(v=>v.code==='manufacturer_sweep_unknown'));
