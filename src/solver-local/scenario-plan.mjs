/* Translate explicit household/room choices into local solver inventory.
 * Room assignments are intentional inputs, never inferred from generic names.
 * Presets are editable design defaults, not legal or ergonomic standards. */
import {plannerRequestFromProject} from './project-adapter.mjs';
const supported=new Set(['rental','two-students','family','owner-occupied']);
const allowed=new Set(['bathroom','kitchen','living','hallway','adult-bedroom','student-bedroom','child-bedroom','study']);
export function buildScenarioRequest(project,{scenario='rental',roomRoles={},kitchenConstraints={},wardrobeConstraints={},children=0,overrides={},options={},scopeMode='apartment'}={}){
 if(!supported.has(scenario))throw new Error('unknown_scenario');
 if(!Number.isInteger(children)||children<0||children>6)throw new Error('invalid_children_count');
 const rooms=project.rooms??[],ids=new Set(rooms.map(r=>String(r.id))),byRole=new Map(),requirements=[];
 for(const [id,roles] of Object.entries(roomRoles)){
   if(!ids.has(id)||!Array.isArray(roles)||!roles.length||roles.some(r=>!allowed.has(r)))throw new Error('invalid_room_role:'+id);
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
 const add=(id,type,quantity=1,priority='required',constraints={},sizePolicy='catalog_fixed')=>{
   const key='scenario-'+id+'-'+type;
   if(requirements.some(r=>r.id===key))throw new Error('duplicate_scenario_requirement:'+key);
   requirements.push({id:key,roomId:id,semanticType:type,quantity,priority,constraints,sizePolicy});
 };
 const cupboard=(id,quantity=1,priority='required',compact=false)=>{
   const explicit=wardrobeConstraints[id]??{},auto=options.allowCustomFurniture===true&&!explicit.fitWidth?{autoFitStorage:true,fitWidth:{minMm:700,maxMm:2400}}:{};
   const c={...(compact?{allowCompactStudentWardrobe:true}:{}),...auto,...explicit};
   add(id,'wardrobe',quantity,priority,c,c.fitWidth?'custom_allowed':'catalog_fixed');
 };
 for(const id of get('bathroom')){const services={bathroomService:true};add(id,'toilet',1,'required',services);add(id,'sink',1,'required',services);add(id,'bath',1,'required',services);add(id,'washing-machine',1,'optional',services);}
 for(const id of get('kitchen')){
   const c=kitchenConstraints[id]??{},fit=c.fitWidth&&(c.wallRangeMm||c.wallRangesMm);
   // Only the prep units may be resized. Common span/utility restrictions
   // apply to every appliance, but never mark appliances as custom.
   const {fitWidth,fillSpan,...fixed}=c;
   for(const t of ['refrigerator','kitchen-sink','cooktop'])add(id,t,1,'required',t==='refrigerator'&&options.integratedFridge===true?{...fixed,integratedFridge:true}:fixed);
   add(id,'base-cabinet',2,'required',fit?{...fixed,fitWidth,fillSpan:true}:fixed,fit?'custom_allowed':'catalog_fixed');
   add(id,'dishwasher',1,scenario==='family'?'required':'optional',fixed);
 }
 for(const id of get('living'))add(id,'sofa',1,scenario==='two-students'?'optional':'required',{viewingTV:true});
 // A complete dining group, including seats; prefer the living/dining zone.
 const diningRoom=get('living')[0]??get('kitchen')[0];
 if(diningRoom!=null)add(diningRoom,'table',1,'optional',{diningSeats:scenario==='family'?Math.max(4,children+2):2});
 for(const id of get('adult-bedroom')){add(id,'bed',1,'required',{minWidthMm:1400,minMattressWidthMm:1400,allowCompactBed140:true,bedsideCount:2,...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})});cupboard(id);if(scenario!=='rental')add(id,'desk',1,'optional',{allowCompactDesk:true});}
 if(scenario==='two-students'){
   const bedrooms=get('student-bedroom');
   for(const id of bedrooms){const count=bedrooms.length===1?2:1;add(id,'bed',count,'required',{maxWidthMm:1200,sharedStudyRoom:count>1,...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})});add(id,'desk',count,'required',{allowCompactDesk:true,allowNarrowStudyDesk:true,sharedStudyRoom:count>1});cupboard(id,1,'required',true);}
 }
 if(scenario==='family'&&children){
   const bedrooms=get('child-bedroom');
   for(const [index,id] of bedrooms.entries()){const count=Math.floor(children/bedrooms.length)+Number(index<children%bedrooms.length);add(id,'bed',count,'required',{maxWidthMm:1200,sharedStudyRoom:count>1,...(get('kitchen').includes(id)?{sharedKitchenSleeping:true}:{})});add(id,'desk',count,'required',{allowCompactDesk:true,allowNarrowStudyDesk:true,sharedStudyRoom:count>1});cupboard(id,1,'required',true);}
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
