const config=require('./ergonomics-experimental.json');
const {respectsReservation}=require('./reservation.cjs');
const {approachStatus}=require('./work-sides.cjs');
const {roomRoute}=require('./routing.cjs');
const {footprint, outsideArea, collision} = require('./geometry-core.cjs');

// Preference supplies a center and angle. Zone, if supplied, is a polygon in world coordinates.
function findPositions(room, item, placed = [], {limit = 8, zone = room.points, access = false, reservations = []} = {}) {
  const ring = room.points;
  const obstacles = [...placed, ...(room.fixed || [])].filter(o =>
    o !== item && (item.id == null || o.id !== item.id) &&
    ['x','y','w','d','h'].every(key => Number.isFinite(o[key])))
    .map(o => ({mount:0, ang:0, ...o}));
  const axes = ring[0].map((_, axis) => ring.map(point => point[axis]));
  const [left, top] = axes.map(values => Math.min(...values));
  const [right, bottom] = axes.map(values => Math.max(...values));
  const preferred = {x:(left+right)/2, y:(top+bottom)/2, ang:0, ...item};
  const candidates = [preferred];
  const count = 16;
  const angles = new Set([0,90,preferred.ang]);
  for (const [i,[x,y]] of ring.entries()) {
    const [ex,ey] = ring[(i+1)%ring.length];
    const length = Math.hypot(ex-x,ey-y);
    if (!length) continue;
    const dx = (ex-x)/length, dy = (ey-y)/length;
    const ang = Math.atan2(dy,dx)*180/Math.PI;
    angles.add(ang);
    const start = item.w/2;
    const end = length-start;
    if (end < start) continue;
    for (let j=0;j<=count;j++) {
      const along = start+(end-start)*j/count;
      for (const side of [-1,1]) {
        const offset = side*(item.d/2+0.01);
        candidates.push({...preferred,x:x+dx*along-dy*offset,y:y+dy*along+dx*offset,ang:ang+(side<0?180:0)});
      }
    }
  }
  for(const ang of angles) for(let i=0;i<=count;i++) for(let j=0;j<=count;j++) {
    candidates.push({...preferred,x:left+(right-left)*i/count,y:top+(bottom-top)*j/count,ang});
  }
  const score = p => Math.hypot(p.x-preferred.x,p.y-preferred.y)+
    Math.abs(((p.ang-preferred.ang)%360+540)%360-180);
  candidates.sort((a,b)=>score(a)-score(b));
  const seen = new Set(), result = [];
  let accessChecks=0;
  for (const candidate of candidates) {
    if(result.length>=limit) break;
    const key = [candidate.x,candidate.y,((candidate.ang%360)+360)%360].map(x=>x.toFixed(2)).join(',');
    if(seen.has(key)) continue;
    seen.add(key);
    const box = footprint(candidate);
    if(candidate.mount<0 || candidate.mount+candidate.h>room.ceiling ||
       outsideArea(box,ring)>1 || (zone!==ring && outsideArea(box,zone)>1) ||
       obstacles.some(o=>collision(candidate,o,box))) continue;
    if(reservations.length && !respectsReservation(candidate,reservations))continue;
    if(access) {
      if(++accessChecks>config.pose_access_checks)break;
      const marker=Symbol();
      const route=roomRoute(room,[...obstacles,{...candidate,id:marker}]);
      const approach=route.approaches.find(a=>a.id===marker);
      const entrances=route.portals.flatMap(portal=>portal.components);
      const status=approach?approachStatus(approach,c=>entrances.includes(c),route.portals.length>0):'unknown';
      if(status==='blocked') continue;
      candidate.access=status;
    }
    result.push(candidate);
  }
  return result;
}

module.exports = {findPositions};
