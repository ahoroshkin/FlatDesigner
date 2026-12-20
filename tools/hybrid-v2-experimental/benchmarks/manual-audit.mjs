import fs from 'node:fs';
import {createRequire} from 'node:module';
import {adaptLegacyItem,validateLayoutV2} from '../src/index.mjs';
import {buildGalernySceneWithPortals} from './scenarios-10.mjs';
const require=createRequire(import.meta.url);
const {apartmentReport}=require('../../ai-layout-benchmark/routing.cjs');
const {footprint,collision,outsideArea}=require('../../ai-layout-benchmark/geometry-core.cjs');
const source=require('../tests/fixtures/galerny-manual-scene.json');
const manual=require('../tests/fixtures/galerny-manual-placements.json').items;
const fixed=require('../../ai-layout-benchmark/results/furniture-fixed-plan.json').items;
const current=require('../../ai-layout-benchmark/results/scene.json');
const physical=[];
for(const [n,item] of manual.entries()){
  const room=source.rooms.find(r=>r.id===item.room);
  if(!room||outsideArea(footprint(item),room.points)>1||item.mount+item.h>room.ceiling)
    physical.push({id:item.id,type:item.type,code:'contour_or_height'});
  for(const other of manual.slice(n+1)){
    if(item.room===other.room&&collision(item,other))
      physical.push({id:item.id,other:other.id,type:item.type,code:'intersection'});
  }
}
function inspect(scene,items) {
  const clean={...scene,rooms:scene.rooms.map(r=>({...r,fixed:r.fixed.filter(f=>
    !items.some(i=>i.room===r.id&&i.type===f.type&&i.x===f.x&&i.y===f.y))}))};
  const report=apartmentReport(clean.rooms,items);
  const adapted=buildGalernySceneWithPortals(clean);
  const donor=validateLayoutV2(adapted,items.map(adaptLegacyItem),{resMm:35,humanRadiusMm:300});
  return {count:items.length,shared:{rooms:report.rooms.map(({room,status})=>({room,status})),
    approaches:report.items.map(({id,status,reason})=>({id,status,reason}))}, donor};
}
const result={physical,manual:inspect(source,manual),fixed38:inspect(current,fixed),
  engineering:'unknown: no verified connections',falsePositives:'require case-by-case review'};
fs.mkdirSync(new URL('../results/',import.meta.url),{recursive:true});
fs.writeFileSync(new URL('../results/manual-audit.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
for(const k of ['manual','fixed38'])console.log(k,result[k].shared.approaches.reduce((a,i)=>(a[i.status]=(a[i.status]||0)+1,a),{}),result[k].donor.summary);
console.log(physical);
