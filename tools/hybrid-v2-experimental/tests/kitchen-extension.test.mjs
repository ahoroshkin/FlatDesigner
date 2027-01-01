import assert from 'node:assert/strict';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {boxesOverlap} from '../../../src/solver-local/geometry.mjs';
const unit=(id,type,x,w=600)=>({id,type,x,y:303,w,d:600,h:type==='fridge'?2000:850,ang:0,free:true,fin:'#123456'});
const room={id:'k',name:'Кухня',points:[[0,0],[5400,0],[5400,3500],[0,3500]],ceiling:2700,items:[unit('wet','sink',1300),unit('prep','kmod',1900),unit('cook','hob',2500),unit('cold','fridge',3100),{id:'water1',type:'water',wall:0,t:1300},{id:'sewer1',type:'sewer',wall:0,t:1300}]};
const project={id:'source',name:'Test',rooms:[room]},before=JSON.stringify(project);
const catalog=[{t:'kmod',w:600,d:600,h:850},{t:'dish',w:450,d:600,h:850}];
const settings={scopeMode:'selected',scenario:'rental',roomRoles:{k:['kitchen']},overrides:{'scenario-k-table':false}};
const {result,snapshot}=await calculatePlannerDraft(project,catalog,settings);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.scope.kept.length,4);
const best=result.variants[0],items=best.items.filter(i=>!i.plannerFixed);
assert.equal(items.length,2);assert(items.every(i=>i.kitchenExtension&&i.wallIndex===0));
assert.equal(items.find(i=>i.type==='dish').x,775);
assert(items.every(i=>room.items.filter(o=>o.x!=null).every(o=>!boxesOverlap(i,o))));
assert(best.warnings.some(w=>w.code==='kitchen_extension_review'));assert(best.warnings.some(w=>w.code==='kitchen_service_route_unverified'));
const copy=exportPlannerDraft(snapshot,result,0,{acknowledge:true});assert.deepEqual(copy.rooms[0].items.slice(0,room.items.length),room.items);assert.equal(copy.rooms[0].items.length,room.items.length+2);assert.equal(JSON.stringify(project),before);
const moved=structuredClone(result);moved.variants[0].items.find(i=>i.kitchenExtension).x+=100;assert.throws(()=>exportPlannerDraft(snapshot,moved,0,{acknowledge:true}),/not_valid/);
const stripped=structuredClone(result);delete stripped.variants[0].items.find(i=>i.kitchenExtension).kitchenExtension;assert.throws(()=>exportPlannerDraft(snapshot,stripped,0,{acknowledge:true}),/not_valid/);
const changed=structuredClone(snapshot);changed.rooms[0].items[0].x+=40;assert.throws(()=>exportPlannerDraft(changed,result,0,{acknowledge:true}),/not_valid/);
const ambiguous=structuredClone(project);ambiguous.rooms[0].items[1].x+=50;const held=await calculatePlannerDraft(ambiguous,catalog,settings);assert.equal(held.result.status,'ready');assert(held.result.variants[0].warnings.some(w=>w.code==='existing_kitchen_preserved'));assert(held.result.variants.every(v=>v.items.every(i=>i.plannerFixed)));
const blocked=structuredClone(project);blocked.rooms[0].items.push(unit('obstacle','wardrobe',700,600),unit('other-obstacle','wardrobe',3700,600));const bad=await calculatePlannerDraft(blocked,catalog,settings);assert.equal(bad.result.status,'infeasible');assert(bad.result.unresolved.some(i=>i.code==='kitchen_extension_no_fit'));
const constrained=await calculatePlannerDraft(project,catalog,{...settings,kitchenConstraints:{k:{allowedWallIndices:[2]}}});assert.equal(constrained.result.status,'infeasible');
console.log('PASS anchored kitchen extension: existing row preserved, dishwasher adjacent to sink, ambiguity held, blockers and wall restrictions respected');

// Real measurement fixture: generate one straight rental kitchen, remove
// exactly one end preparation cabinet on the draft only, then supplement.
if(process.env.GALERNY_LATEST_JSON){
 const fs=await import('node:fs'),vm=await import('node:vm');
 const {projectToPlannerScene}=await import('../../../src/solver-local/project-adapter.mjs');
 const {furnitureType}=await import('../../../src/solver-local/furniture-types.mjs');
 const {identifyStraightKitchen}=await import('../../../src/solver-local/kitchen-extension.mjs');
 const source=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON,'utf8')),original=JSON.stringify(source);
 const html=fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8'),stock=vm.runInNewContext(html.match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const k=source.rooms[1].id,settings={scopeMode:'selected',scenario:'rental',roomRoles:{[k]:['kitchen']},kitchenConstraints:{[k]:{kitchenLayout:'straight'}},overrides:{['scenario-'+k+'-table']:false,['scenario-'+k+'-dishwasher']:false}};
 const initial=await calculatePlannerDraft(source,stock,settings);assert.equal(initial.result.status,'ready');
 let verified=false;
 for(let n=0;n<initial.result.variants.length;n++){
  const draft=exportPlannerDraft(initial.snapshot,initial.result,n,{acknowledge:true}),scene=projectToPlannerScene(draft),room=scene.rooms.find(r=>r.id===k);
  const anchor=identifyStraightKitchen(room,scene.items.filter(i=>i.roomId===k).map(i=>({...i,semanticType:furnitureType({...i,semanticType:undefined})??i.semanticType})));
  if(!anchor)continue;
  const end=[anchor.row[0],anchor.row.at(-1)].find(r=>r.item.type==='kmod');if(!end)continue;
  const saved=draft.rooms.find(r=>r.id===k);saved.items=saved.items.filter(i=>i.id!==end.item.id);
  const repaired=await calculatePlannerDraft(draft,stock,settings);if(repaired.result.status!=='ready')continue;
  assert(repaired.result.variants.every(v=>v.items.filter(i=>!i.plannerFixed).length===1&&v.items.some(i=>i.kitchenExtension&&i.type==='kmod')));
  for(let j=0;j<repaired.result.variants.length;j++){
   const copy=exportPlannerDraft(repaired.snapshot,repaired.result,j,{acknowledge:true});
   assert.deepEqual(copy.net,draft.net);assert.deepEqual(copy.rooms.map(r=>r.points),draft.rooms.map(r=>r.points));
   for(const r of draft.rooms){const after=copy.rooms.find(x=>x.id===r.id);assert.deepEqual(after.items.slice(0,r.items.length),r.items);}
  }
  verified=true;console.log('PASS Galerny measured straight kitchen: '+repaired.result.variants.length+' anchored alternatives, original net and furniture unchanged');break;
 }
 assert(verified);assert.equal(JSON.stringify(source),original);
}
