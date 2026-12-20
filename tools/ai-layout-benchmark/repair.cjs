const {footprint, outsideArea, collision} = require('./geometry-core.cjs');

function repairLayout(room, items, {maxShift = 150} = {}) {
  const result = items.map(item=>({...item}));
  const fixed = (room.fixed || []).filter(o=>['x','y','w','d','h'].every(k=>Number.isFinite(o[k])))
    .map(o=>({ang:0,mount:0,...o}));
  const changes = [];
  const offsets = [0,-25,25,-50,50,-100,100,-150,150];
  const angles = new Set(room.points.map(([x,y],i)=>{
    const [ex,ey] = room.points[(i+1)%room.points.length];
    return Math.atan2(ey-y,ex-x)*180/Math.PI;
  }));
  function fitsPose(item, obstacles) {
    const box = footprint(item);
    return item.mount>=0 && item.mount+item.h<=room.ceiling &&
      outsideArea(box,room.points)<=1 && obstacles.every(o=>!collision(item,o,box));
  }
  for(const [index,item] of result.entries()) {
    if(item.locked || item.fixed) continue;
    const obstacles = [...fixed,...result.filter((_,i)=>i!==index)];
    if(fitsPose(item,obstacles)) continue;
    const candidates = [];
    for(const ang of [item.ang,...angles]) {
      const turn = Math.abs(((ang-item.ang)%360+540)%360-180);
      if(turn>15) continue;
      for(const dx of offsets) for(const dy of offsets) {
        const shift = Math.hypot(dx,dy);
        if(shift<=maxShift) candidates.push({pose:{...item,x:item.x+dx,y:item.y+dy,ang},cost:shift+turn});
      }
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    const match = candidates.find(({pose})=>fitsPose(pose,obstacles));
    if(match) {
      result[index] = match.pose;
      changes.push({index,before:item,after:match.pose});
    }
  }
  return {items:result,changes};
}
module.exports = {repairLayout};
