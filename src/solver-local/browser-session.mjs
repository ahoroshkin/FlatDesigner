/* Browser-facing boundary: snapshot the editor, translate the built-in type
 * catalogue, and return a separate draft. The active project is never mutated. */
import {buildScenarioRequest} from './scenario-plan.mjs';
import {createApartmentGenerator} from './apartment-generator.mjs';
import {solveLocal} from './solver.mjs';
import {applyPlannerVariant} from './project-adapter.mjs';
const mapping={bath:'bath',wc:'toilet',basin:'sink',sofa:'sofa',fridge:'refrigerator',kmod:'base-cabinet',sink:'kitchen-sink',hob:'cooktop',dish:'dishwasher',bed2:'bed',bed1:'bed',wardrobe:'wardrobe',desk:'desk',table:'table',dtable:'table',chair:'chair',tv:'tv',wash:'washing-machine',kcorn:'corner-cabinet'};
const clone=x=>JSON.parse(JSON.stringify(x));
export function plannerCatalog(raw){return (Array.isArray(raw)?raw:[]).filter(i=>i&&[i.w,i.d,i.h].every(n=>Number.isFinite(n)&&n>0)&&(i.semanticType||mapping[i.t??i.type])).map(i=>({...i,id:i.id??i.t??i.type,type:i.type??i.t,semanticType:i.semanticType??mapping[i.t??i.type]}));}
export async function calculatePlannerDraft(project,raw,settings){
 const snapshot=clone(project),request=buildScenarioRequest(snapshot,settings),catalog=plannerCatalog(raw);
 const result=await solveLocal(request,{generateCandidates:createApartmentGenerator({catalog})});
 return {result,scene:request.projectSnapshot,snapshot};
}
export function exportPlannerDraft(snapshot,result,index,{acknowledge=false}={}){
 const variant=result?.variants?.[index];
 if(result?.status!=='ready'||!variant?.validation?.valid||!variant.access?.valid||variant.unresolved?.length)throw new Error('planner_draft_not_valid');
 if(variant.requiresReview&&!acknowledge)throw new Error('planner_draft_review_required');
 // Reject a stale/conflicting candidate rather than replacing an existing object.
 const existing=new Set(snapshot.rooms.flatMap(r=>(r.items??[]).map(i=>String(i.id))));
 if(variant.items.some(i=>!i.plannerFixed&&existing.has(String(i.id))))throw new Error('planner_draft_item_id_conflict');
 const next=applyPlannerVariant(snapshot,variant,{allowUnverified:acknowledge});
 // A distinct ID prevents an imported draft replacing the original project.
 next.id=globalThis.crypto?.randomUUID?.()??('planner-draft-'+Date.now()+'-'+Math.random().toString(36).slice(2));
 const name=(snapshot.name??snapshot.title??'Проект')+' — вариант '+(index+1)+' (эскиз)';
 next.name=name;if('title' in snapshot)next.title=name;
 next.plannerDraft={sourceProjectId:snapshot.id??null,variantId:variant.id,scenario:result.request?.scenario,requiresReview:variant.requiresReview===true,warnings:clone(variant.warnings??[])};
 return next;
}
