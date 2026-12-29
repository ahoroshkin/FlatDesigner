/* Measured millimetre sizing. No geometry or catalog equipment is silently relaxed. */
const {profiles,classify}=require('./furniture-sizing.cjs');
const {footprint,outsideArea,collision,overlapArea}=require('./geometry-core.cjs');
const {wallSpace}=require('./wall-space.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {fixedFloorFootprints}=require('./routing.cjs');
const dims=i=>({w:i.w,d:i.d,h:i.h});
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const reject=reason=>({status:'infeasible',reason,items:[]});

function policy(item,mode='mixed'){
  const p=profiles.types[item.type], c=classify(item);
  const can=mode!=='ready'&&p&&c.resizable&&!c.lockedPosition&&
    !['product','customer','modular'].includes(c.category)&&!item.shape239?.length;
  return {p,can,locked:c.lockedPosition};
}
function measuredSize(item,updates,mode='mixed'){
  const {p,can}=policy(item,mode);
  const final={...dims(item),...updates};
  if(!['w','d','h'].every(k=>integer(final[k])&&final[k]>0))return null;
  if(['w','d','h'].every(k=>final[k]===item[k]))return {...item};
  if(!can)return null;
  if(!['w','d','h'].every(k=>final[k]===item[k]||
      (p.axes[k]&&final[k]>=p.axes[k][0]&&final[k]<=p.axes[k][2])))return null;
  return {...item,...final,furnitureSpec:{...item.furnitureSpec,id:item.id,name:item.label||item.type,
    room:item.room,category:'custom',resizable:true,lockedPosition:false,
    original:item.furnitureSpec?.original||dims(item),final,configuration:p.configuration,
    mountingGapMm:p.gap,fitPolicy:'measured-mm',reason:'Подгонка по измеренному свободному размеру',
    constructionStatus:'experimental',materials:null,interior:null,cost:null,
    catalogAlternative:'unknown',comments:'Габариты корпуса; конструкция и монтаж требуют проверки изготовителем.'}};
}

/* Exact integer allocation; prefer existing module sizes; split only the required
 * change across eligible modules. Never resize a SKU or a module without a profile. */
function allocateWidths(items,width,{leftGap,rightGap,mode='mixed',maxFiller=0}={}){
  if(!integer(width)||!integer(maxFiller)||!items.length||new Set(items.map(i=>i.id)).size!==items.length||
     items.some(i=>!integer(i.w)||!i.w||policy(i,mode).locked))return reject('invalid_or_locked_inventory');
  const gaps=items.map(i=>policy(i,mode).p?.gap||0);
  const defaultGap=Math.max(0,...gaps);
  leftGap??=defaultGap;rightGap??=defaultGap;
  if(!integer(leftGap)||!integer(rightGap)||leftGap+rightGap>=width)return reject('invalid_clearance');
  const available=width-leftGap-rightGap;
  const bounds=items.map(i=>{
    const {p,can}=policy(i,mode);
    return can&&p.axes.w?[p.axes.w[0],p.axes.w[2]]:[i.w,i.w];
  });
  const min=bounds.reduce((s,b)=>s+b[0],0),max=bounds.reduce((s,b)=>s+b[1],0);
  if(min>available)return reject('below_minimum_width');
  const target=Math.min(max,available),filler=available-target;
  if(filler>maxFiller)return reject('unfilled_width');
  const widths=items.map((i,j)=>Math.max(bounds[j][0],Math.min(bounds[j][1],i.w)));
  let delta=target-widths.reduce((a,b)=>a+b,0);
  while(delta){
    const sign=Math.sign(delta);
    const active=widths.map((w,j)=>({j,capacity:sign>0?bounds[j][1]-w:w-bounds[j][0]})).filter(v=>v.capacity>0);
    if(!active.length)return reject('allocation_failed');
    const share=Math.max(1,Math.floor(Math.abs(delta)/active.length));
    for(const {j,capacity} of active){
      const step=Math.min(Math.abs(delta),share,capacity);
      widths[j]+=sign*step;delta-=sign*step;
      if(!delta)break;
    }
  }
  const fitted=items.map((i,j)=>measuredSize(i,{w:widths[j]},mode));
  if(fitted.some(i=>!i))return reject('invalid_dimensions');
  return {status:'candidate',items:fitted,width,available,leftGap,rightGap,filler,
    filled:widths.reduce((a,b)=>a+b,0),engineering:'unknown',constructionStatus:'experimental'};
}

/* Optional measured depth/height for a single cupboard, independent of a kitchen row. */
function fitCupboard(item,{width,depth,height,leftGap,rightGap,backGap,topGap,mode='mixed'}){
  const {p}=policy(item,mode); if(!p||!integer(depth)||!integer(height))return reject('missing_measured_dimensions');
  backGap??=p.gap;topGap??=p.gap;
  if(!integer(backGap)||!integer(topGap))return reject('invalid_clearance');
  const a=allocateWidths([item],width,{leftGap,rightGap,mode});
  if(a.status!=='candidate')return a;
  const limits={d:depth-backGap,h:height-topGap-(item.mount||0)},updates={};
  for(const k of ['d','h']){
    const range=p.axes[k]; const value=Math.min(item[k],limits[k]);
    if(value<=0||range&&value<range[0])return reject('insufficient_'+k);
    if(value!==item[k])updates[k]=value;
  }
  const adjusted=measuredSize(a.items[0],updates,mode);
  return adjusted?{...a,items:[adjusted],backGap,topGap}:reject('fixed_dimension_does_not_fit');
}

/* Generate candidates from the actual free intervals on interior wall faces.
 * Step is a conservative interval-discovery tolerance, never a width rounding rule.
 * Ordered members only: do not infer kitchen appliance ordering from coordinates. */
function fitWallRuns(room,items,{others=[],mode='mixed',step=25,leftGap,rightGap,backGap,maxFiller=0}={}){
  if(!Number.isFinite(room.ceiling)||!items.length||items.some(i=>i.room!==room.id||policy(i,mode).locked||
    !['w','d','h','mount'].every(k=>Number.isFinite(i[k]))||i.w<=0||i.d<=0||i.h<=0||i.mount<0||i.mount+i.h>room.ceiling))return [];
  if(items.some(i=>i.mount!==items[0].mount))return []; // separate upper/lower rows
  backGap??=Math.max(0,...items.map(i=>policy(i,mode).p?.gap||0));
  if(!integer(backGap)||!integer(step)||!step)return [];
  const depth=backGap+Math.max(...items.map(i=>i.d));
  const othersLocal=others.filter(o=>o.room===room.id&&!items.some(i=>i.id===o.id));
  const fixed=(room.fixed||[]).filter(o=>['x','y','w','d'].every(k=>Number.isFinite(o[k])))
    .map(o=>({ang:0,...o}));
  const space=wallSpace(room,{depth,minimum:1,step,items:[...othersLocal,...fixed]});
  const ring=room.points, winding=Math.sign(ring.reduce((s,[x,y],j)=>{
    const [u,v]=ring[(j+1)%ring.length];return s+x*v-y*u;
  },0));
  if(!winding)return [];
  const results=[];
  for(const span of space.free){
    const [a,b]=[ring[span.edge],ring[(span.edge+1)%ring.length]],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(!len)continue;
    const width=Math.floor(span.stop-span.start+1e-8);
    const allocation=allocateWidths(items,width,{leftGap,rightGap,mode,maxFiller});
    if(allocation.status!=='candidate')continue;
    const ux=dx/len,uy=dy/len,nx=-uy*winding,ny=ux*winding;
    const angle=Math.atan2(dy,dx)*180/Math.PI+(winding<0?180:0);
    let cursor=span.start+(winding>0?allocation.leftGap:allocation.rightGap+allocation.filler);
    const ordered=winding>0?allocation.items:[...allocation.items].reverse();
    const poses=ordered.map(i=>{
      const center=cursor+i.w/2;cursor+=i.w;
      return {...i,x:a[0]+ux*center+nx*(backGap+i.d/2),y:a[1]+uy*center+ny*(backGap+i.d/2),ang:angle};
    });
    const combined=[...othersLocal,...poses],ids=new Set(poses.map(i=>i.id));
    if(poses.some((i,j)=>outsideArea(footprint(i),ring)>1||
        fixedFloorFootprints(room).some(f=>overlapArea(footprint(i),f)>1)||
        othersLocal.some(o=>collision(i,o))||poses.slice(j+1).some(o=>collision(i,o))))continue;
    const openings=operatingZones(room,combined);
    if(openings.issues.some(e=>ids.has(e.item)||ids.has(e.blocking))||openings.wallIssues.some(e=>ids.has(e.item)))continue;
    results.push({...allocation,items:poses,span:{...span,width},backGap,acceptedForProject:false});
  }
  return results;
}
module.exports={allocateWidths,measuredSize,fitCupboard,fitWallRuns};
