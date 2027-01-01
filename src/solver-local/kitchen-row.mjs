/* A contiguous, straight floor-level kitchen run. Never silently resize stock
 * modules or fabricate a utility point. Dimensions are mm, not building norms. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap,roomPolygon,boxPolygon,validBox} from './geometry.mjs';
import {fitKitchenWidth,wallInterval,freeWallSpans} from './custom-fit.mjs';
const roles={'refrigerator':'cold','fridge':'cold','kitchen-sink':'wet','dishwasher':'dish','base-cabinet':'prep','prep':'prep','cooktop':'cook','hob':'cook','tall-cabinet':'tall','kitchen-oven-tall':'tall'};
export const kitchenRole=req=>roles[req.semanticType]??(req.semanticType==='sink'&&req.constraints?.kitchen===true?'wet':null);
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const dedupe=a=>[...new Set(a)];
// A limit is the overall physical extent along each wall, including the
// corner cabinet on both adjoining walls and any added tower.
export function kitchenLegLimit(requirements){
 const limits=requirements.map(r=>r.constraints?.maxKitchenLegMm).filter(n=>Number.isFinite(n)&&n>0);
 return limits.length?Math.min(...limits):Infinity;
}
export function kitchenLegLengths(room,items){
 return wallsOf(room).flatMap(w=>{
  const projections=items.filter(i=>validBox(i)&&(i.kitchenCorner?i.cornerWallIndices?.includes(w.i):i.wallIndex===w.i)).flatMap(i=>boxPolygon(i).map(([x,y])=>(x-w.a[0])*w.u[0]+(y-w.a[1])*w.u[1]));
  return projections.length?[{wallIndex:w.i,lengthMm:Math.max(...projections)-Math.min(...projections)}]:[];
 });
}
export function kitchenLengthIssues(scene,items,requirements){
 const issues=[];
 for(const room of scene.rooms??[]){
  const cap=kitchenLegLimit(requirements.filter(r=>String(r.roomId)===String(room.id)));
  if(!Number.isFinite(cap))continue;
  const proposed=items.filter(i=>!i.plannerFixed&&i.kitchenGroup&&String(i.roomId)===String(room.id));
  for(const group of new Set(proposed.map(i=>i.kitchenGroup))){
   for(const leg of kitchenLegLengths(room,proposed.filter(i=>i.kitchenGroup===group)))if(leg.lengthMm>cap+1e-5)issues.push({code:'kitchen_length_exceeded',roomId:room.id,wallIndex:leg.wallIndex,lengthMm:Math.round(leg.lengthMm),maxMm:cap});
  }
 }
 return issues;
}
const allowedLength=(room,items,tasks)=>kitchenLegLengths(room,items).every(l=>l.lengthMm<=kitchenLegLimit(tasks.map(t=>t.req))+1e-5);
function combos(tasks,limit=24){let out=[[]];for(const t of tasks){const next=[];for(const choice of out)for(const src of t.matches.slice(0,5))next.push([...choice,{...src,id:`local-${t.req.id}-${t.j+1}`,catalogId:src.planningTemplate?null:src.id,...(src.planningTemplate?{planningTemplateId:src.id}:{}),roomId:t.room.id,semanticType:t.req.semanticType,requirementId:t.req.id,kitchenRole:kitchenRole(t.req),generatedBy:'local-planner'}]);out=next.slice(0,limit);}return out;}
function ordered(items){const buckets=Object.groupBy(items,i=>i.kitchenRole),prep=[...(buckets.prep||[])];const landing=buckets.cook?.length&&prep.length>1?prep.pop():null;return [...(buckets.tall||[]),...(buckets.cold||[]),...(buckets.dish||[]),...(buckets.wet||[]),...prep,...(buckets.cook||[]),...(landing?[landing]:[])];}
const front=(i,depth=1000)=>{const a=i.ang*Math.PI/180,z=(i.d+depth)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:depth};};
const pointBack=(item)=>{const a=item.ang*Math.PI/180;return {x:item.x+Math.sin(a)*item.d/2,y:item.y-Math.cos(a)*item.d/2};};
function serviceCheck(row,anchors,tasks,room){
 const wet=row.find(i=>i.kitchenRole==='wet')??row.find(i=>i.kitchenRole==='dish');
 if(!wet)return {warnings:[],distance:null};
 const back=pointBack(wet);
 const water=anchors.filter(a=>['water','wet'].includes(a.kind)&&Number.isFinite(a.x)&&Number.isFinite(a.y));
 const sewer=anchors.filter(a=>['sewer','wet'].includes(a.kind)&&Number.isFinite(a.x)&&Number.isFinite(a.y));
 const distances=[water,sewer].filter(a=>a.length).map(as=>Math.min(...as.map(a=>Math.hypot(back.x-a.x,back.y-a.y))));
 const distance=distances.length?Math.max(...distances):null;
 const limits=tasks.filter(t=>['wet','dish'].includes(kitchenRole(t.req))).map(t=>Number(t.req.constraints?.maxServiceDistanceMm)).filter(n=>Number.isFinite(n)&&n>=0);
 if(distance!==null&&limits.length&&distance>Math.min(...limits))return null;
 return {distance,warnings:[{code:!water.length||!sewer.length?'kitchen_service_unverified':'kitchen_service_route_unverified',roomId:room.id,distanceMm:distance===null?null:Math.round(distance),missing:['water','sewer'].filter(k=>!(k==='water'?water:sewer).length)}]};
}
function usable(p,room,occupied,reserved){
 return boxInRoom(p,room)&&!(room.ceiling>0&&p.h>room.ceiling)&&!occupied.some(o=>overlap(p,o))&&!reserved.some(z=>boxesOverlap(p,z));
}
function validWorkOrder(base){
 const wet=base.findIndex(i=>i.kitchenRole==='wet'),cook=base.findIndex(i=>i.kitchenRole==='cook');
 return !(base.some(i=>i.kitchenRole==='dish')&&wet<0)&&!(wet>=0&&cook>=0&&base.slice(Math.min(wet,cook)+1,Math.max(wet,cook)).filter(i=>i.kitchenRole==='prep').reduce((s,i)=>s+i.w,0)<300);
}
export function generateKitchenRows(room,tasks,occupied,reserved,anchors,{step=100,maxCandidates=24,allowCustom=false}={}){
 if(tasks.some(t=>t.req.constraints?.wallRangesMm!=null))return [];
 const allowed=tasks.map(t=>t.req.constraints?.allowedWallIndices).filter(Array.isArray),wetAnchors=anchors.filter(a=>['water','sewer','wet'].includes(a.kind)&&Number.isFinite(a.x)&&Number.isFinite(a.y));
 const ranges=tasks.map(t=>t.req.constraints?.wallRangeMm).filter(r=>r&&Number.isFinite(r.start)&&Number.isFinite(r.end));
 const walls=wallsOf(room),corners=walls.flatMap(a=>{const b=walls.find(w=>w.i===(a.i+1)%roomPolygon(room).length);return b&&!a.open&&!b.open&&(-a.u[0]*b.n[0]-a.u[1]*b.n[1])>.98&&(b.u[0]*a.n[0]+b.u[1]*a.n[1])>.98?[{a,b}]:[];}),out=[];for(const choice of combos(tasks)){
   // Upper or freestanding built-in appliance geometry is not a complete floor unit.
   if(choice.some(i=>(Number(i.mount)||0)>0))continue;
   const original=ordered(choice);
   // If both work centres are requested there must be a real preparation module between them.
   const wetAt=original.findIndex(i=>i.kitchenRole==='wet'),cookAt=original.findIndex(i=>i.kitchenRole==='cook');
   if(wetAt>=0&&cookAt>=0&&original.slice(wetAt+1,cookAt).filter(i=>i.kitchenRole==='prep').reduce((s,i)=>s+i.w,0)<300)continue;
   if(original.some(i=>i.kitchenRole==='dish')&&!original.some(i=>i.kitchenRole==='wet'))continue;
   for(const wall of wallsOf(room)){
    if(wall.open||allowed.some(a=>!a.includes(wall.i))||tasks.some(t=>!wallInterval(wall,t.req)))continue;
    const applicable=ranges.filter(r=>r.wallIndex==null||r.wallIndex===wall.i);
    if(ranges.some(r=>r.wallIndex!=null&&r.wallIndex!==wall.i))continue;
    const begin=Math.max(6,...applicable.map(r=>r.start+6)),limit=Math.min(wall.len-6,...applicable.map(r=>r.end-6));
    const fill=tasks.some(t=>t.req.constraints?.fillSpan===true);
    if(fill&&!applicable.length)continue;
    const cap=kitchenLegLimit(tasks.map(t=>t.req));
    const target=Math.min(limit-begin,cap),base=fill?(fitKitchenWidth(original,tasks,target,allowCustom)??(Number.isFinite(cap)&&original.reduce((n,i)=>n+i.w,0)<=target?original:null)):original;
    if(!base)continue;
    const wi=base.findIndex(i=>i.kitchenRole==='wet'),ci=base.findIndex(i=>i.kitchenRole==='cook');
    if(wi>=0&&ci>=0&&base.slice(wi+1,ci).filter(i=>i.kitchenRole==='prep').reduce((s,i)=>s+i.w,0)<300)continue;
    const width=base.reduce((s,i)=>s+i.w,0),end=limit-width;
    if(end<begin||width>cap+1e-5)continue;
    const starts=[begin,end,(begin+end)/2,...[5,10,15,20,30,40,60,80].flatMap(g=>[begin+g,end-g])];for(let x=begin;x<=end;x+=Math.max(50,step))starts.push(x);
    // Exact starts at obstruction boundaries supplement the sampling grid.
    // The full row is still individually checked for collisions and front access.
    if(!fill){const envelope={d:Math.max(...base.map(i=>i.d)),h:Math.max(...base.map(i=>i.h)),mount:0};for(const [a,b] of freeWallSpans(wall,envelope,occupied,reserved,[begin,limit]))if(b-a>=width)starts.push(a,b-width,(a+b-width)/2);}

    // Include exact anchor-aligned poses in addition to the grid.
    for(const order of [base,[...base].reverse()]){
      const wetIndex=order.findIndex(i=>i.kitchenRole==='wet'||i.kitchenRole==='dish');const before=wetIndex>=0?order.slice(0,wetIndex).reduce((s,i)=>s+i.w,0)+order[wetIndex].w/2:0;
      const anchorStarts=wetIndex>=0?wetAnchors.map(a=>(a.x-wall.a[0])*wall.u[0]+(a.y-wall.a[1])*wall.u[1]-before):[];
      for(const start of dedupe([...starts,...anchorStarts]).filter(x=>x>=begin&&x<=end)){
        let at=start;const row=[];for(const item of order){const p={...item,...wallBox(wall,at,item.w,item.d,3),wallIndex:wall.i,kitchenLayout:'straight',kitchenGroup:`kitchen-${room.id}`,frontClearance:1000};p.rot=p.rotation=p.ang;row.push(p);at+=item.w;}
        if(row.some(p=>!boxInRoom(p,room)||(room.ceiling>0&&p.h>room.ceiling)||occupied.some(o=>overlap(p,o))||reserved.some(z=>boxesOverlap(p,z))||!boxInRoom(front(p),room)||occupied.some(o=>overlap(front(p),o))))continue;
        const service=serviceCheck(row,anchors,tasks,room);if(!service)continue;
        const {distance,warnings}=service;if(fill&&Number.isFinite(cap)&&width<target-1.01)warnings.push({code:'kitchen_capped_span_partial',roomId:room.id});
        const atStart=corners.some(c=>c.b.i===wall.i)&&begin<10,atEnd=corners.some(c=>c.a.i===wall.i)&&wall.len-limit<10;
        const gap=Math.min(atStart?start-begin:Infinity,atEnd?end-start:Infinity),nearCorner=Math.min(start-begin,end-start);
        // A genuine room corner is preferred to an arbitrary gap in the middle;
        // an opening or explicitly bounded span remains authoritative.
        const score=(distance??0)/500+(Number.isFinite(gap)?gap/12:applicable.length?nearCorner/3000:18+nearCorner/45)+(Number.isFinite(gap)&&((start-begin<=end-start?order[0]:order.at(-1)).kitchenRole==='cook')?1:0);
        out.push({items:row,score,wall:wall.i,warnings,width,layout:'straight',serviceDistanceMm:distance===null?null:Math.round(distance)});
      }
    }
   }
 }
 const buckets=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){const key=p.wall+':'+p.items.map(i=>i.kitchenRole).join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
 const result=[];while(result.length<maxCandidates&&[...buckets.values()].some(a=>a.length))for(const b of buckets.values())if(b.length&&result.length<maxCandidates)result.push(b.shift());return result;
}

// A true internal, nearly square corner only. The floor corner SKU has a
// diagonal façade; its full square bound is intentionally conservative.
function cornerOrders(choice){
 const base=ordered(choice),g=Object.groupBy(choice,i=>i.kitchenRole),prep=[...(g.prep??[])];
 const other=prep.length>=2?[...(g.tall??[]),...(g.cold??[]),prep.shift(),...(g.dish??[]),...(g.wet??[]),...prep,...(g.cook??[])]:null;
 return [base,...(other?[other]:[])].filter(validWorkOrder).flatMap(a=>[a,[...a].reverse()]);
}
export function internalCorners(room){
 const walls=wallsOf(room),result=[];
 for(const a of walls){
   const b=walls.find(w=>w.i===(a.i+1)%roomPolygon(room).length);
   if(!b||a.open||b.open)continue;
   const av=a.u.map(x=>-x),bv=b.u;
   const dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
   if(Math.abs(dot(av,bv))>Math.sin(.5*Math.PI/180)||dot(av,b.n)<.999||dot(bv,a.n)<.999)continue;
   const cross=av[0]*bv[1]-av[1]*bv[0];
   const x=cross>0?av:bv,y=[-x[1],x[0]];
   result.push({a,b,p:a.b,x,y,skew:Math.abs(dot(av,bv))>1e-6});
 }
 return result;
}
const reqFor=(tasks,i)=>tasks.find(t=>t.req.id===i.requirementId)?.req;
function legPose(wall,fromEnd,items,offset,room,tasks,back,layout='L'){
 const out=[];let cursor=offset;
 for(const i of items){
   const at=fromEnd?wall.len-cursor-i.w:cursor,span=wallInterval(wall,reqFor(tasks,i));
   if(!span||at<span[0]-1e-5||at+i.w>span[1]+1e-5)return null;
   const p={...i,...wallBox(wall,at,i.w,i.d,back),wallIndex:wall.i,kitchenLayout:layout,kitchenGroup:'kitchen-'+room.id,frontClearance:1000};
   p.rot=p.rotation=p.ang;out.push(p);cursor+=i.w;
 }
 return out;
}
// Exact per-leg fit. Each task must carry the same two explicit measured
// ranges; the shared corner model and appliances are never resized.
function measuredCornerRanges(tasks,count=2){
 const ranges=tasks[0]?.req.constraints?.wallRangesMm;
 if(!Array.isArray(ranges)||ranges.length!==count||new Set(ranges.map(r=>r?.wallIndex)).size!==count||ranges.some(r=>!Number.isInteger(r?.wallIndex)||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<=r.start))return null;
 const key=rs=>JSON.stringify([...rs].sort((a,b)=>a.wallIndex-b.wallIndex).map(r=>[r.wallIndex,r.start,r.end]));
 return tasks.every(t=>!t.req.constraints?.wallRangeMm&&Array.isArray(t.req.constraints?.wallRangesMm)&&t.req.constraints.wallRangesMm.length===count&&t.req.constraints.wallRangesMm.every(r=>r&&Number.isInteger(r.wallIndex))&&key(t.req.constraints.wallRangesMm)===key(ranges))?ranges:null;
}
function fitLeg(items,tasks,target,allowCustom){
 if(target<=0)return null;
 const total=items.reduce((sum,i)=>sum+i.w,0);
 if(Math.abs(total-Math.floor(target))<1e-6)return items;
 return fitKitchenWidth(items,tasks,target,allowCustom);
}
export function generateCornerKitchens(room,tasks,occupied,reserved,anchors,{cornerCatalog=[],maxCandidates=24,allowCustom=false}={}){
 const fill=tasks.some(t=>t.req.constraints?.fillSpan===true),multi=tasks.some(t=>t.req.constraints?.wallRangesMm!=null);
 const measured=multi?measuredCornerRanges(tasks):null;
 if((multi&&!measured)||(fill&&(!measured||!allowCustom)))return [];
 const models=cornerCatalog.filter(i=>i.id!=null&&i.type==='kcorn'&&i.w===i.d&&i.w>=600&&i.h>0&&!(Number(i.mount)>0)).sort((a,b)=>a.w-b.w).slice(0,3);
 if(!models.length)return [];
 const corners=internalCorners(room),out=[];
 for(const choice of combos(tasks)){
   if(choice.some(i=>(Number(i.mount)||0)>0))continue;
   const orders=cornerOrders(choice);
   if(!orders.length)continue;
   for(const c of corners)for(const model of models){
    const size=model.w,back=c.skew?8:6,joint=c.skew?4:0,offset=back+size+joint;
    // Keep this model's real square dimensions and diagonal façade orientation.
    if(c.a.len<offset+6||c.b.len<offset+6||choice.some(i=>i.d>size))continue;
    const ar=measured?.find(r=>r.wallIndex===c.a.i),br=measured?.find(r=>r.wallIndex===c.b.i);
    if(measured&&(!ar||!br||ar.end>c.a.len+1e-5||br.end>c.b.len+1e-5))continue;
    // Both ranges must include the complete corner footprint and join zone.
    if(measured&&(ar.end<c.a.len-back-1e-5||ar.start>c.a.len-offset+1e-5||br.start>back+1e-5||br.end<offset-1e-5))continue;
    const cap=kitchenLegLimit(tasks.map(t=>t.req)),legCap=cap-size-joint;
    const targetA=ar?Math.min(legCap,c.a.len-offset-Math.max(6,ar.start+6)):null,targetB=br?Math.min(legCap,Math.min(c.b.len-6,br.end-6)-offset):null;
    // When explicit per-wall placement ranges are supplied, reserve the
    // corner itself within a stated range too. Never silently extend a zone.
    const cornerWithinRanges=(wall,fromEnd)=>{
      const ranges=tasks.map(t=>t.req.constraints?.wallRangeMm).filter(r=>r&&(r.wallIndex==null||r.wallIndex===wall.i));
      if(!ranges.length)return true;
      const start=fromEnd?wall.len-back-size:back;
      return ranges.some(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.start<=start+1e-5&&r.end>=start+size-1e-5);
    };
    if(!cornerWithinRanges(c.a,true)||!cornerWithinRanges(c.b,false))continue;
    const corner={...model,id:'local-kitchen-corner-'+room.id,roomId:room.id,semanticType:'corner-cabinet',catalogId:model.id,generatedBy:'local-planner',kitchenGroup:'kitchen-'+room.id,kitchenRole:'corner',kitchenLayout:'L',kitchenCorner:true,wallIndex:c.a.i,cornerWallIndices:[c.a.i,c.b.i],frontClearance:0,
      x:c.p[0]+(c.x[0]+c.y[0])*(back+size/2),y:c.p[1]+(c.x[1]+c.y[1])*(back+size/2),ang:Math.atan2(c.x[1],c.x[0])*180/Math.PI};
    corner.rot=corner.rotation=corner.ang;
    if(!usable(corner,room,occupied,reserved))continue;
    for(const order of orders)for(let split=1;split<order.length;split++){
      const left=order[split-1],right=order[split];
      // Never separate sink and dishwasher across a corner. Keep tall/cooking
      // units requiring special hinges need measurement; keep cooktop and
      // dishwasher out of the immediate bend, but allow a fridge next to
      // the corner when its full frontal clearance is available.
      if(!['wet','prep','cold','tall'].includes(left.kitchenRole)||!['wet','prep','cold','tall'].includes(right.kitchenRole))continue;
      if(left.kitchenRole!=='prep'&&right.kitchenRole!=='prep'&&!(Number.isFinite(cap)&&[left.kitchenRole,right.kitchenRole].includes('cold')&&[left.kitchenRole,right.kitchenRole].includes('wet')))continue;
      const leftItems=order.slice(0,split),rightItems=order.slice(split);
      const fitCapped=(items,target)=>fitLeg(items,tasks,target,allowCustom)??(Number.isFinite(cap)&&items.reduce((sum,i)=>sum+i.w,0)<=target?items:null);
      const fittedA=fill?fitCapped(leftItems,targetA):leftItems;
      const fittedB=fill?fitCapped(rightItems,targetB):rightItems;
      if(!fittedA||!fittedB||!validWorkOrder([...fittedA,...fittedB]))continue;
      const a=legPose(c.a,true,[...fittedA].reverse(),offset,room,tasks,back);
      const b=legPose(c.b,false,fittedB,offset,room,tasks,back);
      if(!a||!b)continue;
      const row=[...a,corner,...b];
      if(!allowedLength(room,row,tasks)||row.some(p=>!usable(p,room,occupied,reserved)))continue;
      if(row.some((p,i)=>row.slice(i+1).some(q=>overlap(p,q))))continue;
      if([...a,...b].some(p=>!boxInRoom(front(p),room)||[...occupied,...row.filter(q=>q!==p)].some(q=>overlap(front(p),q))))continue;
      const wet=serviceCheck(row,anchors,tasks,room);if(!wet)continue;
      // Do not infer the corner cabinet's exact hinges/worktop details.
      const warnings=[...wet.warnings,{code:'kitchen_corner_measurement_required',roomId:room.id,wallIndices:[c.a.i,c.b.i],jointMm:joint}];if(fill&&Number.isFinite(cap)&&(a.reduce((n,i)=>n+i.w,0)<targetA-1.01||b.reduce((n,i)=>n+i.w,0)<targetB-1.01))warnings.push({code:'kitchen_capped_span_partial',roomId:room.id});
      const width=[...a,...b].reduce((s,i)=>s+i.w,0)+2*size;
      out.push({items:row,score:(wet.distance??0)/500+.2+(Number.isFinite(cap)?Math.max(...kitchenLegLengths(room,row).map(l=>l.lengthMm))/1000:0),wall:c.a.i,wallIndices:[c.a.i,c.b.i],layout:'L',width,...(fill?{measuredLegs:[{wallIndex:c.a.i,targetMm:Math.floor(targetA),widthMm:a.reduce((s,i)=>s+i.w,0)},{wallIndex:c.b.i,targetMm:Math.floor(targetB),widthMm:b.reduce((s,i)=>s+i.w,0)}]}:{}),warnings,serviceDistanceMm:wet.distance===null?null:Math.round(wet.distance)});
    }
   }
 }
 const buckets=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){const key=p.wallIndices.join(',')+':'+p.items.map(i=>i.kitchenRole).join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
 const result=[];while(result.length<maxCandidates&&[...buckets.values()].some(a=>a.length))for(const b of buckets.values())if(b.length&&result.length<maxCandidates)result.push(b.shift());return result;
}
// Two consecutive, internal right angles: side A -> centre B -> side C.
export function internalUCHains(room){
 const corners=internalCorners(room);
 return corners.flatMap(first=>corners.filter(second=>first.b.i===second.a.i&&first.a.i!==second.b.i&&first.a.n[0]*second.b.n[0]+first.a.n[1]*second.b.n[1]<-.999).map(second=>({first,second,walls:[first.a,first.b,second.b]})));
}
export function generateUKitchens(room,tasks,occupied,reserved,anchors,{cornerCatalog=[],maxCandidates=24,allowCustom=false}={}){
 const fill=tasks.some(t=>t.req.constraints?.fillSpan===true),multi=tasks.some(t=>t.req.constraints?.wallRangesMm!=null),measured=multi?measuredCornerRanges(tasks,3):null;
 if(multi&&!measured||fill&&!allowCustom||tasks.some(t=>t.req.constraints?.wallRangeMm))return [];
 const models=cornerCatalog.filter(i=>i.type==='kcorn'&&i.id!=null&&i.w===i.d&&i.w>=600&&i.h>0&&!(Number(i.mount)>0)).sort((a,b)=>a.w-b.w).slice(0,3);
 const out=[],chains=internalUCHains(room);
 // Try several work orders, including putting a prep module at each bend.
 const ordersFor=choice=>{
  const g=Object.groupBy(choice,i=>i.kitchenRole),p=g.prep??[],cold=[...(g.tall??[]),...(g.cold??[])],wet=[...(g.dish??[]),...(g.wet??[])],cook=g.cook??[];
  const alt=[...cornerOrders(choice),[...cold,...wet,...p,...cook],[...cold,...p.slice(0,1),...wet,...p.slice(1),...cook]];
  return alt.flatMap(a=>[a,[...a].reverse()]).filter(validWorkOrder);
 };
 const makeCorner=(c,model,back,index)=>{
  const size=model.w,corner={...model,id:'local-kitchen-corner-'+room.id+'-U'+index,roomId:room.id,semanticType:'corner-cabinet',catalogId:model.id,generatedBy:'local-planner',kitchenGroup:'kitchen-'+room.id,kitchenRole:'corner',kitchenLayout:'U',kitchenCorner:true,wallIndex:c.a.i,cornerWallIndices:[c.a.i,c.b.i],frontClearance:0,x:c.p[0]+(c.x[0]+c.y[0])*(back+size/2),y:c.p[1]+(c.x[1]+c.y[1])*(back+size/2),ang:Math.atan2(c.x[1],c.x[0])*180/Math.PI};
  corner.rot=corner.rotation=corner.ang;return corner;
 };
 const width=items=>items.reduce((sum,i)=>sum+i.w,0);
 const bendOK=(l,r)=>['wet','prep','cold','tall'].includes(l.kitchenRole)&&['wet','prep','cold','tall'].includes(r.kitchenRole)&&(l.kitchenRole==='prep'||r.kitchenRole==='prep');
 for(const chain of chains)for(const model of models){
  const [a,b,c]=chain.walls,back=chain.first.skew||chain.second.skew?8:6,joint=back===8?4:0,offset=back+model.w+joint;
  if(tasks.some(t=>chain.walls.some(w=>!wallInterval(w,t.req))))continue;
  const [ar,br,cr]=chain.walls.map(w=>measured?.find(r=>r.wallIndex===w.i));
  if(measured&&(!ar||!br||!cr||ar.end<Math.floor(a.len)||br.start!==0||br.end<Math.floor(b.len)||cr.start!==0))continue;
  const cap=kitchenLegLimit(tasks.map(t=>t.req)),legCap=cap-model.w-joint;
  const targets=[Math.min(legCap,a.len-offset-Math.max(6,(ar?.start??0)+6)),b.len-2*offset,Math.min(legCap,Math.min(c.len-6,(cr?.end??c.len)-6)-offset)];
  if(targets.some(t=>t<300))continue;
  const corners=[makeCorner(chain.first,model,back,1),makeCorner(chain.second,model,back,2)];
  if(corners.some(p=>!usable(p,room,occupied,reserved))||overlap(...corners))continue;
  for(const choice of combos(tasks)){
   if(choice.some(i=>(Number(i.mount)||0)>0||i.d>model.w))continue;
   for(const order of ordersFor(choice))for(let j=1;j<order.length-1;j++)for(let k=j+1;k<order.length;k++){
    if(!bendOK(order[j-1],order[j])||!bendOK(order[k-1],order[k]))continue;
    const groups=[order.slice(0,j),order.slice(j,k),order.slice(k)],wetLeg=groups.findIndex(g=>g.some(i=>i.kitchenRole==='wet')),dishLeg=groups.findIndex(g=>g.some(i=>i.kitchenRole==='dish'));
    if(dishLeg>=0&&dishLeg!==wetLeg)continue;
    // The middle must connect both corner cabinets; no floating or disconnected modules.
    const fitted=groups.map((g,n)=>{const exact=fill||n===1?fitLeg(g,tasks,targets[n],allowCustom):null;return exact??(n!==1&&width(g)<=targets[n]+1e-5?g:null);});
    if(fitted.some(g=>!g)||!validWorkOrder(fitted.flat())||Math.abs(width(fitted[1])-targets[1])>1.01)continue;
    if(b.len-2*back-Math.max(...fitted[0].map(i=>i.d))-Math.max(...fitted[2].map(i=>i.d))<1000)continue;
    const legs=[legPose(a,true,[...fitted[0]].reverse(),offset,room,tasks,back,'U'),legPose(b,false,fitted[1],offset,room,tasks,back,'U'),legPose(c,false,fitted[2],offset,room,tasks,back,'U')];
    if(legs.some(l=>!l))continue;
    const floor=legs.flat(),row=[...floor,...corners];
    if(!allowedLength(room,row,tasks)||row.some(p=>!usable(p,room,occupied,reserved))||row.some((p,i)=>row.slice(i+1).some(q=>overlap(p,q))))continue;
    if(floor.some(p=>!boxInRoom(front(p),room)||[...occupied,...row.filter(q=>q!==p)].some(q=>overlap(front(p),q))))continue;
    const wet=serviceCheck(row,anchors,tasks,room);if(!wet)continue;
    out.push({items:row,score:(wet.distance??0)/500+.4+(Number.isFinite(cap)?Math.max(...kitchenLegLengths(room,row).map(l=>l.lengthMm))/1000:0)+(fill?([0,2].reduce((sum,n)=>sum+Math.max(0,targets[n]-width(fitted[n])),0))/1000:0),wall:a.i,wallIndices:chain.walls.map(w=>w.i),layout:'U',width:width(floor)+4*model.w,warnings:[...wet.warnings,{code:'kitchen_corner_measurement_required',roomId:room.id,wallIndices:chain.walls.map(w=>w.i),jointMm:joint},...(fill&&[0,2].some(n=>targets[n]-width(fitted[n])>1.01)?[{code:'kitchen_u_span_partial',roomId:room.id}]:[])],serviceDistanceMm:wet.distance===null?null:Math.round(wet.distance)});
   }
  }
 }
 const unique=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){const key=p.wallIndices.join(',')+':'+p.items.map(i=>i.wallIndex+':'+i.kitchenRole+':'+i.w).join(',');if(!unique.has(key))unique.set(key,p);}
 return [...unique.values()].slice(0,maxCandidates);
}
export function generateKitchenLayouts(room,tasks,occupied,reserved,anchors,options={}){
 const requested=[...new Set(tasks.map(t=>t.req.constraints?.kitchenLayout).filter(v=>v!=null))];
 if(requested.some(v=>!['straight','L','U','auto'].includes(v))||requested.filter(v=>v!=='auto').length>1)return [];
 const mode=requested.find(v=>v!=='auto')??'auto',limit=options.maxCandidates??24;
 if(mode==='U')return generateUKitchens(room,tasks,occupied,reserved,anchors,options);
 const straight=mode==='L'?[]:generateKitchenRows(room,tasks,occupied,reserved,anchors,options);
 const corner=mode==='straight'?[]:generateCornerKitchens(room,tasks,occupied,reserved,anchors,options);
 // Interleave distinct layouts before near-duplicates.
 const result=[];while(result.length<limit&&(straight.length||corner.length)){if(straight.length)result.push(straight.shift());if(corner.length&&result.length<limit)result.push(corner.shift());}
 return result;
}
