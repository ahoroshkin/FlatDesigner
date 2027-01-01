/* Local CLI: node preview.mjs project.json catalog.json settings.json preview.html */
import fs from 'node:fs';
import {calculatePlannerDraft} from '../../src/solver-local/browser-session.mjs';
import {renderPlannerPreview} from '../../src/solver-local/preview.mjs';
const [projectFile,catalogFile,settingsFile,outFile]=process.argv.slice(2);
if(!outFile)throw new Error('Usage: preview.mjs project.json catalog.json settings.json preview.html');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const project=read(projectFile),raw=read(catalogFile),settings=read(settingsFile);
let {result,scene}=await calculatePlannerDraft(project,raw,settings);
const request=result.request;
if(settings.compareKitchenLayouts===true){
 const kitchens=Object.entries(settings.roomRoles??{}).filter(([,roles])=>roles.includes('kitchen'));
 if(kitchens.length!==1)throw new Error('comparison_requires_one_kitchen');
 const [k]=kitchens[0],constraint=settings.kitchenConstraints?.[k]??{};
 if(constraint.fitWidth||constraint.fillSpan)throw new Error('comparison_with_custom_span_not_supported');
 const run=async mode=>(await calculatePlannerDraft(project,raw,{...settings,kitchenConstraints:{...settings.kitchenConstraints,[k]:{...constraint,kitchenLayout:mode}}})).result;
 const straight=await run('straight'),corner=await run('L'),variants=[],max=request.options?.maxVariants??3;
 for(let n=0;variants.length<max&&n<Math.max(straight.variants.length,corner.variants.length);n++){
   for(const r of [straight,corner])if(r.variants[n]&&variants.length<max)variants.push({...r.variants[n],id:'preview-'+(variants.length+1)});
 }
 if(variants.length)result={...result,status:'ready',variants,unresolved:[]};
}
fs.writeFileSync(outFile,renderPlannerPreview(scene,result,{title:settings.title??'Автопланировщик — варианты'}));
console.log(JSON.stringify({status:result.status,variants:result.variants.map(v=>({items:v.items.filter(i=>!i.plannerFixed).length,kitchen:v.items.find(i=>i.kitchenGroup)?.kitchenLayout??null,bed:v.items.filter(i=>i.semanticType==='bed').map(i=>({width:i.w,depth:i.d,mattressWidth:i.mattressWidthMm??null,template:!!i.planningTemplate})),requiresReview:v.requiresReview})),unresolved:result.unresolved},null,2));
