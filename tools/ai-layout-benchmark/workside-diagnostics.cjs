const fs=require('node:fs');
const {apartmentReport}=require('./routing.cjs');
const {footprint}=require('./geometry-core.cjs');
const scene=require('./results/scene.json');
const prior=require('./results/group-search-galerny.json');
const plan=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const folder=process.argv[3]||'results';
const reassessed=apartmentReport(scene.rooms,prior.items);
const report=apartmentReport(scene.rooms,plan.items);
const old=prior.access.filter(a=>a.status==='blocked').map(a=>{
  const item=prior.items.find(i=>i.id===a.id);
  return {id:a.id,type:item.type,group:item.groupId,
    ...reassessed.items.find(i=>i.id===a.id)};
});
fs.writeFileSync(folder+'/workside-diagnostics.json',JSON.stringify({old,unresolved:plan.unresolved,
  rooms:report.rooms.map(({room,status})=>({room,status})),items:report.items},null,2)+'\n');
const points=scene.rooms.flatMap(r=>r.points),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
const polygon=(ring,fill)=>'<polygon points="'+ring.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="#454545" stroke-width="10"/>';
const view=[Math.min(...xs)-200,Math.min(...ys)-200,Math.max(...xs)-Math.min(...xs)+400,Math.max(...ys)-Math.min(...ys)+400];
const layers=scene.rooms.map(r=>polygon(r.points,'#fafafa'));
for(const room of report.rooms)for(const p of room.cells) layers.push(
  '<circle cx="'+p.point[0]+'" cy="'+p.point[1]+'" r="20" fill="'+(p.reachable?'#41a176':'#ca5148')+'"/>');
for(const item of plan.items) {
  const check=report.items.find(a=>a.id===item.id);
  layers.push(polygon(footprint(item),check.status==='blocked'?'#ff8b777d':'#82b2da60'));
  layers.push('<text x="'+item.x+'" y="'+item.y+'" text-anchor="middle" font-size="82">'+item.id+'</text>');
  if(check.kind==='linked')continue;
  for(const side of check.sides)for(const [x,y] of side.probes)layers.push(
    '<circle cx="'+x+'" cy="'+y+'" r="42" fill="'+(side.reachable?'#007643':'#c02516')+'"/>');
}
fs.writeFileSync(folder+'/workside-plan.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+view.join(' ')+'">'+layers.join('')+'</svg>\n');
