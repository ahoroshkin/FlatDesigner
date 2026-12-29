import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),base='../../ai-layout-benchmark/';
const {diagnoseBottlenecks,searchEntryKitchen,searchBathroom,certify}=require(base+'joint-access-search.cjs');
const {summarize}=require(base+'group-reconfiguration.cjs');
const {withSharedPortals}=require(base+'portals.cjs');
const cfg=require(base+'ergonomics-experimental.json'), scene=require(base+'results/scene.json');
const initial=require('../results/S10_GalernyReal38-C-reconfigured.json').items;
const start=performance.now(), rooms=withSharedPortals(scene.rooms);
const bottlenecks=diagnoseBottlenecks(scene,initial,'R2');
const entry=searchEntryKitchen(scene,initial);
const bath=searchBathroom(scene,entry.items);
const items=bath.items;
const grids=[150,75,50].map(grid_mm=>({grid_mm,before:summarize(rooms,initial,{...cfg,grid_mm}),after:summarize(rooms,items,{...cfg,grid_mm})}));
console.log(JSON.stringify({items,grids,bottlenecks,entry:{accepted:entry.accepted,stats:entry.stats},bath:{accepted:bath.accepted,stats:bath.stats},
  certifiedImprovement:certify(rooms,initial,items),acceptedForProject:false,engineering:'unknown',elapsedMs:Math.round(performance.now()-start)}));
