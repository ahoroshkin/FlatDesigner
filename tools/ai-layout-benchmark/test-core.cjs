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
