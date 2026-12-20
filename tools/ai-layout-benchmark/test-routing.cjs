const assert=require('node:assert/strict');
const {roomRoute,apartmentRoutes}=require('./routing.cjs');
const {apartmentOptions}=require('./apartment-options.cjs');
const a={id:'R1',ceiling:2800,points:[[0,0],[3000,0],[3000,3000],[0,3000]],
  fixed:[{type:'entry',wall:3,t:1000,w:900},{type:'arch',wall:1,t:1000,w:900,wid:'shared'}]};
const b={id:'R2',ceiling:2800,points:[[3000,0],[6000,0],[6000,3000],[3000,3000]],
  fixed:[{type:'arch',wall:3,t:1100,w:900,wid:'shared'}]};
const desk={id:'desk',room:'R2',type:'desk',x:4800,y:1000,w:800,d:600,h:800,mount:0,ang:0};
assert.equal(apartmentRoutes([a,b],[desk])[0].status,'passed');
assert.equal(apartmentRoutes([a,{...b,fixed:[]}],[desk])[0].status,'blocked');
assert.equal(roomRoute(b,[desk]).approaches.length,1);
const scene=require('./results/scene.json');
const prior=require('./results/Gemini-3.6-Flash-initial.json').items.map((i,n)=>({...i,id:'i'+n}));
const alternatives=apartmentOptions(scene,prior);
assert(alternatives.length>=2);
for(const option of alternatives) assert.deepEqual(option.items.map(i=>[i.id,i.w,i.d,i.h]),prior.map(i=>[i.id,i.w,i.d,i.h]));
console.log(alternatives.map(({violations,blocked,items})=>({violations,blocked,items:items.length})));
const {apartmentReport}=require('./routing.cjs');
const empty=apartmentReport(scene.rooms,[]);
assert.deepEqual(empty.rooms.map(r=>r.status),['passed','passed','passed']);
assert.deepEqual(empty.rooms.map(r=>r.portals.length),[1,3,1]);
assert(apartmentReport(scene.rooms,prior.slice(0,9)).rooms.every(r=>r.status==='passed'));
assert(apartmentReport(scene.rooms,prior.slice(0,10)).rooms.every(r=>r.status==='blocked'));
