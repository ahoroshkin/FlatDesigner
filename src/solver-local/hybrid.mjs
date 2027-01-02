/* The AI proposes search preferences and reviews already validated plans.
 * It never supplies geometry, catalogue objects, requirement overrides or code. */
import {calculatePlannerDraft,plannerCatalog} from './browser-session.mjs';
import {buildScenarioRequest} from './scenario-plan.mjs';
import {wallsOf,roomPolygon} from './geometry.mjs';
import {designLayoutDifferences,selectDesignLayouts} from './apartment-generator.mjs';
import {createExternalProvider} from './providers.mjs';
export const HYBRID_SCHEMA='obmerka-hybrid/1';
const types=new Set(['bed','desk','wardrobe','sofa','table','bath','shower','toilet','sink','washing-machine','dryer','laundry-column','sauna','shoe-cabinet','kitchen']);
const kitchen=new Set(['refrigerator','kitchen-sink','cooktop','base-cabinet','dishwasher','kitchen-oven-tall']);
const kind=r=>kitchen.has(r.semanticType)?'kitchen':r.semanticType;
const layouts=new Set(['straight','L','U']);
const safeText=(s,max=250)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').slice(0,max):'';
const round=n=>Number.isFinite(n)?Math.round(n):null;
const box=i=>({type:safeText(i.semanticType??i.type??i.kind,60),x:round(i.x),y:round(i.y),w:round(i.w),d:round(i.d),h:round(i.h),ang:round(i.ang??i.rot??0),wall:Number.isInteger(i.wallIndex)?i.wallIndex:null});
function context(request,catalog,settings){
 const scene=request.projectSnapshot,ids=scene.rooms.filter(r=>settings.scopeMode!=='selected'||Object.hasOwn(settings.roomRoles??{},String(r.id))).map(r=>String(r.id));
 const aliases=new Map(ids.map((id,i)=>[id,'R'+(i+1)]));
 const rooms=scene.rooms.filter(r=>aliases.has(String(r.id))).map(r=>({room:aliases.get(String(r.id)),roles:settings.roomRoles?.[r.id]??[],points:roomPolygon(r).map(p=>p.map(round)),ceiling:round(r.ceiling),walls:wallsOf(r).map(w=>({index:w.i,a:w.a.map(round),b:w.b.map(round),length:round(w.len),open:!!w.open})),openings:scene.openings.filter(o=>String(o.roomId)===String(r.id)).map(box),fixed:scene.items.filter(i=>String(i.roomId)===String(r.id)).map(box),services:(scene.serviceAnchors??[]).filter(i=>String(i.roomId)===String(r.id)).map(i=>({kind:safeText(i.kind,30),x:round(i.x),y:round(i.y)}))}));
 const constraints=c=>Object.fromEntries(['allowedWallIndices','wallRangeMm','wallRangesMm','kitchenLayout','maxKitchenLegMm','exactMattressWidthMm','minMattressWidthMm','diningSeats','fitWidth','fillSpan','maxWidthMm','minWidthMm','hallway','bedroomWorkplace','bedroomStorage'].filter(k=>c?.[k]!=null).map(k=>[k,c[k]]));
 const requirements=request.requirements.filter(r=>aliases.has(r.roomId)).map(r=>({room:aliases.get(r.roomId),kind:kind(r),type:r.semanticType,quantity:r.quantity,priority:r.priority,constraints:constraints(r.constraints)}));
 const wanted=new Set(request.requirements.map(r=>r.semanticType));const byType=new Map();for(const i of plannerCatalog(catalog).filter(i=>wanted.has(i.semanticType))){const t=i.semanticType;if(!byType.has(t))byType.set(t,[]);const a=byType.get(t),v=[i.w,i.d,i.h];if(a.length<12&&!a.some(x=>x.join(',')===v.join(',')))a.push(v);}
 return {aliases,rooms,payload:{schema:HYBRID_SCHEMA,scenario:request.scenario,rooms,requirements,catalogDimensions:Object.fromEntries(byType),allowCustomFurniture:request.options.allowCustomFurniture===true,units:'mm',wallIndices:'zero-based',wishes:safeText(settings.hybridWishes,800)}};
}
export function buildHybridContext(project,catalog,settings){return context(buildScenarioRequest(project,settings),catalog,settings);}
export function sanitizeConcepts(raw,ctx){
 if(raw?.schema!==HYBRID_SCHEMA||!Array.isArray(raw.concepts))throw Error('hybrid_invalid_response');
 const concepts=[];for(const c of raw.concepts.slice(0,2)){if(!c||!Array.isArray(c.targets))continue;const targets=[],seen=new Set();for(const t of c.targets.slice(0,40)){
  const room=ctx.rooms.find(r=>r.room===t?.room),kind=t?.kind;if(!room||!types.has(kind)||!ctx.payload.requirements.some(r=>r.room===room.room&&r.kind===kind))continue;
  const key=room.room+'|'+kind;if(seen.has(key))continue;const walls=Array.isArray(t.walls)?[...new Set(t.walls.filter(i=>Number.isInteger(i)&&room.walls.some(w=>w.index===i&&!w.open)))].slice(0,3):[];const layout=kind==='kitchen'&&layouts.has(t.layout)?t.layout:null;
  if(!walls.length&&!layout)continue;seen.add(key);targets.push({roomId:[...ctx.aliases].find(([,v])=>v===room.room)[0],kind,walls,layout});
 }if(targets.length)concepts.push({id:'concept-'+(concepts.length+1),title:safeText(c.title,90)||'Концепция '+(concepts.length+1),note:safeText(c.note),targets});}return concepts;
}
export function applyConceptPreferences(request,concept){
 if(!concept?.targets?.length)return request;
 return {...request,requirements:request.requirements.map(r=>{const t=concept.targets.find(t=>t.roomId===r.roomId&&t.kind===kind(r));if(!t)return r;const c=r.constraints??{};const walls=t.walls.filter(w=>!c.allowedWallIndices||c.allowedWallIndices.includes(w));return {...r,constraints:{...c,...(walls.length?{designPreferredWalls:walls}:{}),...(t.layout&&(!c.kitchenLayout||c.kitchenLayout==='auto')?{designPreferredLayout:t.layout}:{})}};})};
}
// Credentials are only an ephemeral token to the user's own gateway, not an API key.
export function createGatewayProvider(config,{fetchImpl=globalThis.fetch}={}){
 const url=new URL(config.url);if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))throw Error('hybrid_invalid_gateway');
 if(!config.token||!['gemini','compatible'].includes(config.provider)||!safeText(config.model,120).trim())throw Error('hybrid_missing_connection');
 return createExternalProvider({id:config.provider,call:async({operation,payload})=>{
  const response=await fetchImpl(url.href,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+config.token},body:JSON.stringify({schema:HYBRID_SCHEMA,operation,provider:config.provider,model:config.model,payload}),signal:AbortSignal.timeout(90000),redirect:'error',credentials:'omit',cache:'no-store'});
  if(!response.ok)throw Error('hybrid_api_'+response.status);const data=await response.json();if(data?.schema!==HYBRID_SCHEMA)throw Error('hybrid_invalid_response');return data;
 }});
}
const cleanReq=r=>{const {designPreferredWalls,designPreferredLayout,...constraints}=r.constraints??{};return {...r,constraints};};
const compatible=(a,b)=>JSON.stringify(a.request.requirements.map(cleanReq))===JSON.stringify(b.request.requirements.map(cleanReq))&&JSON.stringify(a.scope?.roomIds??null)===JSON.stringify(b.scope?.roomIds??null)&&!a.zoningAlternative&&!b.zoningAlternative;
function planForAI(v,ctx,i){return {id:'V'+(i+1),rooms:ctx.rooms.map(r=>({room:r.room,items:v.items.filter(x=>!x.plannerFixed&&ctx.aliases.get(String(x.roomId))===r.room).map(box)})),localScore:Number.isFinite(v.score)?Math.round(v.score*10)/10:null,warnings:[...new Set(v.warnings?.map(w=>safeText(w.code,80))??[])]};}
function readReviews(raw,count){if(raw?.schema!==HYBRID_SCHEMA||!Array.isArray(raw.reviews))throw Error('hybrid_invalid_response');const out=new Map();for(const r of raw.reviews){const match=/^V([1-9]\d*)$/.exec(r?.id??'');if(!match||+match[1]>count||!Number.isFinite(r.score)||r.score<0||r.score>100||out.has(+match[1]-1))continue;out.set(+match[1]-1,{score:Math.round(r.score),note:safeText(r.note,400)});}return out;}
function conceptMatch(variant,concept){
 let matched=0;for(const t of concept.targets){const items=variant.items.filter(i=>!i.plannerFixed&&!i.kitchenCompletionRole&&String(i.roomId)===t.roomId&&(t.kind==='kitchen'?i.kitchenGroup&&['prep','wet','cook','dish','corner'].includes(i.kitchenRole):i.semanticType===t.kind));if(!items.length)continue;
 const walls=new Set(items.flatMap(i=>i.cornerWallIndices??[i.wallIndex]));const wallOK=!t.walls.length||(t.kind==='kitchen'?t.walls.every(w=>walls.has(w)):t.walls.some(w=>walls.has(w)));const layoutOK=!t.layout||items.some(i=>i.kitchenLayout===t.layout);if(wallOK&&layoutOK)matched++;}
 return {matched,total:concept.targets.length};
}
const errorCode=e=>/^hybrid_[a-z0-9_]+$/.test(e?.message??'')?e.message:'hybrid_connection_failed';
export async function calculateHybridDraft(project,catalog,settings,{provider,progress=()=>{},calculate=calculatePlannerDraft}={}){
 // A fully checked local candidate always exists as the fallback when possible.
 progress('local');const base=await calculate(project,catalog,settings);const original=base.result;
 const finish=(result,meta)=>({...base,result:{...result,hybrid:{requested:true,...meta}}});
 if(settings.scopeMode==='relocate'||original.baseline?.valid===false||original.zoningAlternative||!provider)return finish(original,{status:'local-only',reason:!provider?'hybrid_missing_connection':'hybrid_scope_not_supported',calls:0});
 const ctx=buildHybridContext(project,catalog,settings);let calls=0,concepts=[],failure=null;
 const pool=original.variants.filter(v=>v.validation?.valid&&v.access?.valid&&!v.unresolved?.length).map(v=>({...v,hybridConcept:'Локальный расчёт'}));
 try{progress('concepts');calls++;const raw=await provider.translateIntent({...ctx.payload,baseline:pool.slice(0,3).map((v,i)=>planForAI(v,ctx,i))});concepts=sanitizeConcepts(raw,ctx);if(!concepts.length)throw Error('hybrid_no_concepts');}
 catch(e){return finish(original,{status:'fallback',reason:errorCode(e),calls});}
 let successful=0;const feedback=[];
 const evaluate=async concept=>{progress('solve',concept.title);const report={title:concept.title,targets:concept.targets.map(t=>({room:ctx.aliases.get(t.roomId),kind:t.kind,walls:t.walls,layout:t.layout})),matched:0,total:concept.targets.length,issues:[]};try{const trial=await calculate(project,catalog,settings,{concept,applyPreferences:applyConceptPreferences});if(!compatible(original,trial.result)){report.issues.push('requirements_changed');return report;}const valid=trial.result.variants.filter(v=>v.validation?.valid&&v.access?.valid&&!v.unresolved?.length);const realised=valid.map(v=>({...v,hybridMatch:conceptMatch(v,concept)})).filter(v=>v.hybridMatch.matched>0);report.matched=Math.max(0,...realised.map(v=>v.hybridMatch.matched));report.issues=[...new Set((trial.result.unresolved??[]).map(w=>safeText(w.code,80)))].slice(0,12);if(realised.length)successful++;pool.push(...realised.map(v=>({...v,hybridConcept:concept.title,hybridConceptNote:concept.note})));}catch{failure='hybrid_concept_failed';report.issues.push(failure);}return report;};
 for(const concept of concepts)feedback.push(await evaluate(concept));
 // One bounded repair round: the AI receives only symbolic targets and local
 // validation codes, not editor state, and may not relax hard requirements.
 if(settings.hybridRepair!==false&&feedback.some(f=>f.matched<f.total)){try{progress('repair');calls++;const raw=await provider.translateIntent({...ctx.payload,feedback,baseline:pool.slice(0,3).map((v,i)=>planForAI(v,ctx,i)),repair:true});const revised=sanitizeConcepts(raw,ctx).find(c=>!concepts.some(o=>JSON.stringify(o.targets)===JSON.stringify(c.targets)));if(revised){concepts.push(revised);feedback.push(await evaluate(revised));}}catch(e){failure=errorCode(e);}}
 if(!pool.length)return finish(original,{status:'fallback',reason:failure??'hybrid_no_valid_concepts',calls,concepts:concepts.length});
 // Keep actual functional alternatives; no invented geometry or AI scores can
 // override the geometric validator. Prefer good local scores within the pool.
 pool.sort((a,b)=>(a.score??0)-(b.score??0));const candidates=selectDesignLayouts(pool,Math.min(6,pool.length));let reviews=new Map();
 if(settings.hybridReview!==false){try{progress('review');calls++;reviews=readReviews(await provider.propose({schema:HYBRID_SCHEMA,rooms:ctx.rooms,requirements:ctx.payload.requirements,wishes:ctx.payload.wishes,plans:candidates.map((v,i)=>planForAI(v,ctx,i))}),candidates.length);}catch(e){failure=errorCode(e);}}
 const rated=candidates.map((v,i)=>({...v,...(reviews.has(i)?{hybridReview:reviews.get(i)}:{})}));if(reviews.size===rated.length&&rated.length)rated.sort((a,b)=>b.hybridReview.score-a.hybridReview.score||(a.score??0)-(b.score??0));
 const variants=selectDesignLayouts(rated,original.request.options.maxVariants).map((v,i)=>({...v,id:'hybrid-local-'+(i+1)}));
 const result={...original,status:'ready',variants,unresolved:[],warnings:variants.flatMap(v=>v.warnings??[]),acceptedForProject:variants.some(v=>!v.requiresReview&&v.acceptedForProject!==false),provenance:{...original.provenance,source:'hybrid',provider:provider.id,apiKeyUsed:null,gateway:true}};
 return finish(result,{status:successful?'ready':'fallback',reason:successful?failure:'hybrid_no_valid_concepts',calls,concepts:concepts.length,successful,shownAI:variants.filter(v=>v.hybridMatch?.matched).length,reviewed:reviews.size});
}
