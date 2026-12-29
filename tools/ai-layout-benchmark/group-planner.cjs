const {classify,sizeOptions,installationFootprint,furnitureSummary}=require('./furniture-sizing.cjs');
const {fitWallRuns}=require('./measured-fit.cjs');
const {reserveRoutes,respectsReservation}=require('./reservation.cjs');
const {apartmentReport}=require('./routing.cjs');
const {footprint,outsideArea,collision}=require('./geometry-core.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {jointLayout,penalty,workingSpacePenalty}=require('./joint-groups.cjs');
const settings=require('./ergonomics-experimental.json');

function arrangements(group, room, inventory, reserved, config, sizing={mode:"ready"}) {
  const members=group.members.map(id=>inventory.get(id));
  const obstacles=(room.fixed||[]).filter(i=>['x','y','w','d','h'].every(k=>Number.isFinite(i[k])))
    .map(i=>({mount:0,ang:0,...i}));
  const anchor=members[0], step=config.group_grid_mm;
  const xs=room.points.map(p=>p[0]),ys=room.points.map(p=>p[1]);
  const angles=[0,90,180,270];
  const result=[];
  // A wall-run is explicitly ordered by the group template. Do not silently
  // reinterpret legacy groups or alter the ready-only planner.
  if(group.fit==='wall-run'&&sizing.mode!=='ready'){
    if(members.some(i=>sizing.lockedIds?.includes(i.id)))return [];
    return fitWallRuns(room,members,{...group.fitOptions,mode:sizing.mode,
      others:[...inventory.values()].filter(i=>classify(i).lockedPosition&&!group.members.includes(i.id))})
      .filter(c=>c.items.every(p=>respectsReservation(p,reserved)))
      .map(c=>({poses:c.items.map(p=>({...p,groupId:group.id})),cost:0,turn:0,mirror:1,measuredFit:c.span}))
      .slice(0,config.group_candidate_limit);
  }
  const maxX=Math.max(...xs),maxY=Math.max(...ys);
  for(const turn of angles) for(const mirror of group.flip?[1,-1]:[1]) {
    const a=turn*Math.PI/180, cos=Math.cos(a),sin=Math.sin(a);
    const relative=members.map(item=>{
      const [offsetX,dy]=group.offsets?.[item.id]||[item.x-anchor.x,item.y-anchor.y];
      const dx=offsetX*mirror;
      const facing=group.angles?.[item.id]??item.ang;
      return {...item,groupId:group.id,x:dx*cos-dy*sin,y:dx*sin+dy*cos,ang:mirror===1?facing+turn:180-facing+turn};
    });
    const fixes=relative.filter(item=>item.fixed||item.locked);
    const origin=fixes[0]&&inventory.get(fixes[0].id);
    const starts=origin?[[origin.x-fixes[0].x,origin.y-fixes[0].y]]:[[anchor.x,anchor.y]];
    if(!origin)for(let x=Math.min(...xs)+step/2;x<=maxX;x+=step)
      for(let y=Math.min(...ys)+step/2;y<=maxY;y+=step)starts.push([x,y]);
    for(const [x,y] of starts) {
      const poses=[];
      for(const item of relative) {
        const original=inventory.get(item.id);
        const moves=group.flexible?.includes(item.id)?[0,-step,step,-2*step,2*step]:[0];
        let found;
        for(const size of sizeOptions(item,sizing)) for(const dx of moves) for(const dy of moves) {
          if(found)continue;
          const pose={...size,x:item.x+x+dx,y:item.y+y+dy};
          if((item.fixed||item.locked)&&(Math.abs(pose.x-original.x)>1e-6||Math.abs(pose.y-original.y)>1e-6||
            ((pose.ang-original.ang)%360+360)%360!==0))continue;
          const box=footprint(pose);
          if(box.some(([u,v])=>u<Math.min(...xs)-1||u>maxX+1||v<Math.min(...ys)-1||v>maxY+1)||
             outsideArea(installationFootprint(pose),room.points)>1||!respectsReservation(pose,reserved)||
             [...obstacles,...poses].some(p=>collision(pose,p,box)))continue;
          found=pose;
        }
        if(!found)break;
        poses.push(found);
      }
      if(poses.length===members.length && !operatingZones(room,poses).issues.length)result.push({
        poses,cost:Math.hypot(anchor.x-x,anchor.y-y),turn,mirror
      });
    }
  }
  result.sort((a,b)=>a.cost-b.cost);
  const selected=[], buckets=new Map();
  for(const candidate of result) {
    const [anchor]=candidate.poses;
    const key=[candidate.turn,candidate.mirror,Math.floor(anchor.x/(step*3)),Math.floor(anchor.y/(step*3))].join(':');
    if((buckets.get(key)||0)>=2)continue;
    buckets.set(key,(buckets.get(key)||0)+1);
    selected.push(candidate);
    if(selected.length>=config.group_candidate_limit)break;
  }
  return selected;
}

function solveGroups(scene, items, template, {config=settings,mode=0,preferWorkingSpace=false,sizing={mode:"ready"}}={}) {
  items=items.map(item=>classify(item).lockedPosition&&!item.locked?{...item,locked:true}:item);
  const inventory=new Map(items.map(item=>[item.id,item]));
  const covered=template.groups.flatMap(group=>group.members);
  if(inventory.size!==items.length||covered.length!==items.length||new Set(covered).size!==covered.length||
      covered.some(id=>!inventory.has(id)))throw Error('Group template does not match mandatory inventory');
  const rooms=reserveRoutes(scene.rooms,mode===2?1:mode);
  const selected=[],problems=[],alternatives=[];
  let visited=0;
  for(const {room,envelopes} of rooms) {
    const groups=template.groups.filter(g=>inventory.get(g.members[0]).room===room.id);
    const prepared=groups.map(group=>{
      if(group.members.some(id=>inventory.get(id).room!==room.id))throw Error('Cross-room group');
      const search=template.jointRooms?.includes(room.id)?{...config,
        group_grid_mm:config.joint_group_grid_mm,group_candidate_limit:config.joint_group_candidate_limit}:config;
      return {group,candidates:arrangements(group,room,inventory,envelopes,search,sizing)};
    }).sort((a,b)=>{
      const preferred=template.priorityProfiles?.[mode]?.[room.id];
      if(preferred) {
        const rank=group=>preferred.indexOf(group.id)<0?preferred.length:preferred.indexOf(group.id);
        return rank(a.group)-rank(b.group)||a.candidates.length-b.candidates.length;
      }
      if(mode>=1)return (b.group.priority||0)-(a.group.priority||0)||a.candidates.length-b.candidates.length;
      return a.candidates.length-b.candidates.length;
    });
    const fixed=items.filter(i=>i.room===room.id&&(i.fixed||i.locked));
    if(template.jointRooms?.includes(room.id)) {
      const joint=jointLayout(room,prepared,fixed,config);
      if(joint){
        selected.push(...joint.items);
        alternatives.push(...joint.groups);
        continue;
      }
    }
    let beam=[{items:fixed,groups:[],cost:0}];
    for(const {group,candidates} of prepared) {
      if(!candidates.length)problems.push({group:group.id,code:'no_group_candidate'});
      const next=[...beam];
      for(const state of beam)for(const candidate of candidates) {
        visited++;
        const additions=candidate.poses.filter(p=>!p.fixed&&!p.locked);
        if(additions.some(p=>state.items.some(o=>collision(p,o))))continue;
        const layout=[...state.items.map(i=>candidate.poses.find(p=>p.id===i.id) || i),...additions];
        if(operatingZones(room,layout).issues.length)continue;
        next.push({items:layout,cost:state.cost+candidate.cost,
          groups:[...state.groups,{id:group.id,turn:candidate.turn,mirror:candidate.mirror,preferences:group.preferences||[]}]});
      }
      // Keep several prior decisions. When a group fails, the search can retain
      // earlier alternatives and can report a partial plan without placeholder poses.
      const pool=next.sort((a,b)=>b.items.length-a.items.length||a.cost-b.cost)
        .slice(0,config.group_route_shortlist*(preferWorkingSpace?3:1));
      if(preferWorkingSpace)for(const state of pool)state.workingSpace??=workingSpacePenalty(room,state.items,config);
      const shortlist=pool.sort((a,b)=>b.items.length-a.items.length||(a.workingSpace||0)-(b.workingSpace||0)||a.cost-b.cost)
        .slice(0,config.group_route_shortlist);
      for(const state of shortlist) {
        if(state.accessPenalty!=null)continue;
        state.accessPenalty=penalty(room,state.items,config);
      }
      beam=shortlist.sort((a,b)=>b.items.length-a.items.length||a.accessPenalty-b.accessPenalty||a.cost-b.cost)
        .slice(0,config.group_beam_width);
    }
    selected.push(...beam[0].items);
    alternatives.push(...beam[0].groups);
  }
  const placed=new Set(selected.map(i=>i.id));
  const unresolved=items.filter(i=>!placed.has(i.id)).map(i=>i.id);
  const route=apartmentReport(scene.rooms,selected);
  const openings=scene.rooms.flatMap(r=>operatingZones(r,selected).issues);
  const geometry=selected.filter(p=>{
    const room=scene.rooms.find(r=>r.id===p.room);
    return p.mount<0||p.mount+p.h>room.ceiling||outsideArea(footprint(p),room.points)>1||
      selected.some(o=>o!==p&&o.room===p.room&&collision(p,o));
  }).map(i=>i.id);
  return {items:selected,unresolved,geometry,openings,groups:alternatives,problems,visited,
    engineering:"unknown",furniture:furnitureSummary(selected),
    rooms:route.rooms.map(({room,status})=>({room,status})),access:route.items,
    accepted:!unresolved.length&&!geometry.length&&!openings.length&&route.rooms.every(r=>r.status==='passed')&&route.items.every(r=>r.status==='passed'||r.status==='not_applicable')};
}

module.exports={solveGroups,arrangements};
