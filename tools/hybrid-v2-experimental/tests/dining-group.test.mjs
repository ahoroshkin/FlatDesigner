import assert from 'node:assert/strict';
import {generateDiningGroups,diningPullout} from '../../../src/solver-local/dining-group.mjs';
import {validateCandidate} from '../../../src/solver-local/validator.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
const room=(id,w=5000,d=4200)=>({id,name:id,points:[[0,0],[w,0],[w,d],[0,d]],ceiling:2700,items:[]});
const r=room('living'),table={id:'table',type:'dtable',semanticType:'table',w:1200,d:800,h:750,roomId:r.id,requirementId:'dinner'},chair={id:'chair',type:'chair',semanticType:'chair',w:450,d:450,h:900};
for(const count of [2,4,6]){
 const groups=generateDiningGroups(r,table,chair,count,[],[]);assert(groups.length>0,`no group of ${count}`);
 const requirements=[{id:'dinner',constraints:{diningSeats:count},priority:'optional'}];
 for(const {items} of groups){assert.equal(items.length,count+1);assert(validateCandidate({items},{rooms:[r]},{requirements}).valid);}
 const items=groups[0].items,seat=items[1],reserve=diningPullout(seat);
 assert.equal(reserve.d,250);
 assert(!validateCandidate({items:items.slice(0,-1)},{rooms:[r]},{requirements}).valid);
 const backwards=items.map(i=>i===seat?{...i,ang:i.ang+180}:i);
 assert(validateCandidate({items:backwards},{rooms:[r]},{requirements}).issues.some(i=>i.code==='dining_chair_orientation'));
 const block={...reserve,id:'block',plannerFixed:true,d:100,w:100};delete block.diningRole;
 assert(validateCandidate({items:[...items,block]},{rooms:[r]},{requirements}).issues.some(i=>i.code==='dining_pullout_obstructed'));
}
const tiny=room('tiny',1200,1100);assert.equal(generateDiningGroups(tiny,{...table,roomId:tiny.id},chair,2,[],[]).length,0);
const input={projectSnapshot:{rooms:[tiny],items:[],openings:[]},requirements:[{id:'dinner',roomId:tiny.id,semanticType:'table',priority:'optional',constraints:{diningSeats:2}}],options:{maxVariants:1}};
for(const catalog of [[{...table,roomId:tiny.id},chair],[{...table,roomId:tiny.id}],[]]){
 const result=await solveLocal(input,{generateCandidates:createApartmentGenerator({catalog})});assert.equal(result.status,'ready');assert.equal(result.variants[0].items.length,0);assert(result.variants[0].warnings.some(w=>w.code==='dining_group_not_placed'));assert(result.variants[0].requiresReview);
}
const p={rooms:[room('bath'),room('kit'),room('bed'),room('children')]},roles={bath:['bathroom'],kit:['kitchen','living'],bed:['adult-bedroom'],children:['child-bedroom']};
assert.equal(buildScenarioRequest(p,{scenario:'rental',roomRoles:{bath:roles.bath,kit:roles.kit,bed:roles.bed}}).requirements.find(i=>i.semanticType==='table').constraints.diningSeats,2);
assert.equal(buildScenarioRequest(p,{scenario:'family',children:3,roomRoles:roles}).requirements.find(i=>i.semanticType==='table').constraints.diningSeats,5);
console.log('PASS atomic dining groups, correct chair orientation, blocked pull-out, exact seat count, honest fallback, household presets');
