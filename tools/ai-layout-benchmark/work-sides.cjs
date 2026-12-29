const {footprint}=require('./geometry-core.cjs');
const config=require('./ergonomics-experimental.json');

// Edges follow furnBox: 0 rear, 1 right, 2 front, 3 left.
const linked={
  bmix:['bath'],bathscr:['bath'],inst:['wc'],mirrcab:['basin'],
  hoodtel:['hob'],tv:['tvst']
};

function approachPolicy(item, items=[]) {
  const parent=item.groupId && items.find(other=>other.groupId===item.groupId && linked[item.type]?.includes(other.type));
  if(parent)return {kind:'linked',parent:parent.id,sides:[]};
  if(item.type==='rug')return {kind:'none',sides:[]};
  if(item.type==='bed2')return {kind:'all',sides:[1,3]};
  if(['dtable','dtableR'].includes(item.type))return {kind:'any',sides:[0,1,2,3]};
  if(item.type==='chair'&&item.groupId&&items.some(o=>o.groupId===item.groupId&&['dtable','dtableR'].includes(o.type)))
    return {kind:'any',sides:[0,1,3]};
  return {kind:'all',sides:[2]};
}

function probes(item, side, settings=config) {
  const box=footprint(item), a=box[side],b=box[(side+1)%box.length];
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  const radius=settings.passage_mm/2;
  return settings.approach_samples.map(t=>[a[0]+t*dx+dy/length*radius,a[1]+t*dy-dx/length*radius]);
}

function approachStatus(approach, reached, entranceKnown=true) {
  if(approach.kind==='none')return 'not_applicable';
  if(!entranceKnown)return 'unknown';
  const checks=approach.sides.map(side=>side.components.some(reached));
  return (approach.kind==='all'?checks.every(Boolean):checks.some(Boolean))?'passed':'blocked';
}

module.exports={approachPolicy,probes,approachStatus};
