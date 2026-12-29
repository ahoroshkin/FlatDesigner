const {footprint, overlapArea, outsideArea} = require('./geometry-core.cjs');

// Experimental rectangular operating envelopes. A hinge or product sweep
// requires measured hardware geometry and is reported as unknown separately.
const config=require('./ergonomics-experimental.json');
const depths=config.operating_depths_mm;
function operatingZones(room, items) {
  const issues=[], unknown=[], wallIssues=[];
  const obstacles=items.filter(item=>item.room===room.id);
  for(const item of obstacles) {
    const depth=depths[item.type];
    if(!depth) continue;
    const angle=item.ang*Math.PI/180, distance=(item.d+depth)/2;
    const zone=footprint({...item,x:item.x-Math.sin(angle)*distance,
      y:item.y+Math.cos(angle)*distance,d:depth});
    // Keep this separate from historical opening-envelope collisions so old
    // comparison tables remain comparable. Newly proposed poses must not
    // create a wall-facing operating envelope.
    if(!['bed2','sofa','dtable','dtableR'].includes(item.type)){
      const area=outsideArea(zone,room.points);
      if(area>1)wallIssues.push({item:item.id,code:'operating_zone_outside_room',areaMm2:Math.round(area)});
    }
    for(const other of obstacles) {
      const ownSeat=['dtable','dtableR'].includes(item.type) && other.type==='chair' && item.groupId && item.groupId===other.groupId;
      if(other!==item && !ownSeat && other.type!=='rug' && Math.min(item.mount+item.h,other.mount+other.h)>Math.max(item.mount,other.mount)
          && overlapArea(zone,footprint(other))>1) issues.push({item:item.id,blocking:other.id,code:'operating_clearance'});
    }
    unknown.push({item:item.id,code:'manufacturer_sweep_unknown'});
  }
  for(const opening of room.fixed||[]) {
    if(!['door','entry','arch'].includes(opening.type)) continue;
    const ring=room.points, a=ring[opening.wall], b=ring[(opening.wall+1)%ring.length];
    if(!a||!b||!Number.isFinite(opening.w)) {unknown.push({code:'opening_geometry_unknown'});continue;}
    const dx=b[0]-a[0],dy=b[1]-a[1], length=Math.hypot(dx,dy);
    if(!length) continue;
    const winding=ring.reduce((sum,[x,y],i)=>{const [u,v]=ring[(i+1)%ring.length];return sum+x*v-y*u;},0);
    const side=Math.sign(winding);
    const along=Math.max(0,Math.min(opening.t||0,length-opening.w))+opening.w/2;
    const d=opening.swingDir==='out'||opening.type==='arch'?config.door_approach_mm:Math.max(config.door_approach_mm,opening.w);
    const zone=footprint({x:a[0]+dx/length*along-dy/length*side*d/2,
      y:a[1]+dy/length*along+dx/length*side*d/2,w:opening.w,d,ang:Math.atan2(dy,dx)*180/Math.PI});
    for(const item of obstacles) {
      if(item.mount<(opening.oh||2100) && overlapArea(zone,footprint(item))>1)
        issues.push({item:item.id,code:'door_approach_or_sweep'});
    }
  }
  return {issues,unknown,wallIssues};
}
module.exports={operatingZones};
