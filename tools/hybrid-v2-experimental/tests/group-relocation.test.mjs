import assert from 'node:assert/strict';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {relocationReason,relocationSelection} from '../../../src/solver-local/relocation.mjs';
import {projectToPlannerScene} from '../../../src/solver-local/project-adapter.mjs';
import {validateCandidate} from '../../../src/solver-local/validator.mjs';
import {inspectViewingPair} from '../../../src/solver-local/viewing-group.mjs';
const room=()=>({id:'r',name:'Room',points:[[0,0],[5800,0],[5800,5000],[0,5000]],ceiling:2700,items:[]});
const item=(id,type,x,y,w,d,h,extra={})=>({id,type,t:type,x,y,w,d,h,ang:0,free:true,catalogId:'sku-'+id,fin:'#123456',...extra});
const bed=[item('bed','bed2',2900,1003,1600,2000,850,{bedroomGroup:'bed',bedroomRole:'bed',bedroomDesired:2,bedroomSides:[-1,1],wallIndex:0}),...[-1,1].map(side=>item('stand'+side,'nstand',2900+side*1030,203,400,400,500,{bedroomGroup:'bed',bedroomRole:'nightstand',bedroomSide:side,wallIndex:0}))];
const table=[item('table','dtable',2900,2500,1200,800,750,{diningGroup:'table',diningRole:'table',diningSeatCount:2}),item('chair1','chair',2900,3145,450,450,850,{ang:180,diningGroup:'table',diningRole:'chair'}),item('chair2','chair',2900,1855,450,450,850,{diningGroup:'table',diningRole:'chair'})];
const view=[item('sofa','sofa',2900,1900,2000,900,850,{viewingGroup:'sofa',viewingRole:'sofa',viewingAnchorWall:2}),item('tv','tv',2900,4967,1200,60,700,{mount:900,ang:180,viewingGroup:'sofa',viewingRole:'tv',wallIndex:2})];
const mutable=new Set(['x','y','ang','rot','rotation','wallIndex','viewingAnchorWall','viewingDistanceMm','viewingAngleDeg']);
const props=i=>Object.fromEntries(Object.entries(i).filter(([k])=>!mutable.has(k)));
for(const group of [bed,table,view]){
 const r=room();r.items=group;const p={id:'p',rooms:[r],net:{walls:[],nodes:[]}},original=JSON.stringify(p),member=group.at(-1),selection=relocationSelection(p,member);
 assert.equal(selection.members.length,group.length);assert.equal(relocationReason(p,member),null);
 const {result,snapshot}=await calculatePlannerDraft(p,[],{scopeMode:'relocate',moveItemIds:[member.id],options:{maxVariants:3}});
 assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.scope.itemIds.length,group.length);
 assert.equal(result.variants.length,3);
 for(let n=0;n<result.variants.length;n++){
  const next=exportPlannerDraft(snapshot,result,n,{acknowledge:true}),scene=projectToPlannerScene(next),items=scene.items.map(i=>({...i,plannerFixed:false}));
  assert(validateCandidate({items},scene).valid);assert.deepEqual(next.rooms[0].items.map(props),group.map(props));assert.equal(next.rooms[0].items.length,group.length);
  if(group===view){const m=inspectViewingPair(scene.rooms[0],items[0],items[1],items);assert(m.valid);assert.equal(items[1].viewingDistanceMm,Math.round(m.distanceMm));}
 }
 const partial=structuredClone(result);partial.variants[0].items=partial.variants[0].items.filter(i=>i.id!==member.id);assert.throws(()=>exportPlannerDraft(snapshot,partial,0,{acknowledge:true}),/not_valid/);
 const forged=structuredClone(result);if(group!==view){forged.variants[0].items.find(i=>i.id===member.id).x+=10;assert.throws(()=>exportPlannerDraft(snapshot,forged,0,{acknowledge:true}),/not_valid/);}
 const linked=structuredClone(p);linked.rooms[0].items.push({id:'link',type:'socket',host:member.id});assert(relocationReason(linked,linked.rooms[0].items[0]));
 assert.equal(JSON.stringify(p),original);
 console.log('PASS group relocation',selection.kind,result.variants.length);
}
