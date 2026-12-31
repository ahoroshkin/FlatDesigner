import {viewingPoseAlternatives,validateViewingGroups} from './viewing-group.mjs';
import {generateDiningGroups,diningPullout} from './dining-group.mjs';
import {electricalObstructions,electricalPenalty} from './electrical-access.mjs';
/* Local, bounded beam search over the actual wall segments of every room.
 * Catalog dimensions stay fixed. A later custom-fit policy can supply measured
 * alternatives explicitly; the search itself never silently resizes a SKU. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap,validBox} from './geometry.mjs';
import {generateKitchenLayouts,kitchenRole} from './kitchen-row.mjs';
import {checkApartmentAccess,hasLocalApproaches,roomRouteWidth} from './access-routes.mjs';
import {fitCabinetSpans,wallInterval} from './custom-fit.mjs';
import {candidateInventory,diverseInventory,inventoryPenalty} from './catalog-fit.mjs';
const same=(i,r)=>String(i.roomId)===String(r);
const type=i=>String(i.semanticType??i.type??'');
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const layoutKey=state=>state.items.filter(i=>!i.plannerFixed).map(i=>`${i.id}:${i.roomId}:${i.wallIndex}:${i.w}x${i.d}:${i.diningLayout??''}`).join('|');
const kitchenKey=state=>state.items.filter(i=>i.kitchenGroup).map(i=>`${i.roomId}:${i.wallIndex}:${i.kitchenRole}`).join('|');
const frontDepth=i=>Number(i.frontClearance??({wardrobe:600,dresser:600,'base-cabinet':1000,refrigerator:800,oven:800,dishwasher:900,'washing-machine':550,toilet:550,sink:550}[type(i)]??0));
function front(i){if(i.diningRole==='chair')return diningPullout(i);const depth=frontDepth(i);if(!(depth>0))return null;const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180,z=(i.d+depth)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:depth};}
function candidatePoses(room,item,occupied,zones,step,req,customEnabled,clearWidth){
 const out=[];for(const wall of wallsOf(room)){
  const interval=wallInterval(wall,req);if(wall.open||!interval)continue;
  const [begin,end]=interval,max=end-item.w,starts=new Set([begin,max,(begin+max)/2]);
  for(let t=begin;t<=max;t+=step)starts.add(t);
  const fitting=req.constraints?.fillSpan===true;
  const candidates=fitting?fitCabinetSpans(room,wall,item,req,occupied,zones,customEnabled):max<begin?[]:[...starts].map(start=>({pose:{...item,...wallBox(wall,start,item.w,item.d,3),wallIndex:wall.i},score:Math.min(200,Math.min(start-begin,max-start))/100,wall:wall.i}));
  for(const candidate of candidates){const {pose}=candidate;pose.rot=pose.rotation=pose.ang;
   if(!boxInRoom(pose,room)||occupied.some(o=>overlap(pose,o))||zones.some(z=>boxesOverlap(pose,z)))continue;
   const access=front(pose);if(access&&(!boxInRoom(access,room)||occupied.some(o=>overlap(access,o))))continue;
   if(occupied.some(o=>{const f=front(o);return f&&validBox(f)&&overlap(pose,f);}))continue;
   if(!hasLocalApproaches(room,[...occupied,pose],zones,clearWidth))continue;
   out.push(candidate);
  }
 }
 // Round-robin walls so the beam does not exhaust itself on near-identical poses.
 const buckets=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){if(!buckets.has(p.wall))buckets.set(p.wall,[]);buckets.get(p.wall).push(p);}
 const diverse=[];while([...buckets.values()].some(b=>b.length)&&diverse.length<24)for(const b of buckets.values())if(b.length)diverse.push(b.shift());return diverse;
}
function createRoomSearch({catalog=[],beamWidth=32,step=100,routeWidth=700,bathroomRouteWidth=550}={}){
 beamWidth=Math.max(3,Math.min(64,beamWidth));step=Math.max(50,step);
 return async request=>{
  const scene=request.projectSnapshot,rooms=new Map((scene.rooms||[]).map(r=>[String(r.id),r])),fixed=scene.items||[],zones=scene.openings||[],electrical=scene.electricalPoints||[];
  const tasks=[],missing=[],optionalMissing=[];for(const req of request.requirements){const room=rooms.get(req.roomId);const matches=room?candidateInventory(catalog,req,room):[];
   if(!room||!matches.length){if(req.priority!=='optional')missing.push({code:'catalog_or_room_missing',requirementId:req.id});else optionalMissing.push({code:req.constraints?.diningSeats?'dining_group_not_placed':'optional_catalog_or_room_missing',requirementId:req.id,roomId:req.roomId,seats:req.constraints?.diningSeats});continue;}
   for(let j=0;j<req.quantity;j++)tasks.push({req,room,matches,j});
  }
  if(missing.length)return [{id:'apartment-missing',items:fixed,unresolved:missing}];
  const kitchenGroups=new Map();for(const t of tasks.filter(t=>kitchenRole(t.req))){if(!kitchenGroups.has(t.room.id))kitchenGroups.set(t.room.id,[]);kitchenGroups.get(t.room.id).push(t);}
  const kitchenTasks=[...kitchenGroups.values()].filter(g=>g.length>1||g.some(t=>['wet','dish','cook'].includes(kitchenRole(t.req))));
  const grouped=new Set(kitchenTasks.flat());
  // Larger required objects first; optional objects cannot displace them.
  tasks.sort((a,b)=>Number(a.req.priority==='optional')-Number(b.req.priority==='optional')||Math.max(...b.matches.map(i=>i.w*i.d))-Math.max(...a.matches.map(i=>i.w*i.d)));
  const zoningWarnings=request.requirements.filter(r=>r.semanticType==='bed'&&r.constraints?.sharedKitchenSleeping===true).map(r=>({code:'shared_kitchen_sleeping_review',roomId:r.roomId,requirementId:r.id}));
  let beam=[{items:[...fixed],score:0,warnings:[...optionalMissing,...zoningWarnings]}];
  for(const group of kitchenTasks){const room=group[0].room,next=[],required=group.filter(t=>t.req.priority!=='optional'),optional=group.filter(t=>t.req.priority==='optional');
    for(const state of beam){const occupied=state.items.filter(i=>same(i,room.id)),reserved=zones.filter(z=>same(z,room.id)),anchors=(scene.serviceAnchors||[]).filter(a=>same(a,room.id));
      const all=generateKitchenLayouts(room,group,occupied,reserved,anchors,{step,allowCustom:request.options.allowCustomFurniture,cornerCatalog:catalog.filter(i=>i.roomId==null||same(i,room.id))});
      const rows=all.length?all:required.length&&optional.length?generateKitchenLayouts(room,required,occupied,reserved,anchors,{step,allowCustom:request.options.allowCustomFurniture,cornerCatalog:catalog.filter(i=>i.roomId==null||same(i,room.id))}):[];
      for(const row of rows){const blocked=electricalObstructions(row.items,electrical);const skipped=group.filter(t=>!row.items.some(i=>i.id===`local-${t.req.id}-${t.j+1}`));next.push({items:[...state.items,...row.items],score:state.score+row.score+skipped.length*25+electricalPenalty(blocked),warnings:[...state.warnings,...row.warnings,...blocked,...skipped.map(t=>({code:'optional_not_placed',requirementId:t.req.id}))]});}
      if(!required.length)next.push({...state,score:state.score+25,warnings:[...state.warnings,...optional.map(t=>({code:'optional_not_placed',requirementId:t.req.id}))]});
    }
    if(!next.length)return [{id:'apartment-kitchen-infeasible',items:beam[0].items,unresolved:required.map(t=>({code:'no_connected_kitchen_run',roomId:room.id,requirementId:t.req.id}))}];
    beam=next.sort((a,b)=>a.score-b.score).slice(0,beamWidth);
  }
  for(const task of tasks.filter(t=>!grouped.has(t))){const {req,room,matches,j}=task,next=[];for(const state of beam){const occupied=state.items.filter(i=>same(i,room.id)),reserved=zones.filter(z=>same(z,room.id));
    for(const src of diverseInventory(matches,req,room)){const item={...src,id:`local-${req.id}-${j+1}`,catalogId:src.planningTemplate?null:src.id,...(src.planningTemplate?{planningTemplateId:src.id}:{}),roomId:room.id,semanticType:req.semanticType,requirementId:req.id,generatedBy:'local-planner'};if((Number(item.mount)||0)+item.h>room.ceiling&&room.ceiling>0)continue;
      if(req.constraints?.diningSeats){
        const chairs=diverseInventory(candidateInventory(catalog,{semanticType:'chair'},room),{semanticType:'chair'},room,2);
        for(const chair of chairs){for(const {items,score} of generateDiningGroups(room,item,chair,req.constraints.diningSeats,occupied,reserved,{step:Math.max(200,step),clearWidth:roomRouteWidth(room,routeWidth,bathroomRouteWidth),clearances:occupied.map(front).filter(Boolean)})){const blocked=electricalObstructions(items,electrical);next.push({items:[...state.items,...items],score:state.score+score+inventoryPenalty(src,req,room)+electricalPenalty(blocked),warnings:[...state.warnings,...blocked]});}}
        continue;
      }
      for(const {pose,score} of candidatePoses(room,item,occupied,reserved,step,req,request.options.allowCustomFurniture,roomRouteWidth(room,routeWidth,bathroomRouteWidth))){const viewing=req.constraints?.viewingTV===true
        ?viewingPoseAlternatives(room,pose,diverseInventory(candidateInventory(catalog,{semanticType:'tv'},room),{semanticType:'tv'},room,3),occupied,reserved,{clearances:occupied.map(front).filter(Boolean)})
        :[{items:[pose],score:0,warnings:[]}];
        for(const group of viewing){const blocked=electricalObstructions(group.items,electrical);next.push({items:[...state.items,...group.items],score:state.score+score+group.score+inventoryPenalty(src,req,room)+electricalPenalty(blocked),warnings:[...state.warnings,...group.warnings,...blocked]});}}}
    if(req.priority==='optional')next.push({...state,score:state.score+25,warnings:[...state.warnings,{code:req.constraints?.diningSeats?'dining_group_not_placed':'optional_not_placed',requirementId:req.id,roomId:room.id,seats:req.constraints?.diningSeats}]});
   }
   // Later furniture (including dining groups) may invalidate a view.
   for(let q=next.length-1;q>=0;q--)if(!validateViewingGroups({rooms:[room],openings:zones.filter(z=>same(z,room.id))},next[q].items.filter(i=>same(i,room.id))).valid)next.splice(q,1);
   if(!next.length)return [{id:'apartment-infeasible',items:beam[0].items,unresolved:[{code:'no_geometry_or_approach_fit',requirementId:req.id,roomId:room.id}]}];
   // Keep distinct wall combinations ahead of variations on the same segment.
   next.sort((a,b)=>a.score-b.score);const groups=new Map();for(const n of next){const key=layoutKey(n);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
   beam=[];while(beam.length<beamWidth&&[...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length&&beam.length<beamWidth)beam.push(g.shift());
  }
  // First show different kitchen directions/walls rather than three minor
  // shifts of the same kitchen. Still screen every selected plan for access.
  const ordered=[],kitchens=new Map();for(const state of beam.sort((a,b)=>a.score-b.score)){const key=kitchenKey(state);if(!kitchens.has(key))kitchens.set(key,[]);kitchens.get(key).push(state);}
  while([...kitchens.values()].some(b=>b.length))for(const b of kitchens.values())if(b.length)ordered.push(b.shift());
  const accepted=[],rejected=[];for(const state of ordered){
    const access=checkApartmentAccess(scene,state.items,{width:routeWidth,bathroomWidth:bathroomRouteWidth});
    if(access.valid){const customWarnings=state.items.filter(i=>i.customFurniture).map(i=>({code:'custom_furniture_measurement_required',itemId:i.id,widthMm:i.w}));const templateWarnings=state.items.filter(i=>i.planningTemplate).map(i=>({code:'furniture_envelope_confirmation_required',itemId:i.id,widthMm:i.w,depthMm:i.d,mattressWidthMm:i.mattressWidthMm,mattressLengthMm:i.mattressLengthMm}));const requiresReview=templateWarnings.length>0||customWarnings.length>0||state.warnings.some(w=>w.code?.startsWith('kitchen_service')||['kitchen_corner_measurement_required','shared_kitchen_sleeping_review','electrical_point_obstructed','dining_group_not_placed','viewing_group_not_placed'].includes(w.code))||access.warnings.length>0;accepted.push({...state,access,warnings:[...state.warnings,...access.warnings,...customWarnings,...templateWarnings],requiresReview,acceptedForProject:!requiresReview,id:`apartment-local-${accepted.length+1}`,unresolved:[]});if(accepted.length>=request.options.maxVariants)break;}
    else rejected.push({...state,access,unresolved:access.issues});
  }
  return accepted.length?accepted:[{...rejected[0],id:'apartment-access-infeasible'}];
 };
}

// The rooms have independent local coordinates and independent furniture
// constraints. Search each room before combining alternatives so a large
// kitchen cannot consume the entire beam budget of a small bedroom.
// Apartment connectivity is still checked on the combined, original scene.
export function createApartmentGenerator(config={}){
 const search=createRoomSearch(config),width=config.routeWidth??700,bathroomWidth=config.bathroomRouteWidth??550;
 return async request=>{
  const scene=request.projectSnapshot,rooms=scene.rooms??[],fixed=scene.items??[];
  if(rooms.length<=1)return search(request);
  if(request.requirements.some(r=>!rooms.some(room=>same({roomId:r.roomId},room.id))))return search(request);
  const roomVariants=[],fixedIds=new Set(fixed.map(i=>String(i.id))),newItems=items=>items.filter(i=>!fixedIds.has(String(i.id)));
  for(const room of rooms){
   const requirements=request.requirements.filter(r=>same(r,room.id));
   if(!requirements.length)continue;
   const subscene={...scene,rooms:[room],items:fixed.filter(i=>same(i,room.id)),openings:(scene.openings??[]).filter(o=>same(o,room.id)),serviceAnchors:(scene.serviceAnchors??[]).filter(a=>same(a,room.id)),electricalPoints:(scene.electricalPoints??[]).filter(a=>same(a,room.id))};
   const candidates=await search({...request,projectSnapshot:subscene,requirements,options:{...request.options,maxVariants:Math.max(3,request.options.maxVariants)}});
   const valid=candidates.filter(c=>c.access?.valid&&!c.unresolved?.length);
   if(!valid.length){const failure=candidates[0];return [{id:'apartment-room-infeasible',items:[...fixed,...roomVariants.flatMap(r=>newItems(r.variants[0].items)),...newItems(failure?.items??[])],unresolved:failure?.unresolved?.length?failure.unresolved:[{code:'room_search_infeasible',roomId:room.id}]}];}
   roomVariants.push({roomId:room.id,variants:valid.sort((a,b)=>a.score-b.score)});
  }
  // Start with the best complete apartment and then vary individual rooms.
  // Avoid generating a huge Cartesian product or superficially different
  // layouts that only move the same furniture a few millimetres.
  const combinations=[],seen=new Set();
  const add=indices=>{const key=indices.join(',');if(seen.has(key))return;seen.add(key);combinations.push(indices);};
  const base=roomVariants.map(()=>0);add(base);
  for(let n=1;n<Math.max(1,...roomVariants.map(r=>r.variants.length));n++)for(let r=0;r<roomVariants.length;r++)if(roomVariants[r].variants[n])add(base.map((v,i)=>i===r?n:0));
  for(let n=1;n<Math.max(1,...roomVariants.map(r=>r.variants.length));n++)add(roomVariants.map(r=>Math.min(n,r.variants.length-1)));
  const all=combinations.map(indices=>{
   const parts=indices.map((n,r)=>roomVariants[r].variants[n]);
   const generated=parts.flatMap(p=>newItems(p.items));
   const items=[...fixed,...generated],access=checkApartmentAccess(scene,items,{width,bathroomWidth});
   const warnings=parts.flatMap(p=>p.warnings.filter(w=>!['room_portal_not_defined','apartment_entry_not_defined'].includes(w.code)));
   const requiresReview=warnings.some(w=>w.code?.startsWith('kitchen_service')||['custom_furniture_measurement_required','furniture_envelope_confirmation_required','kitchen_corner_measurement_required','shared_kitchen_sleeping_review','electrical_point_obstructed','dining_group_not_placed','viewing_group_not_placed'].includes(w.code))||access.warnings.length>0;
   return {items,access,warnings:[...warnings,...access.warnings],score:parts.reduce((s,p)=>s+p.score,0),requiresReview,acceptedForProject:!requiresReview&&access.valid,unresolved:access.issues};
  });
  const accepted=all.filter(v=>v.access.valid),ordered=[],groups=new Map();
  for(const state of accepted.sort((a,b)=>a.score-b.score)){const key=kitchenKey(state);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(state);}
  while(ordered.length<request.options.maxVariants&&[...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length&&ordered.length<request.options.maxVariants)ordered.push(g.shift());
  return ordered.length?ordered.map((state,i)=>({...state,id:`apartment-local-${i+1}`})):[{...all[0],id:'apartment-access-infeasible'}];
 };
}
