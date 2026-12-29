/* Local diagnostic multi-group search. Partial layouts rank candidates only;
 * every accepted change is evaluated against the complete original inventory. */
const {roomRoute,apartmentReport,fixedFloorFootprints}=require('./routing.cjs');
const {footprint,outsideArea,collision,overlapArea}=require('./geometry-core.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {withSharedPortals}=require('./portals.cjs');
const {wallMountedPoses,diningVariants,summarize,improves,hasWallSupport}=require('./group-reconfiguration.cjs');
const {classify}=require('./furniture-sizing.cjs');
const cfg=require('./ergonomics-experimental.json');

const groupOf=(i)=>i.groupId||i.id;
const locked=i=>classify(i).lockedPosition;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const protectedKeys=['id','room','type','groupId','w','d','h','mount','sku','productId'];
const sameInventory=(base,items)=>{
  if(base.length!==items.length||new Set(items.map(i=>i.id)).size!==items.length)return false;
  const byId=new Map(items.map(i=>[i.id,i]));
  return base.every(i=>{const p=byId.get(i.id);return p&&protectedKeys.every(k=>p[k]===i[k])&&
    (!locked(i)||['x','y','ang'].every(k=>p[k]===i[k]));});
};
function roomPhysical(room,changed,others,settings=cfg){
  const fixed=fixedFloorFootprints(room,settings);
  return changed.every((i,j)=>{
    const p=footprint(i);
    return i.mount>=0&&i.mount+i.h<=(room.ceiling??Infinity)&&outsideArea(p,room.points)<=1&&
      !fixed.some(f=>overlapArea(p,f)>1)&&!others.some(o=>o.room===room.id&&collision(i,o,p))&&
      !changed.slice(j+1).some(o=>collision(i,o,p));
  });
}
function fullGeometry(rooms,items){
  return rooms.every(r=>{
    const local=items.filter(i=>i.room===r.id);
    return local.every((i,j)=>i.mount>=0&&i.mount+i.h<=(r.ceiling??Infinity)&&outsideArea(footprint(i),r.points)<=1&&
      local.slice(j+1).every(o=>!collision(i,o)))&&!operatingZones(r,items).issues.length;
  });
}
function certify(rooms,before,after,settings=cfg){
  if(!sameInventory(before,after)||!fullGeometry(rooms,after))return false;
  for(const grid_mm of [...new Set([settings.grid_mm,75,50])]){
    const conf={...settings,grid_mm};
    if(!improves(summarize(rooms,before,conf),summarize(rooms,after,conf)))return false;
  }
  return true;
}
function diagnoseBottlenecks(scene,items,roomId,settings=cfg){
  const groups=[...new Set(items.filter(i=>i.room===roomId).map(groupOf))];
  const count=excluded=>{
    const r=apartmentReport(scene.rooms,items.filter(i=>i.room!==roomId||!excluded.includes(groupOf(i))),settings).rooms.find(x=>x.room===roomId);
    return r?.cells.filter(c=>c.reachable).length??0;
  };
  const baseline=count([]),tests=[];
  for(const [j,g] of groups.entries()){
    tests.push({groups:[g],reachableCells:count([g])});
    for(const h of groups.slice(j+1))tests.push({groups:[g,h],reachableCells:count([g,h])});
  }
  return {baseline,diagnosticOnly:true,tests:tests.sort((a,b)=>b.reachableCells-a.reachableCells)};
}
function identifyGroups(items,roomId){
  const groups=new Map();
  for(const i of items.filter(i=>i.room===roomId)){
    const k=groupOf(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);
  }
  const exact=types=>[...groups.values()].find(g=>g.length===types.length&&types.every((t,j)=>g.filter(i=>i.type===t).length===types.filter(x=>x===t).length));
  const hall=exact(['hall','mirrfull']),seats=exact(['shoes','banq']),tall=exact(['kpenfr','kpenov']),dining=exact(['dtable','chair','chair','chair','chair']);
  if(!hall||!seats||!tall||!dining)return null;
  if([...hall,...seats,...tall,...dining].some(locked))return null;
  const pick=(g,t)=>g.find(i=>i.type===t);
  return {hall:pick(hall,'hall'),mirror:pick(hall,'mirrfull'),shoes:pick(seats,'shoes'),bench:pick(seats,'banq'),
    fridge:pick(tall,'kpenfr'),oven:pick(tall,'kpenov'),table:pick(dining,'dtable'),chairs:dining.filter(i=>i.type==='chair')};
}
function searchEntryKitchen(scene,baseline,{roomId,poolLimit=65,beamWidth=40,maxRawCandidates=6000,maxBeamEvaluations=15000,settings=cfg}={}){
  const rooms=withSharedPortals(scene.rooms);
  const room=rooms.find(r=>(roomId==null||r.id===roomId)&&identifyGroups(baseline,r.id));
  const before=summarize(rooms,baseline,settings);
  const fallback=(reason,stats={})=>({items:baseline.map(i=>({...i})),before,after:before,accepted:false,reason,stats,acceptedForProject:false});
  if(!room)return fallback('unsupported_group_profile_or_locked_item');
  const role=identifyGroups(baseline,room.id),{hall,mirror,shoes,bench,fridge,oven,table,chairs}=role;
  const movable=[hall,mirror,shoes,bench,fridge,oven,table,...chairs],ids=new Set(movable.map(i=>i.id));
  const rest=baseline.filter(i=>!ids.has(i.id)),restLocal=rest.filter(i=>i.room===room.id);
  const space=baseline.filter(i=>i.room===room.id),original=new Map(space.map(i=>[i.id,i]));
  const bounds=room.points.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[Infinity,Infinity,-Infinity,-Infinity]);
  const gate=roomRoute(room,[],settings).portals.find(p=>p.type==='entry')?.point;
  if(!gate)return fallback('entry_not_known');
  const fixed=fixedFloorFootprints(room,settings);
  const physical=(items,others)=>items.every((i,j)=>{
    const p=footprint(i);
    return i.mount>=0&&i.mount+i.h<=(room.ceiling??Infinity)&&outsideArea(p,room.points)<=1&&
      !fixed.some(f=>overlapArea(p,f)>1)&&!others.some(o=>collision(i,o,p))&&!items.slice(j+1).some(o=>collision(i,o,p));
  });
  const opts=(i,step=125,maxMove=3000)=>[i,...wallMountedPoses(room,i,{step,maxMove})].filter(p=>physical([p],restLocal));
  function grid(i,maxMove=2000,step=200){
    const out=[i];
    for(let x=bounds[0]+step/2;x<=bounds[2];x+=step)for(let y=bounds[1]+step/2;y<=bounds[3];y+=step)
      if(Math.hypot(x-i.x,y-i.y)<=maxMove)for(const ang of [0,90,180,270])out.push({...i,x,y,ang});
    return out.filter(p=>physical([p],restLocal));
  }
  // Connectivity in an incomplete plan is a search heuristic, not acceptance.
  function score(poses){
    const r=roomRoute(room,[...restLocal,...poses],settings),reach=new Set(r.portals.filter(p=>p.type==='entry').flatMap(p=>p.components));
    return {accessible:r.cells.filter(c=>reach.has(c.component)).length,
      pass:r.approaches.filter(a=>a.sides.length&&a.sides[a.kind==='all'?'every':'some'](s=>s.components.some(c=>reach.has(c)))).length,
      portal:r.portals.filter(p=>p.components.some(c=>reach.has(c))).length};
  }
  const wbase=new Map(operatingZones(room,space).wallIssues.map(i=>[i.item,i.areaMm2]));
  const opOK=poses=>{const op=operatingZones(room,[...restLocal,...poses]);return !op.issues.length&&op.wallIssues.every(i=>wbase.has(i.item)&&i.areaMm2<=wbase.get(i.item));};
  const rank=(a,b)=>b.s.portal-a.s.portal||b.s.pass-a.s.pass||b.s.accessible-a.s.accessible||a.cost-b.cost;
  const cost=poses=>poses.reduce((n,i)=>n+dist(i,original.get(i.id)),0);
  function pick(raw){
    const candidates=[];
    for(const items of raw.slice(0,maxRawCandidates)){if(!physical(items,restLocal)||!opOK(items))continue;candidates.push({items,s:score(items),cost:cost(items)});}
    candidates.sort(rank);const distinct=new Map(),res=[];
    for(const c of candidates){
      const i=c.items[0],k=[Math.round(i.x/300),Math.round(i.y/300),Math.round(i.ang/45),c.items.at(-1).ang].join(':');
      if((distinct.get(k)||0)>=2)continue;distinct.set(k,(distinct.get(k)||0)+1);res.push(c);if(res.length>=poolLimit)break;
    }
    return {pool:res,valid:candidates.length};
  }
  const halls=opts(hall,100,2600),mirrors=opts(mirror,150,2600).filter(i=>i===mirror||hasWallSupport(room,i));
  const rawHall=[];hallGen:for(const h of halls)for(const m of mirrors){if(rawHall.length>=maxRawCandidates)break hallGen;if(dist(h,m)<=2300)rawHall.push([h,m]);}
  const rawSeats=[],ss=opts(shoes,125,2400);
  const bb=opts(bench,150,2300).concat(grid(bench,2000,300).filter(i=>Math.hypot(i.x-gate[0],i.y-gate[1])<2600));
  seatGen:for(const a of ss)for(const b of bb){if(rawSeats.length>=maxRawCandidates)break seatGen;if(dist(a,b)<=1800)rawSeats.push([a,b]);}
  const rawTall=[[fridge,oven]];
  for(const p of wallMountedPoses(room,{...fridge,w:fridge.w+oven.w,d:Math.max(fridge.d,oven.d)},{step:125,maxMove:3000})){
    const a=p.ang*Math.PI/180,u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]],depth=Math.max(fridge.d,oven.d);
    if(rawTall.length+2>maxRawCandidates)break;
    const at=(i,offset)=>({...i,x:p.x+u[0]*offset+v[0]*(i.d-depth)/2,
      y:p.y+u[1]*offset+v[1]*(i.d-depth)/2,ang:p.ang});
    for(const sign of [-1,1])rawTall.push([at(fridge,sign*oven.w/2),at(oven,-sign*fridge.w/2)]);
  }
  const rawDining=[[table,...chairs]];
  diningGen:for(let x=bounds[0]+75;x<bounds[2];x+=150)for(let y=bounds[1]+75;y<bounds[3];y+=150)for(const ang of [0,90]){
    const t={...table,x,y,ang};if(!physical([t],restLocal))continue;
    for(const d of diningVariants(t,chairs)){if(rawDining.length>=maxRawCandidates)break diningGen;rawDining.push(d.items);}
  }
  const pools=[],stats={pools:{},beam:{},fullTrials:0,beamEvaluations:0,budgetExhausted:false};
  for(const [g,raw] of [['hall',rawHall],['seats',rawSeats],['tall',rawTall],['dining',rawDining]]){
    const p=pick(raw);stats.pools[g]={generated:raw.length,valid:p.valid,kept:p.pool.length};if(raw.length>=maxRawCandidates)stats.budgetExhausted=true;pools.push([g,p.pool]);
  }
  let beam=[{items:[],s:score([]),cost:0}];
  for(const [g,pool] of pools.sort((a,b)=>a[1].length-b[1].length)){
    const next=[];
    beamGen:for(const s of beam)for(const c of pool){
      if(stats.beamEvaluations>=maxBeamEvaluations){stats.budgetExhausted=true;break beamGen;}
      stats.beamEvaluations++;
      if(!physical(c.items,[...restLocal,...s.items]))continue;
      const poses=[...s.items,...c.items];if(!opOK(poses))continue;
      next.push({items:poses,s:score(poses),cost:s.cost+c.cost});
    }
    next.sort(rank);beam=next.slice(0,beamWidth);stats.beam[g]={valid:next.length,kept:beam.length};
    if(!beam.length)break;
  }
  let best=before,bestItems=baseline;
  for(const b of beam){
    if(b.items.length!==movable.length)continue;
    const trial=[...rest,...b.items],next=summarize(rooms,trial,settings);stats.fullTrials++;
    if(!improves(best,next)||!certify(rooms,bestItems,trial,settings))continue;
    const byId=new Map(trial.map(i=>[i.id,i]));bestItems=baseline.map(i=>byId.get(i.id));best=next;
  }
  return bestItems===baseline?fallback('no_nonregressing_complete_candidate',stats):
    {items:bestItems,before,after:best,accepted:true,stats,acceptedForProject:false,engineering:'unknown'};
}

function searchBathroom(scene,baseline,{roomId,settings=cfg}={}){
  const rooms=withSharedPortals(scene.rooms);
  let items=baseline.map(i=>({...i})),state=summarize(rooms,items,settings);
  const before=state,accepted=[],stats={trials:0};
  for(const room of rooms.filter(r=>roomId==null||r.id===roomId)){
    const inRoom=()=>items.filter(i=>i.room===room.id);
    function pair(t1,t2){
      const a=inRoom().find(i=>i.type===t1),b=inRoom().find(i=>i.type===t2&&groupOf(i)===groupOf(a||{}));
      return a&&b&&!locked(a)&&!locked(b)?[a,b]:null;
    }
    function consider(changed){
      const ids=new Set(changed.map(i=>i.id)),rest=items.filter(i=>!ids.has(i.id));
      stats.trials++;
      if(!roomPhysical(room,changed,rest,settings)||operatingZones(room,[...rest,...changed]).issues.length)return false;
      const byId=new Map([...rest,...changed].map(i=>[i.id,i])),trial=baseline.map(i=>byId.get(i.id));
      const next=summarize(rooms,trial,settings);
      if(!improves(state,next)||!certify(rooms,items,trial,settings))return false;
      items=trial;state=next;accepted.push(changed.map(i=>i.id));return true;
    }
    const wash=pair('basin','mirrcab');
    if(wash){
      const [basin,mirror]=wash,a=basin.ang*Math.PI/180,u=[Math.cos(a),Math.sin(a)];
      // Keep cabinet centered above its own basin, not simply anywhere near it.
      for(const m of wallMountedPoses(room,mirror,{step:75,maxMove:1200})){
        if(Math.abs((m.x-basin.x)*u[0]+(m.y-basin.y)*u[1])>60||
          Math.abs(((m.ang-basin.ang+540)%360)-180)>5||dist(m,basin)>500)continue;
        consider([m]);
      }
    }
    const toilet=pair('inst','wc');
    if(toilet){
      const [frame,bowl]=toilet;
      for(const p of wallMountedPoses(room,frame,{step:60,maxMove:2500})){
        const a=p.ang*Math.PI/180,v=[-Math.sin(a),Math.cos(a)],d=(frame.d+bowl.d)/2;
        consider([p,{...bowl,x:p.x+v[0]*d,y:p.y+v[1]*d,ang:p.ang}]);
      }
    }
  }
  return {items,before,after:state,accepted,stats,acceptedForProject:false,engineering:'unknown'};
}
module.exports={diagnoseBottlenecks,searchEntryKitchen,searchBathroom,sameInventory,certify};
