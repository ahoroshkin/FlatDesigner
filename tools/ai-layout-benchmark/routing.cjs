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
  const box=footprint(item), radius=settings.passage_mm/2;
  const sides=item.type==='bed2'?[1,3]:item.type==='dtable'?[0,1,2,3]:[2];
  return sides.flatMap(i=>{
    const a=box[i], b=box[(i+1)%4], dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
    return [0.25,0.5,0.75].map(t=>[a[0]+t*dx+dy/length*radius,a[1]+t*dy-dx/length*radius]);
  });
}

function roomRoute(room, items, settings=config) {
  const {grid_mm:step, passage_mm:width, approach_extra_mm:extra}=settings;
  const radius=width/2;
  const ring=room.points;
  const relevant=items.filter(i=>i.mount<settings.obstacle_height_mm);
  const obstacles=relevant.map(footprint);
  const valid=p=>inside(p,ring)&&edgeDistance(p,ring)>=radius&&
    obstacles.every(o=>!inside(p,o)&&edgeDistance(p,o)>=radius);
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
    if(point) portals.push({point,center,type:entry.type,wid:entry.wid});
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
    approaches:relevant.map(item=>({id:item.id,components:labels(accessPoints(item,settings)
      .flatMap(point=>nearby(point,extra)))}))
  };
}

function apartmentRoutes(rooms, items, settings=config) {
  const reports=rooms.map(room=>roomRoute(room,items.filter(i=>i.room===room.id),settings));
  const graph=new Map(), ready=[];
  const key=(room,component)=>room+':'+component;
  reports.forEach((report,i)=>{
    for(const portal of report.portals) {
      if(portal.type==='entry') ready.push(...portal.components.map(c=>key(i,c)));
      reports.forEach((other,j)=>{
        if(i===j) return;
        for(const target of other.portals) {
          if(portal.type==='entry'||target.type==='entry')continue;
          if(!(portal.wid&&portal.wid===target.wid) &&
            Math.hypot(portal.center[0]-target.center[0],portal.center[1]-target.center[1])>settings.passage_mm) continue;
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
  return reports.flatMap((r,i)=>r.approaches.map(a=>({room:rooms[i].id,id:a.id,
    status:!entranceKnown?'unknown':a.components.some(c=>seen.has(key(i,c)))?'passed':'blocked'})));
}

module.exports={accessPoints,roomRoute,apartmentRoutes};
