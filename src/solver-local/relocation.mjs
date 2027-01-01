/* Explicit rearrangement of standalone furniture and saved functional groups.
 * Only pose/anchor metadata and derived viewing metrics may change. */
import {projectToPlannerScene,plannerRequestFromProject} from './project-adapter.mjs';
import {inferManualGroups} from './manual-groups.mjs';
import {furnitureType} from './furniture-types.mjs';
import {validBox,boxInRoom,boxesOverlap,heightOverlap,wallsOf,wallBox,roomPolygon} from './geometry.mjs';
import {checkApartmentAccess,hasLocalApproaches,roomRouteWidth} from './access-routes.mjs';
import {diagnosePlannerBaseline,DEFAULT_ROUTE_WIDTH as WIDTH,DEFAULT_BATHROOM_ROUTE_WIDTH as BATH} from './baseline.mjs';
import {electricalObstructions,electricalPenalty} from './electrical-access.mjs';
import {validateCandidate} from './validator.mjs';
import {validateViewingGroups,generateViewingGroups,inspectViewingPair} from './viewing-group.mjs';
import {diningPullout} from './dining-group.mjs';
import {createPlannerResult} from './contracts.mjs';
const types=new Set(['bed1','bed2','sofa','wardrobe','desk','table','dtable','chair','nstand','hall','banq','shoes','dresser']);
const floorFree=new Set(['sofa','desk','table','dtable','chair','banq']);
const grouped=['kitchenGroup','kitchenRole','bedroomGroup','bedroomRole','viewingGroup','viewingRole','diningGroup','diningRole','hallwayRole','hallwayEntryId','viewingAnchorWall'];
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(i,r)=>String(i.roomId)===String(r);
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const norm=a=>((a%360)+360)%360;
const delta=(a,b)=>Math.min(norm(a-b),norm(b-a));
const changed=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)>=100||delta(angle(a),angle(b))>=15;
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const issueKey=i=>JSON.stringify([i.code,String(i.roomId),i.portalId??null,i.targetId??null,[...(i.targets??[])].sort()]);
const references=(value,id,skip)=>{if(skip.has(value))return false;if(typeof value==='string')return value===id;if(!value||typeof value!=='object')return false;return Object.entries(value).some(([k,v])=>k===id||references(v,id,skip));};
// Explicit saved relationships take precedence; unmarked manual groups are proposed only when unambiguous.
const families=[
 ['bedroom','bed','nightstand','Кровать и тумбы',['bed1','bed2'],'nstand'],
 ['dining','table','chair','Стол и стулья',['table','dtable'],'chair'],
 ['viewing','sofa','tv','Диван и ТВ',['sofa'],'tv']
];
export function relocationSelection(project,item,manualGroups){
 const f=families.find(([k])=>item?.[k+'Group']!=null||item?.[k+'Role']!=null);
 if(!f){
  const room=project.rooms.find(r=>(r.items??[]).includes(item));
  const group=room&&(manualGroups??inferManualGroups(project,room)).find(g=>g.members.includes(item));
  return group?{...group,label:families.find(([k])=>k===group.kind)[3]}:null;
 }
 const [kind,role,companion,label,anchorTypes,memberType]=f,key=kind+'Group',roleKey=kind+'Role',id=item[key];
 const room=project.rooms.find(r=>(r.items??[]).includes(item));
 if(id==null||!room)return null;
 const members=(room.items??[]).filter(i=>i[key]===id),anchor=members.find(i=>i.id===id&&i[roleKey]===role&&anchorTypes.includes(i.type));
 if(!anchor||!members.includes(item)||members.some(i=>i!==anchor&&(i[roleKey]!==companion||i.type!==memberType)))return null;
 const rest=members.filter(i=>i!==anchor);
 if(kind==='bedroom'&&(![1,2].includes(anchor.bedroomDesired)||!Array.isArray(anchor.bedroomSides)||anchor.bedroomSides.length!==rest.length||rest.length>anchor.bedroomDesired||new Set(anchor.bedroomSides).size!==rest.length||anchor.bedroomSides.some(side=>![-1,1].includes(side)||rest.filter(i=>i.bedroomSide===side).length!==1)))return null;
 if(kind==='dining'&&(!Number.isInteger(anchor.diningSeatCount)||anchor.diningSeatCount<1||rest.length!==anchor.diningSeatCount))return null;
 if(kind==='viewing'&&rest.length!==1)return null;
 return {kind,label:rest.length?label:'Кровать',anchor,members:[anchor,...rest]};
}
function movable(project,item,group){
 if(item?.groupExtension&&(!group||!group.members.some(i=>String(i.id)===String(item.groupExtensionAnchorId))))return 'Предмет связан с дополненной группой; требуется ручная перестановка';
 const tv=group?.kind==='viewing'&&(item.viewingRole==='tv'||group.inferred&&item.type==='tv');
 if(!types.has(item?.type)&&!tv)return 'Тип не поддерживается для свободной перестановки';
 if(!item.id||!validBox(item)||!Number.isFinite(item.h)||item.h<=0)return 'Не подтверждены габариты или координаты';
 if((!tv&&(item.free===false||Number(item.mount||0)!==0))||(tv&&!(Number(item.mount)>0))||item.wall!=null||item.wid!=null||(item.t!=null&&item.t!==item.type)||item.wallFix!=null||item.locked||item.lock||item.fixed||item.pinned||item.builtin||item.builtIn||item.customFurniture||item.rniche?.on)return 'Закреплённый, встроенный или заказной предмет';
 const allowed=group?[group.kind+'Group',group.kind+'Role',...(group.kind==='viewing'?['viewingAnchorWall']:[])]:[];
 if(grouped.some(k=>item[k]!=null&&!allowed.includes(k)))return 'Предмет входит в неподдерживаемую или неполную группу';
 const id=String(item.id);if(project.rooms.flatMap(r=>r.items??[]).filter(i=>String(i.id)===id).length!==1)return 'Неоднозначный идентификатор';
 const {plannerDraft,...content}=project;if(references(content,id,new Set(group?.members??[item])))return 'Есть связь с другим объектом или настройкой';
 return null;
}
export function relocationReason(project,item,manualGroups){
 const group=relocationSelection(project,item,manualGroups);
 if(!group)return movable(project,item,null);
 for(const member of group.members){const reason=movable(project,member,group);if(reason)return reason;}
 return null;
}
function prepare(project,ids){
 if(!Array.isArray(ids)||!ids.length||ids.length>8||new Set(ids.map(String)).size!==ids.length)throw new Error('relocation_selection_required');
 const full=projectToPlannerScene(project),wanted=new Set(ids.map(String)),selected=[],units=[],seen=new Set();
 const rawItems=project.rooms.flatMap(r=>r.items??[]),manualGroups=project.rooms.flatMap(r=>inferManualGroups(project,r));
 for(const id of ids){const raw=rawItems.find(i=>String(i.id)===String(id));if(!raw)throw new Error('relocation_item_not_found');if(relocationReason(project,raw,manualGroups))throw new Error('relocation_item_not_movable:'+id);
  const group=relocationSelection(project,raw,manualGroups),anchor=group?.anchor??raw;if(seen.has(String(anchor.id)))continue;seen.add(String(anchor.id));
  const memberIds=(group?.members??[raw]).map(i=>String(i.id));for(const memberId of memberIds)wanted.add(memberId);
  units.push({kind:group?.kind??'single',anchorId:String(anchor.id),memberIds,inferred:!!group?.inferred});
 }
 if(wanted.size>8)throw new Error('relocation_selection_required');
 for(const r of project.rooms)for(const raw of r.items??[])if(wanted.has(String(raw.id))){const reason=relocationReason(project,raw,manualGroups);if(reason)throw new Error('relocation_item_not_movable:'+raw.id);const item=full.items.find(i=>String(i.id)===String(raw.id)&&same(i,r.id));if(!item)throw new Error('relocation_item_not_movable:'+raw.id);selected.push({...item,semanticType:furnitureType(raw)??raw.type,plannerFixed:false});}
 if(selected.length!==wanted.size)throw new Error('relocation_item_not_found');
 // Use virtual tags only for checks which need them. Manual bedside geometry
 // is a rigid set, not forced into the generated 30 mm gap template.
 for(const u of units.filter(u=>u.inferred&&u.kind!=='bedroom')){
  const anchor=selected.find(i=>String(i.id)===u.anchorId);
  for(const i of selected.filter(i=>u.memberIds.includes(String(i.id)))){
   i[u.kind+'Group']=anchor.id;
   i[u.kind+'Role']=i===anchor?(u.kind==='viewing'?'sofa':'table'):(u.kind==='viewing'?'tv':'chair');
   if(i===anchor&&u.kind==='dining')i.diningSeatCount=u.memberIds.length-1;
  }
 }

 const roomIds=[...new Set(selected.map(i=>i.roomId))],scope=new Set(roomIds),scene={...full,partialScope:true};
 for(const key of ['rooms','items','openings','electricalPoints','serviceAnchors'])scene[key]=(full[key]??[]).filter(i=>key==='rooms'?scope.has(String(i.id)):scope.has(String(i.roomId)));
 // Keep every unselected solid as an obstacle. A recognised furnishing with
 // missing geometry is not silently removed from the scene.
 const invalid=project.rooms.filter(r=>scope.has(String(r.id))).flatMap(r=>(r.items??[]).filter(i=>furnitureType(i)&&!full.items.some(f=>same(f,r.id)&&String(f.id)===String(i.id))).map(i=>({code:'existing_furniture_geometry_unconfirmed',origin:'existing_project',roomId:String(r.id),targetId:i.id,targetName:i.label||i.type})));
 const fixed=scene.items.filter(i=>!wanted.has(String(i.id)));return {full,scene,fixed,selected,units,roomIds,wanted,invalid,baseline:diagnosePlannerBaseline(full)};
}
function workingSpace(i){if(i.diningRole==='chair')return diningPullout(i);const type=furnitureType(i)??i.type,depth=Number(i.frontClearance??({wardrobe:600,desk:600,'shoe-cabinet':600,bench:600,'base-cabinet':1000,refrigerator:800,dishwasher:900,'washing-machine':550,toilet:550,sink:550,'kitchen-sink':600}[type]??0));if(!(depth>0))return null;const a=angle(i)*Math.PI/180,z=(i.d+depth)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:depth,mount:0,h:1800};}
function fit(room,pose,occupied,zones,width){
 if(!validBox(pose)||!boxInRoom(pose,room)||room.ceiling>0&&(Number(pose.mount)||0)+pose.h>room.ceiling||occupied.some(o=>overlap(pose,o))||zones.some(z=>boxesOverlap(pose,z)))return false;
 const own=workingSpace(pose);if(own&&(!boxInRoom(own,room)||occupied.some(o=>overlap(own,o))))return false;
 if(occupied.some(o=>{const s=workingSpace(o);return s&&validBox(s)&&overlap(pose,s);}))return false;
 return hasLocalApproaches(room,[...occupied,pose],zones,width);
}
function positions(room,item,occupied,zones,points,expand){
 const width=roomRouteWidth(room,WIDTH,BATH),out=[],seen=new Set(),walls=wallsOf(room),poly=roomPolygon(room),add=(x,y,ang,wallIndex)=>{
  const pose={...item,x,y,ang:norm(ang),rot:norm(ang),rotation:norm(ang),wallIndex},key=[Math.round(x),Math.round(y),Math.round(norm(ang)*10)].join(':');if(seen.has(key)||!changed(pose,item))return;seen.add(key);
  if(!fit(room,pose,occupied,zones,width))return;
  const blocked=electricalObstructions([pose],points),score=electricalPenalty(blocked)+Math.hypot(x-item.x,y-item.y)/1000+delta(ang,angle(item))/360+(wallIndex==null?1:0);
  for(const group of expand?expand(pose):[{poses:[pose],score:0}])out.push({pose,poses:group.poses,score:score+group.score,blocked,zone:wallIndex??'free-'+Math.floor(norm(ang)/90)});
 };
 for(const w of walls){if(w.open||w.len<item.w)continue;const max=w.len-item.w,starts=new Set([0,max,max/2,Math.max(0,Math.min(max,(item.x-w.a[0])*w.u[0]+(item.y-w.a[1])*w.u[1]-item.w/2))]);for(let t=0;t<=max;t+=200)starts.add(t);for(const t of starts){const p=wallBox(w,t,item.w,item.d,3);add(p.x,p.y,p.ang,w.i);}}
 if(floorFree.has(item.type)){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),x1=Math.max(...xs),y1=Math.max(...ys),step=Math.max(350,Math.ceil(Math.max(x1-x0,y1-y0)/12));
  const angles=[...new Set([angle(item),...walls.flatMap(w=>[w.ang,w.ang+90])].map(a=>Math.round(norm(a)*10)/10))].slice(0,8);
  for(const a of angles){add(item.x,item.y,a);for(let y=y0+step/2;y<y1;y+=step)for(let x=x0+step/2;x<x1;x+=step)add(x,y,a);}
 }
 // Interleave distinct walls/orientations instead of returning near-identical shifts.
 const groups=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){if(!groups.has(p.zone))groups.set(p.zone,[]);groups.get(p.zone).push(p);}const chosen=[];while(chosen.length<24&&[...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length&&chosen.length<24)chosen.push(g.shift());return chosen;
}
function anchored(room,i){if(i.wallIndex==null)return true;const w=wallsOf(room).find(w=>w.i===i.wallIndex&&!w.open);if(!w)return false;const dx=i.x-w.a[0],dy=i.y-w.a[1],t=dx*w.u[0]+dy*w.u[1],z=dx*w.n[0]+dy*w.n[1];return Math.abs(z-i.d/2-3)<1&&t>=i.w/2-1&&t<=w.len-i.w/2+1&&delta(angle(i),w.ang)<.1;}
function rigidPose(old,anchor,pose,kind){
 const a=(angle(pose)-angle(anchor))*Math.PI/180,dx=old.x-anchor.x,dy=old.y-anchor.y,ang=norm(angle(old)+angle(pose)-angle(anchor));
 return {...old,x:pose.x+dx*Math.cos(a)-dy*Math.sin(a),y:pose.y+dx*Math.sin(a)+dy*Math.cos(a),ang,rot:ang,rotation:ang,wallIndex:kind==='bedroom'?pose.wallIndex:undefined};
}
function expandGroup(room,unit,anchor,pose,members,occupied,zones,points){
 const width=roomRouteWidth(room,WIDTH,BATH);
 const check=poses=>poses.every(i=>fit(room,i,[...occupied,...poses.filter(o=>o!==i)],zones,width))&&validateCandidate({items:[...occupied,...poses]},{rooms:[room],openings:zones}).valid;
 if(unit.kind==='viewing'){
  const tv=members.find(i=>i.id!==anchor.id);
  return generateViewingGroups(room,pose,[tv],occupied,zones).flatMap(g=>{
   const t=g.items[1],screen={...tv,x:t.x,y:t.y,ang:t.ang,rot:t.ang,rotation:t.ang,wallIndex:t.wallIndex,viewingDistanceMm:t.viewingDistanceMm,viewingAngleDeg:t.viewingAngleDeg};
   const sofa={...pose,viewingAnchorWall:pose.wallIndex==null?t.wallIndex:undefined},poses=[sofa,screen];
   return check(poses)?[{poses,score:g.score+Math.hypot(screen.x-tv.x,screen.y-tv.y)/1000+electricalPenalty(electricalObstructions([screen],points))}]:[];
  });
 }
 const poses=[pose,...members.filter(i=>i.id!==anchor.id).map(i=>rigidPose(i,anchor,pose,unit.inferred?'manual':unit.kind))];
 return check(poses)?[{poses,score:electricalPenalty(electricalObstructions(poses.slice(1),points))}]:[];
}
function verify(p,poses){
 const issues=[];if(poses.length!==p.selected.length||new Set(poses.map(i=>String(i.id))).size!==poses.length)return {valid:false,issues:[{code:'relocation_item_count'}]};
 for(const i of poses){const old=p.selected.find(o=>String(o.id)===String(i.id));if(!old||!same(i,old.roomId)||!Number.isFinite(i.ang)||(p.units.some(u=>u.anchorId===String(i.id))&&!changed(i,old))||!['w','d','h','mount','type'].every(k=>i[k]===old[k]))issues.push({code:'relocation_item_changed',itemId:i.id});}
 for(const unit of p.units.filter(u=>u.kind!=='single')){
  const old=p.selected.find(i=>String(i.id)===unit.anchorId),anchor=poses.find(i=>String(i.id)===unit.anchorId);
  if(!old||!anchor)continue;
  for(const id of unit.memberIds.filter(id=>id!==unit.anchorId)){
   const a=p.selected.find(i=>String(i.id)===id),b=poses.find(i=>String(i.id)===id);if(!a||!b)continue;
   if(unit.kind!=='viewing'){const expected=rigidPose(a,old,anchor,unit.inferred?'manual':unit.kind);if(Math.hypot(b.x-expected.x,b.y-expected.y)>1e-4||delta(angle(b),angle(expected))>1e-4)issues.push({code:'relocation_group_alignment',itemId:b.id});}
  }
 }
 const items=[...p.fixed,...poses],validation=validateCandidate({items},p.scene),access=checkApartmentAccess(p.scene,items,{width:WIDTH,bathroomWidth:BATH});
 issues.push(...validation.issues,...access.issues);
 for(const i of poses){const room=p.scene.rooms.find(r=>same(i,r.id));if(!room||!anchored(room,i)||!fit(room,i,items.filter(o=>o!==i&&same(o,i.roomId)),p.scene.openings.filter(o=>same(o,i.roomId)),roomRouteWidth(room,WIDTH,BATH)))issues.push({code:'relocation_clearance',roomId:i.roomId,itemId:i.id});}
 const all=[...p.full.items.filter(i=>!p.wanted.has(String(i.id))),...poses],apartmentAccess=checkApartmentAccess(p.full,all,{width:WIDTH,bathroomWidth:BATH}),prior=new Set(p.baseline.issues.map(issueKey));issues.push(...apartmentAccess.issues.filter(i=>!prior.has(issueKey(i))));
 // Fixed sofa/TV groups can be obstructed by a newly moved item.
 const view=x=>validateViewingGroups(p.full,x.map(i=>i.viewingRole?{...i,plannerFixed:false}:i)).issues;const previous=new Set(view(p.full.items).map(i=>JSON.stringify(i)));issues.push(...view(all).filter(i=>!previous.has(JSON.stringify(i))));
 return {valid:issues.length===0,issues,validation,access,apartmentAccess,items};
}
export function calculateRelocation(project,ids,{maxVariants=3}={}){
 const p=prepare(project,ids),request={...plannerRequestFromProject(project,{scenario:'relocation',options:{maxVariants}}),projectSnapshot:p.scene},scope={mode:'relocate',roomIds:p.roomIds,itemIds:[...p.wanted],kept:[],baselineApartment:p.baseline};
 const fail=issues=>({...createPlannerResult({request,unresolved:issues}),scope});if(p.invalid.length)return fail(p.invalid);
 let beam=[{poses:[],score:0}];
 for(const unit of [...p.units].sort((a,b)=>{const area=u=>p.selected.filter(i=>u.memberIds.includes(String(i.id))).reduce((n,i)=>n+i.w*i.d,0);return area(b)-area(a);})){
  const item=p.selected.find(i=>String(i.id)===unit.anchorId),members=p.selected.filter(i=>unit.memberIds.includes(String(i.id)));
  const room=p.scene.rooms.find(r=>same(item,r.id)),zones=p.scene.openings.filter(o=>same(o,item.roomId)),points=p.scene.electricalPoints.filter(o=>same(o,item.roomId)),next=[];
  for(const s of beam){const occupied=[...p.fixed,...s.poses].filter(i=>same(i,item.roomId));for(const c of positions(room,item,occupied,zones,points,unit.kind==='single'?null:pose=>expandGroup(room,unit,item,pose,members,occupied,zones,points)))next.push({poses:[...s.poses,...c.poses],score:s.score+c.score});}
  if(!next.length)return fail([{code:'relocation_no_fit',roomId:item.roomId,itemId:item.id}]);
  next.sort((a,b)=>a.score-b.score);const groups=new Map();for(const s of next){const k=s.poses.map(i=>i.wallIndex??'free-'+Math.floor(norm(angle(i))/90)).join(':');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s);}beam=[];while(beam.length<24&&[...groups.values()].some(g=>g.length))for(const g of groups.values())if(g.length&&beam.length<24)beam.push(g.shift());
 }
 const variants=[],rejected=[],signatures=new Set();for(const s of beam){const v=verify(p,s.poses);if(!v.valid){rejected.push(...v.issues);continue;}const key=s.poses.map(i=>[i.id,Math.round(i.x/100),Math.round(i.y/100),Math.round(angle(i)/5)]).join('|');if(signatures.has(key))continue;signatures.add(key);
  const warnings=[...p.units.filter(u=>u.inferred).map(u=>({code:'manual_group_review',itemId:u.anchorId,groupKind:u.kind})),{code:'relocation_review'},{code:'partial_scope_review'},...electricalObstructions(s.poses,p.scene.electricalPoints),...v.apartmentAccess.warnings,...p.baseline.issues.filter(i=>v.apartmentAccess.issues.some(j=>issueKey(i)===issueKey(j))).map(w=>({...w,code:'existing_project_issue_outside_scope',originalCode:w.code,roomName:p.full.rooms.find(r=>same(w,r.id))?.name}))];
  variants.push({...v,id:'relocation-'+(variants.length+1),source:'local',warnings,requiresReview:true,acceptedForProject:false,unresolved:[],score:s.score});if(variants.length>=Math.max(1,Math.min(3,maxVariants)))break;
 }
 return {...createPlannerResult({request,status:variants.length?'ready':'infeasible',variants,unresolved:variants.length?[]:rejected,warnings:variants.flatMap(v=>v.warnings)}),scope};
}
export function applyRelocationVariant(project,scope,variant){
 const p=prepare(project,scope.itemIds),moved=variant.items.filter(i=>!i.plannerFixed);
 // Rebuild poses from original saved properties, not untrusted preview metadata.
 const poses=moved.map(i=>{const old=p.selected.find(o=>String(o.id)===String(i.id));if(!old||!same(i,old.roomId)||!Number.isFinite(i.ang)||!['w','d','h','mount','type'].every(k=>i[k]===old[k]))throw new Error('relocation_item_changed');return {...old,x:i.x,y:i.y,ang:i.ang,rot:i.ang,rotation:i.ang,wallIndex:i.wallIndex};});
 if(!verify(p,poses).valid)throw new Error('planner_draft_not_valid');
 for(const unit of p.units.filter(u=>u.kind==='viewing')){
  const sofa=poses.find(i=>String(i.id)===unit.anchorId),tv=poses.find(i=>unit.memberIds.includes(String(i.id))&&i.viewingRole==='tv'),room=p.scene.rooms.find(r=>same(sofa,r.id));
  const metrics=inspectViewingPair(room,sofa,tv,[...p.fixed,...poses],p.scene.openings);
  tv.viewingDistanceMm=Math.round(metrics.distanceMm);tv.viewingAngleDeg=Math.round(metrics.seatAngleDeg);sofa.viewingAnchorWall=sofa.wallIndex==null?tv.wallIndex:undefined;
 }
 const next=clone(project);for(const r of next.rooms)for(const raw of r.items??[]){const i=poses.find(o=>same(o,r.id)&&String(o.id)===String(raw.id));if(!i)continue;raw.x=i.x;raw.y=i.y;raw.ang=i.ang;if('rot' in raw)raw.rot=i.ang;if('rotation' in raw)raw.rotation=i.ang;if('wallIndex' in raw||raw.viewingRole){if(i.wallIndex==null)delete raw.wallIndex;else raw.wallIndex=i.wallIndex;}
 if(raw.viewingRole==='tv'){raw.viewingDistanceMm=i.viewingDistanceMm;raw.viewingAngleDeg=i.viewingAngleDeg;}
 if(raw.viewingRole==='sofa'){if(i.viewingAnchorWall==null)delete raw.viewingAnchorWall;else raw.viewingAnchorWall=i.viewingAnchorWall;}}
 return next;
}
