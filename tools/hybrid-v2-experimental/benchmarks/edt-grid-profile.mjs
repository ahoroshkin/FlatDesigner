import fs from 'node:fs';
import {computeExactEDT} from '../src/geometry/edt-fast.mjs';
const nx=120,ny=100,step=35;
const grid=Uint8Array.from({length:nx*ny},(_,i)=>
  i%nx===0||i%nx===nx-1||i<nx||i>=nx*(ny-1)||i%97===0?0:1);
const blocked=[...grid.keys()].filter(i=>!grid[i]);
const measure=f=>{
  const start=performance.now(), result=f();
  return {ms:performance.now()-start,result};
};
const direct=measure(()=>Float32Array.from(grid,(_,i)=>{
  let min=Infinity;
  for(const j of blocked){
    const dx=i%nx-j%nx,dy=Math.floor(i/nx)-Math.floor(j/nx);
    min=Math.min(min,dx*dx+dy*dy);
  }
  return step*Math.sqrt(min);
}));
const edt=measure(()=>computeExactEDT(grid,nx,ny,step));
let maxError=0;
for(let i=0;i<grid.length;i++)maxError=Math.max(maxError,Math.abs(edt.result[i]-direct.result[i]));
if(maxError>0.001)throw Error('EDT does not match the direct raster oracle');
const summary={cells:grid.length,blockedCells:blocked.length,stepMm:step,maxErrorMm:maxError,
  edtMs:edt.ms,directMs:direct.ms,node:process.version,platform:process.platform,arch:process.arch};
fs.writeFileSync(new URL('../results/edt-grid-profile.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');
console.log(summary);
