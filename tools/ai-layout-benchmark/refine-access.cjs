const {classify,sizeOptions,productAlternatives,installationFootprint,furnitureSummary}=require('./furniture-sizing.cjs');
const {apartmentReport,roomRoute}=require('./routing.cjs');
const {reserveRoutes,respectsReservation}=require('./reservation.cjs');
const {footprint,outsideArea,collision}=require('./geometry-core.cjs');
const {operatingZones}=require('./opening-zones.cjs');
const {approachStatus}=require('./work-sides.cjs');
const settings=require('./ergonomics-experimental.json');

function score(room, items, config) {
  const report=roomRoute(room,items,config);
  const reach=new Set(report.portals.flatMap(p=>p.components));
  const required=report.approaches.filter(a=>a.kind==='all'||a.kind==='any');
  const passed=required.filter(a=>approachStatus(a,c=>reach.has(c),report.portals.length>0)==='passed').map(a=>a.id);
  const available=required.map(a=>[a.id,a.sides.reduce((n,side)=>n+side.clear,0)]);
  return {
    passed,available,
    portals:report.portals.filter(p=>!p.components.length).length,
    blocked:required.filter(a=>approachStatus(a,c=>reach.has(c),report.portals.length>0)==='blocked').length,
    missing:required.reduce((sum,a)=>sum+(a.kind==='all'?a.sides.filter(s=>!s.clear).length:
      Number(!a.sides.some(s=>s.clear))),0)
  };
}
const keepsAccess=(a,b)=>b.passed.every(id=>a.passed.includes(id));
const better=(a,b)=>keepsAccess(a,b)&&(a.portals<b.portals||
  (a.portals===b.portals&&(a.blocked<b.blocked||(a.blocked===b.blocked&&a.missing<b.missing))));
const capacitySafe=(a,b)=>keepsAccess(a,b)&&a.portals===b.portals&&a.blocked===b.blocked&&a.missing===b.missing&&
  b.available.every(([id,n])=>n<=(a.available.find(entry=>entry[0]===id)?.[1]||0));

function refineAccess(scene, plan, config=settings, sizing={mode:"ready"}) {
  if(plan.unresolved?.length) throw Error('Complete mandatory inventory required');
  let items=plan.items.map(i=>({...i}));
  const changes=[];
  const reserved=reserveRoutes(scene.rooms,1);
  const step=config.refine_step_mm;
  const moves=[[0,0]];
  for(let dx=-config.refine_radius_steps;dx<=config.refine_radius_steps;dx++)
    for(let dy=-config.refine_radius_steps;dy<=config.refine_radius_steps;dy++)
      if(dx||dy)moves.push([dx*step,dy*step]);
  moves.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
  for(const {room,envelopes} of reserved) {
    let local=items.filter(i=>i.room===room.id);
    let current=score(room,local,config);
    const groups=[...new Set(local.map(i=>i.groupId||i.id))];
    for(let pass=0;pass<config.refine_passes;pass++) {
      for(const group of groups) {
        const members=local.filter(i=>(i.groupId||i.id)===group);
        if(members.some(i=>classify(i).lockedPosition))continue;
        const others=local.filter(i=>(i.groupId||i.id)!==group);
        let best=current,bestLayout=null,bestMove=null;
        for(const [x,y] of moves.slice(1)) {
          const moved=members.map(i=>({...i,x:i.x+x,y:i.y+y}));
          if(moved.some(i=>{
            const box=footprint(i);
            return outsideArea(installationFootprint(i),room.points)>1||!respectsReservation(i,envelopes)||
              others.some(other=>collision(i,other,box));
          }))continue;
          const trial=[...others,...moved];
          if(operatingZones(room,trial).issues.length)continue;
          const result=score(room,trial,config);
          if(better(result,best)){
            best=result;bestLayout=trial;bestMove=[x,y];
          }
        }
        if(bestLayout){
          changes.push({room:room.id,group,shift:bestMove,before:current,after:best});
          local=bestLayout;current=best;
        }
      }
    }
    // A clear working side can require moving both neighbours. Try opposite
    // moves together even when either single move has no benefit.
    const delta=config.refine_step_mm*2;
    for(const [index,first] of groups.entries()) for(const second of groups.slice(index+1)) {
      const pair=local.filter(i=>[first,second].includes(i.groupId||i.id));
      if(pair.some(i=>classify(i).lockedPosition)||pair.length<2)continue;
      const left=pair.find(i=>(i.groupId||i.id)===first);
      const right=pair.find(i=>(i.groupId||i.id)===second);
      if(Math.hypot(left.x-right.x,left.y-right.y)>config.refine_pair_distance_mm)continue;
      const rest=local.filter(i=>!pair.includes(i));
      for(const [x,y] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]) {
        const moved=pair.map(i=>{
          const sign=(i.groupId||i.id)===first?1:-1;
          return {...i,x:i.x+x*sign,y:i.y+y*sign};
        });
        if(moved.some((i,index)=>{
          const box=footprint(i);
          return outsideArea(installationFootprint(i),room.points)>1||!respectsReservation(i,envelopes)||
            rest.some(other=>collision(i,other,box))||
            moved.slice(index+1).some(other=>collision(i,other,box));
        }))continue;
        const trial=[...rest,...moved];
        if(operatingZones(room,trial).issues.length)continue;
        const result=score(room,trial,config);
        if(!better(result,current))continue;
        changes.push({room:room.id,groups:[first,second],shift:[x,y],before:current,after:result});
        local=trial;current=result;
        break;
      }
    }
    if(sizing.mode!=="ready"||sizing.replaceModels)for(const item of [...local]) {
      const others=local.filter(x=>x.id!==item.id);
      let best=item,bestScore=current;
      const candidates=sizeOptions(item,sizing).slice(1);
      if(sizing.replaceModels&&!sizing.lockedIds?.includes(item.id))
        candidates.push(...productAlternatives(item,scene.products||[]));
      for(const size of candidates) {
        const box=footprint(size);
        if(size.mount+size.h>room.ceiling||outsideArea(installationFootprint(size),room.points)>1||
           !respectsReservation(size,envelopes)||others.some(o=>collision(size,o,box)))continue;
        const trial=[...others,size];
        if(operatingZones(room,trial).issues.length)continue;
        const result=score(room,trial,config);
        const grows=size.w*size.d*size.h>best.w*best.d*best.h;
        if(better(result,bestScore)||(sizing.capacity && grows && capacitySafe(result,bestScore))){
          best=size;bestScore=result;
        }
      }
      if(best!==item){
        changes.push({room:room.id,id:item.id,before:current,after:bestScore,custom:best.furnitureSpec});
        local=[...others,best];current=bestScore;
      }
    }
    if(sizing.mode!=="ready")for(const item of [...local]) {
      const variants=sizeOptions(item,sizing).filter(v=>v.w*v.d*v.h<item.w*item.d*item.h);
      const group=item.groupId||item.id;
      const members=local.filter(i=>(i.groupId||i.id)===group);
      if(!variants.length||members.some(i=>classify(i).lockedPosition))continue;
      const rest=local.filter(i=>!members.includes(i));
      let best=null, bestScore=current;
      for(const size of variants.slice(0,config.refine_compound_sizes)) {
        for(const [x,y] of [[step,0],[-step,0],[0,step],[0,-step]]) {
          const layout=members.map(i=>({...i,...(i.id===size.id?size:{}),x:i.x+x,y:i.y+y}));
          if(layout.some((i,index)=>{
            const box=footprint(i);
            return i.mount+i.h>room.ceiling||outsideArea(installationFootprint(i),room.points)>1||
              !respectsReservation(i,envelopes)||rest.some(o=>collision(i,o,box))||
              layout.slice(index+1).some(o=>collision(i,o,box));
          }))continue;
          const trial=[...rest,...layout];
          if(operatingZones(room,trial).issues.length)continue;
          const result=score(room,trial,config);
          if(better(result,bestScore)){best=trial;bestScore=result;}
        }
      }
      if(best){
        changes.push({room:room.id,group,id:item.id,before:current,after:bestScore,reason:'Сдвиг группы с уменьшением корпуса'});
        local=best;current=bestScore;
      }
    }
    const updated=new Map(local.map(i=>[i.id,i]));
    items=items.map(i=>updated.get(i.id)||i);
  }
  const route=apartmentReport(scene.rooms,items,config);
  const rooms=route.rooms.map(({room,status})=>({room,status}));
  const blocked=route.items.filter(a=>a.status==='blocked').length;
  const geometry=items.filter((i,index)=>{
    const room=scene.rooms.find(r=>r.id===i.room);
    return outsideArea(footprint(i),room.points)>1||i.mount<0||i.mount+i.h>room.ceiling||
      items.some((other,j)=>j!==index&&other.room===i.room&&collision(i,other));
  }).map(i=>i.id);
  return {...plan,items,rooms,geometry,access:route.items,changes,furniture:furnitureSummary(items),
    accepted:rooms.every(r=>r.status==='passed')&&route.items.every(a=>['passed','not_applicable'].includes(a.status))&&
      !scene.rooms.some(r=>operatingZones(r,items).issues.length)&&!geometry.length,
    explanation:'Локальная корректировка рабочих площадок с сохранением комплектности'};
}
module.exports={refineAccess,score,capacitySafe};

if(require.main===module){
  const scene=require('./results/scene.json'),plan=require('./results/workside-plan.json');
  const start=performance.now();
  const result=refineAccess(scene,plan,settings,{mode:process.argv.includes("--fixed")?"ready":"mixed",capacity:true});
  console.log(JSON.stringify({...result,refinement_seconds:(performance.now()-start)/1000},null,2));
}
