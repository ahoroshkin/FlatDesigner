const assert=require('node:assert/strict');
const {wallSpace}=require('./wall-space.cjs');
const room={points:[[0,0],[1000,0],[1000,-600],[2200,-600],[2200,0],[3400,0],[3400,3000],[0,3000]],
 fixed:[{wall:5,type:'door',t:100,w:800}]};
const result=wallSpace(room,{depth:400,minimum:500,step:50});
assert.equal(result.niches.length,1);
assert(result.free.some(r=>r.edge===2&&r.stop-r.start===1200));
assert(result.free.filter(r=>r.edge===5).every(r=>r.start>=900));
