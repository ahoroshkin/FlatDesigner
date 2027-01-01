import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {completeKitchenVariant,validateKitchenCompletion} from '../../../src/solver-local/kitchen-completion.mjs';
import {wallsOf,wallBox} from '../../../src/solver-local/geometry.mjs';
import {checkApartmentAccess} from '../../../src/solver-local/access-routes.mjs';
import {calculatePlannerDraft,exportPlannerDraft,plannerCatalog} from '../../../src/solver-local/browser-session.mjs';
import {renderPlannerPreview} from '../../../src/solver-local/preview.mjs';
const catalog=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
const stock=plannerCatalog(catalog);
const room={id:'k',name:'Кухня',points:[[0,0],[5200,0],[5200,3200],[0,3200]],ceiling:2700},wall=wallsOf(room)[0];
const entries=[['fridge','cold'],['sink','wet'],['kmod','prep'],['hob','cook'],['kmod','prep']];
let at=1000;
const floor=entries.map(([type,kitchenRole],n)=>{const src=stock.find(i=>i.type===type),p={...src,...wallBox(wall,at,src.w,src.d,3),id:'base'+n,roomId:room.id,wallIndex:0,kitchenGroup:'g',kitchenLayout:'straight',kitchenRole,requirementId:'req'+n};at+=src.w;return p;});
const scene={rooms:[room],openings:[],items:[]},request={projectSnapshot:scene,requirements:[],options:{completeKitchen:true}},base={items:floor,access:checkApartmentAccess(scene,floor),warnings:[],score:0};
assert(base.access.valid);
const before=JSON.stringify(floor),result=completeKitchenVariant(request,base,{catalog:stock}),added=result.items.filter(i=>i.kitchenCompletionRole);
assert.equal(added.filter(i=>i.kitchenCompletionRole==='upper').length,3);assert.equal(added.filter(i=>i.kitchenCompletionRole==='hood').length,1);assert.equal(added.filter(i=>i.kitchenCompletionRole==='tower').length,1);
assert(result.requiresReview&&result.access.valid);assert.equal(JSON.stringify(floor),before);assert.deepEqual(result.items.slice(0,floor.length),floor);
assert.equal(validateKitchenCompletion(scene,result.items).length,0);
const hood=added.find(i=>i.kitchenCompletionRole==='hood'),tower=added.find(i=>i.kitchenCompletionRole==='tower');
assert(hood.mount-floor[3].h>=650);assert(tower.ovOn&&tower.mwOn);
assert(validateKitchenCompletion(scene,result.items.map(i=>i===hood?{...i,x:i.x+100}:i)).length);
const obstruction={...hood,id:'window',kind:'window'};
const blocked=completeKitchenVariant({...request,projectSnapshot:{...scene,openings:[obstruction]}},base,{catalog:stock});
assert(!blocked.items.some(i=>i.kitchenCompletionRole==='hood'));assert(blocked.warnings.some(w=>w.code==='kitchen_hood_not_placed'));
const constrained={...request,requirements:floor.map(i=>({id:i.requirementId,constraints:{wallRangeMm:{wallIndex:0,start:994,end:4006}}}))};
assert(!completeKitchenVariant(constrained,base,{catalog:stock}).items.some(i=>i.kitchenCompletionRole==='tower'));
assert.deepEqual(completeKitchenVariant({...request,options:{completeKitchen:false}},base,{catalog:stock}),base);
assert(added.every(i=>{const s=stock.find(x=>x.id===i.catalogId);return s&&i.w===s.w&&i.d===s.d&&i.h===s.h;}));
const text=renderPlannerPreview(scene,{variants:[result]});assert(text.includes('Вытяжка')&&text.includes('H1650'));
console.log('PASS kitchen upper cabinets, hood alignment, built-in tower, no cabinet over cooking zone, measured limits, collision, original geometry, preview');
if(process.env.GALERNY_LATEST_JSON){
 const g=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON)),before=JSON.stringify(g),[b,k,s]=g.rooms.map(r=>r.id);
 const settings={scenario:'family',children:0,roomRoles:{[b]:['bathroom'],[k]:['kitchen','living','hallway'],[s]:['adult-bedroom']},options:{completeKitchen:true,allowCustomFurniture:true}};
 const {result,snapshot,scene}=await calculatePlannerDraft(g,catalog,settings);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.variants.length,3);
 for(const [index,v] of result.variants.entries()){
  assert(v.validation.valid&&v.access.valid&&v.requiresReview);assert.equal(v.items.filter(i=>i.diningRole==='chair').length,4);assert(v.items.some(i=>i.kitchenCompletionRole==='upper'));assert.equal(validateKitchenCompletion(scene,v.items,result.request.requirements).length,0);
  const shifted=structuredClone(result);const altered=shifted.variants[index].items.find(i=>i.kitchenCompletionRole==='upper');altered.x+=100;
  assert.throws(()=>exportPlannerDraft(snapshot,shifted,index,{acknowledge:true}),/planner_draft_not_valid/);
  const draft=exportPlannerDraft(snapshot,result,index,{acknowledge:true});assert.deepEqual(draft.net,g.net);
  for(let j=0;j<g.rooms.length;j++){assert.deepEqual(draft.rooms[j].points,g.rooms[j].points);assert.deepEqual(draft.rooms[j].items.slice(0,g.rooms[j].items.length),g.rooms[j].items);}
 }
 console.log('Galerny complete kitchen',JSON.stringify(result.variants.map(v=>({items:v.items.filter(i=>!i.plannerFixed).length,completion:v.items.filter(i=>i.kitchenCompletionRole).map(i=>[i.type,i.w,i.d,i.mount]),warnings:v.warnings.filter(w=>w.code.startsWith('kitchen_')).map(w=>w.code)}))));
 assert.equal(JSON.stringify(g),before);
}
