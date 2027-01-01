import assert from 'node:assert/strict';
import fs from 'node:fs';
import {boxInRoom,boxesOverlap,wallBox,wallsOf} from '../../../src/solver-local/geometry.mjs';
import {plannerRequestFromProject,applyPlannerVariant} from '../../../src/solver-local/project-adapter.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {validateCandidate} from '../../../src/solver-local/validator.mjs';
const item=(id,x,y,w,d,ang=0)=>({id,x,y,w,d,h:600,ang});
const notch={id:'notch',points:[[0,0],[4000,0],[4000,4000],[2600,4000],[2600,1000],[1400,1000],[1400,4000],[0,4000]]};
assert(!boxInRoom(item('crosses-notch',2000,2400,3000,600),notch),'all four corners can be inside while the centre crosses a notch');
assert(boxInRoom(item('inside',500,2400,600,600),notch));
assert(!boxesOverlap(item('a',1000,1000,1800,300,90),item('b',1600,1000,300,300)));assert(boxesOverlap(item('a',1000,1000,1800,300,90),item('b',1000,1600,300,300)));
const room={id:'a',ceiling:2700,points:[[0,0],[3000,0],[3000,3000],[0,3000]],wids:['a','shared','b','c'],items:[{id:'door',type:'arch',wall:1,t:900,w:800}]};
const second={id:'b',ceiling:2700,points:[[3090,0],[6090,0],[6090,3000],[3090,3000]],wids:['d','e','f','shared'],items:[]};
const project={id:'synthetic',rooms:[room,second]};
const scene=plannerRequestFromProject(project).projectSnapshot;
assert(scene.openings.some(o=>o.roomId==='a'&&o.kind==='portal'));assert(scene.openings.some(o=>o.roomId==='b'&&o.kind==='portal'));
assert(boxInRoom({...wallBox(wallsOf(room)[2],100,800,400,3),id:'south'},room));
const requirements=[{id:'bed1',roomId:'a',semanticType:'bed'},{id:'cab',roomId:'a',semanticType:'wardrobe'},{id:'two',roomId:'b',semanticType:'desk',quantity:2}];
const catalog=[{id:'bed',type:'bed2',semanticType:'bed',w:1400,d:2000,h:500},{id:'cab',type:'wardrobe',semanticType:'wardrobe',w:900,d:600,h:2200},{id:'desk',type:'desk',semanticType:'desk',w:1000,d:600,h:750}];
const req=plannerRequestFromProject(project,{requirements,options:{maxVariants:3}});
const result=await solveLocal(req,{generateCandidates:createApartmentGenerator({catalog})});
assert.equal(result.status,'ready');assert.equal(result.variants.length,3);for(const variant of result.variants){assert.equal(variant.items.length,4);assert.equal(new Set(variant.items.map(i=>i.id)).size,4);assert(variant.validation.valid);}
assert.throws(()=>applyPlannerVariant(project,result.variants[0]),/requires_review/);const changed=applyPlannerVariant(project,result.variants[0],{allowUnverified:true});assert.equal(changed.rooms[0].items[0].id,'door');assert.equal(project.rooms[1].items.length,0);assert.equal(changed.rooms[1].items.length,2);
const noInventory=await solveLocal(req,{generateCandidates:async()=>[{id:'empty',items:[],unresolved:[]}]});assert.equal(noInventory.status,'infeasible');assert(noInventory.unresolved.some(i=>i.code==='required_inventory_missing'));
const bad=validateCandidate({items:[{...item('bad',2000,2400,3000,600),roomId:'notch'}]},{rooms:[notch]});assert(bad.issues.some(i=>i.code==='outside_room'));
console.log('PASS concave polygon, rotation, shared door, complete inventory, immutable project, 3 alternatives');
// Optional local-only project/catalog paths: no private fixture is committed.
if(process.env.GALERNY_JSON&&process.env.GALERNY_CATALOG){
 const p=JSON.parse(fs.readFileSync(process.env.GALERNY_JSON)),c=JSON.parse(fs.readFileSync(process.env.GALERNY_CATALOG));
 const defs=[[0,'bath','bath'],[0,'wc','toilet'],[0,'basin','sink'],[1,'sofa','sofa'],[1,'fridge','refrigerator'],[1,'kmod','base-cabinet',2],[1,'sink','kitchen-sink'],[1,'hob','cooktop'],[1,'dish','dishwasher'],[2,'bed2','bed'],[2,'wardrobe','wardrobe']];
 // The wall span is a deliberate trial zoning choice, NOT a measured utility location.
 const req=plannerRequestFromProject(p,{scenario:'rental',requirements:defs.map(([r,t,s,q],j)=>({id:'r'+j,roomId:p.rooms[r].id,semanticType:s,quantity:q||1,...(r===1&&t!=='sofa'?{constraints:{allowedWallIndices:[11],wallRangeMm:{wallIndex:11,start:0,end:4000}}}:{})})),options:{maxVariants:3}});
 const catalog=defs.map(([r,t,s])=>({...c.find(i=>i.t===t),type:t,semanticType:s,id:t}));
 const before=JSON.stringify(p),res=await solveLocal(req,{generateCandidates:createApartmentGenerator({catalog})});
 assert.equal(res.status,'ready',JSON.stringify(res.unresolved));assert.equal(res.variants.length,3);assert(res.variants.every(v=>v.items.filter(i=>!i.plannerFixed).length===12&&v.validation.valid&&v.access.valid&&v.access.entryConnectivity&&v.requiresReview));assert(!res.acceptedForProject);assert.equal(JSON.stringify(p),before);assert(req.projectSnapshot.openings.some(o=>o.roomId===p.rooms[2].id&&o.kind==='portal'));
 assert(res.variants.every(v=>v.items.filter(i=>i.kitchenGroup).length===6&&v.items.filter(i=>i.kitchenGroup).every(i=>i.wallIndex===11)));
 console.log('PASS Galerny: 3 complete 12-item alternatives, 6-unit kitchen row, linked routes, original unchanged; wet services unverified');
}
