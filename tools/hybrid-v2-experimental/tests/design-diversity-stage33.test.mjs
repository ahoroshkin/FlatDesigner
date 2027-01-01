import assert from 'node:assert/strict';
import {designLayoutDifferences,selectDesignLayouts} from '../../../src/solver-local/apartment-generator.mjs';
import {calculatePlannerDraft,exportPlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {existingFurnitureType} from '../../../src/solver-local/furniture-types.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const item=(semanticType,roomId,x,y,extra={})=>({id:semanticType,semanticType,roomId,x,y,ang:0,w:600,d:600,...extra});
const base={items:[item('bed','b',1000,1000,{w:1600}),item('desk','b',2000,3000),item('sofa','l',1000,2000),item('table','l',3000,2000),item('sink','wc',400,500),item('base-cabinet','l',3500,1000,{kitchenGroup:'k',kitchenRole:'prep',wallIndex:1,kitchenLayout:'straight'})]};
const changed=(t,change)=>({items:base.items.map(i=>i.semanticType===t?{...i,...change}:i)});
const tower={items:[...base.items,item('kitchen-oven-tall','l',3000,1600,{kitchenGroup:'k',kitchenRole:'tall',wallIndex:1})]};
const minor=changed('bed',{x:1500,w:1800}),bath=changed('sink',{ang:90,x:1300}),omit={items:base.items.filter(i=>i.semanticType!=='sofa')};
for(const v of [tower,minor,bath,omit,changed('table',{ang:180})])assert.equal(designLayoutDifferences(base,v).length,0);
const reverse=changed('bed',{ang:180}),living=changed('sofa',{x:2600,ang:180}),kitchen=changed('base-cabinet',{wallIndex:2,kitchenLayout:'L'});
assert.deepEqual(designLayoutDifferences(base,reverse),[{roomId:'b',kind:'bed'}]);assert.equal(designLayoutDifferences(base,living)[0].kind,'sofa');assert.equal(designLayoutDifferences(base,kitchen)[0].kind,'kitchen');
assert.equal(selectDesignLayouts([base,tower,minor,bath,omit],3).length,1);
const picked=selectDesignLayouts([base,tower,minor,bath,reverse,living],3);assert.deepEqual(picked,[base,reverse,living]);
assert.equal(designLayoutDifferences({items:[item('sink','wc',400,500)]},{items:[item('sink','wc',1400,500)]}).length,1);
const repeated={items:[item('bed','b',1000,1000),item('bed','b',3000,1000)]};assert.equal(designLayoutDifferences(repeated,{items:repeated.items.slice().reverse()}).length,0);
// Run the actual gallery measurements and the shipped catalogue when available;
// the private project is not copied into the repository.
if(process.env.GALERNY_DIVERSITY_JSON){
 const project=JSON.parse(fs.readFileSync(process.env.GALERNY_DIVERSITY_JSON,'utf8'));for(const r of project.rooms)r.items=r.items.filter(i=>!existingFurnitureType(i));const before=JSON.stringify(project),[b,k,s]=project.rooms.map(r=>r.id);
 const html=fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8'),catalog=vm.runInNewContext(html.match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
 const {result,snapshot}=await calculatePlannerDraft(project,catalog,{scenario:'rental',roomRoles:{[b]:['bathroom'],[k]:['kitchen','living','hallway'],[s]:['adult-bedroom']},options:{allowCustomFurniture:true,maxVariants:3,completeKitchen:true}});
 assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert.equal(result.variants.length,3);assert.equal(JSON.stringify(project),before);
 for(const [i,v] of result.variants.entries()){assert(v.validation.valid&&v.access.valid);for(const previous of result.variants.slice(0,i))assert(designLayoutDifferences(previous,v).length);exportPlannerDraft(snapshot,result,i,{acknowledge:true});console.log('Galerny option',i+1,designLayoutDifferences(result.variants[0],v),v.score);}
}
console.log('PASS reject cosmetic, extra tower, missing inventory and bathroom-only changes; genuinely different primary zone alternatives');
