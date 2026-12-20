import test from 'node:test';
import assert from 'node:assert/strict';
import {computeExactEDT} from '../src/geometry/edt-fast.mjs';
test('EDT agrees with direct Euclidean distances across rectangular binary masks',()=>{
  let seed=214748364;
  for(let n=0;n<36;n++){
    const nx=3+n%11,ny=3+n%7;
    const mask=Uint8Array.from({length:nx*ny},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed%7?1:0;
    });
    mask[n%mask.length]=0;
    const blocked=[...mask.keys()].filter(i=>!mask[i]);
    const dist=computeExactEDT(mask,nx,ny,35);
    for(const i of mask.keys()){
      const expected=35*Math.min(...blocked.map(j=>Math.hypot(i%nx-j%nx,Math.floor(i/nx)-Math.floor(j/nx))));
      assert(Math.abs(dist[i]-expected)<0.001);
    }
  }
});
