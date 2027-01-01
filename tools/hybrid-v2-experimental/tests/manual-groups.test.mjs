import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferManualGroups} from '../../../src/solver-local/manual-groups.mjs';
import {relocationSelection,relocationReason} from '../../../src/solver-local/relocation.mjs';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
const item=(id,type,x,y,w,d,h,extra={})=>({id,type,x,y,w,d,h,ang:0,free:true,fin:'#123456',...extra});
const project=items=>({id:'manual',rooms:[{id:'r',name:'Room',points:[[0,0],[5800,0],[5800,5000],[0,5000]],ceiling:2700,items}],net:{walls:[],nodes:[]}});
const cases=[
 ['bedroom',[item('bed','bed2',2900,1003,1600,2000,850),item('s1','nstand',1830,240,400,400,500),item('s2','nstand',3970,280,400,400,500,{ang:5})]],
 ['dining',[item('table','dtable',2900,2500,1200,800,750),item('c1','chair',2900,3180,450,450,850,{ang:175}),item('c2','chair',2880,1820,450,450,850)]],
 ['viewing',[item('sofa','sofa',2900,1900,2000,900,850),item('tv','tv',2900,4953,1200,60,700,{mount:900,ang:180})]]
];
for(const [kind,items] of cases){
 const p=project(items),original=structuredClone(p),g=relocationSelection(p,items.at(-1));assert.equal(g?.kind,kind);assert(g.inferred);assert.equal(g.members.length,items.length);assert.equal(relocationReason(p,items.at(-1)),null);
 const {result,snapshot}=await calculatePlannerDraft(p,[],{scopeMode:'relocate',moveItemIds:[items.at(-1).id],options:{maxVariants:3}});
 assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.scope.itemIds.length,items.length);
 const out=exportPlannerDraft(snapshot,result,0,{acknowledge:true});
 for(const [n,old] of items.entries()){const moved=out.rooms[0].items[n];for(const k of Object.keys(old))if(!['x','y','ang','rot','rotation','wallIndex'].includes(k))assert.deepEqual(moved[k],old[k]);assert.deepEqual(Object.keys(moved),Object.keys(old));}
 assert.deepEqual(p,original);
 const forged=structuredClone(result);
 forged.variants[0].items=forged.variants[0].items.filter(i=>i.id!==items.at(-1).id);
 assert.throws(()=>exportPlannerDraft(snapshot,forged,0,{acknowledge:true}),/not_valid/);
 const displaced=structuredClone(result);displaced.variants[0].items.find(i=>i.id===items.at(-1).id).x+=kind==='viewing'?1500:12;
 assert.throws(()=>exportPlannerDraft(snapshot,displaced,0,{acknowledge:true}),/not_valid/);
 const linked=structuredClone(p);linked.rooms[0].items.push({id:'connection',type:'socket',host:items.at(-1).id});assert(relocationReason(linked,linked.rooms[0].items[0]));
 console.log('PASS manual group',kind,result.variants.length);
}
// Two candidate tables share one chair: neither group is guessed.
const ambiguous=project([item('t1','dtable',2400,2200,800,600,750),item('t2','dtable',3000,2200,800,600,750),item('c','chair',2700,2800,450,450,850,{ang:180})]);
assert.equal(inferManualGroups(ambiguous,ambiguous.rooms[0]).length,0);
const away=project([item('t','dtable',2900,2500,1200,800,750),item('c','chair',2900,3200,450,450,850)]);
assert.equal(inferManualGroups(away,away.rooms[0]).length,0);
const duplicateSide=project([cases[0][1][0],cases[0][1][1],{...cases[0][1][1],id:'duplicate'}]);assert.equal(inferManualGroups(duplicateSide,duplicateSide.rooms[0]).length,0);
const locked=project(structuredClone(cases[0][1]));locked.rooms[0].items[1].locked=true;assert(relocationReason(locked,locked.rooms[0].items[0]));
if(process.env.KV109_MANUAL_JSON){
 const p=JSON.parse(fs.readFileSync(process.env.KV109_MANUAL_JSON,'utf8')),before=JSON.stringify(p),groups=p.rooms.flatMap(r=>inferManualGroups(p,r));
 console.log('Kv109 inferred:',groups.map(g=>[g.kind,g.members.length,relocationReason(p,g.anchor)]));
 assert(groups.some(g=>g.kind==='bedroom'&&g.members.length===3));
 assert(groups.some(g=>g.kind==='dining'&&g.members.length===5));
 assert(groups.some(g=>g.kind==='viewing'&&g.members.length===2));
 assert.equal(JSON.stringify(p),before);
 for(const g of groups.filter(g=>!relocationReason(p,g.anchor))){
  const {result,snapshot}=await calculatePlannerDraft(p,[],{scopeMode:'relocate',moveItemIds:[g.anchor.id]});
  for(let n=0;n<result.variants.length;n++)exportPlannerDraft(snapshot,result,n,{acknowledge:true});
  console.log('Kv109 group',g.kind,result.status,result.variants.length);
 }
 assert.equal(JSON.stringify(p),before);
}
