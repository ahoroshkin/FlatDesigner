/* v295: wall zone editing uses the same merged-wall coordinates as its elevation. */
function tileZoneOnSide297(r,z){
 const TS=tileSideOf(r,+z.wall||0),e=clamp(+z.wall||0,0,r.points.length-1),off=TS.W.__off?.[e]||0;
 return {...z,wall:TS.e0,t1:(+z.t1||0)+off,t2:(+z.t2||0)+off,...(r.wids?{wid:r.wids[TS.e0]}:{})};
}
function tileDragBounds297(Z,corner,cur,start,L,H){
 const lo=Math.min(Z.t1,Z.t2),hi=Math.max(Z.t1,Z.t2),bottom=Math.min(Z.h1,Z.h2),top=Math.max(Z.h1,Z.h2);
 const edge=(x,max)=>x<=5?0:x>=max-5?max:clamp(snap(x),0,max);
 if(corner==null){const w=Math.min(L,hi-lo),hh=Math.min(H,top-bottom),t1=clamp(lo+snap(cur[0]-start[0]),0,Math.max(0,L-w)),h1=clamp(bottom+snap(cur[1]-start[1]),0,Math.max(0,H-hh));return {t1,t2:t1+w,h1,h2:h1+hh};}
 const fx=corner===0||corner===3?hi:lo,fy=corner===0||corner===1?top:bottom;
 const nt=edge(cur[0],L),nh=edge(cur[1],H);
 return {t1:Math.min(fx,nt),t2:Math.max(fx,nt),h1:Math.min(fy,nh),h2:Math.max(fy,nh)};
}
function tileHandleOnSide297(r,i,T,sp,sel){
 if(sel?.kind!=='tile')return null;
 const z=(r.tiles||[]).find(z=>+z.wall===i&&z.id===sel.id);if(!z)return null;
 const F=tileCfg(z),a=Math.min(F.t1,F.t2),b=Math.max(F.t1,F.t2),c=Math.min(F.h1,F.h2),d=Math.max(F.h1,F.h2);
 const cs=[[a,c],[b,c],[b,d],[a,d]];
 for(let k=0;k<4;k++){const p=W2SW(T,...cs[k]);if(Math.hypot(p[0]-sp[0],p[1]-sp[1])<20)return {kind:'tileh',id:z.id,corner:k};}return null;
}
