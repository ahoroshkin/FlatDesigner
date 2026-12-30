/* A contiguous, straight floor-level kitchen run. Never silently resize stock
 * modules or fabricate a utility point. Dimensions are mm, not building norms. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap} from './geometry.mjs';
import {fitKitchenWidth} from './custom-fit.mjs';
const roles={'refrigerator':'cold','fridge':'cold','kitchen-sink':'wet','dishwasher':'dish','base-cabinet':'prep','prep':'prep','cooktop':'cook','hob':'cook','tall-cabinet':'tall','kitchen-oven-tall':'tall'};
export const kitchenRole=req=>roles[req.semanticType]??(req.semanticType==='sink'&&req.constraints?.kitchen===true?'wet':null);
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const dedupe=a=>[...new Set(a)];
function combos(tasks,limit=24){let out=[[]];for(const t of tasks){const next=[];for(const choice of out)for(const src of t.matches.slice(0,5))next.push([...choice,{...src,id:`local-${t.req.id}-${t.j+1}`,catalogId:src.id,roomId:t.room.id,semanticType:t.req.semanticType,requirementId:t.req.id,kitchenRole:kitchenRole(t.req),generatedBy:'local-planner'}]);out=next.slice(0,limit);}return out;}
function ordered(items){const buckets=Object.groupBy(items,i=>i.kitchenRole),prep=[...(buckets.prep||[])];const landing=buckets.cook?.length&&prep.length>1?prep.pop():null;return [...(buckets.tall||[]),...(buckets.cold||[]),...(buckets.dish||[]),...(buckets.wet||[]),...prep,...(buckets.cook||[]),...(landing?[landing]:[])];}
const front=(i,depth=1000)=>{const a=i.ang*Math.PI/180,z=(i.d+depth)/2;return {...i,x:i.x-Math.sin(a)*z,y:i.y+Math.cos(a)*z,d:depth};};
export function generateKitchenRows(room,tasks,occupied,reserved,anchors,{step=100,maxCandidates=24,allowCustom=false}={}){
 const allowed=tasks.map(t=>t.req.constraints?.allowedWallIndices).filter(Array.isArray),wetAnchors=anchors.filter(a=>['water','sewer','wet'].includes(a.kind)&&Number.isFinite(a.x)&&Number.isFinite(a.y));
 const ranges=tasks.map(t=>t.req.constraints?.wallRangeMm).filter(r=>r&&Number.isFinite(r.start)&&Number.isFinite(r.end));
 const wetLimits=tasks.filter(t=>kitchenRole(t.req)==='wet'||kitchenRole(t.req)==='dish').map(t=>Number(t.req.constraints?.maxServiceDistanceMm)).filter(n=>Number.isFinite(n)&&n>=0);
 const maxServiceDistance=wetLimits.length?Math.min(...wetLimits):null;
 const out=[];for(const choice of combos(tasks)){
   // Upper or freestanding built-in appliance geometry is not a complete floor unit.
   if(choice.some(i=>(Number(i.mount)||0)>0))continue;
   const original=ordered(choice),hasWet=original.some(i=>i.kitchenRole==='wet'||i.kitchenRole==='dish');
   // If both work centres are requested there must be a real preparation module between them.
   const wetAt=original.findIndex(i=>i.kitchenRole==='wet'),cookAt=original.findIndex(i=>i.kitchenRole==='cook');
   if(wetAt>=0&&cookAt>=0&&original.slice(wetAt+1,cookAt).filter(i=>i.kitchenRole==='prep').reduce((s,i)=>s+i.w,0)<300)continue;
   if(original.some(i=>i.kitchenRole==='dish')&&!original.some(i=>i.kitchenRole==='wet'))continue;
   for(const wall of wallsOf(room)){
    if(wall.open||allowed.some(a=>!a.includes(wall.i)))continue;
    const applicable=ranges.filter(r=>r.wallIndex==null||r.wallIndex===wall.i);
    if(ranges.some(r=>r.wallIndex!=null&&r.wallIndex!==wall.i))continue;
    const begin=Math.max(6,...applicable.map(r=>r.start+6)),limit=Math.min(wall.len-6,...applicable.map(r=>r.end-6));
    const fill=tasks.some(t=>t.req.constraints?.fillSpan===true);
    if(fill&&!applicable.length)continue;
    const base=fill?fitKitchenWidth(original,tasks,limit-begin,allowCustom):original;
    if(!base)continue;
    const wi=base.findIndex(i=>i.kitchenRole==='wet'),ci=base.findIndex(i=>i.kitchenRole==='cook');
    if(wi>=0&&ci>=0&&base.slice(wi+1,ci).filter(i=>i.kitchenRole==='prep').reduce((s,i)=>s+i.w,0)<300)continue;
    const width=base.reduce((s,i)=>s+i.w,0),end=limit-width;
    if(end<begin)continue;
    const starts=[begin,end,(begin+end)/2];for(let x=begin;x<=end;x+=Math.max(50,step))starts.push(x);
    // Include exact anchor-aligned poses in addition to the grid.
    for(const order of [base,[...base].reverse()]){
      const wetIndex=order.findIndex(i=>i.kitchenRole==='wet'||i.kitchenRole==='dish');const before=wetIndex>=0?order.slice(0,wetIndex).reduce((s,i)=>s+i.w,0)+order[wetIndex].w/2:0;
      const anchorStarts=wetIndex>=0?wetAnchors.map(a=>(a.x-wall.a[0])*wall.u[0]+(a.y-wall.a[1])*wall.u[1]-before):[];
      for(const start of dedupe([...starts,...anchorStarts]).filter(x=>x>=begin&&x<=end)){
        let at=start;const row=[];for(const item of order){const p={...item,...wallBox(wall,at,item.w,item.d,3),wallIndex:wall.i,kitchenGroup:`kitchen-${room.id}`,frontClearance:1000};p.rot=p.rotation=p.ang;row.push(p);at+=item.w;}
        if(row.some(p=>!boxInRoom(p,room)||(room.ceiling>0&&p.h>room.ceiling)||occupied.some(o=>overlap(p,o))||reserved.some(z=>boxesOverlap(p,z))||!boxInRoom(front(p),room)||occupied.some(o=>overlap(front(p),o))))continue;
        const wet=row.find(i=>i.kitchenRole==='wet')??row.find(i=>i.kitchenRole==='dish');
        const back=wet?wallBox(wall,start+order.slice(0,order.findIndex(i=>i.id===wet.id)).reduce((s,i)=>s+i.w,0),wet.w,0,3):null;
        const water=wetAnchors.filter(a=>a.kind==='water'||a.kind==='wet'),sewer=wetAnchors.filter(a=>a.kind==='sewer'||a.kind==='wet');
        const separate=[water,sewer].filter(a=>a.length).map(as=>back?Math.min(...as.map(a=>Math.hypot(back.x-a.x,back.y-a.y))):null).filter(d=>d!==null);
        const distance=separate.length?Math.max(...separate):null;
        // A maximum is a screening constraint, not a plumbing validation.
        if(distance!==null&&maxServiceDistance!==null&&distance>maxServiceDistance)continue;
        const warnings=hasWet?[{code:!water.length||!sewer.length?'kitchen_service_unverified':'kitchen_service_route_unverified',roomId:room.id,distanceMm:distance===null?null:Math.round(distance),missing:['water','sewer'].filter(k=>!(k==='water'?water:sewer).length)}]:[];
        const score=(distance??0)/500+Math.min(start-begin,end-start)/3000;
        out.push({items:row,score,wall:wall.i,warnings,width,serviceDistanceMm:distance===null?null:Math.round(distance)});
      }
    }
   }
 }
 const buckets=new Map();for(const p of out.sort((a,b)=>a.score-b.score)){const key=p.wall+':'+p.items.map(i=>i.kitchenRole).join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
 const result=[];while(result.length<maxCandidates&&[...buckets.values()].some(a=>a.length))for(const b of buckets.values())if(b.length&&result.length<maxCandidates)result.push(b.shift());return result;
}
