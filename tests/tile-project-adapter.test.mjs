import test from 'node:test';
import assert from 'node:assert/strict';
import {getTileZones,zoneLayoutOptions} from '../modules/tile-project-adapter.mjs';
const z=(id,t1,t2,extra={})=>({id,wall:2,t1,t2,h1:0,h2:2800,w:600,h:1200,gap:1.5,kind:'t600x1200',name:'Керамогранит 600×1200',...extra});
test('overlapping duplicate same-material zones merge into one interval',()=>{
 const r=getTileZones({points:[[0,0],[1,0],[1,1]],tiles:[z('a',0,264),z('b',0,619),z('c',0,264),z('d',0,1975)]});
 assert.equal(r.zones.length,1);assert.equal(r.zones[0].t2,1975);
 assert.ok(r.warnings.some(w=>w.code==='DUPLICATE_ZONE_MERGED'));
});
test('separate zones remain separate',()=>{
 const r=getTileZones({points:[[0,0],[1,0],[1,1]],tiles:[z('a',0,500),z('b',700,1200)]});
 assert.equal(r.zones.length,2);
});
test('different material overlap is retained and warned',()=>{
 const r=getTileZones({points:[[0,0],[1,0],[1,1]],tiles:[z('a',0,700),z('b',500,1200,{col:'white'})]});
 assert.equal(r.zones.length,2);assert.ok(r.warnings.some(w=>w.code==='MATERIAL_ZONE_OVERLAP'));
});
test('zone dimensions, gap, phase and anchor are preserved',()=>{
 const o=zoneLayoutOptions(z('a',0,500,{w:1200,h:600,gap:2,startX:'right',off:-3,offY291:3}));
 assert.deepEqual([o.tileWidth,o.tileHeight,o.joint,o.anchor,o.offsetX,o.offsetY],[1200,600,2,'right',-3,3]);
});
