const {roomRoute}=require('./routing.cjs');
const {withSharedPortals}=require('./portals.cjs');
const {footprint,overlapArea}=require('./geometry-core.cjs');
const config=require('./ergonomics-experimental.json');

function reserveRoutes(rooms, mode=0) {
  return withSharedPortals(rooms).map(room=>{
    const route=roomRoute(room,[]);
    const terminals=route.portals.filter(p=>p.components.length);
    const points=[];
    const step=config.grid_mm;
    const gridKey=([x,y])=>Math.round(x/step)+':'+Math.round(y/step);
    const cells=new Map(route.cells.map(c=>[gridKey(c.point),c]));
    const nearest=portal=>route.cells.filter(c=>portal.components.includes(c.component))
      .reduce((best,c)=>!best||Math.hypot(c.point[0]-portal.point[0],c.point[1]-portal.point[1])<
        Math.hypot(best.point[0]-portal.point[0],best.point[1]-portal.point[1])?c:best,null);
    const root=terminals[0];
    if(root){
      const start=nearest(root);
      if(start){
        points.push({point:root.point,previous:start.point});
        for(const target of terminals.slice(1)) {
          const end=nearest(target);
          if(!end||end.component!==start.component)continue;
          const dirs=mode%2?[[0,1],[0,-1],[1,0],[-1,0]]:[[1,0],[-1,0],[0,1],[0,-1]];
          const pending=[start], parent=new Map([[gridKey(start.point),null]]);
          const endKey=gridKey(end.point);
          for(let head=0;head<pending.length&&!parent.has(endKey);head++) {
            const c=pending[head];
            for(const [x,y] of dirs) {
              const key=gridKey([c.point[0]+x*step,c.point[1]+y*step]);
              const next=cells.get(key);
              if(!next||next.component!==start.component||parent.has(key))continue;
              parent.set(key,c);
              pending.push(next);
            }
          }
          if(!parent.has(endKey))continue;
          points.push({point:target.point,previous:end.point});
          for(let current=end;parent.get(gridKey(current.point));){
            const previous=parent.get(gridKey(current.point));
            points.push({point:current.point,previous:previous.point});
            current=previous;
          }
        }
      }
    }
    const envelopes=points.map(({point:[x,y],previous:[a,b]})=>{
      const dx=x-a,dy=y-b;
      return footprint({x:(x+a)/2,y:(y+b)/2,w:Math.hypot(dx,dy)+config.passage_mm,
        d:config.passage_mm,ang:Math.atan2(dy,dx)*180/Math.PI});
    });
    return {room,points,envelopes};
  });
}

function respectsReservation(item, envelopes) {
  if(item.mount>=config.obstacle_height_mm)return true;
  const box=footprint(item);
  return envelopes.every(zone=>overlapArea(zone,box)<=1);
}

module.exports={reserveRoutes,respectsReservation};
