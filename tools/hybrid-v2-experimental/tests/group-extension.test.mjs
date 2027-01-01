import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {buildScenarioRequest} from '../../../src/solver-local/scenario-plan.mjs';
import {preparePartialPlan} from '../../../src/solver-local/partial-plan.mjs';
import {relocationReason} from '../../../src/solver-local/relocation.mjs';
const room=items=>({id:'r',name:'Room',points:[[0,0],[6500,0],[6500,5000],[0,5000]],ceiling:2700,items});
const item=(id,type,x,y,w,d,h,extra={})=>({id,type,x,y,w,d,h,ang:0,free:true,...extra});
const stock=[{t:'nstand',w:400,d:400,h:500},{t:'tv',w:1200,d:60,h:700,mount:900},{t:'chair',w:450,d:450,h:850},{t:'wardrobe',w:1200,d:600,h:2200}];
const p=items=>({id:'project',name:'Existing',rooms:[room(items)],net:{walls:[],nodes:[]}});
const opts=role=>({scopeMode:'selected',scenario:'rental',roomRoles:{r:[role]}});
const bed=item('bed','bed2',3000,1003,1600,2000,850);
const stand=item('oldstand','nstand',1970,203,400,400,500);
const wardrobe=item('wardrobe','wardrobe',620,4697,1200,600,2200,{ang:180});
const sofa=item('sofa','sofa',3000,1900,2200,900,850);
const table=item('table','dtable',3000,2500,1200,800,750);
const chair=item('oldchair','chair',3000,3160,450,450,850,{ang:180});
const cases=[
 {kind:'bedroom',role:'adult-bedroom',items:[bed,stand,wardrobe],expected:1},
 {kind:'bedroom',role:'adult-bedroom',items:[bed,wardrobe],expected:2},
 {kind:'viewing',role:'living',items:[sofa],expected:1},
 {kind:'dining',role:'living',items:[{...sofa,x:1600,y:453},{...table,x:4600},{...chair,x:4600}],expected:1},
];
for(const {kind,role,items,expected} of cases){
 const project=p(structuredClone(items)),before=JSON.stringify(project),{result,snapshot}=await calculatePlannerDraft(project,stock,opts(role));
 assert.equal(result.status,'ready',JSON.stringify(result.unresolved));const n=result.variants.findIndex(v=>v.items.filter(i=>!i.plannerFixed&&i.groupExtension===kind).length===expected);
 assert(n>=0,JSON.stringify(result.variants.map(v=>v.items.filter(i=>!i.plannerFixed).map(i=>[i.type,i.groupExtension]))));
 const added=result.variants[n].items.filter(i=>!i.plannerFixed&&i.groupExtension===kind);
 assert(added.every(i=>i.groupExtensionAnchorId===({bedroom:'bed',dining:'table',viewing:'sofa'}[kind])));
 const copy=exportPlannerDraft(snapshot,result,n,{acknowledge:true});assert.deepEqual(copy.rooms[0].items.slice(0,items.length),items);assert.deepEqual(copy.net,project.net);assert.equal(JSON.stringify(project),before);
 // The new object must retain catalog dimensions and only normal editor fields,
 // not fake "complete saved group" metadata referring to a fixed anchor.
 for(const i of added){assert(stock.some(s=>s.t===i.type&&s.w===i.w&&s.d===i.d&&s.h===i.h));assert(!i[kind+'Role']);}
 const forged=structuredClone(result);forged.variants[n].items.find(i=>i.id===added[0].id).x+=2200;
 assert.throws(()=>exportPlannerDraft(snapshot,forged,n,{acknowledge:true}),/not_valid/);
 const stripped=structuredClone(result);delete stripped.variants[n].items.find(i=>i.id===added[0].id).groupExtension;
 assert.throws(()=>exportPlannerDraft(snapshot,stripped,n,{acknowledge:true}),/not_valid/);
 const repeated=await calculatePlannerDraft(copy,stock,opts(role));
 assert.equal(repeated.result.status,'ready',JSON.stringify(repeated.result.unresolved));assert(!repeated.result.variants.some(v=>v.items.some(i=>!i.plannerFixed&&i.groupExtension===kind)));
 console.log('PASS existing',kind,'added',expected,'variant',n+1,'preserved snapshot and repeated calculation');
}
// Family scenario: keep one existing seat and complete a four-seat group.
const family=p([{...sofa,x:1600,y:453},{...table,x:4600},{...chair,x:4600}]);
const f=await calculatePlannerDraft(family,stock,{...opts('living'),scenario:'family',children:0});
assert.equal(f.result.status,'ready',JSON.stringify(f.result.unresolved));
const fi=f.result.variants.findIndex(v=>v.items.filter(i=>!i.plannerFixed&&i.groupExtension==='dining').length===3);
assert(fi>=0);assert.doesNotThrow(()=>exportPlannerDraft(f.snapshot,f.result,fi,{acknowledge:true}));
console.log('PASS family dining: one existing chair plus three new chairs');
const ambiguous=p([bed,{...bed,id:'bed2',x:5200},wardrobe]);const a=await calculatePlannerDraft(ambiguous,stock,opts('adult-bedroom'));assert(a.result.variants.every(v=>v.warnings.some(w=>w.code==='existing_group_preserved')&&!v.items.some(i=>!i.plannerFixed&&i.groupExtension)));
const blocked=p([{...bed,x:803},wardrobe,item('block','unknown',1900,203,500,400,2200)]);
const b=await calculatePlannerDraft(blocked,stock,opts('adult-bedroom'));assert.equal(b.result.status,'ready',JSON.stringify(b.result.unresolved));assert(b.result.variants.every(v=>v.warnings.some(w=>w.code==='group_extension_not_placed')&&!v.items.some(i=>!i.plannerFixed&&i.groupExtension)));
const marked=p([{...bed,bedroomGroup:'bed',bedroomRole:'bed',bedroomDesired:2,bedroomSides:[]},wardrobe]);const m=await calculatePlannerDraft(marked,stock,opts('adult-bedroom'));const mc=exportPlannerDraft(m.snapshot,m.result,0,{acknowledge:true});const extension=mc.rooms[0].items.find(i=>i.groupExtension);
assert(extension&&relocationReason(mc,extension)&&relocationReason(mc,mc.rooms[0].items[0]));
if(process.env.KV109_MANUAL_JSON){
 const actual=JSON.parse(fs.readFileSync(process.env.KV109_MANUAL_JSON,'utf8')),before=JSON.stringify(actual);
 const bedroom=actual.rooms.find(r=>r.items.some(i=>i.type==='bed2')&&r.items.filter(i=>i.type==='nstand').length===2),living=actual.rooms.find(r=>r.items.some(i=>i.type==='sofa')&&r.items.some(i=>i.type==='dtable'));
 assert(bedroom&&living);
 const settings={scopeMode:'selected',scenario:'rental',roomRoles:{[bedroom.id]:['adult-bedroom'],[living.id]:['living']}};
 const partial=preparePartialPlan(actual,buildScenarioRequest(actual,settings),Object.keys(settings.roomRoles));
 assert(!partial.request.requirements.some(r=>r.constraints?.anchoredGroupExtension));assert.equal(JSON.stringify(actual),before);
 console.log('PASS Kv109 complete existing groups not duplicated; requirement preparation only',partial.kept.length);
}
if(process.env.GALERNY_LATEST_JSON){
 const source=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON,'utf8')),before=JSON.stringify(source);
 const raw=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const id=source.rooms[2].id,settings={scopeMode:'selected',scenario:'rental',roomRoles:{[id]:['adult-bedroom']}};
 const initial=await calculatePlannerDraft(source,raw,settings);assert.equal(initial.result.status,'ready',JSON.stringify(initial.result.unresolved));
 let found=false;
 for(let n=0;n<initial.result.variants.length;n++){
  const draft=exportPlannerDraft(initial.snapshot,initial.result,n,{acknowledge:true}),r=draft.rooms.find(r=>r.id===id),stand=r.items.find(i=>i.type==='nstand');if(!stand)continue;
  r.items=r.items.filter(i=>i.id!==stand.id);const remaining=JSON.stringify(draft);
  const extended=await calculatePlannerDraft(draft,raw,settings);if(extended.result.status!=='ready')continue;
  const variants=extended.result.variants.filter(v=>v.items.some(i=>!i.plannerFixed&&i.groupExtension==='bedroom'));
  if(!variants.length)continue;
  for(const v of variants){const copy=exportPlannerDraft(extended.snapshot,extended.result,extended.result.variants.indexOf(v),{acknowledge:true});
   assert.deepEqual(copy.net,draft.net);for(const r of draft.rooms){const after=copy.rooms.find(x=>x.id===r.id);assert.deepEqual(after.points,r.points);assert.deepEqual(after.items.slice(0,r.items.length),r.items);}
  }
  assert.equal(JSON.stringify(draft),remaining);found=true;console.log('PASS Galerny measured bedroom: restored removed bedside table in',variants.length,'variants, original draft unchanged');break;
 }
 assert(found);assert.equal(JSON.stringify(source),before);
}
