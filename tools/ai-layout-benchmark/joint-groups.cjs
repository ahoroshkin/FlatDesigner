const {collision,footprint}=require('./geometry-core.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {inside,edgeDistance,roomRoute,routeObstacle}=require('./routing.cjs');
const {approachPolicy,approachStatus,probes}=require('./work-sides.cjs');

function penalty(room, items, config) {
  const route=roomRoute(room,items,config);
  const reachable=new Set(route.portals.flatMap(portal=>portal.components));
  return route.approaches.filter(a=>a.kind!=='linked'&&a.kind!=='none'&&
    approachStatus(a,c=>reachable.has(c),route.portals.length>0)==='blocked').length;
}


function workingSpacePenalty(room, items, config) {
  const radius=config.passage_mm/2;
  const obstacles=items.filter(i=>routeObstacle(i,config)).map(footprint);
  const clear=point=>inside(point,room.points)&&edgeDistance(point,room.points)+1e-7>=radius&&
    obstacles.every(o=>!inside(point,o)&&edgeDistance(point,o)+1e-7>=radius);
  let missing=0;
  for(const item of items) {
    const policy=approachPolicy(item,items);
    if(policy.kind==='linked'||policy.kind==='none')continue;
    const sides=policy.sides.map(side=>probes(item,side,config).some(clear));
    missing+=policy.kind==='all'?sides.filter(v=>!v).length:Number(!sides.some(Boolean));
  }
  return missing;
}

function jointLayout(room, prepared, fixed, config) {
  if(prepared.some(entry=>!entry.candidates.length))return null;
  let explored=0,full=0,best=null;
  const compatible=new Map();
  function joins(a,b) {
    if(!compatible.has(a))compatible.set(a,new Map());
    const row=compatible.get(a);
    if(!row.has(b)) {
      const poses=[...a.poses,...b.poses];
      row.set(b,!a.poses.some(i=>b.poses.some(j=>collision(i,j)))&&
        !operatingZones(room,poses).issues.length);
    }
    return row.get(b);
  }
  function visit(index, chosen) {
    if(explored>=config.joint_group_nodes || full>=config.joint_group_results)return;
    if(index===prepared.length) {
      full++;
      const poses=chosen.flatMap(candidate=>candidate.poses);
      const ids=new Set(poses.map(i=>i.id));
      const items=[...poses,...fixed.filter(i=>!ids.has(i.id))];
      if(operatingZones(room,items).issues.length)return;
      const accessPenalty=penalty(room,items,config);
      const cost=chosen.reduce((total,x)=>total+x.cost,0);
      if(!best||accessPenalty<best.accessPenalty||(accessPenalty===best.accessPenalty&&cost<best.cost)) {
        const groups=chosen.map((candidate,i)=>({id:prepared[i].group.id,turn:candidate.turn,
          mirror:candidate.mirror,preferences:prepared[i].group.preferences||[]}));
        best={items,groups,cost,accessPenalty};
      }
      return;
    }
    for(const candidate of prepared[index].candidates) {
      if(++explored>config.joint_group_nodes||full>=config.joint_group_results)break;
      if(candidate.poses.some(p=>fixed.some(f=>f.id!==p.id&&collision(p,f))) ||
         !chosen.every(previous=>joins(candidate,previous)))continue;
      visit(index+1,[...chosen,candidate]);
    }
  }
  visit(0,[]);
  return best;
}
module.exports={jointLayout,penalty,workingSpacePenalty};
