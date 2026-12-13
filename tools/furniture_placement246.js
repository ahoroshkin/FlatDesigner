/* Move the entire footprint up to the finished face, with the original grab offset. */
function furnitureBound246(it) {
  return furnitureSolid242(it) || it.type === "gkbox" && it.x != null && it.y != null;
}

function furnitureWallFootprint246(it, owner) {
  const frame = footprint242(it);
  if (it.type !== "inst") return frame;
  const {box, bowlD, bowlW} = instP(it);
  const B = furnBox(it);
  const front = Math.max(B.d, box.on ? +box.d || 0 : 0);
  const back = [(B.back[0][0]+B.back[1][0])/2, (B.back[0][1]+B.back[1][1])/2];
  const at = (u,v) => [back[0]+B.u[0]*u+B.v[0]*v, back[1]+B.u[1]*u+B.v[1]*v];
  const rect = (u0,u1,v0,v1) => [at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)];
  let bowl = null;
  if (+bowlD>0 && +bowlW>0) {
    const half=bowlW/2, depth=+bowlD;
    bowl = [at(-half*.8,front)];
    for(let k=0;k<=10;k++) {
      const angle=Math.PI*(1-k/10);
      bowl.push(at(Math.cos(angle)*half,front+depth*(.35+Math.sin(angle)*.65)));
    }
    bowl.push(at(half*.8,front));
  }
  let cabinet = null;
  if (box.on && +box.d > 0) {
    if (box.full && owner) {
      const wall = furnWall(owner,it);
      if (wall != null && !wallOpen(owner,wall)) {
        const a = owner.points[wall], b = owner.points[(wall+1)%owner.points.length];
        const frontPoint = q => [q[0]+B.v[0]*box.d,q[1]+B.v[1]*box.d];
        cabinet = [a,b,frontPoint(b),frontPoint(a)];
      }
    }
    if (!cabinet) {
      const [left,right] = instEdges(box);
      if (right>left) cabinet = rect(left,right,0,+box.d);
    }
  }
  return [frame,bowl,cabinet].filter(Boolean);
}

function furnitureMoveGuard246(p, r, it) {
  const project = p.netReady ? p : {...p, rooms:[r]};
  const floors = new Map();
  const check = next => {
    const z = furnitureZ242(next).join(":");
    if (!floors.has(z)) floors.set(z,freeFloor242(project,next));
    return furnitureConflicts242(project,next,it.id,floors.get(z),r);
  };
  return check;
}

function furnitureFits246(check,next,allowed) {
  return check(next).every(hit => hit.area <= (allowed.get(hit.key)||0)+1e-5);
}

function furnitureSweep246(it,target,check,allowed) {
  const base = {x:+it.x, y:+it.y, mount:+it.mount||0};
  const dx = target.x-base.x, dy = target.y-base.y, dh = (target.mount??base.mount)-base.mount;
  const steps = Math.max(1,Math.min(128,Math.ceil(Math.hypot(dx,dy,dh)/35)));
  const at = f => ({...it,x:base.x+dx*f,y:base.y+dy*f,mount:base.mount+dh*f});
  let low = 0;
  for (let step=1;step<=steps;step++) {
    let high = step/steps;
    if (furnitureFits246(check,at(high),allowed)) { low=high; continue; }
    for (let pass=0;pass<14;pass++) {
      const middle=(low+high)/2;
      if (furnitureFits246(check,at(middle),allowed)) low=middle;
      else high=middle;
    }
    break;
  }
  return {pose:at(low), reached:low===1};
}

function furnitureWallCandidates246(r,it,target,limit,align,contactOnly=false) {
  const candidates = [];
  for (let i=0;i<r.points.length;i++) {
    if (wallOpen(r,i)) continue;
    const a=r.points[i], b=r.points[(i+1)%r.points.length];
    const d=segDir(r.points,i), n=outNormal(r.points,i).map(x=>-x);
    const dot = (q,u) => (q[0]-a[0])*u[0]+(q[1]-a[1])*u[1];
    const pose={...it,...target};
    if (align) pose.ang=Math.atan2(-n[0],n[1])*180/Math.PI;
    const shapeOf = value => value.type==="inst" ? furnitureWallFootprint246(value).flat() : footprint242(value);
    const B=furnBox(pose);
    if (!align && Math.max(Math.abs(B.u[0]*d[0]+B.u[1]*d[1]),Math.abs(B.v[0]*d[0]+B.v[1]*d[1]))<.985) continue;
    const shape=shapeOf(pose), gap=Math.min(...shape.map(q=>dot(q,n)));
    if (Math.abs(gap)>limit) continue;
    if (contactOnly && (gap>=0 || Math.abs(Math.min(...shapeOf(it).map(q=>dot(q,n))))>1)) continue;
    const L=segLen(r.points,i), along=shape.map(q=>dot(q,d));
    const lo=Math.min(...along), hi=Math.max(...along);
    if (hi<1||lo>L-1) continue;
    let slide=0;
    if (align) {
      if (hi-lo>L+.01) continue;
      slide=clamp(0,-lo,L-hi);
    }
    pose.x+=n[0]*(.01-gap)+d[0]*slide;
    pose.y+=n[1]*(.01-gap)+d[1]*slide;
    candidates.push({pose,i,distance:Math.hypot(gap,slide)});
  }
  return candidates.sort((a,b)=>a.distance-b.distance);
}

function moveFurniture246(r,it,target,magnet=false) {
  const check=furnitureMoveGuard246(S.project,r,it);
  const allowed=new Map(check(it).map(hit=>[hit.key,hit.area]));
  let choice=null;
  if (magnet) {
    const range=clamp(11/Math.max(.001,S.view.s),30,90);
    for (const candidate of furnitureWallCandidates246(r,it,target,range,false)) {
      if (furnitureFits246(check,candidate.pose,allowed)) {
        const move=furnitureSweep246(it,candidate.pose,check,allowed);
        if (move.reached) { choice=move; break; }
      }
    }
  }
  let move=choice||furnitureSweep246(it,target,check,allowed);
  if (magnet && !move.reached) {
    for (const {pose} of furnitureWallCandidates246(r,move.pose,target,Infinity,false,true)) {
      const slide=furnitureSweep246(move.pose,pose,check,allowed);
      const distance = q => Math.hypot(q.x-target.x,q.y-target.y);
      if (distance(slide.pose)<distance(move.pose)) move=slide;
    }
  }
  Object.assign(it,{x:move.pose.x,y:move.pose.y});
  if (target.mount!=null) it.mount=move.pose.mount;
  return move.reached;
}

function furnitureToWall246(r,it,wall) {
  const check=furnitureMoveGuard246(S.project,r,it);
  const allowed=new Map(check(it).filter(hit=>hit.key!=="wall").map(hit=>[hit.key,hit.area]));
  const candidates=furnitureWallCandidates246(r,it,{x:it.x,y:it.y},Infinity,true);
  for (const candidate of candidates) {
    if (wall != null && candidate.i!==wall) continue;
    if (!furnitureFits246(check,candidate.pose,allowed)) continue;
    Object.assign(it,{x:candidate.pose.x,y:candidate.pose.y,ang:candidate.pose.ang});
    return candidate.i;
  }
  return null;
}

function selectedFurnitureHandle246(sp,elevation) {
  const r=room(), it=S.sel?.kind==="item" && r?.items[S.sel.i], c=it && byType[it.type];
  if (!c?.furn || it.x==null || !layerOnIt(r,it) || !layerEditable195(r,it)) return null;
  if (!elevation) {
    const plane=planeMode();
    if (plane && itemPlane(r,it)!==plane) return null;
    const p=W2S(S.view,[it.x,it.y]);
    return Math.hypot(p[0]-sp[0],p[1]-sp[1]) <= Math.max(16,10*zoomFactor(S.view)+6)
      ? {kind:"item",i:S.sel.i,moveHandle:true} : null;
  }
  const W=wallRoom(r), k=wrK(W), item=W.items[S.sel.i];
  if (furnWall(W,item)!==k) return null;
  const span=furnSpan(W,item,k), H=r.ceiling||2700;
  const bottom=clamp(+it.mount||0,0,H), top=clamp(bottom+Math.max(20,+it.h||600),0,H);
  if (!span || span.t2-span.t1<10 || top-bottom<10) return null;
  const p=W2SW(S.view,(span.t1+span.t2)/2,furnHY(it,bottom,top));
  return Math.hypot(p[0]-sp[0],p[1]-sp[1])<=16 ? {kind:"furnw",i:S.sel.i,moveHandle:true} : null;
}
