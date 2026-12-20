const fs=require('node:fs');
const path=require('node:path');
const {apartmentReport}=require('./routing.cjs');
const {reserveRoutes}=require('./reservation.cjs');
const {footprint}=require('./geometry-core.cjs');
const {apartmentOptions}=require('./apartment-options.cjs');

const scene=require('./results/scene.json');
const items=require('./results/Gemini-3.6-Flash-initial.json').items.map((i,n)=>({...i,id:'i'+n}));
const target=process.argv[2]||path.join(__dirname,'results');
fs.mkdirSync(target,{recursive:true});
const all=scene.rooms.flatMap(r=>r.points);
const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
const polygon=(p,fill,stroke='#444')=>'<polygon points="'+p.map(a=>a.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="12"/>';
const base=reserveRoutes(scene.rooms);
function svg(report,inventory,blocker) {
  const view=[x-250,y-250,Math.max(...xs)-x+500,Math.max(...ys)-y+500];
  const outlines=scene.rooms.map(r=>polygon(r.points,'#fafafa'));
  const reserved=base.flatMap(r=>r.points.map(({point,previous})=>
    '<path d="M'+point.join(' ')+'L'+previous.join(' ')+'" fill="none" stroke="#286ce6" stroke-width="24"/>'));
  const zones=report.rooms.flatMap(r=>r.cells.map(c=>'<circle cx="'+c.point[0]+'" cy="'+c.point[1]+'" r="27" fill="'+(c.reachable?'#287653':'#c44745')+'"/>'));
  const props=inventory.map(i=>polygon(footprint(i),i.id===blocker?'#ed6858':'#9ba6b88a'));
  const gates=report.rooms.flatMap(r=>r.portals.map(p=>'<circle cx="'+p.point[0]+'" cy="'+p.point[1]+'" r="70" fill="'+(p.reachable?'#225edb':'#c44745')+'" stroke="white" stroke-width="16"/>'));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+view.join(' ')+'">'+[...outlines,...zones,...reserved,...props,...gates].join('')+'</svg>\n';
}
const empty=apartmentReport(scene.rooms,[]);
fs.writeFileSync(path.join(target,'routing-empty.svg'),svg(empty,[]));
let last=empty, firstBlocker=null;
const changes=[];
for(const [i,item] of items.entries()) {
  const prefix=items.slice(0,i+1);
  const report=apartmentReport(scene.rooms,prefix);
  const newlyBlocked=report.rooms.filter(r=>r.status==='blocked'&&last.rooms.find(p=>p.room===r.room)?.status==='passed');
  if(newlyBlocked.length) {
    changes.push({id:item.id,type:item.type,rooms:newlyBlocked.map(r=>r.room)});
    if(!firstBlocker) {
      firstBlocker=item.id;
      fs.writeFileSync(path.join(target,'routing-first-blocker.svg'),svg(report,prefix,firstBlocker));
    }
  }
  last=report;
}
const alternatives=apartmentOptions(scene,items);
const baseline={items:items.length,blocked:last.items.filter(i=>i.status==='blocked').length,
  blockedRooms:last.rooms.filter(r=>r.status==='blocked').length};
const summary={empty:empty.rooms.map(r=>({room:r.room,status:r.status,portals:r.portals.map(p=>({type:p.type,wid:p.wid,reachable:p.reachable}))})),
  baseline,changes,alternatives:alternatives.map(({items:option,violations,blockedRooms,blocked,unresolved,strategy},i)=>{
    fs.writeFileSync(path.join(target,'routing-option-'+(i+1)+'.svg'),svg(apartmentReport(scene.rooms,option),option));
    fs.writeFileSync(path.join(target,'routing-option-'+(i+1)+'.json'),JSON.stringify({
      items:option,explanation:strategy+' — экспериментальный вариант',unresolved},null,2)+'\n');
    return {strategy,violations,blockedRooms,blocked,unresolved,items:option.length};
  })};
fs.writeFileSync(path.join(target,'routing-diagnostics.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));
