/* Conservative pedestrian reachability. A circular footprint is swept between
 * grid nodes; the grid is a search method, not a normative accessibility check. */
import {inside,roomPolygon,validBox} from './geometry.mjs';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const segmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return dist(p,[a[0]+t*dx,a[1]+t*dy]);};
const local=(i,x,y)=>{const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180;return [i.x+x*Math.cos(a)-y*Math.sin(a),i.y+x*Math.sin(a)+y*Math.cos(a)];};
const boxDistance=(p,i)=>{const a=Number(i.ang??i.rot??i.rotation??0)*Math.PI/180,x=p[0]-i.x,y=p[1]-i.y;return Math.hypot(Math.max(0,Math.abs(x*Math.cos(a)+y*Math.sin(a))-i.w/2),Math.max(0,Math.abs(-x*Math.sin(a)+y*Math.cos(a))-i.d/2));};
const same=(i,r)=>String(i.roomId)===String(r);
const type=i=>String(i.semanticType??i.type??'');
export function approachPoints(item,radius){const t=type(item);if(!validBox(item)||Number(item.mount)>=1800)return [];
 if(item.diningRole==='table')return [];
 if(item.diningRole==='chair'||item.groupExtension==='dining'){const points=[];for(const shift of [5,55,105])for(const frac of [0,-.25,.25])points.push(local(item,item.w*frac,-item.d/2-radius-shift));return points;}
 const side=['bed','bed1','bed2'].includes(t),front=['wardrobe','dresser','hall','shoe-cabinet','hallway-mirror','coat-hook','bench','base-cabinet','prep','cooktop','hob','refrigerator','fridge','oven','dishwasher','washing-machine','wash','dryer','laundry-column','sauna','toilet','wc','sink','kitchen-sink','basin','bath','shower','sofa','desk','table','dtable','tall-cabinet','kitchen-oven-tall'].includes(t)||!!item.kitchenRole;
 if(!side&&!front)return [];
 // Diagonal corner fronts face the open interior, not either wall.
 if(item.kitchenCorner)return [5,55,105].map(shift=>local(item,item.w/2+(radius+shift)/Math.sqrt(2),item.d/2+(radius+shift)/Math.sqrt(2)));
 const points=[];for(const shift of [5,55,105]){const r=radius+shift;for(const frac of [0,-.25,.25]){if(side){points.push(local(item,item.w/2+r,item.d*frac),local(item,-item.w/2-r,item.d*frac));}else if(['table','dtable'].includes(t)){points.push(local(item,item.w/2+r,item.d*frac),local(item,-item.w/2-r,item.d*frac),local(item,item.w*frac,item.d/2+r),local(item,item.w*frac,-item.d/2-r));}else points.push(local(item,item.w*frac,item.d/2+r));}}
 return points;
}
// For bedside groups each furnished side must have its own reachable target.
function itemTargets(item,radius,items=[]){
 const sides=new Set(item.bedroomRole==='bed'&&Array.isArray(item.bedroomSides)?item.bedroomSides:[]);
 if(['bed','bed1','bed2'].includes(type(item))){
  const a=Number(item.ang??item.rot??item.rotation??0)*Math.PI/180;
  for(const s of items.filter(i=>i.groupExtension==='bedroom'&&String(i.groupExtensionAnchorId)===String(item.id)))sides.add(Math.sign((s.x-item.x)*Math.cos(a)+(s.y-item.y)*Math.sin(a)));
 }
 if(sides.size)return [...sides].map(side=>({id:item.id+':side:'+side,points:[5,55,105].flatMap(shift=>[0,.25,.35].map(frac=>local(item,side*(item.w/2+radius+shift),item.d*frac)))}));
 const points=approachPoints(item,radius);return points.length?[{id:item.id,points}]:[];
}
function clearanceFor(room,items,openings){
 const poly=roomPolygon(room),solids=[...items.filter(i=>validBox(i)&&(Number(i.mount)||0)<1800),...openings.filter(o=>['radiator','radv'].includes(o.kind)&&validBox(o))];
 return p=>{if(!inside(p,poly))return -1;let d=Infinity;for(let i=0;i<poly.length;i++)d=Math.min(d,segmentDistance(p,poly[i],poly[(i+1)%poly.length]));for(const b of solids)d=Math.min(d,boxDistance(p,b));return d;};
}
const portalPoints=(o,width)=>{const ps=[];for(const x of [0,-Math.max(0,(o.w-width)/4),Math.max(0,(o.w-width)/4)])for(const y of [0,50,100,150])ps.push(local(o,x,y));return ps;};
export const roomRouteWidth=(room,width,bathroomWidth)=>/санузел|ванн|туалет|bathroom/i.test(room.name||'')?bathroomWidth:width;
// Necessary condition for the final swept-circle check. Adding more furniture
// cannot restore a blocked target, so discard that branch before beam pruning.
export function hasLocalApproaches(room,items,openings,width){
 const radius=width/2,clearance=clearanceFor(room,items,openings),reachable=ps=>ps.some(p=>clearance(p)>=radius-1e-6);
 for(const o of openings.filter(o=>o.kind==='portal'&&validBox(o)))if(o.w+1e-6<width||!reachable(portalPoints(o,width)))return false;
 for(const i of items)for(const t of itemTargets(i,radius,items))if(!reachable(t.points))return false;
 return true;
}
function roomAccess(room,items,openings,width,step){
 const radius=width/2,poly=roomPolygon(room),issues=[],warnings=[];if(poly.length<3)return {valid:false,issues:[{code:'route_geometry_missing',roomId:room.id}],warnings};
 const clearance=clearanceFor(room,items,openings);
 const clear=p=>clearance(p)>=radius-1e-6;
 // Exact endpoint tests and conservative intermediate sampling (distance is
 // 1-Lipschitz); at every subsegment midpoint clearance pays half its length.
 const edge=(a,b)=>{if(!clear(a)||!clear(b))return false;const l=dist(a,b),n=Math.max(1,Math.ceil(l/25));for(let j=0;j<n;j++){const t=(j+.5)/n;if(clearance([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])<radius+l/(2*n)-1e-6)return false;}return true;};
 const x0=Math.min(...poly.map(p=>p[0])),y0=Math.min(...poly.map(p=>p[1])),nx=Math.ceil((Math.max(...poly.map(p=>p[0]))-x0)/step)+1,ny=Math.ceil((Math.max(...poly.map(p=>p[1]))-y0)/step)+1;
 if(nx*ny>120000)return {valid:false,issues:[{code:'route_grid_limit',roomId:room.id}],warnings};
 const grid=Array(nx*ny),components=new Int32Array(nx*ny);components.fill(-1);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const p=[x0+x*step,y0+y*step];if(clear(p))grid[y*nx+x]=p;}
 let component=0;for(let k=0;k<grid.length;k++)if(grid[k]&&components[k]<0){const queue=[k];components[k]=component;for(let j=0;j<queue.length;j++){const i=queue[j],x=i%nx,y=Math.floor(i/nx);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||xx>=nx||yy<0||yy>=ny)continue;const n=yy*nx+xx;if(grid[n]&&components[n]<0&&edge(grid[i],grid[n])){components[n]=component;queue.push(n);}}}component++;}
 const reachable=pts=>{const hit=new Set();for(const p of pts){if(!clear(p))continue;const cx=Math.round((p[0]-x0)/step),cy=Math.round((p[1]-y0)/step);for(let y=Math.max(0,cy-2);y<=Math.min(ny-1,cy+2);y++)for(let x=Math.max(0,cx-2);x<=Math.min(nx-1,cx+2);x++){const k=y*nx+x;if(grid[k]&&dist(p,grid[k])<=step*2.2&&edge(p,grid[k]))hit.add(components[k]);}}return hit;};
 const targets=[];for(const o of openings.filter(o=>o.kind==='portal'&&validBox(o))){if(o.w+1e-6<width){issues.push({code:'portal_too_narrow',roomId:room.id,portalId:o.id,widthMm:Math.round(o.w),requiredMm:width});continue;}targets.push({id:o.id,kind:'portal',components:reachable(portalPoints(o,width))});}
 for(const i of items)for(const t of itemTargets(i,radius,items))targets.push({id:t.id,kind:'item',components:reachable(t.points)});
 for(const t of targets)if(!t.components.size)issues.push({code:t.kind==='portal'?'portal_unreachable':'item_approach_unreachable',roomId:room.id,targetId:t.id,clearWidthMm:width});
 const common=targets.reduce((set,t)=>set===null?new Set(t.components):new Set([...set].filter(c=>t.components.has(c))),null);
 if(targets.length&&common&&!common.size&&!issues.length)issues.push({code:'route_disconnected',roomId:room.id,targets:targets.map(t=>t.id),clearWidthMm:width});
 if(!targets.some(t=>t.kind==='portal'))warnings.push({code:'room_portal_not_defined',roomId:room.id});
 return {valid:!issues.length,roomId:room.id,clearWidthMm:width,issues,warnings,targets:targets.map(t=>({id:t.id,kind:t.kind,reachable:t.components.size>0})),connected:!!common?.size};
}
export function checkApartmentAccess(scene,items,{step=100,width=650,bathroomWidth=550}={}){
 const openings=scene.openings||[],rooms=(scene.rooms||[]).filter(r=>items.some(i=>same(i,r.id))||openings.some(o=>same(o,r.id)&&o.kind==='portal'));
 const checks=rooms.map(r=>roomAccess(r,items.filter(i=>same(i,r.id)),openings.filter(o=>same(o,r.id)),roomRouteWidth(r,width,bathroomWidth),step));
 const issues=checks.flatMap(r=>r.issues),warnings=checks.flatMap(r=>r.warnings);
 const portals=openings.filter(o=>o.kind==='portal'),entry=portals.filter(o=>o.external),seen=new Set(entry.map(o=>String(o.roomId))),links=new Map();
 for(const p of portals)if(p.portalKey){if(!links.has(p.portalKey))links.set(p.portalKey,new Set());links.get(p.portalKey).add(String(p.roomId));}
 if(scene.partialScope===true){/* Scoped check retains all local portals but cannot certify whole-apartment links. */}
 else if(entry.length){let changed=true;while(changed){changed=false;for(const rs of links.values())if([...rs].some(r=>seen.has(r)))for(const r of rs)if(!seen.has(r)){seen.add(r);changed=true;}}for(const r of rooms)if(!seen.has(String(r.id)))issues.push({code:'room_not_linked_to_entry',roomId:r.id});}else warnings.push({code:'apartment_entry_not_defined'});
 return {valid:issues.length===0,issues,warnings,rooms:checks,entryConnectivity:scene.partialScope!==true&&entry.length>0&&rooms.every(r=>seen.has(String(r.id)))};
}
