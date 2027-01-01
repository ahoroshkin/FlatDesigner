import assert from 'node:assert/strict';
import {generateKitchenRows} from '../../../src/solver-local/kitchen-row.mjs';
import {wallsOf,wallBox,boxesOverlap} from '../../../src/solver-local/geometry.mjs';
import {checkApartmentAccess} from '../../../src/solver-local/access-routes.mjs';
import {projectToPlannerScene,plannerRequestFromProject,applyPlannerVariant} from '../../../src/solver-local/project-adapter.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';

const room={id:'k',name:'Кухня',ceiling:2700,points:[[0,0],[4300,0],[4300,2600],[0,2600]],items:[]};
const types=['refrigerator','dishwasher','kitchen-sink','base-cabinet','cooktop','base-cabinet'];
const tasks=types.map((semanticType,j)=>({j:0,room,req:{id:`r${j}`,semanticType,constraints:{allowedWallIndices:[0],wallRangeMm:{wallIndex:0,start:0,end:4000},maxServiceDistanceMm:100}},matches:[{id:`model-${j}`,w:semanticType==='dishwasher'?450:600,d:600,h:850}]}));
const anchors=[{x:1600,y:0,kind:'water'},{x:1600,y:0,kind:'sewer'}];
const rows=generateKitchenRows(room,tasks,[],[],anchors);assert(rows.length>0);
for(const row of rows){assert.equal(row.width,3450);assert(row.serviceDistanceMm<=100);assert(row.items.every(i=>i.wallIndex===0));const xs=[...row.items].sort((a,b)=>a.x-b.x);for(let n=1;n<xs.length;n++)assert(Math.abs(xs[n].x-xs[n-1].x-(xs[n].w+xs[n-1].w)/2)<1e-5);const roles=row.items.map(i=>i.kitchenRole);assert(Math.abs(roles.indexOf('dish')-roles.indexOf('wet'))===1);assert(roles.slice(Math.min(roles.indexOf('wet'),roles.indexOf('cook'))+1,Math.max(roles.indexOf('wet'),roles.indexOf('cook'))).includes('prep'));}
assert.equal(generateKitchenRows(room,tasks,[],[],[{x:4300,y:2600,kind:'wet'}]).length,0,'impossible wet anchor distance must not be ignored');
const noAnchor=generateKitchenRows(room,tasks,[],[],[]);assert(noAnchor.length&&noAnchor.every(r=>r.warnings.some(w=>w.code==='kitchen_service_unverified')));
const noPrep=tasks.filter(t=>t.req.semanticType!=='base-cabinet');assert.equal(generateKitchenRows(room,noPrep,[],[],anchors).length,0);
const routeRoom={id:'r',name:'Комната',points:[[0,0],[4000,0],[4000,2000],[0,2000]]};
const walls=wallsOf(routeRoom),portal=(wall,id,external=false)=>({...wallBox(walls[wall],500,1000,700),id,roomId:'r',kind:'portal',external});
const scene={rooms:[routeRoom],openings:[portal(3,'in',true),portal(1,'out')]};
assert(checkApartmentAccess(scene,[],{width:700}).valid);
const blocked={id:'barrier',roomId:'r',x:2000,y:1000,w:600,d:1400,h:1800,ang:0};
assert(!scene.openings.some(p=>boxesOverlap(p,blocked)));const result=checkApartmentAccess(scene,[blocked],{width:700});assert(!result.valid&&result.issues.some(i=>i.code==='route_disconnected'));
const narrow={...scene,openings:[{...scene.openings[0],w:650},scene.openings[1]]};assert(checkApartmentAccess(narrow,[],{width:700}).issues.some(i=>i.code==='portal_too_narrow'));
const other={id:'separate',points:[[5000,0],[7000,0],[7000,2000],[5000,2000]]};const unreachable=checkApartmentAccess({...scene,rooms:[routeRoom,other]},[{id:'fixed',roomId:'separate',x:6000,y:800,w:500,d:300,h:900}],{width:700});assert(unreachable.issues.some(i=>i.code==='room_not_linked_to_entry'));
const p={id:'test',rooms:[{...room,items:[{id:'water1',type:'water',wall:0,t:1600},{id:'sewer1',type:'sewer',wall:0,t:1600}]}]};assert.equal(projectToPlannerScene(p).serviceAnchors.length,2);
const requests=tasks.map(t=>({...t.req,roomId:'k'})),catalog=tasks.map(t=>({...t.matches[0],semanticType:t.req.semanticType}));
const solved=await solveLocal(plannerRequestFromProject(p,{requirements:requests}),{generateCandidates:createApartmentGenerator({catalog})});assert.equal(solved.status,'ready');assert(!solved.acceptedForProject);assert.throws(()=>applyPlannerVariant(p,solved.variants[0]),/requires_review/);
console.log('PASS kitchen order, fixed width, wet distances, review gate, disconnected route, narrow portal, entry connectivity');
