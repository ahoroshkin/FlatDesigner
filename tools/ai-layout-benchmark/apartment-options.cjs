const config=require('./ergonomics-experimental.json');
const {findPositions}=require('./positions.cjs');
const {repairLayout} = require('./repair.cjs');
const {apartmentRoutes} = require('./routing.cjs');
const {footprint,outsideArea,collision} = require('./geometry-core.cjs');

// Each ordering visits a different object first. Preserve every input ID and size.
function apartmentOptions(scene, inventory, limit=3) {
  const layouts=[];
  const signatures=new Set();
  function addLayout(items) {
    if(layouts.length>=limit*2)return;
    const signature=JSON.stringify(items.map(i=>[i.x,i.y,i.ang]));
    if(signatures.has(signature))return;
    signatures.add(signature);
    const violations=items.filter((item,index)=>{
      const room=scene.rooms.find(r=>r.id===item.room), box=footprint(item);
      return outsideArea(box,room.points)>1 || items.some((other,j)=>j!==index && other.room===item.room && collision(item,other,box));
    }).length;
    const access=apartmentRoutes(scene.rooms,items);
    layouts.push({items,violations,access,blocked:access.filter(a=>a.status==='blocked').length});
  }
  for(let offset=0;offset<Math.min(6,inventory.length);offset++) {
    const order=[...inventory.slice(offset),...inventory.slice(0,offset)];
    const repaired=scene.rooms.flatMap(room=>repairLayout(room,order.filter(i=>i.room===room.id)).items);
    if(repaired.length!==inventory.length) continue;
    const items=inventory.map(i=>repaired.find(p=>p.id===i.id));
    addLayout(items);
  }
  const base=layouts[0]?.items;
  if(base && layouts.length<limit) {
    for(const [index,item] of base.entries()) {
      if(layouts.length>=limit)break;
      if(item.locked||item.fixed)continue;
      const room=scene.rooms.find(r=>r.id===item.room);
      const nearby=findPositions(room,item,base.filter(i=>i.room===item.room),{limit:8});
      const alternative=nearby.find(p=>Math.hypot(p.x-item.x,p.y-item.y)>=config.variant_delta_mm);
      if(alternative)addLayout(base.map((p,i)=>i===index?alternative:p));
    }
  }
  return layouts.sort((a,b)=>a.violations-b.violations||a.blocked-b.blocked).slice(0,limit);
}

module.exports={apartmentOptions};

if(require.main===module) {
  const fs=require('node:fs');
  const scene=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const inventory=JSON.parse(fs.readFileSync(process.argv[3],'utf8')).items
    .map((item,i)=>({...item,id:item.id||'item-'+i}));
  const options=apartmentOptions(scene,inventory);
  console.log(JSON.stringify({options},null,2));
}
