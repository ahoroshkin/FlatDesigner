const OPENINGS = new Set(['entry','door','arch']);

function edge(room, index) {
  const a=room.points[index], b=room.points[(index+1)%room.points.length];
  if(!a||!b)return null;
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  return length?{a,length,dx:dx/length,dy:dy/length}:null;
}

// The editor stores an opening on one face of a shared wall. Its offset is
// measured from that interior edge's start, not from the network wall node.
function withSharedPortals(rooms) {
  const copies=rooms.map(room=>({...room,fixed:[...(room.fixed||[])]}));
  for(const [index,room] of rooms.entries()) for(const opening of room.fixed||[]) {
    if(!OPENINGS.has(opening.type)||opening.type==='entry'||!Number.isFinite(opening.w))continue;
    const source=edge(room,opening.wall);
    const wid=opening.wid||room.wids?.[opening.wall];
    if(!source||!wid||!rooms.some((r,j)=>j!==index&&r.wids?.includes(wid)))continue;
    const width=Math.min(opening.w,source.length);
    const offset=Math.max(0,Math.min(opening.t||0,source.length-width));
    const endpoints=[offset,offset+width].map(t=>[source.a[0]+source.dx*t,source.a[1]+source.dy*t]);
    const local=room.fixed.indexOf(opening);
    if(copies[index].fixed[local].portalKey)continue;
    const portalKey=[wid,index,opening.wall,offset,width].join(':');
    copies[index].fixed[local]={...opening,portalKey};
    for(const [j,target] of copies.entries()) {
      if(j===index)continue;
      for(const [k,id] of (target.wids||[]).entries()) {
        if(id!==wid)continue;
        const face=edge(target,k);
        if(!face)continue;
        const projected=endpoints.map(([x,y])=>(x-face.a[0])*face.dx+(y-face.a[1])*face.dy).sort((a,b)=>a-b);
        const start=Math.max(0,projected[0]),end=Math.min(face.length,projected[1]);
        if(end<=start)continue;
        const explicit=target.fixed.findIndex(o=>!o.inherited&&OPENINGS.has(o.type)&&o.wall===k&&
          Math.min(end,(o.t||0)+o.w)>Math.max(start,o.t||0));
        if(explicit>=0){
          target.fixed[explicit]={...target.fixed[explicit],portalKey};
          continue;
        }
        target.fixed.push({...opening,wall:k,t:start,w:end-start,portalKey,inherited:true,
          swingDir:opening.type==='door'?(opening.swingDir==='out'?'in':'out'):opening.swingDir});
      }
    }
  }
  return copies;
}

module.exports={withSharedPortals};
