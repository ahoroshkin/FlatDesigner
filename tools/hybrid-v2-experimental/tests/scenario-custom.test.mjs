import assert from 'node:assert/strict';
import fs from 'node:fs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
import {plannerRequestFromProject,applyPlannerVariant} from '../../../src/solver-local/project-adapter.mjs';
import {generateKitchenRows} from '../../../src/solver-local/kitchen-row.mjs';
import {wallBox,wallsOf} from '../../../src/solver-local/geometry.mjs';

const rect=(id,w=4000,d=3000)=>({id,name:id,points:[[0,0],[w,0],[w,d],[0,d]],ceiling:2700,items:[]});
const project={rooms:[rect('r')]};
const wardrobe={id:'stock',semanticType:'wardrobe',type:'wardrobe',w:1200,d:600,h:2200,price:100};
const req={id:'custom',roomId:'r',semanticType:'wardrobe',sizePolicy:'custom_allowed',constraints:{fillSpan:true,fitWidth:{minMm:700,maxMm:1800},allowedWallIndices:[0],wallRangeMm:{wallIndex:0,start:400,end:1830}}};
const solve=async (p,reqs,catalog,allow=true)=>solveLocal(plannerRequestFromProject(p,{requirements:reqs,options:{allowCustomFurniture:allow}}),{generateCandidates:createApartmentGenerator({catalog})});
let res=await solve(project,[req],[wardrobe]);assert.equal(res.status,'ready');const item=res.variants[0].items[0];assert.equal(item.w,1418);assert.equal(item.catalogId,null);assert.equal(item.templateCatalogId,'stock');assert.equal(item.price,undefined);assert.equal(wardrobe.w,1200);assert(res.variants[0].requiresReview);assert.throws(()=>applyPlannerVariant(project,res.variants[0]),/requires_review/);
assert.equal((await solve(project,[req],[wardrobe],false)).status,'infeasible');
assert.equal((await solve(project,[{...req,sizePolicy:'catalog_fixed'}],[wardrobe])).status,'infeasible');
assert.equal((await solve(project,[{...req,constraints:{...req.constraints,fitWidth:{minMm:700,maxMm:1000}}}],[wardrobe])).status,'infeasible');
// A free span bounded by two obstructions, not just a nominal room rectangle.
const p2={rooms:[{...rect('r'),items:[{id:'left',type:'box',w:800,d:600,h:2500,x:400,y:303},{id:'right',type:'box',w:1700,d:600,h:2500,x:3150,y:303}]}]};
res=await solve(p2,[{...req,constraints:{...req.constraints,wallRangeMm:undefined}}],[wardrobe]);assert.equal(res.status,'ready');assert.equal(res.variants[0].items.find(i=>i.requirementId==='custom').w,1488);
const k=rect('k',4500,2800), types=['refrigerator','dishwasher','kitchen-sink','base-cabinet','cooktop','base-cabinet'];
const tasks=types.map((semanticType,j)=>({j:0,room:k,req:{id:'k'+j,semanticType,sizePolicy:semanticType==='base-cabinet'?'custom_allowed':'catalog_fixed',constraints:{allowedWallIndices:[0],wallRangeMm:{wallIndex:0,start:0,end:3880},...(semanticType==='base-cabinet'?{fillSpan:true,fitWidth:{minMm:350,maxMm:1000}}:{})}},matches:[{id:'sku'+j,w:semanticType==='dishwasher'?450:600,d:600,h:850}]}));
const rows=generateKitchenRows(k,tasks,[],[],[],{allowCustom:true});assert(rows.length);for(const row of rows){assert.equal(row.width,3868);assert(row.items.filter(i=>i.kitchenRole!=='prep').every(i=>i.w===(i.kitchenRole==='dish'?450:600)&&!i.customFurniture));assert(row.items.some(i=>i.customFurniture));}
assert.equal(generateKitchenRows(k,tasks,[],[],[],{allowCustom:false}).length,0);
const rooms={rooms:[rect('bath'),rect('kitchen'),rect('bed'),rect('kids')]},base={bath:['bathroom'],kitchen:['kitchen','living']};
const rental=buildScenarioRequest(rooms,{scenario:'rental',roomRoles:{...base,bed:['adult-bedroom']}});
const students=buildScenarioRequest(rooms,{scenario:'two-students',roomRoles:{...base,bed:['student-bedroom']}});
const family=buildScenarioRequest(rooms,{scenario:'family',children:2,roomRoles:{...base,bed:['adult-bedroom'],kids:['child-bedroom']}});
assert.equal(rental.requirements.find(r=>r.semanticType==='desk').priority,'optional');assert.equal(students.requirements.find(r=>r.semanticType==='desk').quantity,2);assert.equal(students.requirements.find(r=>r.semanticType==='bed').constraints.maxWidthMm,1200);assert.equal(family.requirements.find(r=>r.roomId==='kids'&&r.semanticType==='bed').quantity,2);assert.equal(family.requirements.find(r=>r.semanticType==='dishwasher').priority,'required');
assert.throws(()=>buildScenarioRequest(rooms,{roomRoles:base}),/adult_bedroom/);
assert.throws(()=>buildScenarioRequest(rooms,{scenario:'family',children:2,roomRoles:{...base,bed:['adult-bedroom']}}),/child_bedroom/);
console.log('PASS custom span, obstacles, disabled custom policy, immutable appliances, scenario inventory and validation');

if(process.env.GALERNY_JSON&&process.env.GALERNY_CATALOG){
 const p=JSON.parse(fs.readFileSync(process.env.GALERNY_JSON)),c=JSON.parse(fs.readFileSync(process.env.GALERNY_CATALOG));
 const mapping={bath:'bath',wc:'toilet',basin:'sink',sofa:'sofa',fridge:'refrigerator',kmod:'base-cabinet',sink:'kitchen-sink',hob:'cooktop',dish:'dishwasher',bed2:'bed',bed1:'bed',wardrobe:'wardrobe',desk:'desk',table:'table',wash:'washing-machine'};
 const catalog=c.filter(i=>mapping[i.t]).map(i=>({...i,id:i.t,type:i.t,semanticType:mapping[i.t]}));
 const roles={[p.rooms[0].id]:['bathroom'],[p.rooms[1].id]:['kitchen','living'],[p.rooms[2].id]:['adult-bedroom']};
 const request=buildScenarioRequest(p,{scenario:'rental',roomRoles:roles,kitchenConstraints:{[p.rooms[1].id]:{allowedWallIndices:[11],wallRangeMm:{wallIndex:11,start:0,end:4000}}},options:{maxVariants:3}});
 const before=JSON.stringify(p),result=await solveLocal(request,{generateCandidates:createApartmentGenerator({catalog})});
 assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert(result.variants.every(v=>v.validation.valid&&v.access.valid));assert.equal(JSON.stringify(p),before);console.log('PASS Galerny rental preset:',result.variants.map(v=>v.items.filter(i=>!i.plannerFixed).length), 'items; wet services review required');
 const custom=buildScenarioRequest(p,{scenario:'rental',roomRoles:roles,kitchenConstraints:{[p.rooms[1].id]:{allowedWallIndices:[11],wallRangeMm:{wallIndex:11,start:0,end:4000},fitWidth:{minMm:350,maxMm:1100}}},options:{maxVariants:3,allowCustomFurniture:true}});
 const fitted=await solveLocal(custom,{generateCandidates:createApartmentGenerator({catalog})});
 assert.equal(fitted.status,'ready',JSON.stringify(fitted.unresolved));assert(fitted.variants.every(v=>v.items.filter(i=>i.kitchenGroup).reduce((sum,i)=>sum+i.w,0)===3988&&v.items.some(i=>i.customFurniture)&&v.requiresReview));assert(!fitted.acceptedForProject);console.log('PASS Galerny custom kitchen: 3988 mm run in 4000 mm trial zone (6 mm end allowances); appliance widths unchanged');
 const studentRoles={...roles,[p.rooms[2].id]:['student-bedroom']};
 const student=buildScenarioRequest(p,{scenario:'two-students',roomRoles:studentRoles,kitchenConstraints:{[p.rooms[1].id]:{allowedWallIndices:[11],wallRangeMm:{wallIndex:11,start:0,end:4000}}},options:{maxVariants:3}});
 const sr=await solveLocal(student,{generateCandidates:createApartmentGenerator({catalog})});
 if(sr.status==='ready')assert(sr.variants.every(v=>v.items.filter(i=>i.semanticType==='bed'&&!i.plannerFixed).length===2&&v.items.filter(i=>i.semanticType==='desk'&&!i.plannerFixed).length===2));
 else assert(sr.unresolved.length);
 console.log('Galerny two-students preset:',sr.status,sr.status==='ready'?sr.variants.length:sr.unresolved.map(i=>i.code+':'+(i.requirementId??i.targetId??'')));
 // Explicit alternate zoning: one student sleeps in the kitchen-living room.
 // This is a geometric trial, never an automatically accepted living arrangement.
 const splitRoles={...studentRoles,[p.rooms[1].id]:['kitchen','student-bedroom']};
 const split=buildScenarioRequest(p,{scenario:'two-students',roomRoles:splitRoles,kitchenConstraints:{[p.rooms[1].id]:{allowedWallIndices:[11],wallRangeMm:{wallIndex:11,start:0,end:4000}}},options:{maxVariants:3}});
 const separated=await solveLocal(split,{generateCandidates:createApartmentGenerator({catalog})});
 assert.equal(separated.status,'ready',JSON.stringify(separated.unresolved));
 assert(separated.variants.every(v=>v.validation.valid&&v.access.valid&&v.requiresReview&&v.warnings.some(w=>w.code==='shared_kitchen_sleeping_review')&&v.items.filter(i=>i.semanticType==='bed'&&!i.plannerFixed).length===2&&v.items.filter(i=>i.semanticType==='desk'&&!i.plannerFixed).length===2));
 assert(!separated.acceptedForProject);assert.equal(JSON.stringify(p),before);console.log('PASS Galerny split student zoning:',separated.variants.map(v=>v.items.filter(i=>!i.plannerFixed).length),'items; review required');
}
