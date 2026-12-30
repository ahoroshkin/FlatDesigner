import assert from 'node:assert/strict';
import fs from 'node:fs';
import {generateKitchenLayouts,generateCornerKitchens,generateKitchenRows} from '../../../src/solver-local/kitchen-row.mjs';
import {wallsOf,wallBox,boxesOverlap,boxInRoom} from '../../../src/solver-local/geometry.mjs';
import {plannerRequestFromProject,applyPlannerVariant} from '../../../src/solver-local/project-adapter.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
const types=['refrigerator','dishwasher','kitchen-sink','base-cabinet','cooktop','base-cabinet'];
const catalog=types.map((semanticType,j)=>({id:'sku-'+j,type:semanticType,semanticType,w:semanticType==='dishwasher'?450:600,d:600,h:850}));
const corner={id:'corner900',type:'kcorn',semanticType:'corner-cabinet',w:900,d:900,h:850};
const rect={id:'k',name:'Кухня',ceiling:2700,points:[[0,0],[3200,0],[3200,3000],[0,3000]],items:[]};
const reqs=types.map((semanticType,j)=>({id:'r'+j,roomId:'k',semanticType,constraints:{kitchenLayout:'L',allowedWallIndices:[0,1]}}));
const tasks=reqs.map((req,j)=>({j:0,room:rect,req,matches:[catalog[j]]}));
const opts={cornerCatalog:[corner]};
assert.equal(generateKitchenRows(rect,tasks,[],[],[]).length,0);
const rows=generateKitchenLayouts(rect,tasks,[],[],[],opts);assert(rows.length);
for(const row of rows){
 assert.equal(row.layout,'L');assert.equal(row.items.length,7);assert.equal(row.items.filter(i=>i.kitchenCorner).length,1);
 assert(row.items.every(i=>boxInRoom(i,rect)));assert(!row.items.some((p,i)=>row.items.slice(i+1).some(q=>boxesOverlap(p,q))));
 assert(row.items.filter(i=>!i.kitchenCorner).every(i=>i.w===catalog[Number(i.requirementId.slice(1))].w));
 assert(row.warnings.some(w=>w.code==='kitchen_corner_measurement_required'));
}
assert.equal(generateKitchenLayouts(rect,tasks,[],[],[],{}).length,0,'must not invent corner cabinet');
assert.equal(generateKitchenLayouts(rect,tasks.map(t=>({...t,req:{...t.req,constraints:{...t.req.constraints,allowedWallIndices:[0]}}})),[],[],[],opts).length,0);
const obstruction={id:'collision',...wallBox(wallsOf(rect)[0],2300,850,900,0),h:2200};
assert.equal(generateKitchenLayouts(rect,tasks,[obstruction],[],[],opts).length,0,'corner blocked');
assert.equal(generateCornerKitchens(rect,tasks,[],[obstruction],[],opts).length,0,'opening at corner');
const far=tasks.map(t=>({...t,req:{...t.req,constraints:{...t.req.constraints,maxServiceDistanceMm:50}}}));
assert.equal(generateKitchenLayouts(rect,far,[],[],[{kind:'wet',x:0,y:3000}],opts).length,0,'wet anchors too far');
const slanted={...rect,points:[[0,0],[3200,0],[3700,3000],[0,3000]]};
assert.equal(generateCornerKitchens(slanted,tasks,[],[],[],opts).length,0,'not a right-angle corner');
const mirrored={...rect,points:[...rect.points].reverse()};
const unrestricted=tasks.map(t=>({...t,req:{...t.req,constraints:{kitchenLayout:'L'}}}));
const mirroredRows=generateCornerKitchens(mirrored,unrestricted,[],[],[],opts);assert(mirroredRows.length);assert(mirroredRows.every(r=>r.items.every(i=>boxInRoom(i,mirrored))));
const limited=tasks.map(t=>({...t,req:{...t.req,constraints:{...t.req.constraints,wallRangeMm:{wallIndex:0,start:0,end:2200}}}}));
assert.equal(generateCornerKitchens(rect,limited,[],[],[],opts).length,0,'excluded corner range');
const sol=await solveLocal(plannerRequestFromProject({rooms:[rect]},{requirements:reqs}),{generateCandidates:createApartmentGenerator({catalog:[...catalog,corner]})});
assert.equal(sol.status,'ready',JSON.stringify(sol.unresolved));assert(sol.variants.every(v=>v.access.valid&&v.requiresReview));assert(!sol.acceptedForProject);assert.throws(()=>applyPlannerVariant({rooms:[rect]},sol.variants[0]),/requires_review/);
const auto=generateKitchenLayouts({...rect,points:[[0,0],[4500,0],[4500,4000],[0,4000]]},tasks.map(t=>({...t,req:{...t.req,constraints:{kitchenLayout:'auto'}}})),[],[],[],opts);
assert(auto.some(r=>r.layout==='L')&&auto.some(r=>r.layout==='straight'));
console.log('PASS L-only fallback, real corner SKU, complete inventory, obstacle/opening rejection, wall limits, non-right-angle rejection, automatic mixed layouts, review gate');

if(process.env.GALERNY_JSON&&process.env.GALERNY_CATALOG){
 const p=JSON.parse(fs.readFileSync(process.env.GALERNY_JSON)),c=JSON.parse(fs.readFileSync(process.env.GALERNY_CATALOG));
 const mapping={bath:'bath',wc:'toilet',basin:'sink',sofa:'sofa',fridge:'refrigerator',kmod:'base-cabinet',sink:'kitchen-sink',hob:'cooktop',dish:'dishwasher',bed2:'bed',bed1:'bed',wardrobe:'wardrobe',desk:'desk',table:'table',wash:'washing-machine',kcorn:'corner-cabinet'};
 const realCatalog=c.filter(i=>mapping[i.t]).map(i=>({...i,id:i.t,type:i.t,semanticType:mapping[i.t]}));
 const roles={[p.rooms[0].id]:['bathroom'],[p.rooms[1].id]:['kitchen','living'],[p.rooms[2].id]:['adult-bedroom']};
 const request=buildScenarioRequest(p,{scenario:'rental',roomRoles:roles,kitchenConstraints:{[p.rooms[1].id]:{kitchenLayout:'L',allowedWallIndices:[10,11]}},options:{maxVariants:3}});
 const before=JSON.stringify(p),result=await solveLocal(request,{generateCandidates:createApartmentGenerator({catalog:realCatalog})});
 assert.equal(JSON.stringify(p),before);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert(result.variants.every(v=>v.validation.valid&&v.access.valid&&v.requiresReview&&v.items.some(i=>i.kitchenCorner)));
 console.log('PASS Galerny L kitchen:',result.variants.length,'variants',result.variants.map(v=>v.items.filter(i=>!i.plannerFixed).length),'items; provisional walls 10/11 and engineering review');
}
