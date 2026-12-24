import test from 'node:test';
import assert from 'node:assert/strict';
import {computeSurfaceLayout,subtractRects,computeAlignmentOffset,wallOpenings,boxWallCuts,buildTileTakeoff,optimizeCutting} from '../modules/tile-layout-professional.mjs';

test('rectangular surface produces stable tile count and IDs',()=>{
 const r=computeSurfaceLayout({width:2400,height:1200,tileWidth:600,tileHeight:1200,joint:2});
 assert.equal(r.pieces.length,4);assert.equal(r.summary.whole,3);assert.equal(r.summary.cuts,1);
});
test('door opening is subtracted from the tile surface',()=>{
 const r=computeSurfaceLayout({width:2400,height:2400,tileWidth:600,tileHeight:1200,cuts:[{x1:800,y1:0,x2:1600,y2:2100}]});
 assert.ok(r.pieces.every(p=>p.area>0));assert.ok(r.summary.surfaceAreaM2<5.76);
});
test('micro strips under 10mm are excluded and reported',()=>{
 const r=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:0,y1:0,x2:595,y2:1200}]});
 assert.ok(r.warnings.some(w=>w.code==='MICRO_FRAGMENT'));
});
test('alignment modes return finite offsets',()=>{
 for(const mode of ['joint','tile_center','tile_start'])assert.ok(Number.isFinite(computeAlignmentOffset(1200,0,600,2,mode)));
});
test('door/window cuts are derived from room JSON',()=>{
 const r={points:[[0,0],[3000,0],[3000,2500],[0,2500]],ceiling:2700,items:[{id:'d',type:'door',wall:0,t:800,w:900,oh:2100}]};
 assert.equal(wallOpenings(r,0)[0].x1,800);
});

test('one tile blank cut by an opening remains one required tile position',()=>{
 const r=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:250,y1:0,x2:350,y2:900}]});
 assert.equal(r.summary.netTiles,1);
 assert.equal(r.summary.cuts,1);
 assert.ok(r.pieces.length>=1);
});
test('L-shaped contour stays one connected physical piece without helper seams',()=>{
 const r=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:200,y1:0,x2:600,y2:800}]});
 assert.equal(r.pieces.length,1);
 assert.equal(r.pieces[0].rectangular,false);
 assert.equal(r.summary.netTiles,1);
});
test('purchase reserve is applied to unique tile positions, not fragments',()=>{
 const layout=computeSurfaceLayout({width:1200,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:200,y1:0,x2:600,y2:900}]});
 const takeoff=buildTileTakeoff([{layout}],{reservePct:10});
 assert.equal(takeoff.summary.baseTiles,2);
 assert.equal(takeoff.summary.purchaseTiles,3);
});
test('cutting heuristic never reports a piece placed beyond stock bounds',()=>{
 const r=optimizeCutting([{id:'too-big',width:900,height:1500,area:1350000,whole:false}],{stockWidth:600,stockHeight:1200});
 assert.equal(r.placements.length,0);
 assert.equal(r.unplaced.length,1);
});

test('takeoff does not merge same row/column positions from separate walls',()=>{
 const a=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200});
 const b=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200});
 const result=buildTileTakeoff([{layout:a},{layout:b}],{reservePct:0});
 assert.equal(result.summary.baseTiles,2);
 assert.equal(result.summary.purchaseTiles,2);
});

test('window opening uses sill height and opening height from native JSON',()=>{
 const r={points:[[0,0],[3000,0],[3000,2500],[0,2500]],ceiling:2700,items:[{id:'w',type:'window',wall:0,t:500,w:1200,h:850,oh:1400}]};
 const c=wallOpenings(r,0)[0];
 assert.equal(c.y1,850);assert.equal(c.y2,2250);
});
test('cutting detail IDs are unique across surfaces',()=>{
 const a=computeSurfaceLayout({width:600,height:1200,tileWidth:600,tileHeight:1200,cuts:[{x1:250,y1:0,x2:350,y2:900}]});
 const r=buildTileTakeoff([{layout:a},{layout:a}],{reservePct:0});
 const ids=r.cutting.placements.map(p=>p.pieceId);
 assert.equal(new Set(ids).size,ids.length);
});
