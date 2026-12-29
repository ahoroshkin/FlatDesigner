import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptLegacyItem,solveSingleVariant,getFootprintPoly} from '../src/index.mjs';
import {polyInsideRoom} from '../src/geometry/geometry-25d.mjs';

test('WC and concealed frame choose wall poses based on complete assembly envelope',()=>{
  const room={id:'R1',points:[[0,0],[1800,0],[1800,2400],[0,2400]]};
  const items=[
    adaptLegacyItem({id:'bowl',type:'wc',room:'R1',groupId:'toilet',w:380,d:700,h:400,mount:0}),
    adaptLegacyItem({id:'frame',type:'inst',room:'R1',groupId:'toilet',w:500,d:200,h:1200,mount:0})
  ];
  const result=solveSingleVariant({rooms:[room],portals:[],entryPoints:[[900,2100]]},items,{seed:42,maxLnsIters:3});
  assert.equal(result.items.length,2);
  assert.equal(result.validation.summary.geometricViolations,0);
  for(const it of result.items) {
    assert(polyInsideRoom(getFootprintPoly(it),room.points,0.01));
    assert.equal(it.w,items.find(i=>i.id===it.id).w);
    assert.equal(it.d,items.find(i=>i.id===it.id).d);
  }
});

import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('Galerny: the complete toilet group survives the donor search; guarded C keeps the previous access',()=>{
  const entry=fileURLToPath(new URL('../benchmarks/compare-current.mjs',import.meta.url));
  const run=(engine,seed)=>{
    const p=spawnSync(process.execPath,[entry,'--case','S10_GalernyReal38',engine,String(seed)],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(p.status,0,p.stderr);
    return JSON.parse(p.stdout);
  };
  for(const seed of [42,7,99]){
    const b=run('B',seed);
    assert.equal(b.placed,38);
    assert.deepEqual(b.missing,[]);
    assert.deepEqual(b.changedProtected,[]);
  }
  const c=run('C',42);
  assert.equal(c.placed,38);
  assert.deepEqual(c.missing,[]);
  assert.deepEqual(c.changedProtected,[]);
  assert.deepEqual(c.issues,[]);
  assert.deepEqual(c.openings,[]);
  assert.equal(c.rooms.filter(r=>r.status==='passed').length,3);
  assert(c.blocked<=30);
});
