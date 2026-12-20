const config=require('./ergonomics-experimental.json');
const {reserveRoutes}=require('./reservation.cjs');
const {findPositions}=require('./positions.cjs');
const {repairLayout} = require('./repair.cjs');
const {apartmentReport} = require('./routing.cjs');
const {footprint,outsideArea,collision} = require('./geometry-core.cjs');

// Each ordering visits a different object first. Preserve every input ID and size.
function apartmentOptions(scene, inventory, limit=3) {
  const layouts=[];
  const signatures=new Set();
  function addLayout(items,unresolved=[],strategy="repair") {
    if(layouts.length>=limit*2)return;
    const signature=JSON.stringify(items.map(i=>[i.x,i.y,i.ang]));
    if(signatures.has(signature))return;
    signatures.add(signature);
    const violations=items.filter((item,index)=>{
      const room=scene.rooms.find(r=>r.id===item.room), box=footprint(item);
      return outsideArea(box,room.points)>1 || items.some((other,j)=>j!==index && other.room===item.room && collision(item,other,box));
    }).length;
    const report=apartmentReport(scene.rooms,items);
    const access=report.items;
    layouts.push({items,violations,access,unresolved,strategy,
      blockedRooms:report.rooms.filter(r=>r.status==='blocked').length,
      blocked:access.filter(a=>a.status==='blocked').length});
  }
  for(const [mode, strategy] of ['closest','largest-first','reverse'].entries()) {
    const placed=[], unresolved=[];
    for(const {room,envelopes} of reserveRoutes(scene.rooms,mode)) {
      const inventoryForRoom=inventory.filter(i=>i.room===room.id);
      const local=inventoryForRoom.filter(i=>i.locked||i.fixed);
      const others=inventoryForRoom.filter(i=>!i.locked&&!i.fixed);
      if(mode===1)others.sort((a,b)=>b.w*b.d-a.w*a.d);
      if(mode===2)others.reverse();
      for(const item of others) {
        const poses=findPositions(room,item,local,{limit:1,reservations:envelopes,access:true});
        if(poses.length) local.push(poses[0]);
        else unresolved.push(item.id);
      }
      // Preserve the complete inventory in diagnostics. An unresolved item retains
      // its input pose and makes the option ineligible for application.
      placed.push(...local);
    }
    if(placed.length) addLayout(inventory.map(item=>placed.find(p=>p.id===item.id)||item),unresolved,strategy);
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
  return layouts.sort((a,b)=>a.blockedRooms-b.blockedRooms||a.violations-b.violations||a.blocked-b.blocked).slice(0,limit);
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
