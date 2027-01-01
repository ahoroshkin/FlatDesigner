/* Local planner: sofa + wall-mounted TV.
 * All geometry in mm. Positive local Y is the visible front of both objects.
 * Values below are configurable design heuristics, not accessibility standards.
 */
import {wallsOf,roomPolygon,inside,wallBox,validBox,boxInRoom,boxesOverlap,heightOverlap} from './geometry.mjs';

export const VIEWING_DEFAULTS=Object.freeze({
 minDistanceRatio:1.5,maxDistanceRatio:3.5,preferredDistanceRatio:2.2,
 maxSeatAngleDeg:25,maxScreenAngleDeg:25,maxVerticalAngleDeg:20,eyeHeightMm:1050,
 maxCandidates:8,wallGapMm:3
});
const type=i=>String(i?.semanticType??i?.type??'');
const ids=(a,b)=>String(a?.roomId)===String(b?.roomId);
const sameRoom=(a,b)=>a?.roomId==null||b?.roomId==null||ids(a,b);
const theta=i=>Number(i.ang??i.rot??i.rotation??0)*Math.PI/180;
const forward=i=>[-Math.sin(theta(i)),Math.cos(theta(i))];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const point=(i,x,y)=>{const a=theta(i);return [i.x+x*Math.cos(a)-y*Math.sin(a),i.y+x*Math.sin(a)+y*Math.cos(a)];};
const norm=a=>Math.hypot(...a);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const angleBetween=(u,v)=>Math.acos(clamp(dot(u,v)/(norm(u)*norm(v)||1),-1,1))*180/Math.PI;
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const validTV=i=>i&&(type(i)==='tv'||type(i)==='television')&&[i.w,i.d,i.h].every(n=>Number.isFinite(n)&&n>0)&&Number.isFinite(i.mount)&&i.mount>0;
const config=(options={})=>({...VIEWING_DEFAULTS,...options});

// Exact segments in the room polygon: split at intersecting boundary lines,
// then check the interior midpoint of each interval. Concave rooms matter.
function lineInside(a,b,poly){
 if(poly.length<3||!inside(a,poly)||!inside(b,poly))return false;
 const d=sub(b,a),ts=[0,1];
 for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],e=sub(q,p),den=cross(d,e),v=sub(p,a);
   if(Math.abs(den)<1e-8){
     if(Math.abs(cross(v,d))<1e-5){const den2=dot(d,d);if(den2>0)for(const endpoint of [p,q])ts.push(clamp(dot(sub(endpoint,a),d)/den2,0,1));}
     continue;
   }
   const t=cross(v,e)/den,u=cross(v,d)/den;
   if(t>0&&t<1&&u>=-1e-8&&u<=1+1e-8)ts.push(t);
 }
 ts.sort((x,y)=>x-y);
 return ts.every((t,i)=>!i||inside([a[0]+(t+ts[i-1])/2*d[0],a[1]+(t+ts[i-1])/2*d[1]],poly));
}

// Clip a viewing ray against an oriented box in 3D. A low coffee table
// therefore does not obscure the screen, whereas a high cupboard does.
function blocksRay(o,a,b,z0,z1){
 if(!validBox(o))return false;
 const u=theta(o),c=Math.cos(u),s=Math.sin(u);
 const toLocal=p=>[(p[0]-o.x)*c+(p[1]-o.y)*s,-(p[0]-o.x)*s+(p[1]-o.y)*c];
 const p=toLocal(a),q=toLocal(b),bottom=Number(o.mount)||0,top=bottom+(Number.isFinite(o.h)&&o.h>0?o.h:Infinity);
 const ranges=[[-o.w/2,o.w/2],[-o.d/2,o.d/2],[bottom,top]],start=[...p,z0],end=[...q,z1];
 let lo=1e-6,hi=1-1e-6;
 for(let k=0;k<3;k++){
   const delta=end[k]-start[k],r=ranges[k];
   if(Math.abs(delta)<1e-8){if(start[k]<r[0]||start[k]>r[1])return false;continue;}
   const t1=(r[0]-start[k])/delta,t2=(r[1]-start[k])/delta;
   lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return false;
 }
 return true;
}

function screenWall(room,tv,options){
 // Back midpoint on one real, non-open wall, with enough length for screen.
 const n=forward(tv),back=point(tv,0,-tv.d/2),gap=options.wallGapMm;
 return wallsOf(room).find(w=>{
   if(w.open||dot(n,w.n)<0.9999)return false;
   const v=sub(back,w.a),x=dot(v,w.u),z=dot(v,w.n);
   return Math.abs(z-gap)<=1&&x>=tv.w/2-1&&x<=w.len-tv.w/2+1;
 });
}

export function inspectViewingPair(room,sofa,tv,occupied=[],zones=[],options={}){
 const c=config(options),issues=[];
 if(!validBox(sofa)||!validBox(tv)||!validTV(tv))return {valid:false,issues:['invalid_viewing_dimensions']};
 if(!sameRoom(sofa,{roomId:room.id})||!sameRoom(tv,{roomId:room.id}))issues.push('viewing_wrong_room');
 if(!boxInRoom(sofa,room)||!boxInRoom(tv,room))issues.push('viewing_outside_room');
 if(!screenWall(room,tv,c))issues.push('viewing_no_mounting_wall');
 if(room.ceiling>0&&tv.mount+tv.h>room.ceiling)issues.push('viewing_above_ceiling');
 if(overlap(sofa,tv)||occupied.some(i=>i.id!==sofa.id&&i.id!==tv.id&&sameRoom(i,tv)&&overlap(i,tv)))issues.push('viewing_physical_collision');
 if(zones.some(i=>sameRoom(i,tv)&&boxesOverlap(i,tv)))issues.push('viewing_opening_overlap');
 const seat=point(sofa,0,-sofa.d/6),screen=point(tv,0,tv.d/2),path=sub(screen,seat),distanceMm=norm(path);
 const seatAngleDeg=angleBetween(forward(sofa),path),screenAngleDeg=angleBetween(forward(tv),sub(seat,screen));
 const eye=(Number(sofa.mount)||0)+c.eyeHeightMm,screenHeight=tv.mount+tv.h/2,verticalAngleDeg=Math.atan2(Math.abs(screenHeight-eye),distanceMm)*180/Math.PI;
 if(distanceMm<tv.w*c.minDistanceRatio-1e-6||distanceMm>tv.w*c.maxDistanceRatio+1e-6)issues.push('viewing_distance');
 if(seatAngleDeg>c.maxSeatAngleDeg+1e-6||screenAngleDeg>c.maxScreenAngleDeg+1e-6)issues.push('viewing_angle');
 if(verticalAngleDeg>c.maxVerticalAngleDeg+1e-6)issues.push('viewing_vertical_angle');
 if(!lineInside(seat,screen,roomPolygon(room)))issues.push('viewing_wall_occlusion');
 const occluders=occupied.filter(i=>i.id!==sofa.id&&i.id!==tv.id&&sameRoom(i,tv)&&blocksRay(i,seat,screen,eye,screenHeight)).map(i=>i.id);
 if(occluders.length)issues.push('viewing_furniture_occlusion');
 return {valid:!issues.length,issues,distanceMm,seatAngleDeg,screenAngleDeg,verticalAngleDeg,occluders};
}

// Generate wall-mounted TVs for a candidate sofa pose. The calling beam
// search retains all valid sofa/TV alternatives, then checks pedestrian
// access, electrical obstructions and subsequent furniture against the pair.
export function generateViewingGroups(room,sofa,tvCatalog,occupied=[],zones=[],options={}){
 const c=config(options);
 if(!validBox(sofa)||!boxInRoom(sofa,room))return [];
 const candidates=[];
 for(const src of tvCatalog.filter(i=>validTV(i)&&sameRoom(i,{roomId:room.id}))){
   for(const w of wallsOf(room)){
     if(w.open||w.len<src.w||dot(w.n,forward(sofa))>-.5)continue;
     // Include centreline projection and offsets around it, plus centre/edges.
     // No resizing or new catalog item is invented.
     const seat=point(sofa,0,-sofa.d/6),f=forward(sofa);
     const den=dot(f,w.n),t=dot(sub(w.a,seat),w.n)/den;
     const hit=[seat[0]+f[0]*t,seat[1]+f[1]*t];
     const target=dot(sub(hit,w.a),w.u)-src.w/2,max=w.len-src.w;
     const starts=new Set([0,max,max/2,...[0,-100,100,-250,250,-500,500].map(d=>clamp(target+d,0,max))]);
     for(const start of starts){
       const tv={...src,...wallBox(w,start,src.w,src.d,c.wallGapMm),id:sofa.id+'-tv',catalogId:src.id,roomId:room.id,semanticType:'tv',generatedBy:'local-planner',viewingGroup:sofa.id,viewingRole:'tv',wallIndex:w.i};
       tv.rot=tv.rotation=tv.ang;
       const s={...sofa,viewingGroup:sofa.id,viewingRole:'sofa'};
       const result=inspectViewingPair(room,s,tv,occupied,zones,c);
       if(!result.valid)continue;
       if((c.clearances??[]).some(i=>sameRoom(i,tv)&&overlap(tv,i)))continue;
       const score=Math.abs(result.distanceMm/src.w-c.preferredDistanceRatio)*2+result.seatAngleDeg/25+result.screenAngleDeg/25+result.verticalAngleDeg/30;
       candidates.push({items:[s,{...tv,viewingDistanceMm:Math.round(result.distanceMm),viewingAngleDeg:Math.round(result.seatAngleDeg)}],score,result,wall:w.i});
     }
   }
 }
 candidates.sort((a,b)=>a.score-b.score);
 const seen=new Set(),out=[];
 for(const g of candidates){const tv=g.items[1],key=[tv.catalogId,Math.round(tv.x),Math.round(tv.y),tv.ang].join(':');if(seen.has(key))continue;seen.add(key);out.push(g);if(out.length>=c.maxCandidates)break;}
 return out;
}

// Wide rooms may need a freestanding sofa facing a real screen wall.
// Seed the search from possible screen centers rather than a fixed room axis.
export function freestandingViewingSofas(room,sofa,tvCatalog,zones=[],options={}){
 const c=config(options),out=[],seen=new Set();
 for(const tv of tvCatalog.filter(validTV))for(const wall of wallsOf(room)){
   if(wall.open||wall.len<tv.w)continue;
   for(const frac of [.5,.25,.75,.1,.9]){
     const start=(wall.len-tv.w)*frac,screen=wallBox(wall,start,tv.w,tv.d,c.wallGapMm);
     if(zones.some(z=>sameRoom(z,{roomId:room.id})&&boxesOverlap(screen,z)))continue;
     for(const ratio of [c.preferredDistanceRatio,1.8,2.7]){
       const depth=tv.d+c.wallGapMm+ratio*tv.w-sofa.d/6;
       const x=screen.x+wall.n[0]*(depth-tv.d/2-c.wallGapMm),y=screen.y+wall.n[1]*(depth-tv.d/2-c.wallGapMm);
       const ang=screen.ang+180,pose={...sofa,x,y,ang,rot:ang,rotation:ang,viewingAnchorWall:wall.i};
       delete pose.wallIndex;
       if(!boxInRoom(pose,room))continue;
       const key=[Math.round(x),Math.round(y),ang].join(':');if(seen.has(key))continue;seen.add(key);
       out.push({pose,score:3+Math.abs(ratio-c.preferredDistanceRatio),wall:wall.i});
     }
   }
 }
 return out.sort((a,b)=>a.score-b.score).slice(0,24);
}

// Optional TV must never make the required sofa disappear. Return an explicit
// sofa-only alternative so later requirements can still choose feasible space.
export function viewingPoseAlternatives(room,sofa,tvCatalog,occupied=[],zones=[],options={}){
 const groups=generateViewingGroups(room,sofa,tvCatalog,occupied,zones,options);
 return [...groups.map(g=>({...g,warnings:[]})),{
   items:[{...sofa}],score:25,warnings:[{code:'viewing_group_not_placed',roomId:room.id,itemId:sofa.id}]
 }];
}

// Repeat after any later object, or on import/export. Never trust metrics
// stored in an old JSON; recalculate from the current actual geometry.
export function validateViewingGroups(scene,items,options={}){
 const issues=[],rooms=new Map((scene.rooms??[]).map(r=>[String(r.id),r]));
 const proposed=items.filter(i=>!i.plannerFixed&&i.viewingRole);
 for(const sofa of proposed.filter(i=>i.viewingRole==='sofa')){
   const tvs=proposed.filter(i=>i.viewingRole==='tv'&&i.viewingGroup===sofa.id&&ids(i,sofa));
   const room=rooms.get(String(sofa.roomId));
   if(type(sofa)!=='sofa'||sofa.viewingGroup!==sofa.id||tvs.length!==1||!room){issues.push({code:'incomplete_viewing_group',item:sofa.id});continue;}
   const result=inspectViewingPair(room,sofa,tvs[0],items,scene.openings??[],options);
   for(const code of result.issues)issues.push({code,item:tvs[0].id,sofa:sofa.id,occluders:result.occluders??[]});
 }
 for(const tv of proposed.filter(i=>i.viewingRole==='tv'))if(!proposed.some(i=>i.viewingRole==='sofa'&&i.id===tv.viewingGroup&&ids(i,tv)))issues.push({code:'orphan_viewing_tv',item:tv.id});
 return {valid:issues.length===0,issues};
}
