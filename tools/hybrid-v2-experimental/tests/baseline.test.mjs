import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calculatePlannerDraft,plannerCatalog,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {diagnosePlannerBaseline,baselineIssueText} from '../../../src/solver-local/baseline.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {renderPlannerPreview} from '../../../src/solver-local/preview.mjs';
const room=id=>({id,name:id,points:[[0,0],[4200,0],[4200,3400],[0,3400]],ceiling:2700,items:[]});
const rooms=['bath','kitchen','bed','utility'].map(room);rooms[3].items=[{id:'door',type:'arch',wall:0,t:1000,w:660}];
const p={id:'baseline',rooms},settings={roomRoles:{bath:['bathroom'],kitchen:['kitchen'],bed:['adult-bedroom']}};
const before=JSON.stringify(p),blocked=await calculatePlannerDraft(p,[],settings);
assert.equal(blocked.result.status,'infeasible');assert.equal(blocked.result.baseline.valid,false);assert.equal(blocked.result.unresolved.length,1);
const issue=blocked.result.unresolved[0];assert.equal(issue.code,'portal_too_narrow');assert.equal(issue.origin,'existing_project');assert.equal(issue.widthMm,660);assert.equal(issue.requiredMm,700);assert(baselineIssueText(issue,'utility').includes('660 мм при заданных 700 мм'));
assert(renderPlannerPreview(blocked.scene,blocked.result).includes('660 мм'));assert.equal(JSON.stringify(p),before);assert.throws(()=>exportPlannerDraft(blocked.snapshot,blocked.result,0,{acknowledge:true}),/not_valid/);
const bad=diagnosePlannerBaseline({rooms:[rooms[0]],openings:[],items:[{id:'fixed',roomId:'bath',type:'wc',label:'Существующий унитаз',x:200,y:200,w:400,d:400,h:500,ang:180,plannerFixed:true}]});assert(!bad.valid);assert(bad.issues.some(i=>i.targetName==='Существующий унитаз'));
console.log('PASS baseline detects existing narrow portals, fixed blocked approaches, review text and immutable source');
// Private real project is opt-in. Test full source and independent dry-room
// subproblem; the latter is NOT an apartment-level accepted plan.
if(process.env.GOROKHOVAYA_JSON){
 const p=JSON.parse(fs.readFileSync(process.env.GOROKHOVAYA_JSON,'utf8')),raw=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const original=JSON.stringify(p),[living,bed,bed2,k,h,utility,bath,corr]=p.rooms.map(r=>r.id),subset=[living,bed,bed2,h];
 for(const scenario of ['rental','two-students','family']){
  const roles={[living]:['living'],[bed]:[scenario==='two-students'?'student-bedroom':'adult-bedroom'],[bed2]:[scenario==='two-students'?'student-bedroom':scenario==='family'?'child-bedroom':'study'],[k]:['kitchen'],[h]:['hallway'],[bath]:['bathroom']};
  const settings={scenario,children:scenario==='family'?1:0,roomRoles:roles,options:{maxVariants:3}}, {result:full}=await calculatePlannerDraft(p,raw,settings);
  assert.equal(full.status,'infeasible');assert(full.unresolved.every(i=>i.origin==='existing_project'));assert(full.unresolved.some(i=>i.roomId===utility&&i.code==='portal_too_narrow'&&i.widthMm===660));assert(full.baseline.warnings.some(i=>i.code==='apartment_entry_not_defined'));
  const req=buildScenarioRequest(p,settings),sc=req.projectSnapshot;
  const result=await solveLocal({...req,projectSnapshot:{...sc,rooms:sc.rooms.filter(r=>subset.includes(r.id)),openings:sc.openings.filter(o=>subset.includes(o.roomId)),items:sc.items.filter(i=>subset.includes(i.roomId))},requirements:req.requirements.filter(r=>subset.includes(r.roomId))},{generateCandidates:createApartmentGenerator({catalog:plannerCatalog(raw)})});
  assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.variants.length,3);
  for(const v of result.variants){assert(v.validation.valid&&v.access.valid&&v.requiresReview);assert.equal(v.items.filter(i=>i.viewingRole==='tv').length,1);assert(v.items.some(i=>i.viewingRole==='sofa'&&i.viewingAnchorWall!=null));assert.equal(v.items.filter(i=>i.diningRole==='chair').length,scenario==='family'?4:2);assert.equal(v.items.filter(i=>i.hallwayRole).length,5);if(scenario!=='two-students')assert.equal(v.items.filter(i=>i.bedroomRole==='nightstand').length,2);else assert.equal(v.items.filter(i=>i.semanticType==='desk').length,2);assert(!v.access.entryConnectivity);}
  console.log('PASS Gorokhovaya',scenario,'full baseline blocked; dry-room subproblem 3 variants',result.variants.map(v=>v.items.length));
 }
 assert.equal(JSON.stringify(p),original);
}
