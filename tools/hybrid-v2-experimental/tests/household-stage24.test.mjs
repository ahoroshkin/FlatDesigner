import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {bathroomServiceAssessment} from '../../../src/solver-local/apartment-generator.mjs';
import {existingFurnitureType,furnitureType} from '../../../src/solver-local/furniture-types.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
import {candidateInventory,narrowStudyDesk,compactStudentWardrobe} from '../../../src/solver-local/catalog-fit.mjs';
import {renderPlannerPreview} from '../../../src/solver-local/preview.mjs';
const room=id=>({id,name:id,points:[[0,0],[4500,0],[4500,3500],[0,3500]],ceiling:2700,items:[]});
const catalog=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
const p={id:'stage24',name:'QA',rooms:['bath','kitchen','bed'].map(room)},roles={bath:['bathroom'],kitchen:['kitchen'],bed:['adult-bedroom']};
const existing=structuredClone(p);existing.rooms[2].items.push({id:'manual',type:'wardrobe',w:1200,d:600,h:2200,x:800,y:303});
const before=JSON.stringify(existing);const guarded=await calculatePlannerDraft(existing,catalog,{roomRoles:roles});assert.equal(guarded.result.status,'infeasible');assert(guarded.result.unresolved.some(i=>i.code==='existing_furniture_requires_scope'));assert.equal(JSON.stringify(existing),before);
assert.equal(existingFurnitureType({type:'washcol'}),'laundry-column');assert.equal(furnitureType({type:'washcol'}),'laundry-column');assert.equal(existingFurnitureType({type:'kpenfr'}),'tall-cabinet');
const desk={id:'stock',type:'desk',semanticType:'desk',w:1400,d:700,h:750},ward={id:'w',type:'wardrobe',semanticType:'wardrobe',w:1200,d:600,h:2200};
assert(candidateInventory([desk],{semanticType:'desk',constraints:{allowCompactDesk:true,allowNarrowStudyDesk:true}},room('x')).includes(narrowStudyDesk));assert(candidateInventory([ward],{semanticType:'wardrobe',constraints:{allowCompactStudentWardrobe:true}},room('x')).includes(compactStudentWardrobe));assert(!candidateInventory([ward],{semanticType:'wardrobe',constraints:{}},room('x')).includes(compactStudentWardrobe));
const pose={roomId:'bath',id:'w',semanticType:'sink',x:2000,y:300,d:600,ang:0};const near=bathroomServiceAssessment(pose,[{kind:'water',x:2100,y:0},{kind:'sewer',x:2050,y:0}]),far=bathroomServiceAssessment({...pose,x:3500},[{kind:'water',x:2100,y:0},{kind:'sewer',x:2050,y:0}]);assert(near.score<far.score);assert.equal(near.warning.code,'bathroom_service_route_unverified');assert.deepEqual(near.warning.distancesMm,{water:100,sewer:50});assert.deepEqual(bathroomServiceAssessment(pose,[]).warning.missing,['water','sewer']);
const family=buildScenarioRequest(p,{scenario:'family',children:1,roomRoles:{bath:['bathroom'],kitchen:['kitchen','adult-bedroom'],bed:['child-bedroom']}});assert(family.requirements.find(r=>r.roomId==='kitchen'&&r.semanticType==='bed').constraints.sharedKitchenSleeping);
console.log('PASS existing furniture scope guard; saved type aliases; distinct compact templates; real plumbing proximity; shared kitchen sleeping review');
if(process.env.GALERNY_LATEST_JSON){
 const g=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON)),original=JSON.stringify(g),[b,k,s]=g.rooms.map(r=>r.id);
 const scenarios={rental:{scenario:'rental',roomRoles:{[b]:['bathroom'],[k]:['kitchen','living','hallway'],[s]:['adult-bedroom']}},students:{scenario:'two-students',roomRoles:{[b]:['bathroom'],[k]:['kitchen','hallway','student-bedroom'],[s]:['student-bedroom']}},family:{scenario:'family',children:0,roomRoles:{[b]:['bathroom'],[k]:['kitchen','living','hallway'],[s]:['adult-bedroom']}},child:{scenario:'family',children:1,roomRoles:{[b]:['bathroom'],[k]:['kitchen','hallway','adult-bedroom'],[s]:['child-bedroom']}}};
 for(const [name,settings] of Object.entries(scenarios)){
  const {result,snapshot,scene}=await calculatePlannerDraft(g,catalog,settings);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert(result.variants.length);
  for(const [n,v] of result.variants.entries()){
   assert(v.validation.valid&&v.access.valid&&v.requiresReview);assert(v.warnings.some(w=>w.code.startsWith('bathroom_service')));const added=v.items.filter(i=>!i.plannerFixed);
   if(name==='students'){assert.equal(added.filter(i=>i.semanticType==='bed').length,2);assert.equal(added.filter(i=>i.semanticType==='desk').length,2);assert(v.warnings.some(w=>w.code==='shared_kitchen_sleeping_review'));}
   if(name==='family')assert.equal(added.filter(i=>i.diningRole==='chair').length,4);
   if(name==='child'){assert.equal(added.filter(i=>i.semanticType==='bed').length,2);assert(v.warnings.some(w=>w.code==='shared_kitchen_sleeping_review'));}
   assert.throws(()=>exportPlannerDraft(snapshot,result,n),/review_required/);const d=exportPlannerDraft(snapshot,result,n,{acknowledge:true});assert.deepEqual(d.net,g.net);for(let i=0;i<g.rooms.length;i++){assert.deepEqual(d.rooms[i].points,g.rooms[i].points);assert.deepEqual(d.rooms[i].items.slice(0,g.rooms[i].items.length),g.rooms[i].items);}
   assert(renderPlannerPreview(scene,{...result,variants:[v]}).includes('сантехники'));
  }
  console.log('PASS Galerny',name,result.variants.map(v=>v.items.filter(i=>!i.plannerFixed).length), 'review', result.variants[0].warnings.map(w=>w.code));
 }
 assert.equal(JSON.stringify(g),original);
 if(process.env.GALERNY_MANUAL_JSON){const m=JSON.parse(fs.readFileSync(process.env.GALERNY_MANUAL_JSON));assert.deepEqual(m.rooms.map(r=>r.points),g.rooms.map(r=>r.points));console.log('Manual comparison:',m.rooms.map(r=>({room:r.name,known:r.items.filter(i=>existingFurnitureType(i)).length,total:r.items.length})));}
}
