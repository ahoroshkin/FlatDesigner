/* Explicitly scoped supplementation. Existing objects are not moved, resized or
 * deleted. Confirmed straight kitchen runs can be extended; ambiguous
 * existing groups remain held for manual review. */
import {companionSpec,identifyGroupExtension,validateGroupExtensions} from './group-extension.mjs';
import {identifyStraightKitchen,canExtendKitchen,validateKitchenExtensions} from './kitchen-extension.mjs';
import {existingFurnitureType} from './furniture-types.mjs';
import {candidateInventory} from './catalog-fit.mjs';
import {checkApartmentAccess} from './access-routes.mjs';
import {diagnosePlannerBaseline,DEFAULT_ROUTE_WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH} from './baseline.mjs';
import {validBox,boxInRoom} from './geometry.mjs';
const kitchen=new Set(['refrigerator','kitchen-sink','cooktop','base-cabinet','dishwasher','corner-cabinet','tall-cabinet','upper-cabinet','hood','kitchen-oven-tall']);
const same=(i,id)=>String(i.roomId)===String(id);
const codeKey=i=>JSON.stringify([i.code,String(i.roomId),i.portalId??null,i.targetId??null,[...(i.targets??[])].sort()]);
export function preparePartialPlan(project,request,roomIds){
 const full=request.projectSnapshot,ids=new Set(roomIds.map(String));
 const scene={...full,partialScope:true};for(const key of ['rooms','items','openings','electricalPoints','serviceAnchors'])scene[key]=(full[key]??[]).filter(i=>key==='rooms'?ids.has(String(i.id)):ids.has(String(i.roomId)));
 // Translate existing physical types just for this explicit mode. Do not edit saved data.
 scene.items=scene.items.map(i=>({...i,semanticType:existingFurnitureType({...i,semanticType:undefined})??i.semanticType}));
 const warnings=[],issues=[],kept=[],requirements=[],used=new Set();
 const allIds=new Set(project.rooms.flatMap(r=>(r.items??[]).map(i=>String(i.id))));
 const raw=project.rooms.filter(r=>ids.has(String(r.id))).flatMap(r=>(r.items??[]).map(i=>({...i,roomId:String(r.id),semanticType:existingFurnitureType(i)})).filter(i=>i.semanticType));
 // A known furnishing with missing geometry must not silently disappear from the obstacles.
 for(const i of raw){const item=scene.items.find(s=>same(s,i.roomId)&&String(s.id)===String(i.id));if(!i.id||!item||!validBox(item)||!boxInRoom(item,scene.rooms.find(r=>same(i,r.id))))issues.push({code:'existing_furniture_geometry_unconfirmed',origin:'existing_project',roomId:i.roomId,targetId:i.id,targetName:i.label??i.type});}
 const kitchenRooms=new Set(scene.items.filter(i=>kitchen.has(i.semanticType)).map(i=>String(i.roomId)));
 for(const r of request.requirements){
  const room=scene.rooms.find(s=>String(s.id)===r.roomId),existing=scene.items.filter(i=>same(i,r.roomId)&&(i.semanticType===r.semanticType||i.semanticType==='laundry-column'&&['washing-machine','dryer'].includes(r.semanticType))&&(!used.has(i.id)||i.semanticType==='laundry-column'&&['washing-machine','dryer'].includes(r.semanticType)));
  if(kitchen.has(r.semanticType)&&kitchenRooms.has(r.roomId)&&(!canExtendKitchen(r)||!identifyStraightKitchen(room,scene.items.filter(i=>same(i,r.roomId))))){
   for(const i of existing.slice(0,r.quantity)){used.add(i.id);kept.push({roomId:r.roomId,itemId:i.id,semanticType:r.semanticType});}
   if(existing.length<r.quantity&&!warnings.some(w=>w.code==='existing_kitchen_preserved'&&w.roomId===r.roomId))warnings.push({code:'existing_kitchen_preserved',roomId:r.roomId});
   continue;
  }
  const matches=existing.slice(0,r.quantity);for(const i of matches){used.add(i.id);kept.push({roomId:r.roomId,itemId:i.id,semanticType:r.semanticType});}
  if(matches.some(i=>!candidateInventory([i],r,room).includes(i)))warnings.push({code:'existing_furniture_size_review',roomId:r.roomId,semanticType:r.semanticType});
  const missing=r.quantity-matches.length,c={...r.constraints,newItemsOnly:true,...(kitchen.has(r.semanticType)&&kitchenRooms.has(r.roomId)?{anchoredKitchenExtension:true}:{})};
  const spec=companionSpec(r),companion=c.viewingTV?'tv':c.bedsideCount?'nightstand':c.diningSeats?'chair':null;
  if(spec&&(matches.length||scene.items.some(i=>same(i,r.roomId)&&i.semanticType===companion))){
   const group=matches.length===1&&r.quantity===1?identifyGroupExtension(room,scene.items.filter(i=>same(i,r.roomId)),scene.openings.filter(i=>same(i,r.roomId)),spec.kind,spec.desired):null;
   if(group){
    for(const i of group.members)if(!used.has(i.id)){used.add(i.id);kept.push({roomId:r.roomId,itemId:i.id,semanticType:companion});}
    if(group.missing){
     let id=r.id+'-extension',n=1;while([...allIds].some(x=>x.startsWith('local-'+id+'-')))id=r.id+'-extension'+n++;
     requirements.push({id,roomId:r.roomId,semanticType:companion,quantity:group.missing,priority:'optional',sizePolicy:'catalog_fixed',constraints:{newItemsOnly:true,anchoredGroupExtension:spec.kind,groupAnchorId:String(group.anchor.id),groupDesired:spec.desired}});
    }
   }else warnings.push({code:'existing_group_preserved',roomId:r.roomId,semanticType:r.semanticType});
   delete c.viewingTV;delete c.bedsideCount;delete c.diningSeats;
  }
  if(missing>0){let id=r.id,n=1;while([...allIds].some(x=>x.startsWith('local-'+id+'-')))id=r.id+'-supplement'+n++;requirements.push({...r,id,quantity:missing,constraints:c});}
 }
 return {request:{...request,projectSnapshot:scene,requirements},full,roomIds:[...ids],kept,warnings,issues};
}
export function assessPartialVariants(prepared,result){
 const baseline=diagnosePlannerBaseline(prepared.full),old=new Set(baseline.issues.map(codeKey)),rejected=[];
 const variants=result.variants.flatMap(v=>{
   const added=v.items.filter(i=>!i.plannerFixed),all=[...prepared.full.items,...added];
   if(!validateKitchenExtensions(prepared.request.projectSnapshot,prepared.request.requirements,added)){rejected.push({code:'kitchen_extension_no_fit'});return [];}
   if(!validateGroupExtensions(prepared.request.projectSnapshot,prepared.request.requirements,added)){rejected.push({code:'group_extension_no_fit'});return [];}
   const access=checkApartmentAccess(prepared.full,all,{width:DEFAULT_ROUTE_WIDTH,bathroomWidth:DEFAULT_BATHROOM_ROUTE_WIDTH});
   const fresh=access.issues.filter(i=>!old.has(codeKey(i)));if(fresh.length){rejected.push(...fresh);return [];}
   return [{...v,apartmentAccess:access,requiresReview:true,acceptedForProject:false,warnings:[...v.warnings,...prepared.warnings,{code:'partial_scope_review'},...baseline.issues.map(w=>({...w,code:'existing_project_issue_outside_scope',originalCode:w.code,roomName:prepared.full.rooms.find(r=>String(r.id)===String(w.roomId))?.name})),...baseline.warnings.filter(w=>w.code==='apartment_entry_not_defined')]}];
 });
 return {...result,status:variants.length?'ready':'infeasible',variants,unresolved:variants.length?[]:[...result.unresolved,...rejected],acceptedForProject:false,scope:{mode:'selected',roomIds:prepared.roomIds,kept:prepared.kept,baselineApartment:baseline},warnings:variants.flatMap(v=>v.warnings)};
}
