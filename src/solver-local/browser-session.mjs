/* Browser-facing boundary: snapshot the editor, translate the built-in type
 * catalogue, and return a separate draft. The active project is never mutated. */
import {buildScenarioRequest} from './scenario-plan.mjs';
import {createApartmentGenerator} from './apartment-generator.mjs';
import {solveLocal} from './solver.mjs';
import {createPlannerResult} from './contracts.mjs';
import {diagnosePlannerBaseline,DEFAULT_ROUTE_WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH} from './baseline.mjs';
import {validateGroupExtensions} from './group-extension.mjs';
import {validateKitchenExtensions} from './kitchen-extension.mjs';
import {validateCandidate} from './validator.mjs';
import {checkApartmentAccess} from './access-routes.mjs';
import {applyPlannerVariant,projectToPlannerScene} from './project-adapter.mjs';
import {preparePartialPlan,assessPartialVariants} from './partial-plan.mjs';
import {calculateRelocation,applyRelocationVariant} from './relocation.mjs';
import {furnitureType,existingFurnitureType,hasExistingFurniture} from './furniture-types.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
export function plannerCatalog(raw){
 const stock=(Array.isArray(raw)?raw:[]).filter(i=>i&&[i.w,i.d,i.h].every(n=>Number.isFinite(n)&&n>0));
 return stock.flatMap(i=>{
  if(['sink','hob'].includes(i.type??i.t)){const type=i.type??i.t;return [{...i,id:'template-kitchen-base-'+type,type,semanticType:furnitureType(i),n:type==='sink'?'Тумба с мойкой (эскиз)':'Тумба с варочной панелью (эскиз)',d:Math.max(600,i.d),applianceDepthMm:i.d,kitchenBaseModule:true,planningTemplate:true,built:false,flat:0}];}
  if((i.type??i.t)==='sauna')return [{...i,id:'template-sauna-1200x1200',type:'sauna',semanticType:'sauna',planningTemplate:true}];
  if((i.type??i.t)==='kpenfr')return [{...i,id:'template-integrated-fridge',type:'kpenfr',semanticType:'refrigerator',planningTemplate:true,integratedFridge:true,n:'Пенал под встроенный холодильник (эскиз)'}];
  return furnitureType(i)?[{...i,id:i.id??i.t??i.type,type:i.type??i.t,semanticType:furnitureType(i)}]:[];
 });
}
// Explicit room roles remain authoritative. Only a failed shared bedroom
// can trigger a split, and a kitchen sleeping zone needs separate consent.
export function studentZoningAlternatives(project,settings){
 if(settings.scenario!=='two-students'||(settings.scopeMode??'apartment')!=='apartment'||settings.options?.autoStudentZoning!==true)return [];
 const roles=settings.roomRoles??{},bedrooms=Object.keys(roles).filter(id=>roles[id].includes('student-bedroom'));
 if(bedrooms.length!==1||Object.keys(settings.overrides??{}).length)return [];
 const original=bedrooms[0];
 return (project.rooms??[]).filter(r=>{
  const id=String(r.id),assigned=roles[id]??[];
  if(id===original||!assigned.includes('living')&&!assigned.includes('study')&&!assigned.includes('kitchen'))return false;
  if(assigned.some(role=>['bathroom','adult-bedroom','child-bedroom'].includes(role)))return false;
  return !assigned.includes('kitchen')||settings.options.allowSharedKitchenSleeping===true;
 }).sort((a,b)=>Number((roles[String(a.id)]??[]).includes('kitchen'))-Number((roles[String(b.id)]??[]).includes('kitchen'))).map(r=>{
  const id=String(r.id),assigned=roles[id],next={...roles,[id]:[...assigned.filter(role=>role!=='living'&&role!=='study'),'student-bedroom']};
  return {...settings,roomRoles:next,zoningAlternative:{originalRoomId:original,additionalRoomId:id,removedRoles:assigned.filter(role=>!next[id].includes(role))}};
 });
}
export async function calculatePlannerDraft(project,raw,settings,{concept,applyPreferences}={}){
 const snapshot=clone(project);
 if(settings?.scopeMode==='relocate'){const result=calculateRelocation(snapshot,settings.moveItemIds,settings.options);return {result,scene:result.request.projectSnapshot,snapshot};}
 const initial=buildScenarioRequest(snapshot,settings),original=concept&&typeof applyPreferences==='function'?applyPreferences(initial,concept):initial,catalog=plannerCatalog(raw);
 const partial=settings?.scopeMode==='selected'?preparePartialPlan(snapshot,original,Object.keys(settings.roomRoles??{})):null;
 const request=partial?.request??original;
 const baseline=diagnosePlannerBaseline(request.projectSnapshot);
 if(partial?.issues.length){baseline.valid=false;baseline.issues.push(...partial.issues);}
 if(!baseline.valid){const result={...createPlannerResult({request,unresolved:baseline.issues,warnings:baseline.warnings}),baseline};return {result,scene:request.projectSnapshot,snapshot};}
 if(!partial&&hasExistingFurniture(snapshot)){const result=createPlannerResult({request,unresolved:[{code:'existing_furniture_requires_scope'}]});return {result:{...result,baseline},scene:request.projectSnapshot,snapshot};}
 const solved=await solveLocal(request,{generateCandidates:createApartmentGenerator({catalog})});
 let result={...(partial?assessPartialVariants(partial,solved):solved),baseline};
 if(!partial&&result.status!=='ready')for(const alternative of studentZoningAlternatives(snapshot,settings)){
  const altRequest=buildScenarioRequest(snapshot,alternative);
  const alt=await solveLocal(altRequest,{generateCandidates:createApartmentGenerator({catalog})});
  if(alt.status!=='ready')continue;
  const warning={code:'student_zoning_alternative_review',...alternative.zoningAlternative};
  result={...alt,baseline,zoningAlternative:alternative.zoningAlternative,variants:alt.variants.map(v=>({...v,requiresReview:true,acceptedForProject:false,warnings:[...v.warnings,warning]})),warnings:[...alt.warnings,warning]};
  break;
 }
 return {result,scene:request.projectSnapshot,snapshot};
}
export function exportPlannerDraft(snapshot,result,index,{acknowledge=false}={}){
 const variant=result?.variants?.[index];
 if(result?.status!=='ready'||!variant?.validation?.valid||!variant.access?.valid||variant.unresolved?.length)throw new Error('planner_draft_not_valid');
 if(variant.requiresReview&&!acknowledge)throw new Error('planner_draft_review_required');
 // Reject a stale/conflicting candidate rather than replacing an existing object.
 const existing=new Set(snapshot.rooms.flatMap(r=>(r.items??[]).map(i=>String(i.id))));
 if(result.scope?.mode!=='relocate'&&variant.items.some(i=>!i.plannerFixed&&existing.has(String(i.id))))throw new Error('planner_draft_item_id_conflict');
 if(result.scope?.mode==='selected'&&variant.items.some(i=>!i.plannerFixed&&!result.scope.roomIds.includes(String(i.roomId))))throw new Error('planner_draft_outside_scope');
 // Stage 20: do not trust cached validation if an anchored extension was edited.
 const requirements=result.request?.requirements??[],added=variant.items.filter(i=>!i.plannerFixed);
 if(result.scope?.mode==='selected'&&(requirements.some(r=>r.constraints?.anchoredKitchenExtension||r.constraints?.anchoredGroupExtension||Number.isFinite(r.constraints?.maxKitchenLegMm))||added.some(i=>i.kitchenExtension||i.groupExtension||i.integratedShoeRequirementId||i.workplaceClearanceMm))){
  const full=projectToPlannerScene(snapshot),scope=new Set(result.scope.roomIds.map(String));
  const scene={...full,partialScope:true};for(const key of ['rooms','items','openings','electricalPoints','serviceAnchors'])scene[key]=full[key].filter(i=>scope.has(String(key==='rooms'?i.id:i.roomId)));
  scene.items=scene.items.map(i=>({...i,semanticType:existingFurnitureType({...i,semanticType:undefined})??i.semanticType}));
  const items=[...scene.items,...added];
  if(!validateKitchenExtensions(scene,requirements,added)||!validateGroupExtensions(scene,requirements,added)||!validateCandidate({items},scene,{requirements}).valid||!checkApartmentAccess(scene,items,{width:DEFAULT_ROUTE_WIDTH,bathroomWidth:DEFAULT_BATHROOM_ROUTE_WIDTH}).valid)throw new Error('planner_draft_not_valid');
  const issueKey=i=>JSON.stringify([i.code,String(i.roomId),i.portalId??null,i.targetId??null,[...(i.targets??[])].sort()]);
  const prior=new Set(diagnosePlannerBaseline(full).issues.map(issueKey));
  if(checkApartmentAccess(full,[...full.items,...added],{width:DEFAULT_ROUTE_WIDTH,bathroomWidth:DEFAULT_BATHROOM_ROUTE_WIDTH}).issues.some(i=>!prior.has(issueKey(i))))throw new Error('planner_draft_not_valid');
 }
 if(!result.scope&&(result.request?.options?.completeKitchen||requirements.some(r=>r.constraints?.integratedFridge||Number.isFinite(r.constraints?.maxKitchenLegMm))||result.zoningAlternative||added.some(i=>i.integratedShoeRequirementId||i.workplaceClearanceMm))){
  const scene=projectToPlannerScene(snapshot),items=[...scene.items,...added];
  if(!validateCandidate({items},scene,{requirements}).valid||!checkApartmentAccess(scene,items,{width:DEFAULT_ROUTE_WIDTH,bathroomWidth:DEFAULT_BATHROOM_ROUTE_WIDTH}).valid)throw new Error('planner_draft_not_valid');
 }
 const next=result.scope?.mode==='relocate'?applyRelocationVariant(snapshot,result.scope,variant):applyPlannerVariant(snapshot,variant,{allowUnverified:acknowledge});
 // A distinct ID prevents an imported draft replacing the original project.
 next.id=globalThis.crypto?.randomUUID?.()??('planner-draft-'+Date.now()+'-'+Math.random().toString(36).slice(2));
 const name=(snapshot.name??snapshot.title??'Проект')+' — вариант '+(index+1)+' (эскиз)';
 next.name=name;if('title' in snapshot)next.title=name;
 next.plannerDraft={sourceProjectId:snapshot.id??null,variantId:variant.id,scenario:result.request?.scenario,requiresReview:variant.requiresReview===true,warnings:clone(variant.warnings??[]),...(result.scope?{scope:clone(result.scope)}:{}),...(result.zoningAlternative?{zoningAlternative:clone(result.zoningAlternative)}:{}),...(result.hybrid?{hybrid:{status:result.hybrid.status,concept:variant.hybridConcept??null,match:variant.hybridMatch??null,review:variant.hybridReview??null}}:{})};
 return next;
}
