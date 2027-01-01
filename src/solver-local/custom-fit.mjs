/* A custom proposal is a new piece of furniture, not a resized retailer SKU.
 * Only explicitly enabled cabinet types and declared width bounds are eligible. */
import {boxPolygon, wallBox, boxInRoom, heightOverlap, validBox, wallsOf, roomPolygon} from './geometry.mjs';
const types=new Set(['wardrobe','base-cabinet','prep']);
export function widthPolicy(req,enabled){
 const f=req.constraints?.fitWidth;
 if(!enabled||req.sizePolicy!=='custom_allowed'||!types.has(req.semanticType)||!f||!Number.isFinite(f.minMm)||!Number.isFinite(f.maxMm)||f.minMm<=0||f.maxMm<f.minMm)return null;
 return {min:Math.ceil(f.minMm),max:Math.floor(f.maxMm)};
}
export function customWidth(item,width,policy){
 if(!policy||!Number.isFinite(width)||width<policy.min||width>policy.max)return null;
 if(Math.abs(width-item.w)<1e-6)return item;
 const {sku,article,price,productUrl,url,merchant,productId,...template}=item;
 return {...template,w:width,catalogId:null,templateCatalogId:item.catalogId??item.templateCatalogId??null,
   customFit:{originalWidthMm:item.w,widthMm:width,requiresShopMeasurement:true},customFurniture:true};
}
export function wallInterval(wall,req){
 const c=req.constraints??{};
 let r=c.wallRangeMm;
 if(c.wallRangesMm!=null){
   if(r||!Array.isArray(c.wallRangesMm)||![2,3].includes(c.wallRangesMm.length)||new Set(c.wallRangesMm.map(q=>q?.wallIndex)).size!==c.wallRangesMm.length||c.wallRangesMm.some(q=>!Number.isInteger(q?.wallIndex)||!Number.isFinite(q.start)||!Number.isFinite(q.end)||q.start<0||q.end<=q.start))return null;
   r=c.wallRangesMm.find(q=>q.wallIndex===wall.i);if(!r)return null;
 }
 if(Array.isArray(c.allowedWallIndices)&&!c.allowedWallIndices.includes(wall.i))return null;
 if(r&&(r.wallIndex!=null&&r.wallIndex!==wall.i||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<=r.start||r.end>wall.len+1e-5))return null;
 return [Math.max(6,(r?.start??0)+6),Math.min(wall.len-6,(r?.end??wall.len)-6)];
}
// Conservatively reserve projections of obstacles intersecting the cabinet depth.
export function freeWallSpans(wall,item,occupied,zones,interval){
 const [lo,hi]=interval;if(hi<=lo)return [];
 const blocks=[];
 for(const o of [...occupied.filter(o=>heightOverlap(item,o)),...zones]){
   if(!validBox(o))continue;
   const projected=boxPolygon(o).map(([x,y])=>{const dx=x-wall.a[0],dy=y-wall.a[1];return [dx*wall.u[0]+dy*wall.u[1],dx*wall.n[0]+dy*wall.n[1]];});
   const ns=projected.map(p=>p[1]),ts=projected.map(p=>p[0]);
   if(Math.min(...ns)>=item.d+3||Math.max(...ns)<=0)continue;
   const a=Math.max(lo,Math.min(...ts)-6),b=Math.min(hi,Math.max(...ts)+6);
   if(b>a)blocks.push([a,b]);
 }
 blocks.sort((a,b)=>a[0]-b[0]);const free=[];let cursor=lo;
 for(const [a,b] of blocks){if(a>cursor)free.push([cursor,a]);cursor=Math.max(cursor,b);}
 if(cursor<hi)free.push([cursor,hi]);return free;
}
export function fitCabinetSpans(room,wall,item,req,occupied,zones,enabled){
 const policy=widthPolicy(req,enabled),interval=wallInterval(wall,req);
 if(!policy||!interval||req.constraints?.fillSpan!==true)return [];
 return freeWallSpans(wall,item,occupied,zones,interval).flatMap(([a,b])=>{
  const w=Math.floor(b-a+1e-6),f=customWidth(item,w,policy);
  if(!f)return [];
  const pose={...f,...wallBox(wall,a,w,item.d,3),wallIndex:wall.i};
  return boxInRoom(pose,room)?[{pose,score:0,wall:wall.i}]:[];
 });
}
// Fit the exact selected run using variable prep modules only. Appliances remain
// at their original sizes. Integer-mm widths leave at most 1 mm residual.
export function fitKitchenWidth(items,tasks,target,enabled){
 const flexible=items.map((i,index)=>({i,index,policy:widthPolicy(tasks.find(t=>t.req.id===i.requirementId)?.req??{},enabled)})).filter(v=>v.policy&&v.i.kitchenRole==='prep');
 if(!flexible.length)return null;
 const widths=items.map(i=>i.w);let delta=Math.floor(target)-widths.reduce((s,n)=>s+n,0);
 for(const {index,policy} of flexible){const original=widths[index];widths[index]=Math.max(policy.min,Math.min(policy.max,original));delta-=widths[index]-original;}
 for(const {index,policy} of flexible){const change=delta>0?Math.min(delta,policy.max-widths[index]):Math.max(delta,policy.min-widths[index]);widths[index]+=change;delta-=change;}
 if(Math.abs(delta)>1e-6)return null;
 return items.map((i,index)=>{const entry=flexible.find(f=>f.index===index);return entry?customWidth(i,widths[index],entry.policy):i;});
}

// Automatic sizing is explicitly opt-in. Unlike a selected exact range,
// a long free wall may be partly occupied by a cabinet of bounded width.
export function fitAutomaticStorage(room,wall,item,req,occupied,zones,enabled){
 if(!enabled||req.constraints?.autoFitStorage!==true||req.constraints?.fillSpan||req.semanticType!=='wardrobe')return [];
 const policy=widthPolicy(req,enabled),interval=wallInterval(wall,req);
 if(!policy||!interval)return [];
 return freeWallSpans(wall,item,occupied,zones,interval).flatMap(([a,b])=>{
  const max=Math.min(policy.max,Math.floor(b-a+1e-6));
  // Try the complete free span and compact alternatives: filling every
  // millimetre can otherwise block the entry or a perpendicular approach.
  const widths=[...new Set([max,...(storageNiches(room).some(n=>n.wallIndex===wall.i)?[20,40,60,80,100].map(g=>max-g):[]),Math.min(max,item.w),Math.min(max,800),Math.min(max,600),policy.min])].filter(w=>w<=max&&w>=policy.min);
  return widths.flatMap(w=>{
   const fitted=customWidth(item,w,policy);if(!fitted||!fitted.customFurniture)return [];
   return [...new Set([a,b-w,(a+b-w)/2,...(req.constraints?.bedroomStorage?[500,550,600,650].flatMap(d=>[a+d,b-w-d]):[])])].filter(start=>start>=a&&start<=b-w).map(start=>({pose:{...fitted,...wallBox(wall,start,w,item.d,3),wallIndex:wall.i},score:.5+(max-w)/900,wall:wall.i})).filter(c=>boxInRoom(c.pose,room));
  });
 });
}

// Detect an actual recess: a back wall with two inward, nearly perpendicular
// returns. Only rank measured geometry, never infer a recess from furniture.
export function storageNiches(room){
 const walls=wallsOf(room),n=roomPolygon(room).length,dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 return walls.flatMap(w=>{
  const a=walls.find(q=>q.i===(w.i+n-1)%n),b=walls.find(q=>q.i===(w.i+1)%n);
  if(!a||!b||[a,w,b].some(q=>q.open)||w.len<450||w.len>3200)return [];
  if(dot(a.u,w.n)>-.97||dot(b.u,w.n)<.97||dot(a.n,w.u)<.97||dot(b.n,w.u)>-.97)return [];
  const before=walls.find(q=>q.i===(w.i+n-2)%n),after=walls.find(q=>q.i===(w.i+2)%n);
  // A recess has at least one reflex mouth; don't confuse an ordinary
  // rectangular room end with a niche.
  if(!before||!after||!(dot(before.u,w.u)>.7||dot(after.u,w.u)>.7))return [];
  const depth=Math.min(a.len,b.len);return depth>=400&&depth<=1200?[{wallIndex:w.i,widthMm:w.len,depthMm:depth}]:[];
 });
}
export function nicheStorageScore(room,pose){
 const niche=storageNiches(room).find(n=>n.wallIndex===pose.wallIndex);
 if(!niche||pose.d>niche.depthMm+10)return 0;
 // Prefer covering the back of the recess and using its depth (up to a
 // normal cabinet depth). Penalize a tiny cabinet in an otherwise usable niche.
 const widthGap=Math.max(0,niche.widthMm-12-pose.w),depthGap=Math.max(0,Math.min(600,niche.depthMm)-pose.d);
 return -12+widthGap/65+depthGap/35;
}
