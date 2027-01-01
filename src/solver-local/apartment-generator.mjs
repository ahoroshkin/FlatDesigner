import {completeKitchenVariant} from './kitchen-completion.mjs';
import {generateGroupExtension,validateGroupExtensions,extensionPullout} from './group-extension.mjs';
import {DEFAULT_ROUTE_WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH} from './baseline.mjs';
import {hallwayPlacement,hallwayAnchor,integrateHallwayShoes} from './hallway-zone.mjs';
import {bedroomPoseAlternatives} from './bedroom-group.mjs';
import {viewingPoseAlternatives,validateViewingGroups,freestandingViewingSofas} from './viewing-group.mjs';
import {generateDiningGroups,diningPullout} from './dining-group.mjs';
import {electricalObstructions,electricalPenalty} from './electrical-access.mjs';
/* Local, bounded beam search over the actual wall segments of every room.
 * Catalog dimensions stay fixed. A later custom-fit policy can supply measured
 * alternatives explicitly; the search itself never silently resizes a SKU. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap,validBox,boxPolygon} from './geometry.mjs';
import {generateKitchenExtensions} from './kitchen-extension.mjs';
import {generateKitchenLayouts,kitchenRole} from './kitchen-row.mjs';
import {checkApartmentAccess,hasLocalApproaches,roomRouteWidth} from './access-routes.mjs';
import {fitCabinetSpans,wallInterval,freeWallSpans,fitAutomaticStorage,nicheStorageScore} from './custom-fit.mjs';
import {validateCandidate} from './validator.mjs';
import {candidateInventory,diverseInventory,inventoryPenalty} from './catalog-fit.mjs';
const same=(i,r)=>String(i.roomId)===String(r);
const type=i=>String(i.semanticType??i.type??'');
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const layoutKey=state=>state.items.filter(i=>!i.plannerFixed).map(i=>`${i.id}:${i.roomId}:${i.wallIndex??('free-'+i.viewingAnchorWall)}:${i.w}x${i.d}:${i.diningLayout??''}:${(i.groupExtension||i.sharedStudyRoom||i.bedroomStorage)?[Math.round(i.x/100),Math.round(i.y/100),Math.round(i.ang/5)].join(','):''}`).join('|');
const kitchenKey=state=>state.items.filter(i=>i.kitchenGroup).map(i=>`${i.roomId}:${i.wallIndex}:${i.kitchenRole}`).join('|');
// Compare visible placement rather than catalog IDs, generated IDs, or mm-level
// changes. Interchangeable units are matched geometrically, not by task order.
const accents=new Set(['chair','nightstand','hallway-mirror','coat-hook','bench']);
function visibleGroups(state,majorOnly){
 const groups=new Map();
 for(const i of state.items.filter(i=>!i.plannerFixed&&!i.kitchenCompletionRole&&(!majorOnly||!accents.has(type(i))))){
  const key=JSON.stringify([i.roomId,i.kitchenRole??type(i)]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);
 }
 return groups;
}
const angleDistance=(a,b)=>Math.abs(((Number(a.ang??a.rot??0)-Number(b.ang??b.rot??0)+540)%360)-180);
const differentCapacity=(a,b)=>['wardrobe','desk'].includes(type(a))&&(Math.abs(a.w-b.w)>=300||Math.abs(a.d-b.d)>=150);
const closePlacement=(a,b)=>!differentCapacity(a,b)&&Math.hypot(a.x-b.x,a.y-b.y)<450&&angleDistance(a,b)<45&&!(a.wallIndex!=null&&b.wallIndex!=null&&a.wallIndex!==b.wallIndex);
export function equivalentLayout(a,b){
 let ga=visibleGroups(a,true),gb=visibleGroups(b,true);
 if(!ga.size&&!gb.size){ga=visibleGroups(a,false);gb=visibleGroups(b,false);}
 if(ga.size!==gb.size)return false;
 for(const [key,aa] of ga){
  const bb=gb.get(key);if(!bb||aa.length!==bb.length)return false;
  const match=Array(bb.length).fill(-1);
  function assign(i,seen){for(let j=0;j<bb.length;j++)if(!seen.has(j)&&closePlacement(aa[i],bb[j])){seen.add(j);if(match[j]<0||assign(match[j],seen)){match[j]=i;return true;}}return false;}
  if(aa.some((_,i)=>!assign(i,new Set())))return false;
 }
 return true;
}
export function distinctLayouts(candidates,limit){
 const out=[];for(const c of candidates){if(out.some(v=>equivalentLayout(v,c)))continue;out.push(c);if(out.length>=limit)break;}return out;
}
const frontDepth=i=>Number(i.frontClearance??({wardrobe:600,dresser:600,'base-cabinet':1000,refrigerator:800,oven:800,dishwasher:900,'washing-machine':550,dryer:550,'laundry-column':550,sauna:700,toilet:550,sink:550,'shoe-cabinet':600,'hallway-mirror':700,'coat-hook':600,bench:600}[type(i)]??0));
function front(i){if(i.groupExtension==='dining')return extensionPullout(i);if(i.diningRole==='chair')return diningPullout(i);const depth=frontDepth(i);if(!(depth>0))return null;const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180,z=(i.d+depth)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:depth,...(['shoe-cabinet','hallway-mirror','coat-hook','bench'].includes(type(i))?{mount:0,h:1800}:{})};}
// Rank by real saved water/sewer points only. Distance is a schematic
// proximity score, not a plumbing route, slope or installation approval.
export function bathroomServiceAssessment(pose,anchors){
 const a=Number(pose.ang??0)*Math.PI/180,back={x:pose.x+Math.sin(a)*pose.d/2,y:pose.y-Math.cos(a)*pose.d/2};
 const byKind=kind=>anchors.filter(p=>(p.kind===kind||p.kind==='wet')&&Number.isFinite(p.x)&&Number.isFinite(p.y));
 const missing=[],distances={};for(const kind of ['water','sewer']){const candidates=byKind(kind);if(!candidates.length)missing.push(kind);else distances[kind]=Math.round(Math.min(...candidates.map(p=>Math.hypot(back.x-p.x,back.y-p.y))));}
 return {score:Object.values(distances).reduce((a,b)=>a+b,0)/1000,warning:{code:missing.length?'bathroom_service_unverified':'bathroom_service_route_unverified',roomId:pose.roomId,itemId:pose.id,semanticType:pose.semanticType,missing,distancesMm:distances}};
}
export function bedroomWorkplaceScore(room,desk,wardrobe){
 if(!wardrobe)return 0;
 const walls=wallsOf(room),a=walls.find(w=>w.i===desk.wallIndex),b=walls.find(w=>w.i===wardrobe.wallIndex);
 if(!a||!b||a.i===b.i)return 1;
 const perpendicular=Math.abs(a.u[0]*b.u[0]+a.u[1]*b.u[1])<.08,adjacent=Math.hypot(a.a[0]-b.b[0],a.a[1]-b.b[1])<20||Math.hypot(a.b[0]-b.a[0],a.b[1]-b.a[1])<20;
 if(!perpendicular||!adjacent)return 2;
 const interval=(i,v)=>boxPolygon(i).map(p=>p[0]*v[0]+p[1]*v[1]);
 const gap=v=>{const x=interval(desk,v),y=interval(wardrobe,v);return Math.max(0,Math.min(...x)-Math.max(...y),Math.min(...y)-Math.max(...x));};
 const distance=Math.hypot(gap(a.u),gap(b.u));
 return distance<=150?-25+distance/150:Math.min(5,distance/250);
}
function candidatePoses(room,item,occupied,zones,step,req,customEnabled,clearWidth,anchors=[]){
 const out=[];for(const wall of wallsOf(room)){
  const interval=wallInterval(wall,req);if(wall.open||!interval)continue;
  const [begin,end]=interval,max=end-item.w,starts=new Set([begin,max,(begin+max)/2]);
  for(let t=begin;t<=max;t+=step)starts.add(t);
  if(req.constraints?.bathroomService)for(const p of anchors.filter(p=>['water','sewer','wet'].includes(p.kind)&&Number.isFinite(p.x)&&Number.isFinite(p.y))){const start=(p.x-wall.a[0])*wall.u[0]+(p.y-wall.a[1])*wall.u[1]-item.w/2;if(start>=begin&&start<=max)starts.add(start);}
  if(req.constraints?.bedroomStorage)for(const d of [500,600,700]){starts.add(begin+d);starts.add(max-d);}
  const fitting=req.constraints?.fillSpan===true;
  // Exact obstacle-bounded positions can be missed by a 100 mm search grid.
  if(req.constraints?.hallway||req.constraints?.sharedStudyRoom||req.constraints?.bedroomWorkplace||req.constraints?.bedroomStorage)for(const [a,b] of freeWallSpans(wall,item,occupied,zones,interval))if(b-a>=item.w){starts.add(a);starts.add(b-item.w);starts.add((a+b-item.w)/2);}
  const candidates=fitting?fitCabinetSpans(room,wall,item,req,occupied,zones,customEnabled):max<begin?[]:[...starts].map(start=>({pose:{...item,...wallBox(wall,start,item.w,item.d,3),wallIndex:wall.i},score:Math.min(200,Math.min(start-begin,max-start))/100,wall:wall.i}));
  if(!fitting&&req.constraints?.autoFitStorage===true)candidates.push(...fitAutomaticStorage(room,wall,item,req,occupied,zones,customEnabled));
  for(const candidate of candidates){const {pose}=candidate;pose.rot=pose.rotation=pose.ang;
   if(req.constraints?.hallway){const zone=hallwayPlacement(room,pose,zones,req.constraints,occupied);if(!zone)continue;Object.assign(pose,zone.meta);candidate.score+=zone.score;if(pose.customFurniture)candidate.score-=Math.min(3,pose.w/600);if(pose.semanticType==='wardrobe')candidate.score+=nicheStorageScore(room,pose);}
   if(req.constraints?.bedroomStorage){
    pose.bedroomStorage=true;
    const t=(pose.x-wall.a[0])*wall.u[0]+(pose.y-wall.a[1])*wall.u[1];
    const g=Math.min(t-pose.w/2,wall.len-t-pose.w/2);
    // Keep room for the return of a desk at the cabinet end.
    if(g>=500&&g<=700)candidate.score-=8;candidate.score-=Math.min(8,Math.max(0,pose.w-700)/100);
   }
   if(req.constraints?.bedroomWorkplace&&pose.semanticType==='desk'){
    pose.workplaceClearanceMm=700;pose.frontClearance=700;
    candidate.score+=bedroomWorkplaceScore(room,pose,occupied.find(i=>i.semanticType==='wardrobe'&&same(i,room.id)))-Math.min(3,Math.max(0,pose.w-900)/150);
   }
   if(!boxInRoom(pose,room)||occupied.some(o=>overlap(pose,o))||zones.some(z=>boxesOverlap(pose,z)))continue;
   const access=front(pose);if(access&&(!boxInRoom(access,room)||occupied.some(o=>overlap(access,o))||(pose.workplaceClearanceMm&&zones.some(z=>z.kind==='portal'&&boxesOverlap(access,z)))))continue;
   if(occupied.some(o=>{const f=front(o);return f&&validBox(f)&&overlap(pose,f);}))continue;
   if(!hasLocalApproaches(room,[...occupied,pose],zones,clearWidth))continue;
   if(req.constraints?.bathroomService){const service=bathroomServiceAssessment(pose,anchors);candidate.score+=service.score;candidate.serviceWarning=service.warning;}
   out.push(candidate);
  }
 }
 // Round-robin walls so the beam does not exhaust itself on near-identical poses.
 const buckets=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){if(!buckets.has(p.wall))buckets.set(p.wall,[]);buckets.get(p.wall).push(p);}
 const diverse=[];while([...buckets.values()].some(b=>b.length)&&diverse.length<24)for(const b of buckets.values())if(b.length)diverse.push(b.shift());return diverse;
}
function createRoomSearch({catalog=[],beamWidth=32,step=100,routeWidth=DEFAULT_ROUTE_WIDTH,bathroomRouteWidth=DEFAULT_BATHROOM_ROUTE_WIDTH}={}){
 beamWidth=Math.max(3,Math.min(64,beamWidth));step=Math.max(50,step);
 return async request=>{
  const scene=request.projectSnapshot,rooms=new Map((scene.rooms||[]).map(r=>[String(r.id),r])),fixed=scene.items||[],zones=scene.openings||[],electrical=scene.electricalPoints||[];
  const tasks=[],missing=[],optionalMissing=[];
  const hallWarning=(req,room)=>req.constraints?.hallwayShared&&!hallwayAnchor(room,zones,true)?{code:'hallway_zone_unconfirmed',roomId:req.roomId,requirementId:req.id}:{code:'hallway_item_not_placed',roomId:req.roomId,requirementId:req.id,semanticType:req.semanticType};for(const req of request.requirements){const room=rooms.get(req.roomId);const matches=room?candidateInventory(catalog,req,room):[];
   if(!room||!matches.length){if(req.priority!=='optional')missing.push({code:'catalog_or_room_missing',requirementId:req.id});else if(req.constraints?.anchoredGroupExtension)optionalMissing.push({code:'group_extension_not_placed',roomId:req.roomId,requirementId:req.id,semanticType:req.semanticType,expected:req.quantity});else if(req.constraints?.hallway&&room)optionalMissing.push(hallWarning(req,room));else optionalMissing.push({code:req.constraints?.diningSeats?'dining_group_not_placed':'optional_catalog_or_room_missing',requirementId:req.id,roomId:req.roomId,seats:req.constraints?.diningSeats});continue;}
   for(let j=0;j<req.quantity;j++)tasks.push({req,room,matches,j});
  }
  if(missing.length)return [{id:'apartment-missing',items:fixed,unresolved:missing}];
  const kitchenGroups=new Map();for(const t of tasks.filter(t=>kitchenRole(t.req))){if(!kitchenGroups.has(t.room.id))kitchenGroups.set(t.room.id,[]);kitchenGroups.get(t.room.id).push(t);}
  const kitchenTasks=[...kitchenGroups.values()].filter(g=>g.length>1||g.some(t=>t.req.constraints?.anchoredKitchenExtension||['wet','dish','cook'].includes(kitchenRole(t.req))));
  const grouped=new Set(kitchenTasks.flat());
  // Larger required objects first; optional objects cannot displace them.
  const hallOrder=r=>r.constraints?.bedroomStorage?-2:r.constraints?.bedroomWorkplace?-1:r.constraints?.hallway?({wardrobe:1,'shoe-cabinet':2,'coat-hook':3,'hallway-mirror':4,bench:5}[r.semanticType]??6):0;
  const later=r=>Number(r.priority==='optional'&&!r.constraints?.bedroomWorkplace);
  tasks.sort((a,b)=>later(a.req)-later(b.req)||hallOrder(a.req)-hallOrder(b.req)||Math.max(...b.matches.map(i=>i.w*i.d))-Math.max(...a.matches.map(i=>i.w*i.d)));
  const zoningWarnings=request.requirements.filter(r=>r.semanticType==='bed'&&r.constraints?.sharedKitchenSleeping===true).map(r=>({code:'shared_kitchen_sleeping_review',roomId:r.roomId,requirementId:r.id}));for(const r of request.requirements.filter(r=>r.constraints?.sharedFamilyBedroom))zoningWarnings.push({code:'shared_family_bedroom_review',roomId:r.roomId,requirementId:r.id});
  let beam=[{items:[...fixed],score:0,warnings:[...optionalMissing,...zoningWarnings]}];
  for(const group of kitchenTasks){const room=group[0].room,next=[],required=group.filter(t=>t.req.priority!=='optional'),optional=group.filter(t=>t.req.priority==='optional');
    for(const state of beam){const occupied=state.items.filter(i=>same(i,room.id)),reserved=zones.filter(z=>same(z,room.id)),anchors=(scene.serviceAnchors||[]).filter(a=>same(a,room.id));
      const extension=group.some(t=>t.req.constraints?.anchoredKitchenExtension);
      const generate=tasks=>extension?generateKitchenExtensions(room,tasks,occupied,reserved,anchors):generateKitchenLayouts(room,tasks,occupied,reserved,anchors,{step,allowCustom:request.options.allowCustomFurniture,cornerCatalog:catalog.filter(i=>i.roomId==null||same(i,room.id))});
      const all=generate(group);
      let rows=all;
      if(!rows.length&&required.length&&optional.length){
       // Under a hard size cap, try retaining one optional module before
       // dropping all optional equipment. Required appliances are unchanged.
       if(group.some(t=>Number.isFinite(t.req.constraints?.maxKitchenLegMm))&&optional.length>1)for(const t of optional){const trial=generate([...required,t]);if(trial.length)rows.push(...trial);}
       if(!rows.length)rows=generate(required);
      }
      for(const row of rows){const blocked=electricalObstructions(row.items,electrical);const skipped=group.filter(t=>!row.items.some(i=>i.id===`local-${t.req.id}-${t.j+1}`));next.push({items:[...state.items,...row.items],score:state.score+row.score+skipped.length*25+electricalPenalty(blocked),warnings:[...state.warnings,...row.warnings,...blocked,...skipped.map(t=>({code:'optional_not_placed',requirementId:t.req.id,semanticType:t.req.semanticType,roomId:room.id}))]});}
      if(!required.length)next.push({...state,score:state.score+25,warnings:[...state.warnings,...optional.map(t=>({code:'optional_not_placed',requirementId:t.req.id}))]});
    }
    if(!next.length)return [{id:'apartment-kitchen-infeasible',items:beam[0].items,unresolved:required.map(t=>({code:group.some(t=>t.req.constraints?.anchoredKitchenExtension)?'kitchen_extension_no_fit':'no_connected_kitchen_run',roomId:room.id,requirementId:t.req.id}))}];
    beam=next.sort((a,b)=>a.score-b.score).slice(0,beamWidth);
  }
  for(const task of tasks.filter(t=>!grouped.has(t))){const {req,room,matches,j}=task,next=[];for(const state of beam){const occupied=state.items.filter(i=>same(i,room.id)),reserved=zones.filter(z=>same(z,room.id));
    for(const src of diverseInventory(matches,req,room)){const item={...src,id:`local-${req.id}-${j+1}`,catalogId:src.planningTemplate?null:src.id,...(src.planningTemplate?{planningTemplateId:src.id}:{}),roomId:room.id,semanticType:req.semanticType,requirementId:req.id,sharedStudyRoom:req.constraints?.sharedStudyRoom===true,generatedBy:'local-planner'};if((Number(item.mount)||0)+item.h>room.ceiling&&room.ceiling>0)continue;
      if(req.constraints?.anchoredGroupExtension){
        for(const {pose,score} of generateGroupExtension(room,req,item,occupied,reserved,occupied.map(front).filter(Boolean))){
          const blocked=electricalObstructions([pose],electrical);
          next.push({items:[...state.items,pose],score:state.score+score+inventoryPenalty(src,req,room)+electricalPenalty(blocked),warnings:[...state.warnings,{code:'group_extension_review',roomId:room.id,requirementId:req.id},...blocked]});
        }
        continue;
      }
      if(req.constraints?.diningSeats){
        const chairs=diverseInventory(candidateInventory(catalog,{semanticType:'chair'},room),{semanticType:'chair'},room,2);
        for(const chair of chairs){for(const {items,score} of generateDiningGroups(room,item,chair,req.constraints.diningSeats,occupied,reserved,{step:Math.max(200,step),clearWidth:roomRouteWidth(room,routeWidth,bathroomRouteWidth),clearances:occupied.map(front).filter(Boolean)})){const blocked=electricalObstructions(items,electrical);next.push({items:[...state.items,...items],score:state.score+score+inventoryPenalty(src,req,room)+electricalPenalty(blocked),warnings:[...state.warnings,...blocked]});}}
        continue;
      }
      const clearWidth=roomRouteWidth(room,routeWidth,bathroomRouteWidth),poses=candidatePoses(room,item,occupied,reserved,step,req,request.options.allowCustomFurniture,clearWidth,(scene.serviceAnchors??[]).filter(a=>same(a,room.id))),tvStock=req.constraints?.viewingTV===true?diverseInventory(candidateInventory(catalog,{semanticType:'tv'},room),{semanticType:'tv'},room,3):[],clearances=occupied.map(front).filter(Boolean);
      let foundView=false;
      const addPose=({pose,score,serviceWarning},onlyTV=false)=>{const viewing=req.constraints?.viewingTV===true
        ?viewingPoseAlternatives(room,pose,tvStock,occupied,reserved,{clearances})
        :req.constraints?.bedsideCount?bedroomPoseAlternatives(room,pose,diverseInventory(candidateInventory(catalog,{semanticType:'nightstand'},room),{semanticType:'nightstand'},room,2),req.constraints.bedsideCount,occupied,reserved,{clearances:occupied.map(front).filter(Boolean),clearWidth:roomRouteWidth(room,routeWidth,bathroomRouteWidth)}):[{items:[pose],score:0,warnings:[]}];
        for(const group of viewing){const paired=group.items.some(i=>i.viewingRole==='tv');if(onlyTV&&!paired)continue;if(paired)foundView=true;const blocked=electricalObstructions(group.items,electrical);next.push({items:[...state.items,...group.items],score:state.score+score+group.score+inventoryPenalty(src,req,room)+electricalPenalty(blocked),warnings:[...state.warnings,...group.warnings,...blocked,...(serviceWarning?[serviceWarning]:[])]});}};
      for(const pose of poses)addPose(pose);
      if(req.constraints?.viewingTV===true&&!foundView)for(const candidate of freestandingViewingSofas(room,item,tvStock,reserved)){
        const {pose}=candidate;if(occupied.some(o=>overlap(pose,o))||reserved.some(z=>boxesOverlap(pose,z))||clearances.some(f=>validBox(f)&&overlap(pose,f))||!hasLocalApproaches(room,[...occupied,pose],reserved,clearWidth))continue;
        addPose(candidate,true);
      }
    }
    if(req.priority==='optional'){
      const skip=req.constraints?.hallway?({wardrobe:60,'shoe-cabinet':40,'coat-hook':occupied.some(i=>(i.hallwayRole==='wardrobe'||['wardrobe','hall'].includes(type(i)))&&same(i,room.id))?4:45,'hallway-mirror':22,bench:14}[req.semanticType]??25):25;
      next.push({...state,score:state.score+skip,warnings:[...state.warnings,req.constraints?.hallway?hallWarning(req,room):{code:req.constraints?.anchoredGroupExtension?'group_extension_not_placed':req.constraints?.diningSeats?'dining_group_not_placed':'optional_not_placed',requirementId:req.id,roomId:room.id,seats:req.constraints?.diningSeats}]});
    }
   }
   // Later furniture (including dining groups) may invalidate a view.
   for(let q=next.length-1;q>=0;q--)if(!validateViewingGroups({rooms:[room],openings:zones.filter(z=>same(z,room.id))},next[q].items.filter(i=>same(i,room.id))).valid)next.splice(q,1);
   if(request.requirements.some(r=>r.constraints?.anchoredGroupExtension))for(let q=next.length-1;q>=0;q--)if(!validateGroupExtensions(scene,request.requirements,next[q].items.filter(i=>!i.plannerFixed)))next.splice(q,1);
   if(!next.length)return [{id:'apartment-infeasible',items:beam[0].items,unresolved:[{code:'no_geometry_or_approach_fit',requirementId:req.id,roomId:room.id}]}];
   // Keep distinct wall combinations ahead of variations on the same segment.
   next.sort((a,b)=>a.score-b.score);const groups=new Map();for(const n of next){const key=layoutKey(n);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
   beam=[];
   // Reserve some lower-count bedside alternatives until required wardrobes
   // and other furniture are tested. Otherwise a wide early bed beam can
   // discard every usable small-room fallback before the wardrobe is placed.
   const bedroomTiers=new Map();for(const n of next){const key=n.items.filter(i=>i.bedroomRole==='bed').map(i=>i.id+':'+i.bedroomSides.length).join('|');if(key&&!bedroomTiers.has(key))bedroomTiers.set(key,[]);if(key)bedroomTiers.get(key).push(n);}
   if(bedroomTiers.size>1){const quota=Math.max(1,Math.floor(beamWidth/Math.max(4,bedroomTiers.size*2)));for(let k=0;k<quota;k++)for(const tier of bedroomTiers.values())if(tier[k]&&beam.length<beamWidth&&!beam.includes(tier[k]))beam.push(tier[k]);}
   while(beam.length<beamWidth&&[...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length&&beam.length<beamWidth){const n=g.shift();if(!beam.includes(n))beam.push(n);}
  }
  // First show different kitchen directions/walls rather than three minor
  // shifts of the same kitchen. Still screen every selected plan for access.
  const ordered=[],kitchens=new Map();for(const state of beam.sort((a,b)=>a.score-b.score)){const key=kitchenKey(state);if(!kitchens.has(key))kitchens.set(key,[]);kitchens.get(key).push(state);}
  while([...kitchens.values()].some(b=>b.length))for(const b of kitchens.values())if(b.length)ordered.push(b.shift());
  const accepted=[],rejected=[];for(const state of ordered){
    const access=checkApartmentAccess(scene,state.items,{width:routeWidth,bathroomWidth:bathroomRouteWidth});
    if(access.valid&&validateGroupExtensions(scene,request.requirements,state.items.filter(i=>!i.plannerFixed))){if(accepted.some(v=>equivalentLayout(v,state)))continue;const customWarnings=state.items.filter(i=>i.customFurniture).map(i=>({code:'custom_furniture_measurement_required',itemId:i.id,widthMm:i.w}));const templateWarnings=state.items.filter(i=>i.planningTemplate).map(i=>({code:'furniture_envelope_confirmation_required',itemId:i.id,widthMm:i.w,depthMm:i.d,mattressWidthMm:i.mattressWidthMm,mattressLengthMm:i.mattressLengthMm,...(i.integratedFridge?{code:'integrated_fridge_installation_review'}:i.type==='sauna'?{code:'sauna_installation_review'}:{})}));const requiresReview=templateWarnings.length>0||customWarnings.length>0||state.warnings.some(w=>(w.code?.startsWith('kitchen_service')||w.code?.startsWith('bathroom_service'))||['kitchen_extension_review','kitchen_corner_measurement_required','shared_kitchen_sleeping_review','shared_family_bedroom_review','electrical_point_obstructed','dining_group_not_placed','viewing_group_not_placed','bedroom_nightstands_missing','hallway_zone_unconfirmed','hallway_item_not_placed','optional_inventory_deferred','kitchen_completion_installation_review','kitchen_hood_not_placed','kitchen_upper_storage_partial','kitchen_oven_tower_not_placed'].includes(w.code))||access.warnings.length>0;accepted.push({...state,access,warnings:[...state.warnings,...access.warnings,...customWarnings,...templateWarnings],requiresReview,acceptedForProject:!requiresReview,id:`apartment-local-${accepted.length+1}`,unresolved:[]});if(accepted.length>=request.options.maxVariants)break;}
    else rejected.push({...state,access,unresolved:access.valid?[{code:'group_extension_no_fit'}]:access.issues});
  }
  return accepted.length?accepted:[{...rejected[0],id:'apartment-access-infeasible'}];
 };
}

// The rooms have independent local coordinates and independent furniture
// constraints. Search each room before combining alternatives so a large
// kitchen cannot consume the entire beam budget of a small bedroom.
// Apartment connectivity is still checked on the combined, original scene.
// Recover deferred entry storage on a valid plan without moving any already
// placed furniture. Full access and independent geometry are checked for every
// accepted insertion, not just endpoint reachability.
async function recoverHallway(request,variant,config){
 const scene=request.projectSnapshot,items=[...variant.items],warnings=[...variant.warnings];
 let recovered=0,score=variant.score,access=variant.access;
 const wanted=request.requirements.filter(r=>r.priority==='optional'&&r.constraints?.hallway);
 const order={wardrobe:0,'shoe-cabinet':1,'coat-hook':2,'hallway-mirror':3,bench:4};
 for(const req of wanted.sort((a,b)=>(order[a.semanticType]??5)-(order[b.semanticType]??5))){
  const room=scene.rooms.find(r=>same(req,r.id));if(!room)continue;
  const occupied=items.filter(i=>same(i,room.id)),zones=(scene.openings??[]).filter(z=>same(z,room.id));
  const missing=req.quantity-items.filter(i=>i.requirementId===req.id).length;if(missing!==1)continue;
  const width=roomRouteWidth(room,config.routeWidth??DEFAULT_ROUTE_WIDTH,config.bathroomRouteWidth??DEFAULT_BATHROOM_ROUTE_WIDTH);
  const candidates=[];
  for(const src of diverseInventory(candidateInventory(config.catalog??[],req,room),req,room)){
   let n=1;while(items.some(i=>i.id===`local-${req.id}-${n}`))n++;
   const item={...src,id:`local-${req.id}-${n}`,catalogId:src.planningTemplate?null:src.id,...(src.planningTemplate?{planningTemplateId:src.id}:{}),roomId:room.id,semanticType:req.semanticType,requirementId:req.id,sharedStudyRoom:req.constraints?.sharedStudyRoom===true,generatedBy:'local-planner'};
   if(room.ceiling>0&&(Number(item.mount)||0)+item.h>room.ceiling)continue;
   for(const c of candidatePoses(room,item,occupied,zones,Math.max(50,config.step??100),req,request.options.allowCustomFurniture,width)){
    const blocked=electricalObstructions([c.pose],scene.electricalPoints??[]);
    candidates.push({...c,blocked,score:c.score+inventoryPenalty(src,req,room)+electricalPenalty(blocked)});
   }
  }
  for(const c of candidates.sort((a,b)=>a.score-b.score).slice(0,20)){
   const trial=[...items,c.pose];const nextAccess=checkApartmentAccess(scene,trial,{width:config.routeWidth??DEFAULT_ROUTE_WIDTH,bathroomWidth:config.bathroomRouteWidth??DEFAULT_BATHROOM_ROUTE_WIDTH});
   if(!nextAccess.valid||!validateCandidate({items:trial},scene,{requirements:request.requirements}).valid)continue;
   items.push(c.pose);access=nextAccess;recovered++;score+=c.score-25;
   for(let j=warnings.length-1;j>=0;j--)if(warnings[j].requirementId===req.id&&['optional_inventory_deferred','hallway_item_not_placed','optional_not_placed'].includes(warnings[j].code))warnings.splice(j,1);
   warnings.push(...c.blocked);
   if(c.pose.customFurniture)warnings.push({code:'custom_furniture_measurement_required',itemId:c.pose.id,widthMm:c.pose.w});
   if(c.pose.planningTemplate)warnings.push({code:'furniture_envelope_confirmation_required',itemId:c.pose.id,widthMm:c.pose.w,depthMm:c.pose.d});
   break;
  }
 }
 return integrateHallwayShoes(request,recovered?{...variant,items,access,score,warnings,requiresReview:true,acceptedForProject:false}:variant);
}

export function createApartmentGenerator(config={}){
 const rawSearch=createRoomSearch(config),width=config.routeWidth??DEFAULT_ROUTE_WIDTH,bathroomWidth=config.bathroomRouteWidth??DEFAULT_BATHROOM_ROUTE_WIDTH;
 // A high-scoring optional group can monopolise the bounded beam and leave
 // no connected candidate. Retry without only optional requirements; never
 // relax clearances or omit required furniture. Explicitly surface omissions.
 const finish=async(request,variants)=>{
  const completed=await Promise.all(variants.map(async c=>completeKitchenVariant(request,await recoverHallway(request,c,config),config)));
  if(!request.options.completeKitchen||completed.some(c=>c.items.some(i=>i.kitchenCompletionRole==='tower'||i.kitchenRole==='tall'&&i.type==='kpenov')))return completed;
  const kitchen=request.requirements.find(r=>r.semanticType==='refrigerator');
  if(!kitchen||kitchen.constraints?.wallRangeMm||kitchen.constraints?.wallRangesMm||!(config.catalog??[]).some(i=>i.type==='kpenov'))return completed;
  const room=request.projectSnapshot.rooms.find(r=>same(kitchen,r.id));
  // Try a single additional search with the oven tower planned from the
  // outset. Preserve the earlier valid layout if the tower costs any
  // existing functional inventory (e.g. dining or hallway storage).
  if(!room||!wallsOf(room).some(w=>!w.open&&w.len>=3000))return completed;
  const tower={id:'planned-oven-tower-'+room.id,roomId:room.id,semanticType:'kitchen-oven-tall',quantity:1,priority:'required',sizePolicy:'catalog_fixed',constraints:{...kitchen.constraints}};
  const trialRequest={...request,requirements:[...request.requirements,tower]};
  const raw=await rawSearch(trialRequest);
  const successful=raw.filter(c=>c.access?.valid&&!c.unresolved?.length&&c.items.some(i=>i.requirementId===tower.id));
  const inventory=c=>{const counts=new Map();for(const i of c.items.filter(i=>!i.plannerFixed&&!i.kitchenCompletionRole&&i.requirementId!==tower.id))counts.set(i.semanticType,(counts.get(i.semanticType)??0)+1);return counts;};
  const reference=inventory(completed[0]);
  const alternatives=(await Promise.all(successful.map(async c=>completeKitchenVariant(trialRequest,await recoverHallway(trialRequest,c,config),config)))).filter(c=>[...reference].every(([type,count])=>(inventory(c).get(type)??0)>=count));
  // Add one genuine alternate, not three near-identical tower layouts.
  return alternatives.length&&completed.length>1?[completed[0],alternatives[0],...completed.slice(1,request.options.maxVariants-1)]:completed;
 };
 const search=async request=>{
  const first=await rawSearch(request);
  if(first.some(c=>c.access?.valid&&!c.unresolved?.length))return finish(request,first);
  const optional=request.requirements.filter(r=>r.priority==='optional');
  if(!optional.length)return first;
  const required=request.requirements.filter(r=>r.priority!=='optional');
  const keep=optional.filter(r=>r.constraints?.diningSeats||r.semanticType==='sofa');
  const retries=keep.length&&keep.length<optional.length?[[...required,...keep],required]:[required];
  for(const requirements of retries){
   const omitted=optional.filter(r=>!requirements.includes(r));
   const recovered=await rawSearch({...request,requirements});
   const valid=recovered.filter(c=>c.access?.valid&&!c.unresolved?.length);
   if(valid.length)return finish(request,valid.map(c=>({...c,requiresReview:true,acceptedForProject:false,score:c.score+omitted.reduce((n,r)=>n+30*r.quantity,0),warnings:[...c.warnings,...omitted.map(r=>({code:'optional_inventory_deferred',roomId:r.roomId,requirementId:r.id,semanticType:r.semanticType,quantity:r.quantity,seats:r.constraints?.diningSeats}))]})));
  }
  return first;
 };
 return async request=>{
  const scene=request.projectSnapshot,rooms=scene.rooms??[],fixed=scene.items??[];
  if(rooms.length<=1){const result=await search(request);return result.some(c=>c.access?.valid&&!c.unresolved?.length)?distinctLayouts(result,request.options.maxVariants):result;}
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
   const requiresReview=warnings.some(w=>(w.code?.startsWith('kitchen_service')||w.code?.startsWith('bathroom_service'))||['custom_furniture_measurement_required','furniture_envelope_confirmation_required','integrated_fridge_installation_review','sauna_installation_review','kitchen_extension_review','kitchen_corner_measurement_required','shared_kitchen_sleeping_review','shared_family_bedroom_review','electrical_point_obstructed','dining_group_not_placed','viewing_group_not_placed','bedroom_nightstands_missing','hallway_zone_unconfirmed','hallway_item_not_placed','optional_inventory_deferred','kitchen_completion_installation_review','kitchen_hood_not_placed','kitchen_upper_storage_partial','kitchen_oven_tower_not_placed'].includes(w.code))||access.warnings.length>0;
   return {items,access,warnings:[...warnings,...access.warnings],score:parts.reduce((s,p)=>s+p.score,0),requiresReview,acceptedForProject:!requiresReview&&access.valid,unresolved:access.issues};
  });
  const accepted=all.filter(v=>v.access.valid),ordered=[],groups=new Map();
  for(const state of accepted.sort((a,b)=>a.score-b.score)){const key=kitchenKey(state);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(state);}
  while([...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length)ordered.push(g.shift());
  ordered.splice(0,ordered.length,...distinctLayouts(ordered,request.options.maxVariants));
  return ordered.length?ordered.map((state,i)=>({...state,id:`apartment-local-${i+1}`})):[{...all[0],id:'apartment-access-infeasible'}];
 };
}
