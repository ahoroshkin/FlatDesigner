/* An explicitly selected hallway can share the room polygon with a kitchen
 * and living area. Limit placements to the entry vicinity rather than treating
 * the whole room as a hallway. Distances are adjustable planning heuristics. */
import {boxPolygon,validBox,wallsOf,boxesOverlap} from './geometry.mjs';
export const HALLWAY_RADIUS_MM=3000;
const same=(i,r)=>String(i.roomId)===String(r);
export function hallwayAnchor(room,openings,shared){
 const portals=openings.filter(o=>same(o,room.id)&&o.kind==='portal'&&validBox(o));
 const entrance=portals.filter(o=>o.external===true);
 const source=entrance.length?entrance:shared?[]:portals;
 // A shared room with ambiguous/missing entrance requires a zone selection,
 // not a guessed coordinate. Separate hallways can use their whole polygon.
 if(shared&&source.length!==1)return null;
 if(!source.length)return null;
 const o=source[0],a=Number(o.ang??o.rot??0)*Math.PI/180;
 return {id:o.id,x:o.x+Math.sin(a)*o.d/2,y:o.y-Math.cos(a)*o.d/2};
}
export function hallwayKitchenConflict(pose,items){
 return items.some(i=>(i.kitchenGroup||['refrigerator','kitchen-sink','cooktop','base-cabinet','dishwasher','kitchen-oven-tall','tall-cabinet'].includes(i.semanticType))&&same(i,pose.roomId)&&!(Number(i.mount)>0)&&validBox(i)&&boxesOverlap(pose,i,600));
}
export function hallwayPlacement(room,pose,zones,constraints,items=[]){
 const shared=constraints.hallwayShared===true,anchor=hallwayAnchor(room,zones,shared);
 if(shared&&!anchor)return null;
 // A wall's finished face must be on the entry side. A short Euclidean
 // distance through a partition is not a hallway zone.
 const wall=wallsOf(room).find(w=>w.i===pose.wallIndex);
 if(shared&&wall&&((anchor.x-wall.a[0])*wall.n[0]+(anchor.y-wall.a[1])*wall.n[1]<-100))return null;
 if(shared&&hallwayKitchenConflict(pose,items))return null;
 const distance=anchor?Math.hypot(pose.x-anchor.x,pose.y-anchor.y):0;
 if(shared&&boxPolygon(pose).some(([x,y])=>Math.hypot(x-anchor.x,y-anchor.y)>HALLWAY_RADIUS_MM))return null;
 const wardrobe=items.find(i=>same(i,room.id)&&i.hallwayRole==='wardrobe');
 const grouped=wardrobe&&pose.semanticType!=='wardrobe'?Math.hypot(pose.x-wardrobe.x,pose.y-wardrobe.y)/900:0;
 return {score:distance/1000+grouped,meta:{hallwayRole:pose.semanticType,hallwayShared:shared,hallwayEntryId:anchor?.id??null}};
}
export function validateHallwayPlacements(scene,items,requirements=[]){
 const issues=[];
 const integrated=items.filter(i=>!i.plannerFixed&&i.integratedShoeRequirementId!=null);
 for(const i of integrated){
  const r=requirements.find(r=>r.id===i.integratedShoeRequirementId);
  if(!canIntegrateShoes(i)||i.wfill!=='hallcombo'||i.customFurniture!==true||i.catalogId!=null||!r||r.semanticType!=='shoe-cabinet'||r.priority!=='optional'||r.quantity!==1||!r.constraints?.hallway||!same(i,r.roomId)||items.some(o=>o!==i&&same(o,i.roomId)&&(o.semanticType==='shoe-cabinet'||o.integratedShoeRequirementId===i.integratedShoeRequirementId)))issues.push({code:'invalid_integrated_shoe_storage',item:i.id});
 }
 for(const i of items.filter(i=>i&&!i.plannerFixed&&(i.hallwayRole||requirements.some(r=>r.id===i.requirementId&&r.constraints?.hallway)))){
  const room=(scene.rooms??[]).find(r=>same(i,r.id)),req=requirements.find(r=>r.id===i.requirementId);
  const shared=req?.constraints?.hallwayShared??i.hallwayShared;
  if(!room||!validBox(i)||i.hallwayRole!==i.semanticType||i.hallwayShared!==(shared===true)||!hallwayPlacement(room,i,scene.openings??[],{hallwayShared:shared},items)||!wallsOf(room).some(w=>w.i===i.wallIndex&&!w.open)){issues.push({code:'hallway_placement_invalid',item:i.id});continue;}
  const wall=wallsOf(room).find(w=>w.i===i.wallIndex),dx=i.x-wall.a[0],dy=i.y-wall.a[1],t=dx*wall.u[0]+dy*wall.u[1],depth=dx*wall.n[0]+dy*wall.n[1];
  const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180;
  if(Math.abs(depth-i.d/2-3)>1||t<i.w/2-1||t>wall.len-i.w/2+1||Math.hypot(-Math.sin(a)-wall.n[0],Math.cos(a)-wall.n[1])>1e-4)issues.push({code:'hallway_wall_attachment_invalid',item:i.id});
  const anchor=hallwayAnchor(room,scene.openings??[],shared===true);
  if((anchor?.id??null)!==i.hallwayEntryId)issues.push({code:'hallway_entry_mismatch',item:i.id});
 }
 return issues;
}

// The lower shoe compartment shares the cabinet footprint; no extra floor
// item is invented. This is a new made-to-measure design, never a retail SKU.
export function canIntegrateShoes(i){
 return !i.plannerFixed&&i.hallwayRole==='wardrobe'&&['wardrobe','hall'].includes(i.type)&&i.w>=700&&i.d>=500&&i.h>=2100&&!(Number(i.mount)>0);
}
export function integrateHallwayShoes(request,variant){
 if(!request.options.allowCustomFurniture)return variant;
 let items=[...variant.items],warnings=[...variant.warnings],score=variant.score,changed=false;
 for(const req of request.requirements.filter(r=>r.constraints?.hallway&&r.semanticType==='shoe-cabinet'&&r.priority==='optional'&&r.quantity===1)){
  if(items.some(i=>same(i,req.roomId)&&(i.semanticType==='shoe-cabinet'||i.integratedShoeRequirementId===req.id)))continue;
  const ward=items.filter(i=>same(i,req.roomId)&&canIntegrateShoes(i)).sort((a,b)=>b.w-a.w)[0];if(!ward)continue;
  const {sku,article,price,productUrl,url,merchant,productId,...base}=ward;
  const item={...base,n:'Шкаф прихожей · одежда и обувь',catalogId:null,templateCatalogId:ward.templateCatalogId??ward.catalogId??null,customFurniture:true,wfill:'hallcombo',integratedShoeRequirementId:req.id};
  items=items.map(i=>i===ward?item:i);
  warnings=warnings.filter(w=>!(w.requirementId===req.id&&['hallway_item_not_placed','optional_inventory_deferred','optional_not_placed','optional_catalog_or_room_missing'].includes(w.code)));
  warnings.push({code:'hallway_shoes_integrated',roomId:ward.roomId,itemId:ward.id,requirementId:req.id});
  if(!warnings.some(w=>w.itemId===ward.id&&w.code==='custom_furniture_measurement_required'))warnings.push({code:'custom_furniture_measurement_required',itemId:ward.id,widthMm:ward.w});
  score-=20;changed=true;
 }
 return changed?{...variant,items,warnings,score,requiresReview:true,acceptedForProject:false}:variant;
}
