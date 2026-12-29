const {withSharedPortals}=require('./portals.cjs');
const {approachPolicy,probes,approachStatus}=require('./work-sides.cjs');
const {footprint} = require('./geometry-core.cjs');
const config = require('./ergonomics-experimental.json');

function inside([x,y], ring) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}

function edgeDistance([x,y], ring) {
  return Math.min(...ring.map(([a,b],i)=>{
    const [c,d]=ring[(i+1)%ring.length], dx=c-a, dy=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(x-a-t*dx,y-b-t*dy);
  }));
}

function accessPoints(item, settings=config) {
  return approachPolicy(item).sides.flatMap(side=>probes(item,side,settings));
}

function routeObstacle(item, settings=config) {
  return item.type!=='rug' && item.mount<settings.obstacle_height_mm;
}

function fixedFloorFootprints(room, settings=config) {
  const ring=room.points;
  return (room.fixed||[]).flatMap(item=>{
    if(['x','y','w','d'].every(k=>Number.isFinite(item[k]))) {
      return (item.mount||0)<settings.obstacle_height_mm?[footprint({ang:0,...item})]:[];
    }
    if(item.type!=='radiator'||!Number.isFinite(item.w)||!Number.isFinite(item.d))return [];
    const a=ring[item.wall],b=ring[(item.wall+1)%ring.length];
    if(!a||!b)return [];
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(!len)return [];
    const t=Math.max(0,Math.min(item.t||0,len-item.w))+item.w/2;
    const depth=item.d/2+(item.wallGap||0);
    const centers=[-1,1].map(side=>[a[0]+t*dx/len-side*depth*dy/len,a[1]+t*dy/len+side*depth*dx/len]);
    const center=centers.find(p=>inside(p,ring));
    return center?[footprint({...item,x:center[0],y:center[1],ang:Math.atan2(dy,dx)*180/Math.PI})]:[];
  });
}

function roomRoute(room, items, settings=config) {
  const {grid_mm:step, passage_mm:width, approach_extra_mm:extra}=settings;
  const radius=width/2;
  const ring=room.points;
  const relevant=items.filter(i=>routeObstacle(i,settings));
  const fixed=fixedFloorFootprints(room,settings);
  const obstacles=[...relevant.map(footprint),...fixed];
  const touches=(distance)=>distance+1e-7<radius;
  const valid=p=>inside(p,ring)&&!touches(edgeDistance(p,ring))&&
    obstacles.every(o=>!inside(p,o)&&!touches(edgeDistance(p,o)));
  const portals=[];
  for(const entry of room.fixed||[]) {
    if(!['door','entry','arch'].includes(entry.type) || entry.w<width) continue;
    const a=ring[entry.wall], b=ring[(entry.wall+1)%ring.length];
    if(!a||!b||!Number.isFinite(entry.w)) continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(!length) continue;
    const t=Math.max(0,Math.min(entry.t||0,length-entry.w))+entry.w/2;
    const center=[a[0]+t*dx/length,a[1]+t*dy/length];
    const sides=[-1,1].map(s=>[center[0]+s*dy/length*(radius+step/2),center[1]-s*dx/length*(radius+step/2)]);
    const point=sides.find(p=>inside(p,ring));
    if(point) portals.push({point,center,type:entry.type,wid:entry.wid,portalKey:entry.portalKey});
  }
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);
  const cells=new Map();
  for(let i=0;x0+i*step<=Math.max(...xs);i++) for(let j=0;y0+j*step<=Math.max(...ys);j++) {
    const point=[x0+i*step,y0+j*step];
    if(valid(point)) cells.set(i+','+j,{i,j,point});
  }
  function nearby(target,distance,predicate=valid) {
    return [...cells.values()].filter(({point})=>Math.hypot(point[0]-target[0],point[1]-target[1])<=distance &&
      [0.25,0.5,0.75].every(t=>predicate([point[0]+t*(target[0]-point[0]),point[1]+t*(target[1]-point[1])])));
  }
  const components=new Map();
  let label=0;
  for(const [key,cell] of cells) {
    if(components.has(key)) continue;
    const queue=[cell];
    components.set(key,++label);
    for(let k=0;k<queue.length;k++) {
      const current=queue[k];
      for(const [di,dj] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const nextKey=(current.i+di)+','+(current.j+dj), next=cells.get(nextKey);
        if(!next||components.has(nextKey)) continue;
        if(!valid([(current.point[0]+next.point[0])/2,(current.point[1]+next.point[1])/2])) continue;
        components.set(nextKey,label);
        queue.push(next);
      }
    }
  }
  const labels=neighbors=>[...new Set(neighbors.map(p=>components.get(p.i+','+p.j)))];
  return {
    portals:portals.map(p=>({...p,components:valid(p.point)?labels(nearby(p.point,step*1.5)):[]})),
    cells:[...cells.entries()].map(([key,{point}])=>({point,component:components.get(key)})),
    approaches:items.map(item=>{
      const policy=approachPolicy(item,items);
      const sides=policy.sides.map(edge=>{
        const positions=probes(item,edge,settings);
        const clear=positions.filter(valid);
        const obstruction=positions.filter(p=>!valid(p)).map(p=>({
          point:p,
          wall:!inside(p,ring)||touches(edgeDistance(p,ring)),
          items:relevant.filter((_,i)=>inside(p,obstacles[i])||touches(edgeDistance(p,obstacles[i])))
            .map(i=>i.id).filter(id=>id!=null),
          fixed:fixed.some(o=>inside(p,o)||touches(edgeDistance(p,o)))
        }));
        return {edge,probes:positions,clear:clear.length,obstruction,components:labels(clear.flatMap(point=>nearby(point,extra)))};
      });
      return {id:item.id,kind:policy.kind,parent:policy.parent,sides,components:[...new Set(sides.flatMap(s=>s.components))]};
    })
  };
}

function apartmentReport(rooms, items, settings=config) {
  const connected=withSharedPortals(rooms);
  const reports=connected.map(room=>roomRoute(room,items.filter(i=>i.room===room.id),settings));
  const graph=new Map(), ready=[];
  function widthTolerance(i,j,wid) {
    return Math.max(...[rooms[i],rooms[j]].map(r=>r.wallT?.[r.wids?.indexOf(wid)]||r.thickness||0));
  }
  const key=(room,component)=>room+':'+component;
  reports.forEach((report,i)=>{
    for(const portal of report.portals) {
      if(portal.type==='entry') ready.push(...portal.components.map(c=>key(i,c)));
      reports.forEach((other,j)=>{
        if(i===j) return;
        for(const target of other.portals) {
          if(portal.type==='entry'||target.type==='entry')continue;
          if(portal.portalKey||target.portalKey) {
            if(!portal.portalKey || portal.portalKey!==target.portalKey)continue;
          } else if(!portal.wid||portal.wid!==target.wid ||
                    Math.hypot(portal.center[0]-target.center[0],portal.center[1]-target.center[1])>widthTolerance(i,j,portal.wid)) continue;
          for(const c of portal.components) {
            const from=key(i,c);
            graph.set(from,[...(graph.get(from)||[]),...target.components.map(t=>key(j,t))]);
          }
        }
      });
    }
  });
  const seen=new Set(ready);
  for(let i=0;i<ready.length;i++) for(const next of graph.get(ready[i])||[]) {
    if(!seen.has(next)){seen.add(next);ready.push(next);}
  }
  const entranceKnown=reports.some(r=>r.portals.some(p=>p.type==='entry'));
  const roomReports=reports.map((r,i)=>{
    const reached=c=>seen.has(key(i,c));
    const status=!entranceKnown?'unknown':r.cells.some(c=>reached(c.component))?'passed':'blocked';
    return {room:rooms[i].id,status,
      portals:r.portals.map(p=>({...p,reachable:p.components.some(reached)})),
      cells:r.cells.map(c=>({...c,reachable:reached(c.component)})),
      approaches:r.approaches.map(a=>{
        const parent=a.parent&&r.approaches.find(other=>other.id===a.parent);
        const evaluated=parent||a;
        const status=approachStatus(evaluated,reached,entranceKnown);
        const sides=evaluated.sides.map(side=>({...side,reachable:side.components.some(reached)}));
        const reason=parent?'linked_to_working_item':(status==='passed'||status==='not_applicable')?null:
          !entranceKnown?'missing_entrance':sides.every(side=>!side.clear)?'no_clear_working_probe':
          sides.every(side=>!side.components.length)?'no_grid_connection':'required_side_not_reached';
        return {room:rooms[i].id,id:a.id,status,kind:a.kind,parent:a.parent,reason,sides};
      })};
  });
  return {entranceKnown,rooms:roomReports,items:roomReports.flatMap(r=>r.approaches)};
}
function apartmentRoutes(rooms,items,settings=config) {
  return apartmentReport(rooms,items,settings).items;
}
module.exports={inside,edgeDistance,routeObstacle,accessPoints,fixedFloorFootprints,roomRoute,apartmentReport,apartmentRoutes};
