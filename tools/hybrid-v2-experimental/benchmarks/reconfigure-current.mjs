import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),base='../../ai-layout-benchmark/';
const {reconfigureDining}=require(base+'group-reconfiguration.cjs');
const scene=require(base+'results/scene.json'),template=require(base+'galerny-groups.json');
const plan=require('../results/S10_GalernyReal38-C-42.json');
const t=performance.now();
const result=reconfigureDining(scene,plan.items,template);
console.log(JSON.stringify({...result,elapsedMs:Math.round(performance.now()-t)}));
