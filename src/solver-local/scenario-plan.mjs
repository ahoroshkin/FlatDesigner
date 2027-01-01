/* Translate explicit household/room choices into local solver inventory.
 * Room assignments are intentional inputs, never inferred from generic names.
 * Presets are editable design defaults, not legal or ergonomic standards. */
import {plannerRequestFromProject} from './project-adapter.mjs';
import {wallsOf} from './geometry.mjs';
import {internalCorners,internalUCHains} from './kitchen-row.mjs';
export function validateKitchenSelection(room,c={}){
 const walls=wallsOf(room).filter(w=>!w.open),mode=c.kitchenLayout??(c.wallRangesMm?(c.wallRangesMm.length===3?'U':'L'):c.wallRangeMm?'straight':'auto'),single=c.wallRangeMm,multiple=c.wallRangesMm;
 if(c.maxKitchenLegMm!=null&&(!Number.isInteger(c.maxKitchenLegMm)||c.maxKitchenLegMm<1200||c.maxKitchenLegMm>20000))throw new Error('invalid_kitchen_length');
 if(!['auto','straight','L','U'].includes(mode))throw new Error('invalid_kitchen_layout');
 if(single&&multiple)throw new Error('invalid_kitchen_range');
 const ranges=multiple??(single?[single]:[]);
 if(!Array.isArray(ranges)||ranges.length>3||new Set(ranges.map(r=>r?.wallIndex)).size!==ranges.length||ranges.some(r=>{const w=walls.find(w=>w.i===r?.wallIndex);return !w||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<=r.start||r.end>w.len+1e-5;}))throw new Error('invalid_kitchen_range');
 if(ranges.length&&(mode==='auto'||mode==='straight'&&ranges.length!==1||mode==='L'&&ranges.length!==2||mode==='U'&&ranges.length!==3))throw new Error('invalid_kitchen_range');
 if(ranges.length===2){
  const pair=internalCorners(room).find(({a,b})=>ranges.some(r=>r.wallIndex===a.i)&&ranges.some(r=>r.wallIndex===b.i));
  if(!pair)throw new Error('invalid_kitchen_corner');
  const a=ranges.find(r=>r.wallIndex===pair.a.i),b=ranges.find(r=>r.wallIndex===pair.b.i);
  if(a.end<Math.floor(pair.a.len)||b.start!==0)throw new Error('kitchen_corner_ranges_must_touch');
 }
 if(ranges.length===3){
  const chain=internalUCHains(room).find(c=>c.walls.every(w=>ranges.some(r=>r.wallIndex===w.i)));
  if(!chain)throw new Error('invalid_kitchen_u');
  const [a,b,d]=chain.walls.map(w=>ranges.find(r=>r.wallIndex===w.i));
  if(a.end<Math.floor(chain.walls[0].len)||b.start!==0||b.end<Math.floor(chain.walls[1].len)||d.start!==0)throw new Error('kitchen_corner_ranges_must_touch');
 }
 if(ranges.length&&Array.isArray(c.allowedWallIndices)&&(c.allowedWallIndices.length!==ranges.length||ranges.some(r=>!c.allowedWallIndices.includes(r.wallIndex))))throw new Error('invalid_kitchen_range');
}
export function inferRoomRoles(rooms,scenario='rental',children=0){
 const out={},unassigned=[];
 for(const r of rooms){
  const n=String(r.name??'').toLowerCase(),roles=[];
  if(/сануз|туалет|ванная|душевая/.test(n)){out[r.id]=['bathroom'];continue;}
  if(/кухн/.test(n))roles.push('kitchen');
  if(/гостин|столов/.test(n))roles.push('living');
  if(/прихож|коридор/.test(n)&&!/общий|этаж|лифтов/.test(n))roles.push('hallway');
  if(/детск/.test(n)&&scenario==='family'&&children>0)roles.push('child-bedroom');
  if(/спальн/.test(n))roles.push(scenario==='two-students'?'student-bedroom':'adult-bedroom');
  if(/кабинет/.test(n))roles.push('study');
  if(roles.length)out[r.id]=roles;else if(/^комната(?:\s|$)|^спальн/.test(n))unassigned.push(r);
 }
 const bedroom=scenario==='two-students'?'student-bedroom':'adult-bedroom';
 if(!Object.values(out).some(r=>r.includes(bedroom))&&unassigned.length)out[unassigned.shift().id]=[bedroom];
 if(scenario==='family'&&children>0&&!Object.values(out).some(r=>r.includes('child-bedroom'))&&unassigned.length)out[unassigned.shift().id]=['child-bedroom'];
 return out;
}
const supported=new Set(['rental','two-students','family','owner-occupied']);
const allowed=new Set(['bathroom','kitchen','living','hallway','adult-bedroom','student-bedroom','child-bedroom','study']);
export function buildScenarioRequest(project,{scenario='rental',roomRoles={},kitchenConstraints={},wardrobeConstraints={},bathroomEquipment={},children=0,overrides={},options={},scopeMode='apartment'}={}){
 if(!supported.has(scenario))throw new Error('unknown_scenario');
 if(!Number.isInteger(children)||children<0||children>6)throw new Error('invalid_children_count');
 const rooms=project.rooms??[],ids=new Set(rooms.map(r=>String(r.id))),byRole=new Map(),requirements=[];
 for(const [id,roles] of Object.entries(roomRoles)){
   if(!ids.has(id)||!Array.isArray(roles)||!roles.length||roles.some(r=>!allowed.has(r)))throw new Error('invalid_room_role:'+id);
   if(roles.includes('bathroom')&&new Set(roles).size>1)throw new Error('bathroom_role_conflict');
   if(roles.includes('student-bedroom')&&scenario!=='two-students'||roles.includes('adult-bedroom')&&scenario==='two-students'||roles.includes('child-bedroom')&&(scenario!=='family'||children===0))throw new Error('invalid_scenario_role');
   for(const role of new Set(roles)){if(!byRole.has(role))byRole.set(role,[]);byRole.get(role).push(id);}
 }
 const get=role=>byRole.get(role)??[];
 if(!['apartment','selected'].includes(scopeMode))throw new Error('invalid_scope_mode');
 if(scopeMode==='selected'&&!Object.keys(roomRoles).length)throw new Error('selected_rooms_required');
 if(scopeMode==='apartment'){
 if(!get('bathroom').length||!get('kitchen').length)throw new Error('bathroom_and_kitchen_roles_required');
 if(scenario==='two-students'){
   if(!get('student-bedroom').length||get('student-bedroom').length>2)throw new Error('one_or_two_student_bedrooms_required');
 }else if(get('adult-bedroom').length!==1)throw new Error('one_adult_bedroom_required');
 if(scenario==='family'&&children>0&&(!get('child-bedroom').length||get('child-bedroom').length>children))throw new Error('child_bedroom_roles_required');
 }else{
 if(get('student-bedroom').length>2||get('adult-bedroom').length>1||(get('student-bedroom').length&&scenario!=='two-students')||(get('adult-bedroom').length&&scenario==='two-students'))throw new Error('invalid_selected_bedrooms');
 if(get('child-bedroom').length&&(scenario!=='family'||children<get('child-bedroom').length))throw new Error('child_bedroom_roles_required');
 }
 const add=(id,type,quantity=1,priority='required',constraints={},sizePolicy='catalog_fixed',suffix='')=>{
   const key='scenario-'+id+'-'+type+suffix;
   if(requirements.some(r=>r.id===key))throw new Error('duplicate_scenario_requirement:'+key);
   requirements.push({id:key,roomId:id,semanticType:type,quantity,priority,constraints,sizePolicy});
 };
 const cupboard=(id,quantity=1,priority='required',compact=false,bedroomStorage=false)=>{
   const explicit=wardrobeConstraints[id]??{},auto=options.allowCustomFurniture===true&&!explicit.fitWidth?{autoFitStorage:true,fitWidth:{minMm:700,maxMm:2400}}:{};
   const c={...(bedroomStorage?{bedroomStorage:true}:{}),...(compact?{allowCompactStudentWardrobe:true}:{}),...auto,...explicit};
   add(id,'wardrobe',quantity,priority,c,c.fitWidth?'custom_allowed':'catalog_fixed');
 };
 for(const id of get('bathroom')){
  const services={bathroomService:true},equipment=bathroomEquipment[id];
  if(equipment==null){add(id,'toilet',1,'required',services);add(id,'sink',1,'required',services);add(id,'bath',1,'required',services);add(id,'washing-machine',1,'optional',services);continue;}
  const choices={'toilet':services,'sink':services,'bath':services,'shower':services,'washing-machine':services,'dryer':{},'laundry-column':services,'sauna':{saunaReview:true}};
  if(!Array.isArray(equipment)||!equipment.length||equipment.some(t=>!Object.hasOwn(choices,t))||new Set(equipment).size!==equipment.length)throw new Error('invalid_bathroom_equipment');
  if(equipment.includes('laundry-column')&&(equipment.includes('washing-machine')||equipment.includes('dryer')))throw new Error('duplicate_laundry_equipment');
  for(const t of equipment)add(id,t,1,'required',choices[t]);
 }
 for(const id of get('kitchen')){
   const supplied=kitchenConstraints[id]??{},shared=get('living').includes(id)||get('hallway').includes(id),autoLimit=shared&&supplied.kitchenLengthMode==='auto'?(scenario==='rental'||scenario==='two-students'?2800:3400):undefined,c={...supplied,...(autoLimit!=null&&supplied.maxKitchenLegMm==null?{maxKitchenLegMm:autoLimit}:{}),...(supplied.kitchenLayout==null&&(supplied.wallRangeMm||supplied.wallRangesMm)?{kitchenLayout:supplied.wallRangesMm?(supplied.wallRangesMm.length===3?'U':'L'):'straight'}:{})},fit=options.allowCustomFurniture===true&&(c.fitWidth&&(c.wallRangeMm||c.wallRangesMm)||c.kitchenLayout==='U');
   validateKitchenSelection(rooms.find(r=>String(r.id)===id),c);
   // Only the prep units may be resized. Common span/utility restrictions
   // apply to every appliance, but never mark appliances as custom.
   const {fitWidth,fillSpan,kitchenLengthMode,...fixed}=c;
   for(const t of ['refrigerator','kitchen-sink','cooktop'])add(id,t,1,'required',t==='refrigerator'&&options.integratedFridge===true?{...fixed,integratedFridge:true}:fixed);
   const prep=fit?{...fixed,fitWidth:fitWidth??{minMm:350,maxMm:1100},fillSpan:!!(c.wallRangeMm||c.wallRangesMm)}:fixed,policy=fit?'custom_allowed':'catalog_fixed';
   const compact=Number.isFinite(c.maxKitchenLegMm);
   add(id,'base-cabinet',compact?1:2,'required',prep,policy);
   if(compact)add(id,'base-cabinet',1,'optional',prep,policy,'-extra');
   add(id,'dishwasher',1,scenario==='family'?'required':'optional',fixed);
 }
 for(const id of get('living'))add(id,'sofa',1,scenario==='two-students'?'optional':'required',{viewingTV:true});
 // A complete dining group, including seats; prefer the living/dining zone.
 const diningRoom=get('living')[0]??get('kitchen')[0];
 if(diningRoom!=null)add(diningRoom,'table',1,'optional',{diningSeats:scenario==='family'?Math.max(4,children+2):2});
 for(const id of get('adult-bedroom')){add(id,'bed',1,'required',{minWidthMm:1400,minMattressWidthMm:1400,allowCompactBed140:true,bedsideCount:2,sharedStudyRoom:get('child-bedroom').includes(id),sharedFamilyBedroom:get('child-bedroom').includes(id),...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})});const workplace=(scopeMode==='apartment'||scenario!=='rental'||get('study').includes(id))&&!get('child-bedroom').includes(id)&&!get('kitchen').includes(id);cupboard(id,1,'required',false,workplace);if(workplace)add(id,'desk',1,get('study').includes(id)?'required':'optional',{allowCompactDesk:true,allowNarrowStudyDesk:true,bedroomWorkplace:true});}
 if(scenario==='two-students'){
   const bedrooms=get('student-bedroom');
   for(const id of bedrooms){const count=bedrooms.length===1?2:1;add(id,'bed',count,'required',{maxWidthMm:1200,sharedStudyRoom:count>1,...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})});add(id,'desk',count,'required',{allowCompactDesk:true,allowNarrowStudyDesk:true,sharedStudyRoom:count>1});cupboard(id,1,'required',true);}
 }
 if(scenario==='family'&&children){
   const bedrooms=get('child-bedroom');
   for(const [index,id] of bedrooms.entries()){const count=Math.floor(children/bedrooms.length)+Number(index<children%bedrooms.length),shared=get('adult-bedroom').includes(id);add(id,'bed',count,'required',{maxWidthMm:1200,sharedStudyRoom:shared||count>1,...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})},'catalog_fixed',shared?'-child':'');add(id,'desk',count,'required',{allowCompactDesk:true,allowNarrowStudyDesk:true,sharedStudyRoom:shared||count>1});if(!shared)cupboard(id,1,'required',true);}
 }
 for(const id of get('hallway')){
   const hc={hallway:true,hallwayShared:(roomRoles[id]??[]).some(r=>r!=='hallway')};
   if(!requirements.some(r=>r.roomId===id&&r.semanticType==='wardrobe')){const c=wardrobeConstraints[id]??{},auto=options.allowCustomFurniture===true&&!c.fitWidth?{autoFitStorage:true,fitWidth:{minMm:450,maxMm:1800}}:{};add(id,'wardrobe',1,'optional',{allowCompactHallWardrobe:true,...auto,...c,...hc},c.fitWidth||auto.fitWidth?'custom_allowed':'catalog_fixed');}
   for(const t of ['shoe-cabinet','hallway-mirror','coat-hook','bench'])add(id,t,1,'optional',hc);
 }
 for(const id of get('study'))if(!requirements.some(r=>r.roomId===id&&r.semanticType==='desk'))add(id,'desk',1,'required',{allowCompactDesk:true});
 for(const id of Object.keys(overrides))if(!requirements.some(r=>r.id===id))throw new Error('unknown_requirement_override:'+id);
 const edited=requirements.flatMap(r=>{
   const o=overrides[r.id];if(o===false)return [];
   if(o==null)return [r];
   if(!Number.isInteger(o.quantity??r.quantity)||(o.quantity??r.quantity)<1)throw new Error('invalid_requirement_quantity:'+r.id);
   return [{...r,...o,id:r.id,roomId:r.roomId,semanticType:r.semanticType,constraints:{...r.constraints,...o.constraints}}];
 });
 return plannerRequestFromProject(project,{scenario,requirements:edited,options:{...options,completeKitchen:scopeMode==='apartment'&&options.completeKitchen===true}});
}
