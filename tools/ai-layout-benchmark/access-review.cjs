const fs=require('node:fs');
const {apartmentReport}=require('./routing.cjs');
const {wallSpace}=require('./wall-space.cjs');
const {withSharedPortals}=require('./portals.cjs');
const cfg=require('./ergonomics-experimental.json');
const scene=require('./results/scene.json');
const plan=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const report=apartmentReport(scene.rooms,plan.items);
const index=new Map(plan.items.map(i=>[i.id,i]));
const frequencies={};
const blocked=report.items.filter(i=>i.status==='blocked').map(a=>{
  const blockers=[...new Set(a.sides.flatMap(s=>s.obstruction.flatMap(o=>o.items)))].filter(i=>i!==a.id&&i!==a.parent);
  for(const id of blockers)frequencies[id]=(frequencies[id]||0)+1;
  return {id:a.id,type:index.get(a.id).type,room:a.room,kind:a.kind,parent:a.parent,reason:a.reason,
    blockers:blockers.map(id=>({id,type:index.get(id)?.type})),
    sides:a.sides.map(s=>({edge:s.edge,clear:s.clear,reachable:s.reachable,
      wall:s.obstruction.some(o=>o.wall),fixed:s.obstruction.some(o=>o.fixed)}))};
});
const walls=withSharedPortals(scene.rooms).map(room=>({room:room.id,
  ...wallSpace(room,{depth:cfg.storage_wall_depth_mm,minimum:cfg.storage_wall_minimum_mm,
    step:cfg.storage_wall_sample_mm,items:plan.items.filter(i=>i.room===room.id)})}));
const mostFrequent=Object.entries(frequencies).sort((a,b)=>b[1]-a[1])
  .slice(0,8).map(([id,count])=>({id,count,type:index.get(id)?.type}));
console.log(JSON.stringify({passageMm:cfg.passage_mm,blocked,mostFrequent,walls},null,2));
