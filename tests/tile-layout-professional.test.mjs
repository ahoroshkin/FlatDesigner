import test from 'node:test';
import assert from 'node:assert/strict';
import {computeSurfaceLayout,subtractRects,computeAlignmentOffset,wallOpenings,boxWallCuts} from '../modules/tile-layout-professional.mjs';

test('rectangular surface produces stable tile count and IDs',()=>{
 const r=computeSurfaceLayout({width:2400,height:1200,tileWidth:600,tileHeight:1200,joint:2});
 assert.equal(r.pieces.length,4);assert.equal(r.summary.whole,4);assert.equal(r.summary.cuts,0);
});
test('door opening is subtracted from the tile surface',()=>{
 const r=computeSurfaceLayout({width:2400,height:2400,tileWidth:600,tileHeight:1200,cuts:[{x1:800,y1:0,x2:1600,y2:2100}]});
 assert.ok(r.pieces.every(p=>p.area>0));assert.ok(r.summary.surfaceAreaM2<5.76);
});
test('micro strips under 10mm are excluded and reported',()=>{
 const r=computeSurfaceLayout({width:1200,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:599.5,y1:0,x2:600.5,y2:1200}]});
 assert.ok(r.warnings.some(w=>w.code==='MICRO_SLIVER_EXCLUDED'));
});
test('alignment modes return finite offsets',()=>{
 for(const mode of ['joint','tile_center','tile_start'])assert.ok(Number.isFinite(computeAlignmentOffset(1200,0,600,2,mode)));
});
test('door/window cuts are derived from room JSON',()=>{
 const r={points:[[0,0],[3000,0],[3000,2500],[0,2500]],ceiling:2700,items:[{id:'d',type:'door',wall:0,t:800,w:900,oh:2100}]};
 assert.equal(wallOpenings(r,0)[0].x1,800);
});
