const assert=require('node:assert/strict');
const {fitNiche}=require('./niche-layout.cjs');
const {outsideArea}=require('./geometry-core.cjs');
const {installationFootprint}=require('./furniture-sizing.cjs');
const room={id:'R',ceiling:2600,points:[[0,0],[3400,200],[3400,3000],[0,3000]]};
const item={id:'w',room:'R',type:'sliding',x:0,y:0,ang:0,w:2000,d:650,h:2300,mount:0};
const options=fitNiche(item,room,{contour:room.points,faces:[{points:room.points.slice(0,2),inward:1}]});
assert(options.length);
for(const option of options)for(const part of option.parts){
  assert(outsideArea(installationFootprint(part),room.points)<=1);
  assert.notEqual(part.ang,0);
  assert(part.h+part.furnitureSpec.mountingGapMm<=room.ceiling);
}
assert.equal(fitNiche(item,{...room,ceiling:1000},
 {contour:room.points,faces:[{points:room.points.slice(0,2),inward:1}]}).length,0);
