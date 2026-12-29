import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),base='../../ai-layout-benchmark/';
const {diningVariants,wallMountedPoses,hasWallSupport,reconfigureDining}=require(base+'group-reconfiguration.cjs');
const {edgeDistance,fixedFloorFootprints}=require(base+'routing.cjs');
const {footprint,outsideArea,collision}=require(base+'geometry-core.cjs');
const {operatingZones}=require(base+'opening-zones.cjs');
const {approachPolicy}=require(base+'work-sides.cjs');
const room={id:'R',ceiling:2700,points:[[0,0],[4200,0],[4200,3200],[0,3200]],fixed:[{type:'entry',wall:0,t:1300,w:900}]};
const table={id:'table',type:'dtable',groupId:'d',room:'R',x:970,y:1600,w:1200,d:800,h:750,mount:0,ang:0};
const chairs=Array.from({length:4},(_,j)=>({...table,id:'c'+j,type:'chair',w:450,d:450,h:900}));
const items=diningVariants(table,chairs)[2].items;
const template={groups:[{id:'d',members:items.map(i=>i.id)}]};

test('Alternative seating patterns preserve each chair and face its front toward the table',()=>{
  const variants=diningVariants({...table,ang:37},chairs);
  assert.equal(variants.length,12);
  for(const v of variants)for(const chair of v.items.slice(1)){
    const a=chair.ang*Math.PI/180;
    assert((table.x-chair.x)*-Math.sin(a)+(table.y-chair.y)*Math.cos(a)>0);
    assert.deepEqual([chair.w,chair.d,chair.h],[450,450,900]);
  }
});
test('Dining reconfiguration resolves two blocked approaches without changing the inventory or losing prior access',()=>{
  const plan=reconfigureDining({rooms:[room]},items,template,{step:300,maxTrials:600});
  assert.equal(plan.before.blocked,2);
  assert.equal(plan.after.blocked,0);
  assert(plan.accepted.length>0);
  assert(plan.before.passed.every(id=>plan.after.passed.includes(id)));
  assert.deepEqual(plan.items.map(i=>[i.id,i.w,i.d,i.h,i.mount,i.room]),items.map(i=>[i.id,i.w,i.d,i.h,i.mount,i.room]));
  assert(plan.items.every((i,j)=>outsideArea(footprint(i),room.points)<=1&&plan.items.slice(j+1).every(o=>!collision(i,o))));
  assert.equal(plan.acceptedForProject,false);
  assert(plan.stats.trials<=600);
});
test('Locked table prevents changing its whole assembly',()=>{
  const locked=items.map((i,j)=>j===0?{...i,locked:true}:i);
  const plan=reconfigureDining({rooms:[room]},locked,template,{step:300,maxTrials:50});
  assert.deepEqual(plan.items,locked);
  assert.equal(plan.accepted.length,0);
});
test('Wall-mounted candidates have rear edge supported inside the room and avoid openings',()=>{
  const mirror={id:'m',type:'mirrfull',room:'R',x:2000,y:500,w:500,d:50,h:1200,mount:100,ang:0};
  const poses=wallMountedPoses(room,mirror,{maxMove:10000});
  assert(poses.length>0);
  assert.equal(hasWallSupport(room,mirror),false);
  for(const p of poses){
    assert(hasWallSupport(room,p));
    const f=footprint(p);
    for(const v of f.slice(0,2))assert(edgeDistance(v,room.points)<2.001);
    assert(outsideArea(f,room.points)<=1);
    if(p.y<100)assert(p.x+p.w/2<=1300||p.x-p.w/2>=2200);
  }
  assert(fixedFloorFootprints({...room,fixed:[{type:'radiator',wall:0,t:500,w:800,d:150,h:70}]}).length===1);
});
test('A wall-facing appliance exposes an invalid operating envelope; inward facing one does not',()=>{
  const dish={id:'dish',type:'dish',room:'R',x:3900,y:1500,ang:270,w:600,d:600,h:850,mount:0};
  assert.equal(operatingZones(room,[dish]).wallIssues.length,1);
  assert.equal(operatingZones(room,[{...dish,ang:90}]).wallIssues.length,0);
  assert.equal(approachPolicy({...table,type:'dtableR'},[]).kind,'any');
});

test('Galerny: joint kitchen/dining proposal reduces wall-envelope issues without worsening access',()=>{
  const plan=require('../results/S10_GalernyReal38-C-42.json');
  const scene=require(base+'results/scene.json'),template=require(base+'galerny-groups.json');
  const result=reconfigureDining(scene,plan.items,template);
  assert.equal(result.before.wallIssues.length,5);
  assert.equal(result.after.wallIssues.length,3);
  assert.equal(result.after.blocked,30);
  assert.equal(result.after.rooms.length,3);
  assert.equal(result.after.supportIssues.length,3);
  assert.equal(result.items.length,38);
  assert.deepEqual(result.items.map(i=>[i.id,i.w,i.d,i.h,i.mount,i.room,i.type]),plan.items.map(i=>[i.id,i.w,i.d,i.h,i.mount,i.room,i.type]));
  assert(result.items.every((i,j)=>{
    const room=scene.rooms.find(r=>r.id===i.room);
    return outsideArea(footprint(i),room.points)<=1&&result.items.slice(j+1).every(o=>i.room!==o.room||!collision(i,o));
  }));
  assert(scene.rooms.every(r=>operatingZones(r,result.items).issues.length===0));
  assert.equal(result.acceptedForProject,false);
});
