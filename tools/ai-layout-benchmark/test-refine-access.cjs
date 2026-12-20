const assert=require('node:assert/strict');
const {refineAccess}=require('./refine-access.cjs');
const config=require('./ergonomics-experimental.json');
const scene={rooms:[{id:'room',ceiling:2800,points:[[0,0],[3000,0],[3000,3000],[0,3000]],
  fixed:[{type:'entry',wall:0,t:1000,w:900}]}]};
const plan={items:[{id:'a',room:'room',type:'dresser',groupId:'storage',x:1500,y:1700,w:600,d:400,h:900,
  mount:0,ang:0,locked:true}],unresolved:[],geometry:[]};
const initial=JSON.stringify(plan);
const result=refineAccess(scene,plan,{...config,refine_radius_steps:1,refine_passes:1});
assert.deepEqual(result.items,plan.items);
assert.equal(JSON.stringify(plan),initial);
assert.equal(result.rooms[0].status,'passed');
assert.equal(result.accepted,true);
assert.throws(()=>refineAccess(scene,{...plan,unresolved:['x']}),/mandatory/);
const {capacitySafe}=require('./refine-access.cjs');
const access={portals:0,blocked:1,missing:1,passed:['a'],available:[['a',4],['b',0]]};
assert(!capacitySafe({...access,passed:['b']},access));
assert(!capacitySafe({...access,available:[['a',3],['b',0]]},access));
assert(capacitySafe({...access,available:[['a',5],['b',0]]},access));
