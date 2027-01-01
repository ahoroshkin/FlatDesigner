import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {generateKitchenRows} from '../../../src/solver-local/kitchen-row.mjs';
import {fitAutomaticStorage} from '../../../src/solver-local/custom-fit.mjs';
import {wallsOf,wallBox,boxesOverlap} from '../../../src/solver-local/geometry.mjs';
import {candidateInventory,compactHallWardrobe} from '../../../src/solver-local/catalog-fit.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
const room={id:'h',name:'Прихожая',ceiling:2700,points:[[0,0],[4000,0],[4000,3000],[0,3000]],items:[]};
const item={id:'stock',catalogId:'stock',type:'wardrobe',semanticType:'wardrobe',w:1200,d:400,h:2200,price:200,sku:'stock'};
const req={id:'w',roomId:'h',semanticType:'wardrobe',sizePolicy:'custom_allowed',priority:'optional',constraints:{autoFitStorage:true,fitWidth:{minMm:450,maxMm:1800},hallway:true,hallwayShared:false,allowedWallIndices:[0]}};
const wall=wallsOf(room)[0],obs=[{...item,id:'left',...wallBox(wall,0,843,400,3)},{...item,id:'right',...wallBox(wall,1937,2063,400,3)}];
const fits=fitAutomaticStorage(room,wall,item,req,obs,[],true);
assert(fits.some(c=>c.pose.w===1082));
assert(fits.every(c=>c.pose.catalogId===null&&c.pose.templateCatalogId==='stock'&&!c.pose.price&&!c.pose.sku&&c.pose.customFurniture&&obs.every(o=>!boxesOverlap(o,c.pose))));
assert.equal(item.w,1200);assert.equal(fitAutomaticStorage(room,wall,item,req,obs,[],false).length,0);
assert(fits.some(c=>c.pose.w===600));assert(fits.some(c=>c.pose.w===450));
assert(candidateInventory([item],{...req,constraints:{allowCompactHallWardrobe:true,hallway:true}},room).includes(compactHallWardrobe));
assert(!candidateInventory([item],{...req,constraints:{}},room).includes(compactHallWardrobe));
const scenario={rooms:[{id:'bath'},{id:'living'},{id:'bed'}]},roles={bath:['bathroom'],living:['kitchen','hallway'],bed:['adult-bedroom']};
const fixed=buildScenarioRequest(scenario,{roomRoles:roles}),custom=buildScenarioRequest(scenario,{roomRoles:roles,options:{allowCustomFurniture:true}});
assert(fixed.requirements.filter(r=>r.semanticType==='wardrobe').every(r=>!r.constraints.autoFitStorage));
assert(custom.requirements.filter(r=>r.semanticType==='wardrobe').every(r=>r.constraints.autoFitStorage));
const request={projectSnapshot:{rooms:[room],items:obs.map(o=>({...o,plannerFixed:true,roomId:'h'})),openings:[]},requirements:[req],options:{maxVariants:2,allowCustomFurniture:true}};
const result=await solveLocal(request,{generateCandidates:createApartmentGenerator({catalog:[item]})});
assert.equal(result.status,'ready');assert(result.variants.some(v=>v.items.some(i=>i.requirementId==='w'&&i.customFurniture)&&v.validation.valid&&v.access.valid&&v.requiresReview));
// A straight kitchen slot falling between all regular 100 mm sample starts.
const kt=['refrigerator','base-cabinet','base-cabinet'].map((semanticType,j)=>({room,j:0,req:{id:'k'+j,semanticType,constraints:{allowedWallIndices:[0]}},matches:[{id:'sku'+j,w:600,d:600,h:850}]}));
const kitchenObs=[{...item,id:'a',...wallBox(wall,0,843,600,3)},{...item,id:'b',...wallBox(wall,2657,1343,600,3)}];
const kitchen=generateKitchenRows(room,kt,kitchenObs,[],[],{step:100});
assert(kitchen.length);assert(kitchen.every(row=>row.width===1800&&row.items.every(i=>i.w===600&&kitchenObs.every(o=>!boxesOverlap(o,i)))));
assert(kitchen.some(row=>Math.abs(Math.min(...row.items.map(i=>i.x-i.w/2))-849)<.001));
console.log('PASS automatic measured storage, bounded compact alternatives, no SKU mutation, opt-in and validated geometry');
if(process.env.GALERNY_LATEST_JSON){
 const g=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON)),before=JSON.stringify(g),[b,k,s]=g.rooms.map(r=>r.id);
 const catalog=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const settings={scenario:'family',children:0,roomRoles:{[b]:['bathroom'],[k]:['kitchen','living','hallway'],[s]:['adult-bedroom']}};
 for(const allowCustomFurniture of [false,true]){
  const {result,snapshot}=await calculatePlannerDraft(g,catalog,{...settings,options:{allowCustomFurniture}});assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.variants.length,3);
  for(const [index,v] of result.variants.entries()){
   assert(v.validation.valid&&v.access.valid&&v.requiresReview);
   assert(v.items.some(i=>i.hallwayRole==='wardrobe'));assert.equal(v.items.filter(i=>i.diningRole==='chair').length,4);
   assert(v.items.filter(i=>i.customFurniture).every(i=>allowCustomFurniture&&i.semanticType==='wardrobe'&&i.catalogId===null));
   const draft=exportPlannerDraft(snapshot,result,index,{acknowledge:true});assert.deepEqual(draft.net,g.net);
   for(let j=0;j<g.rooms.length;j++){assert.deepEqual(draft.rooms[j].points,g.rooms[j].points);assert.deepEqual(draft.rooms[j].items.slice(0,g.rooms[j].items.length),g.rooms[j].items);}
  }
  console.log('Galerny couple',allowCustomFurniture?'custom opt-in':'fixed and schematic stock',JSON.stringify(result.variants.map(v=>({items:v.items.filter(i=>!i.plannerFixed).length,hall:v.items.filter(i=>i.hallwayRole).map(i=>[i.semanticType,i.w,i.d]),custom:v.items.filter(i=>i.customFurniture).map(i=>[i.w,i.d])}))));
 }
 assert.equal(JSON.stringify(g),before);
}
