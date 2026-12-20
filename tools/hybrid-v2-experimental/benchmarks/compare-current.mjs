import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {applyGuardedProposals} from '../src/solver/guarded-proposals.mjs';
import {getAll10Scenarios,buildGalernySceneWithPortals} from './scenarios-10.mjs';
import {adaptLegacyItem,solveSingleVariant,validateLayoutV2} from '../src/index.mjs';
const require=createRequire(import.meta.url);
const base='../../ai-layout-benchmark/';
const {refineAccess}=require(base+'refine-access.cjs');
const {furnitureSummary}=require(base+'furniture-sizing.cjs');
const {solveGroups}=require(base+'group-planner.cjs');
const {operatingZones}=require(base+'opening-zones.cjs');
const {apartmentReport}=require(base+'routing.cjs');
const {collision,footprint,outsideArea}=require(base+'geometry-core.cjs');
const config=require(base+'ergonomics-experimental.json');
const currentScene=require(base+'results/scene.json');
const currentPlan=require(base+'results/furniture-fixed-plan.json');
const template=require(base+'galerny-groups.json');
const output=new URL('../results/',import.meta.url);

const toRaw=i=>({...i,room:i.roomId??i.room,ang:i.angleDeg??i.ang??0,mount:i.zMin??i.mount??0});
const strip=i=>Object.fromEntries(['id','type','room','groupId','x','y','w','d','h','ang','mount','sku']
  .filter(k=>i[k]!=null).map(k=>[k,i[k]]));

// For synthetic scenes project only explicitly supplied rectangles onto room
// edges. Keep missing entry data unknown. Real scene uses actual editor walls.
function commonScene(scenario) {
  if(scenario.id.startsWith('S10'))return currentScene;
  return {rooms:scenario.scene.rooms.map(r=>{
    const fixed=[];
    for(const [n,p] of (scenario.scene.portals||[]).entries()) {
      if(!p.poly)continue;
      const ex=p.poly.map(p=>p[0]),ey=p.poly.map(p=>p[1]);
      for(const [wall,[x,y]] of r.points.entries()){
        const next=r.points[(wall+1)%r.points.length],dx=next[0]-x,dy=next[1]-y,len=Math.hypot(dx,dy);
        if(!len)continue;
        const lo=[Math.min(...ex),Math.min(...ey)], hi=[Math.max(...ex),Math.max(...ey)];
        // Clip the actual edge segment to the portal bounding rectangle.
        let t0=0,t1=1;
        for(const [start,delta,min,max] of [[x,dx,lo[0],hi[0]],[y,dy,lo[1],hi[1]]]){
          if(delta===0){if(start<min||start>max)t1=-1;continue;}
          const a=(min-start)/delta,b=(max-start)/delta;
          t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));
        }
        if(t1<=t0)continue;
        const entry=/ENTRY/i.test(p.id||'')||((scenario.scene.rooms.length===1)&&
          (scenario.scene.entryPoints||[]).length===1&&(scenario.scene.portals||[]).length===1);
        fixed.push({type:entry?'entry':'arch',wall,t:t0*len,w:(t1-t0)*len,wid:'synthetic-'+n});
      }
    }
    const wids=r.points.map((_,n)=>fixed.find(f=>f.wall===n)?.wid);
    return {...r,fixed,wids};
  })};
}

function independent(scene, items, inventory) {
  const issues=[], byId=new Map(items.map(i=>[i.id,i]));
  for(const [n,i] of items.entries()){
    const room=scene.rooms.find(r=>r.id===i.room);
    if(!room || i.mount<0 || (Number.isFinite(room.ceiling)&&i.mount+i.h>room.ceiling)||
      outsideArea(footprint(i),room.points)>1)issues.push({code:'bounds',ids:[i.id]});
    for(const o of items.slice(n+1)){
      if(i.room===o.room&&collision(i,o))issues.push({code:'collision',ids:[i.id,o.id]});
    }
  }
  const openings=scene.rooms.flatMap(r=>operatingZones(r,items).issues);
  const route=apartmentReport(scene.rooms,items);
  const mismatch=inventory.filter(i=>{
    const placed=byId.get(i.id);
    return placed&&['type','w','d','h'].some(k=>placed[k]!==i[k]);
  }).map(i=>i.id);
  return {placed:items.length,missing:inventory.filter(i=>!byId.has(i.id)).map(i=>i.id),
    changedProtected:mismatch,issues,openings,rooms:route.rooms.map(r=>({room:r.room,status:r.status})),
    access:route.items.map(i=>({id:i.id,status:i.status,reason:i.reason})),
    blocked:route.items.filter(i=>i.status==='blocked').length,nominalPassageMm:config.passage_mm,
    engineering:'unknown',furniture:furnitureSummary(items),falsePositives:'unreviewed',usefulStorageM3:null};
}

function run(s,engine,seed) {
  const isGal=s.id.startsWith('S10');
  const scene=commonScene(s);
  const inventory=isGal?currentPlan.items.map(strip):s.items.map(i=>strip(toRaw(i)));
  const start=performance.now();
  let items, donor, acceptedGroups;
  if(engine==='A'){
    // Same solver used in the working branch. Synthetic inputs do not have a
    // calibrated template; use single-item groups as the disclosed fallback.
    const groups=isGal?template:{groups:inventory.map(i=>({id:i.id,members:[i.id]}))};
    const optimized=isGal?refineAccess(scene,{items:inventory,unresolved:[]},config,{mode:'ready'}):
      solveGroups(scene,inventory,groups,{mode:0,sizing:{mode:'ready'}});
    items=optimized.items.map(strip);
  } else {
    const semantic=inventory.map(i=>{
      const item=adaptLegacyItem(i);
      if(!isGal){
        const original=s.items.find(o=>o.id===i.id);
        item.parentId=original?.parentId??null;
      }
      item.sizingPolicy={mode:'catalog_fixed',wMin:item.w,wMax:item.w,dMin:item.d,dMax:item.d,stepMm:1};
      return item;
    });
    const result=solveSingleVariant(isGal?buildGalernySceneWithPortals(scene):s.scene,semantic,
      {seed,maxLnsIters:3,searchResMm:45,certResMm:35});
    items=result.items.map(i=>strip(toRaw(i)));
    donor=result.validation.summary;
    if(engine==='C'){
      const proposals=applyGuardedProposals(inventory,items,trial=>independent(scene,trial,inventory));
      items=proposals.items;
      acceptedGroups=proposals.accepted;
    }
  }
  const metrics={elapsedMs:Math.round(performance.now()-start),peakRssKiB:process.resourceUsage().maxRSS};
  return {scenario:s.id,engine,seed:engine==='A'?null:seed,...metrics,
    ...independent(scene,items,inventory),donor,acceptedGroups,items};
}

function svg(scene, items){
  const ring=scene.rooms.flatMap(r=>r.points),xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
  const view=[Math.min(...xs)-200,Math.min(...ys)-200,Math.max(...xs)-Math.min(...xs)+400,Math.max(...ys)-Math.min(...ys)+400];
  const polygon=(points,fill)=>'<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="#2c3f49" stroke-width="14"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+view.join(' ')+'">'+
    scene.rooms.map(r=>polygon(r.points,'#fafafa')).join('')+items.map(i=>polygon(footprint(i),'#70ae8b88')).join('')+'</svg>\n';
}

const scenarios=getAll10Scenarios();
if(process.argv[2]==='--case'){
  const scenario=scenarios.find(s=>s.id===process.argv[3]);
  console.log(JSON.stringify(run(scenario,process.argv[4],Number(process.argv[5]))));
}else{
  fs.mkdirSync(output,{recursive:true});
  const rows=[];
  for(const scenario of scenarios)for(const [engine,seed] of [['A',42],['B',42],...(scenario.id.startsWith('S10')?[['B',7],['B',99],['C',42]]:[])]){
    const res=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--case',scenario.id,engine,String(seed)],
      {encoding:'utf8',timeout:85000,maxBuffer:8*1024*1024});
    if(res.status!==0){rows.push({scenario:scenario.id,engine,seed,error:res.error?.code||res.stderr.slice(-600)});continue;}
    const {items,...row}=JSON.parse(res.stdout);
    rows.push(row);
    const file=scenario.id+'-'+engine+(engine==='A'?'':'-'+seed);
    fs.writeFileSync(new URL(file+'.json',output),JSON.stringify({items,explanation:file},null,2)+'\n');
    fs.writeFileSync(new URL(file+'.svg',output),svg(commonScene(scenario),items));
  }
  fs.writeFileSync(new URL('comparison.json',output),JSON.stringify(rows,null,2)+'\n');
  console.log(rows.map(r=>[r.scenario,r.engine,r.seed,r.placed,r.issues?.length,r.blocked,r.elapsedMs,r.peakRssKiB,r.error]));
}
