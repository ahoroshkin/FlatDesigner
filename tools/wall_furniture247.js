/* Capture contact against the last room contours, before rebuilding wall faces. */
function wallFurnitureSnapshot247(p) {
  const rooms = (p.rooms||[]).map(r=>({...r, items:(r.items||[]).map(it=>({...it}))}));
  return {...p, rooms};
}

function wallFootprint247(r,it) {
  return it.type==="inst" ? furnitureWallFootprint246(it,r) : [footprint242(it)];
}

function wallFurnitureContacts247(r,it) {
  if (!r.wids) return [];
  const corners=wallFootprint247(r,it).flat(), box=furnBox(it);
  const contacts=[];
  for(let i=0;i<r.points.length;i++){
    const wid=r.wids[i];
    if(!wid||wallOpen(r,i)) continue;
    const a=r.points[i], b=r.points[(i+1)%r.points.length];
    const d=segDir(r.points,i), n=outNormal(r.points,i), length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<1) continue;
    const range=corners.map(q=>(q[0]-a[0])*d[0]+(q[1]-a[1])*d[1]);
    const overlap=Math.min(length,Math.max(...range))-Math.max(0,Math.min(...range));
    const gap=Math.min(...corners.map(q=>wallDist(r,i,q)));
    if(overlap<Math.min(20,length/2)||gap < -15 || gap > 20) continue;
    const rear=-(box.v[0]*n[0]+box.v[1]*n[1])>.98;
    contacts.push({wid,n,gap:Math.max(.02,gap),rank:Math.abs(gap)+(rear?0:8)});
  }
  return contacts.sort((a,b)=>a.rank-b.rank);
}

function wallFurnitureShift247(before,r,it) {
  const old=before.rooms.find(room=>room.id===r.id), original=old?.items.find(x=>x.id===it.id);
  if(!old||!original||!old.points?.length||!r.wids) return null;
  const contacts=wallFurnitureContacts247(old,original).flatMap(contact=>{
    const i=r.wids.indexOf(contact.wid);
    return i>=0&&!wallOpen(r,i) ? [{...contact,i,n:outNormal(r.points,i)}] : [];
  });
  const primary=contacts[0];
  if(!primary) return null;
  const secondary=contacts.find(q=>Math.abs(primary.n[0]*q.n[0]+primary.n[1]*q.n[1])<.75);
  const getDelta=contact=>{
    const oldIndex=old.wids.indexOf(contact.wid);
    const oldGap=Math.min(...wallFootprint247(old,original).flat().map(q=>wallDist(old,oldIndex,q)));
    const newGap=Math.min(...wallFootprint247(r,it).flat().map(q=>wallDist(r,contact.i,q)));
    return Math.abs(newGap-oldGap)<.05?0:newGap-contact.gap;
  };
  const n=primary.n, a=getDelta(primary);
  let dx=n[0]*a, dy=n[1]*a;
  if(secondary){
    const m=secondary.n,b=getDelta(secondary),det=n[0]*m[1]-n[1]*m[0];
    dx=(a*m[1]-n[1]*b)/det;
    dy=(n[0]*b-a*m[0])/det;
  }
  if(Math.hypot(dx,dy)<.05) return null;
  return {r,it,original,old,x:it.x+dx,y:it.y+dy};
}

function settleWallFurniture247(p,before) {
  const moves=[];
  for(const r of p.rooms||[]){
    if(!(r.points?.length>=3)) continue;
    for(const it of r.items||[]){
      if(!furnitureBound246(it)) continue;
      const move=wallFurnitureShift247(before,r,it);
      if(move) moves.push(move);
    }
  }
  if(!moves.length) return;
  for(const m of moves){
    m.base=[m.it.x,m.it.y];
    const baseline=furnitureConflicts242(before,m.original,m.original.id,null,m.old);
    m.allowed=new Map(baseline.filter(x=>x.key!=="wall").map(x=>[x.key,x.area]));
    Object.assign(m.it,{x:m.x,y:m.y});
  }
  let pending=moves, blocked=0;
  // Validate the proposed positions together so a row of units can move with one wall.
  // If one cannot move, check the remaining positions against the recovered layout.
  while(pending.length){
    const failed=pending.filter(m=>!furnitureFits246(furnitureMoveGuard246(p,m.r,m.it),m.it,m.allowed));
    if(!failed.length) break;
    const failedSet=new Set(failed);
    for(const m of failed) [m.it.x,m.it.y]=m.base;
    blocked+=failed.length;
    pending=pending.filter(m=>!failedSet.has(m));
  }
  if(p===S.project){
    seedCollision242(p);
    if(blocked&&!S.quiet) hint(`У стены не хватило места для ${blocked} об. Проверьте расстановку.`,4200);
  }
}

function furnitureWallDepth247(p,r,it,floors) {
  const z=furnitureZ242(it).join(":");
  if(!floors.has(z)) floors.set(z,freeFloor242(p,it));
  const footprint=region242(wallFootprint247(r,it));
  const outside=polygonClipping.difference(footprint,floors.get(z));
  if(area242(outside)<=1) return 0;
  let depth=0;
  for(const q of outside.flat(2)){
    const gap=Math.min(...r.points.map((a,i)=>projSeg(q,a,r.points[(i+1)%r.points.length]).dist));
    depth=Math.max(depth,gap);
  }
  return depth;
}

function furnitureWallIssues247(p,r,add,goItem) {
  const floors=new Map(), project=p.netReady?p:{...p,rooms:[r]};
  for(const [i,it] of (r.items||[]).entries()){
    if(!furnitureBound246(it)||it.type==="inlet") continue;
    const depth=furnitureWallDepth247(project,r,it,floors);
    if(depth>1) add("warn",`${byType[it.type].n} («${r.name}»): заходит за чистовую грань стены до ${Math.ceil(depth)} мм`,goItem(r,i));
  }
}
