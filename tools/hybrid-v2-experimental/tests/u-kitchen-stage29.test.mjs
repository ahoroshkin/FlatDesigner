import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {plannerCatalog,calculatePlannerDraft} from '../../../src/solver-local/browser-session.mjs';
import {generateKitchenLayouts} from '../../../src/solver-local/kitchen-row.mjs';
import {validateKitchenSelection} from '../../../src/solver-local/scenario-plan.mjs';
import {distinctLayouts,equivalentLayout} from '../../../src/solver-local/apartment-generator.mjs';
const catalog=vm.runInNewContext(fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8').match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
const stock=plannerCatalog(catalog);
const room=(d=2530)=>({id:'k',name:'Кухня',points:[[0,0],[4000,0],[4000,d],[0,d]],items:[],ceiling:2700});
const ranges=d=>[{wallIndex:2,start:0,end:4000},{wallIndex:0,start:0,end:4000},{wallIndex:1,start:0,end:d}];
const c=d=>({kitchenLayout:'U',wallRangesMm:ranges(d)});
assert.doesNotThrow(()=>validateKitchenSelection(room(),c(2530)));
assert.throws(()=>validateKitchenSelection(room(),{...c(2530),wallRangesMm:[...ranges(2530).slice(0,2),{...ranges(2530)[2],start:10}]}),/kitchen_corner_ranges_must_touch/);
assert.throws(()=>validateKitchenSelection(room(),{...c(2530),wallRangesMm:[ranges(2530)[0],ranges(2530)[0],ranges(2530)[2]]}),/invalid_kitchen_range/);
function generate(d,custom){const r=room(d),tasks=['refrigerator','kitchen-sink','base-cabinet','cooktop','base-cabinet'].map((semanticType,i)=>({room:r,j:0,req:{id:'r'+i,semanticType,sizePolicy:semanticType==='base-cabinet'?'custom_allowed':'catalog_fixed',constraints:{...c(d),fitWidth:{minMm:350,maxMm:1100},fillSpan:custom}},matches:stock.filter(x=>x.semanticType===semanticType)}));return generateKitchenLayouts(r,tasks,[],[],[],{cornerCatalog:stock,allowCustom:custom});}
const rows=generate(2530,true);assert(rows.length);
for(const row of rows){assert.equal(row.layout,'U');assert.equal(row.items.filter(i=>i.kitchenCorner).length,2);assert.equal(new Set(row.items.map(i=>i.id)).size,row.items.length);assert.deepEqual([...new Set(row.items.filter(i=>!i.kitchenCorner).map(i=>i.wallIndex))],[0,1,2]);assert.equal(row.items.filter(i=>i.wallIndex===1&&!i.kitchenCorner).reduce((n,i)=>n+i.w,0),718);}
assert(generate(2412,false).length);assert.equal(generate(2000,true).length,0);
const {result}=await calculatePlannerDraft({id:'u',name:'U QA',rooms:[room()]},catalog,{scopeMode:'selected',scenario:'rental',roomRoles:{k:['kitchen']},kitchenConstraints:{k:c(2530)},options:{allowCustomFurniture:true,maxVariants:3}});
assert.equal(result.status,'ready',JSON.stringify(result.unresolved));assert(result.variants.every(v=>v.items.filter(i=>i.kitchenCorner).length===2));
const item=(id,x,y,extra={})=>({id,roomId:'a',semanticType:'bed',x,y,ang:0,w:1600,d:2000,...extra});
const a={items:[item('x',1000,1000)]},b={items:[item('other',1100,1000,{w:1800})]},far={items:[item('x',1700,1000)]},turned={items:[item('x',1000,1000,{ang:90})]};
assert(equivalentLayout(a,b));assert(!equivalentLayout(a,far));assert(!equivalentLayout(a,turned));assert.equal(distinctLayouts([a,b,far,turned],3).length,3);
assert(result.variants.every((v,i)=>result.variants.slice(0,i).every(a=>!equivalentLayout(a,v))));
console.log('PASS U kitchen geometry, measured walls in any order, custom middle, narrow aisle rejected, actual solver, visual alternative deduplication');
