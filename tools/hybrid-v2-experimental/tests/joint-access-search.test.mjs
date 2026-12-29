import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),base='../../ai-layout-benchmark/';
const {diagnoseBottlenecks,searchEntryKitchen,searchBathroom,sameInventory,certify}=require(base+'joint-access-search.cjs');
const {hasWallSupport,summarize}=require(base+'group-reconfiguration.cjs');
const {withSharedPortals}=require(base+'portals.cjs');
const scene=require(base+'results/scene.json'), initial=require('../results/S10_GalernyReal38-C-reconfigured.json').items;
const cfg=require(base+'ergonomics-experimental.json'),rooms=withSharedPortals(scene.rooms);
test('Bottleneck removal is diagnostic only and identifies joint obstruction',()=>{
  const snapshot=JSON.stringify(initial);
  const r=diagnoseBottlenecks(scene,initial,'R2');
  assert.equal(r.diagnosticOnly,true);
  assert.equal(r.baseline,52);
  assert(r.tests.some(t=>t.groups.includes('entry-storage')&&t.groups.includes('dining')&&t.reachableCells>r.baseline));
  assert.equal(JSON.stringify(initial),snapshot);
});
test('Protected inventory rejects deletions, dimensions, room changes or movement of locked furniture',()=>{
  assert(sameInventory(initial,initial));
  assert(!sameInventory(initial,initial.slice(1)));
  assert(!sameInventory(initial,initial.map((i,j)=>j?i:{...i,w:i.w+1})));
  assert(!sameInventory(initial,initial.map((i,j)=>j?i:{...i,room:'other'})));
  const locked=initial.map((i,j)=>j?i:{...i,locked:true});
  assert(!sameInventory(locked,locked.map((i,j)=>j?i:{...i,x:i.x+1})));
  const lockedHall=initial.map(i=>i.type==='hall'?{...i,locked:true}:i);
  const r=searchEntryKitchen(scene,lockedHall);
  assert.equal(r.accepted,false);
  assert.deepEqual(r.items,lockedHall);
});
test('Bathroom search obtains supported, centered mirror and wall-backed WC/frame without losing access',()=>{
  const r=searchBathroom(scene,initial);
  assert(sameInventory(initial,r.items));
  assert(r.after.blocked<=28);
  assert(r.after.wallIssues.length<r.before.wallIssues.length);
  assert(r.after.supportIssues.length<r.before.supportIssues.length);
  const room=rooms.find(r=>r.id==='R1'),b=r.items.find(i=>i.type==='basin'),m=r.items.find(i=>i.type==='mirrcab');
  const a=b.ang*Math.PI/180;
  assert(Math.abs((m.x-b.x)*Math.cos(a)+(m.y-b.y)*Math.sin(a))<=60);
  assert(hasWallSupport(room,m));
  assert(hasWallSupport(room,r.items.find(i=>i.type==='inst')));
  assert(certify(rooms,initial,r.items));
  assert.equal(r.acceptedForProject,false);
});
test('Saved joint candidate improves access on three grid resolutions without changing required inventory',()=>{
  const r=require('../results/S10_GalernyReal38-C-joint-access.json');
  assert(sameInventory(initial,r.items));
  assert(certify(rooms,initial,r.items));
  for(const grid_mm of [150,75,50]){
    const before=summarize(rooms,initial,{...cfg,grid_mm}),after=summarize(rooms,r.items,{...cfg,grid_mm});
    assert.equal(before.blocked,30);
    assert.equal(after.blocked,19);
    assert.equal(after.wallIssues.length,0);
    assert.equal(after.supportIssues.length,1);
    assert.equal(after.rooms.length,3);
  }
  assert.equal(r.acceptedForProject,false);
});
