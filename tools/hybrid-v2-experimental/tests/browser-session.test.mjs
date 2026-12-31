import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {inspectViewingPair} from '../../../src/solver-local/viewing-group.mjs';
import {projectToPlannerScene} from '../../../src/solver-local/project-adapter.mjs';
import {renderPlannerPreview} from '../../../src/solver-local/preview.mjs';
import {plannerCatalog,calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
const catalog=[{t:'bath',w:1600,d:700,h:600},{t:'wc',w:400,d:700,h:500},{t:'basin',w:600,d:450,h:850},{t:'fridge',w:600,d:600,h:2000},{t:'kmod',w:600,d:600,h:850},{t:'sink',w:600,d:600,h:850},{t:'hob',w:600,d:600,h:850},{t:'bed2',w:1600,d:2000,h:500},{t:'wardrobe',w:1200,d:600,h:2200},{t:'dtable',w:1200,d:800,h:750},{t:'chair',w:450,d:450,h:900},{t:'socket',h:300}];
assert.equal(plannerCatalog(catalog).length,11);assert.equal(plannerCatalog(catalog).find(i=>i.type==='bed2').semanticType,'bed');
const room=id=>({id,name:id,points:[[0,0],[4500,0],[4500,3500],[0,3500]],ceiling:2700,items:[]});
const project={id:'original',name:'Test',rooms:[room('bath'),room('kitchen'),room('bed')]};const settings={scenario:'rental',roomRoles:{bath:['bathroom'],kitchen:['kitchen'],bed:['adult-bedroom']},options:{maxVariants:2}};
const before=JSON.stringify(project),{result,snapshot}=await calculatePlannerDraft(project,catalog,settings);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert(result.variants.every(v=>v.validation.valid&&v.access.valid&&v.requiresReview));assert(result.variants[0].items.filter(i=>i.diningRole==='chair').length===2);assert.equal(JSON.stringify(project),before);assert.throws(()=>exportPlannerDraft(snapshot,result,0),/review_required/);const draft=exportPlannerDraft(snapshot,result,0,{acknowledge:true});assert.notEqual(draft.id,project.id);assert(draft.name.includes('эскиз'));assert(draft.plannerDraft.requiresReview);assert.equal(JSON.stringify(project),before);assert(draft.rooms.every(r=>r.items.length>0));assert.throws(()=>exportPlannerDraft(snapshot,result,99),/not_valid/);assert.throws(()=>exportPlannerDraft(snapshot,{...result,status:'infeasible'},0,{acknowledge:true}),/not_valid/);
const html=fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8');assert(html.includes("import('./src/solver-local/browser-panel.mjs')"));assert(html.includes("if(ai){e.preventDefault();openLocalPlannerExperimental();return;}"));assert(html.includes('Автопланировщик (бета)'));
console.log('PASS browser catalogue translation, local scenario, immutable original, unique draft ID, review gate, actual editor entry and F1');

const collision=JSON.parse(JSON.stringify(snapshot));const item=result.variants[0].items.find(i=>!i.plannerFixed);collision.rooms[0].items.push({id:item.id,type:'socket'});assert.throws(()=>exportPlannerDraft(collision,result,0,{acknowledge:true}),/item_id_conflict/);
const second=renderPlannerPreview(result.request.projectSnapshot,{...result,variants:[result.variants[1]]},{title:'Вариант 2',showTabs:false});assert(second.includes('<h1>Вариант 2</h1>'));assert(!second.includes('data-variant="0"'));assert(!second.includes('id="variant-1"'));assert(html.includes('onOpenDraft:async draft=>'));
// Test an actual current measurement file without committing private project data.
if(process.env.GALERNY_LATEST_JSON){
 const p=JSON.parse(fs.readFileSync(process.env.GALERNY_LATEST_JSON,'utf8')),raw=vm.runInNewContext(html.match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const roles=Object.fromEntries(p.rooms.map((r,i)=>[r.id,[['bathroom'],['kitchen','living'],['adult-bedroom']][i]]));const original=JSON.stringify(p);
 for(const mode of ['auto','straight','L']){
   const settings={scenario:'rental',roomRoles:roles,kitchenConstraints:{[p.rooms[1].id]:{kitchenLayout:mode}},overrides:{['scenario-'+p.rooms[2].id+'-bed']:{preferred:{mattressWidthMm:1400}}},options:{maxVariants:3}};
   const {result,snapshot}=await calculatePlannerDraft(p,raw,settings);assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.variants.length,3);assert(result.variants.every(v=>v.items.filter(i=>i.viewingRole==='tv').length===1&&v.items.filter(i=>i.diningRole==='chair').length===2));console.log('Dining seats',mode,result.variants.map(v=>v.items.filter(i=>i.diningRole==='chair').length),'TV',result.variants.map(v=>v.items.filter(i=>i.viewingRole==='tv').map(i=>i.viewingDistanceMm))); assert.equal(result.variants[0].items.filter(i=>i.diningRole==='chair').length,2);assert.equal(result.request.projectSnapshot.electricalPoints.length,p.rooms.flatMap(r=>r.items).filter(i=>['socket','switch','weak'].includes(i.type)).length);
   for(let n=0;n<result.variants.length;n++){
     const v=result.variants[n];assert(v.validation.valid&&v.access.valid&&v.requiresReview);if(mode==='L')assert(!v.warnings.some(w=>w.code==='electrical_point_obstructed')); assert.throws(()=>exportPlannerDraft(snapshot,result,n),/review_required/);
     const copy=JSON.parse(JSON.stringify(exportPlannerDraft(snapshot,result,n,{acknowledge:true})));assert.notEqual(copy.id,p.id);assert.deepEqual(copy.net,p.net);assert.deepEqual(copy.rooms.map(r=>r.points),p.rooms.map(r=>r.points));
     for(let i=0;i<p.rooms.length;i++)assert.deepEqual(copy.rooms[i].items.slice(0,p.rooms[i].items.length),p.rooms[i].items);
     const generated=projectToPlannerScene(copy).items.filter(i=>i.generatedBy==='local-planner');assert.equal(generated.length,v.items.filter(i=>!i.plannerFixed).length);assert(generated.some(i=>i.semanticType==='bed'&&i.mattressWidthMm===1400));
     assert.equal(generated.filter(i=>i.diningRole==='chair').length,v.items.filter(i=>i.diningRole==='chair').length);const tv=generated.find(i=>i.viewingRole==='tv');const sofa=generated.find(i=>i.viewingRole==='sofa');if(tv){assert(sofa);assert.equal(tv.mount,900);assert.equal(tv.type,'tv');assert.equal(tv.viewingGroup,sofa.id);const sc=projectToPlannerScene(copy);const r=sc.rooms.find(r=>r.id===tv.roomId);assert(inspectViewingPair(r,sofa,tv,sc.items,sc.openings).valid);assert(renderPlannerPreview(result.request.projectSnapshot,{...result,variants:[v]}).includes('Дистанция до ТВ'));}else assert(v.warnings.some(w=>w.code==='viewing_group_not_placed')); if(mode!=='auto')assert(generated.filter(i=>i.kitchenGroup).every(i=>i.kitchenLayout===mode));
   }
   assert.equal(JSON.stringify(p),original);console.log('PASS latest Galerny',mode,': 3 alternatives, original rooms/net/engineering preserved, JSON round-trip, 140 cm bed, review gate');
 }
}
