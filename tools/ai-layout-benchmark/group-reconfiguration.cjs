/* Experimental, finite, local candidates. No access regression or hidden
   deletion/resizing. The caller retains the original complete plan. */
const {footprint, outsideArea, overlapArea, collision}=require('./geometry-core.cjs');
const {apartmentReport,inside,fixedFloorFootprints}=require('./routing.cjs');
const {withSharedPortals}=require('./portals.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {classify}=require('./furniture-sizing.cjs');
const cfg=require('./ergonomics-experimental.json');

const key=i=>i.id;
const locked=i=>classify(i).lockedPosition;
const patterns4=[[2,0,2,0],[1,1,1,1],[2,1,0,1],[0,1,2,1],[1,2,1,0],[1,0,1,2]];
const angle=a=>(a%360+360)%360;
const WALL_MOUNTED=new Set(['mirrfull','mirror','mirrcab','towel']);
const flipTypes=new Set(['sink','dish','hob','hoodtel','kmodw','kmod','kpenfr','kpenov','fridge','oven']);
function diningVariants(table,chairs,{insets=[80,150]}={}){
  if(table.type!=='dtable'||chairs.length!==4||chairs.some(c=>c.type!=='chair'))return [];
  const out=[], rad=table.ang*Math.PI/180, c=Math.cos(rad),s=Math.sin(rad);
  for(const pattern of patterns4)for(const inset of insets){
    if(!Number.isFinite(inset)||inset<0||chairs.some(ch=>inset>=ch.d/2))continue;
    const seats=[];
    for(let side=0;side<4;side++){
      const n=pattern[side],length=side%2?table.d:table.w;
      for(let j=0;j<n;j++){
        const along=(j-(n-1)/2)*(length/n);
        const seat=chairs[seats.length],gap=seat.d/2-inset;
        // Front +v points toward the table; dimensions and IDs unchanged.
        const [u,v,a]=side===0?[along,-table.d/2-gap,0]:
          side===1?[table.w/2+gap,along,90]:
          side===2?[along,table.d/2+gap,180]:[-table.w/2-gap,along,270];
        seats.push({...seat,x:table.x+c*u-s*v,y:table.y+s*u+c*v,ang:angle(table.ang+a)});
      }
    }
    out.push({pattern,inset,items:[table,...seats]});
  }
  return out;
}
function wallMountedPoses(room,item,{step=75,maxMove=1600,backGap=2}={}){
  const out=[];
  for(const [k,a] of room.points.entries()){
    const b=room.points[(k+1)%room.points.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<item.w+10)continue;
    const nx=-dy/l,ny=dx/l,mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const sign=inside([mid[0]+nx*2,mid[1]+ny*2],room.points)?1:-1;
    const openings=(room.fixed||[]).filter(o=>o.wall===k&&['entry','door','arch','window','radiator'].includes(o.type));
    for(let t=item.w/2+5;t<=l-item.w/2-5;t+=step){
      if(openings.some(o=>t+item.w/2>(o.t||0)&&t-item.w/2<(o.t||0)+o.w))continue;
      const pose={...item,x:a[0]+t*dx/l+sign*nx*(item.d/2+backGap),
        y:a[1]+t*dy/l+sign*ny*(item.d/2+backGap),
        ang:angle(Math.atan2(dy,dx)*180/Math.PI+(sign===1?0:180))};
      if(Math.hypot(pose.x-item.x,pose.y-item.y)<=maxMove&&outsideArea(footprint(pose),room.points)<=1)out.push(pose);
    }
  }
  return out;
}
// A surface-mounted object is not certified merely because it fits the room.
function hasWallSupport(room,item,tolerance=15){
  if(!room)return false;
  const [a,b]=footprint(item);
  return room.points.some((p,k)=>{
    const q=room.points[(k+1)%room.points.length],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);
    if(!l)return false;
    const projection=[a,b].map(v=>({
      along:((v[0]-p[0])*dx+(v[1]-p[1])*dy)/l,
      distance:Math.abs((v[0]-p[0])*dy-(v[1]-p[1])*dx)/l
    }));
    if(!projection.every(v=>v.along>=-1&&v.along<=l+1&&v.distance<=tolerance))return false;
    const min=Math.min(...projection.map(v=>v.along)),max=Math.max(...projection.map(v=>v.along));
    return !(room.fixed||[]).some(o=>o.wall===k&&['entry','door','arch','window'].includes(o.type)&&
      max>(o.t||0)&&min<(o.t||0)+o.w);
  });
}
function summarize(rooms,items,settings=cfg){
  const route=apartmentReport(rooms,items,settings);
  const wallIssues=rooms.flatMap(r=>operatingZones(r,items).wallIssues);
  const supportIssues=items.filter(i=>WALL_MOUNTED.has(i.type)&&!hasWallSupport(rooms.find(r=>r.id===i.room),i)).map(i=>({item:i.id,code:"wall_support_unverified"}));
  return {supportIssues,blocked:route.items.filter(i=>i.status==='blocked').length,
    passed:route.items.filter(i=>i.status==='passed').map(key),
    unknown:route.items.filter(i=>i.status==='unknown').map(key),
    rooms:route.rooms.filter(r=>r.status==='passed').map(r=>r.room),wallIssues};
}
function improves(before,after){
  return after.blocked<=before.blocked&&
    (after.blocked<before.blocked||after.supportIssues.length<before.supportIssues.length||after.wallIssues.length<before.wallIssues.length)&&
    after.supportIssues.every(i=>before.supportIssues.some(b=>b.item===i.item))&&after.unknown.every(id=>before.unknown.includes(id))&&before.passed.every(id=>after.passed.includes(id))&&
    before.rooms.every(id=>after.rooms.includes(id))&&
    after.wallIssues.every(i=>before.wallIssues.some(b=>b.item===i.item&&b.areaMm2>=i.areaMm2));
}
function reconfigureDining(scene,baseline,template,{step=150,insets=[80,150],maxTrials=40000,settings=cfg}={}){
  if(new Set(baseline.map(key)).size!==baseline.length)throw Error('Mandatory inventory requires unique IDs');
  const rooms=withSharedPortals(scene.rooms);
  let items=baseline.map(i=>({...i})),state=summarize(rooms,items,settings);
  const before=state,accepted=[],stats={trials:0,geometryPassed:0,wallCandidates:0};
  function validPoses(room,changed,others){
    const fixed=fixedFloorFootprints(room,settings);
    return changed.every((i,j)=>{
      const p=footprint(i);
      return i.mount>=0&&i.mount+i.h<=(room.ceiling??Infinity)&&outsideArea(p,room.points)<=1&&
        !fixed.some(o=>overlapArea(p,o)>1)&&!others.some(o=>o.room===room.id&&collision(i,o,p))&&
        !changed.slice(j+1).some(o=>collision(i,o,p));
    });
  }
  function consider(room,changed,others,description){
    if(!validPoses(room,changed,others))return false;
    const trial=[...others,...changed], op=operatingZones(room,trial);
    if(op.issues.length)return false;
    stats.geometryPassed++;
    const next=summarize(rooms,trial,settings);
    if(!improves(state,next))return false;
    items=baseline.map(i=>trial.find(t=>t.id===i.id));state=next;accepted.push(description);
    return true;
  }
  // Joint kitchen/dining candidates: table moves; each chair gets a new
  // position and correct facing; optional reversal of cabinet fronts.
  for(const g of template.groups){
    const group=items.filter(i=>g.members.includes(i.id));
    const table=group.find(i=>i.type==='dtable'),chairs=group.filter(i=>i.type==='chair');
    if(!table||chairs.length!==4||group.length!==5||group.some(locked))continue;
    const room=rooms.find(r=>r.id===table.room);if(!room||group.some(i=>i.room!==room.id))continue;
    const untouched=items.filter(i=>!g.members.includes(i.id));
    const eligible=template.groups.filter(g=>g.members.length>0&&g.members.every(id=>{
      const i=untouched.find(o=>o.id===id);return i&&i.room===room.id&&!locked(i)&&flipTypes.has(i.type);
    })).slice(0,2);
    const masks=Array.from({length:2**eligible.length},(_,i)=>i);
    const xs=room.points.map(p=>p[0]),ys=room.points.map(p=>p[1]);
    // keep the search bounded and deterministic; nearest original positions first
    const points=[[table.x,table.y]];
    for(let x=Math.min(...xs)+step/2;x<=Math.max(...xs);x+=step)for(let y=Math.min(...ys)+step/2;y<=Math.max(...ys);y+=step)points.push([x,y]);
    points.sort((a,b)=>Math.hypot(a[0]-table.x,a[1]-table.y)-Math.hypot(b[0]-table.x,b[1]-table.y));
    for(const mask of masks){
      const ids=new Set(eligible.flatMap((g,index)=>mask&(1<<index)?g.members:[]));
      const other=untouched.map(i=>ids.has(i.id)?{...i,ang:angle(i.ang+180)}:i);
      if(operatingZones(room,other).issues.length)continue;
      const flipped=other.filter(i=>ids.has(i.id)),rest=other.filter(i=>!ids.has(i.id));
      for(const [x,y] of points){
        if(stats.trials>=maxTrials)break;
        for(const ang of [0,90]){
          const t={...table,x,y,ang};
          if(!validPoses(room,[t],other))continue;
          for(const variant of diningVariants(t,chairs,{insets})){
            if(stats.trials>=maxTrials)break;
            stats.trials++;
            consider(room,[...flipped,...variant.items],rest,{group:g.id,pattern:variant.pattern,inset:variant.inset,flip:[...ids]});
          }
        }
      }
    }
  }
  // Wall mounted flexible members may not "float" even if that improves a
  // grid score. Plumbing/electrical availability remains unverified.
  for(const group of template.groups)for(const id of group.flexible||[]){
    const item=items.find(i=>i.id===id);
    if(!item||locked(item)||!WALL_MOUNTED.has(item.type))continue;
    const room=rooms.find(r=>r.id===item.room),other=items.filter(i=>i.id!==id);if(!room)continue;
    for(const pose of wallMountedPoses(room,item)){
      stats.wallCandidates++;
      consider(room,[pose],other,{group:group.id,item:id,wallMounted:true});
    }
  }
  return {items,before,after:state,accepted,stats,acceptedForProject:false,engineering:'unknown'};
}
module.exports={diningVariants,wallMountedPoses,hasWallSupport,reconfigureDining,summarize,improves};
