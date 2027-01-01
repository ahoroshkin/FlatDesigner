/* Optional bedside furniture is searched together with the bed. The solver
 * keeps catalogue dimensions and a fallback when a small room cannot fit it. */
import {boxInRoom,boxesOverlap,heightOverlap,validBox} from './geometry.mjs';
import {hasLocalApproaches} from './access-routes.mjs';
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const local=(i,x,y)=>{const a=angle(i)*Math.PI/180;return [i.x+x*Math.cos(a)-y*Math.sin(a),i.y+x*Math.sin(a)+y*Math.cos(a)];};
const near=(a,b)=>Math.abs(a-b)<1e-4;
const GAP=30;
function makeStand(bed,stock,side){
 const [x,y]=local(bed,side*(bed.w/2+GAP+stock.w/2),-bed.d/2+stock.d/2),ang=angle(bed);
 return {...stock,id:`${bed.id}-nightstand-${side===-1?'left':'right'}`,catalogId:stock.id,roomId:bed.roomId,semanticType:'nightstand',generatedBy:'local-planner',bedroomGroup:bed.id,bedroomRole:'nightstand',bedroomSide:side,x,y,ang,rot:ang,rotation:ang,wallIndex:bed.wallIndex};
}
export function bedroomPoseAlternatives(room,bed,stocks,desired,occupied,zones,{clearances=[],clearWidth=700}={}){
 if(![1,2].includes(desired))return [];
 const result=[];
 for(const stock of stocks){
  if(![stock.w,stock.d,stock.h].every(n=>Number.isFinite(n)&&n>0)||Number(stock.mount)>0||stock.d>bed.d/2||room.ceiling>0&&stock.h>room.ceiling)continue;
  for(const sides of desired===2?[[-1,1],[-1],[1]]:[[-1],[1]]){
   const b={...bed,bedroomGroup:bed.id,bedroomRole:'bed',bedroomDesired:desired,bedroomSides:sides};
   const stands=sides.map(side=>makeStand(b,stock,side));
   if(!stands.every(i=>boxInRoom(i,room)&&!overlap(i,b)&&!occupied.some(o=>overlap(i,o))&&!zones.some(o=>boxesOverlap(i,o))&&!clearances.some(o=>overlap(i,o))))continue;
   if(!hasLocalApproaches(room,[...occupied,b,...stands],zones,clearWidth))continue;
   result.push({items:[b,...stands],score:(desired-sides.length)*12,warnings:sides.length<desired?[{code:'bedroom_nightstands_missing',roomId:bed.roomId,requirementId:bed.requirementId,expected:desired,actual:sides.length}]:[]});
  }
 }
 result.push({items:[{...bed,bedroomGroup:bed.id,bedroomRole:'bed',bedroomDesired:desired,bedroomSides:[]}],score:desired*12,warnings:[{code:'bedroom_nightstands_missing',roomId:bed.roomId,requirementId:bed.requirementId,expected:desired,actual:0}]});
 return result;
}
export function validateBedroomGroups(snapshot,items,requirements=[]){
 const issues=[],proposed=items.filter(i=>i&&!i.plannerFixed),beds=proposed.filter(i=>i.bedroomRole==='bed'||requirements.some(r=>r.id===i.requirementId&&r.constraints?.bedsideCount));
 for(const b of beds){
  const desired=requirements.find(r=>r.id===b.requirementId)?.constraints?.bedsideCount??b.bedroomDesired,sides=b.bedroomSides;
  const stands=proposed.filter(i=>i.bedroomRole==='nightstand'&&i.bedroomGroup===b.id&&String(i.roomId)===String(b.roomId));
  if(b.bedroomRole!=='bed'||b.bedroomGroup!==b.id||!Array.isArray(sides)||![1,2].includes(desired)||b.bedroomDesired!==desired||sides.length>desired||new Set(sides).size!==sides.length||sides.some(s=>![-1,1].includes(s))||stands.length!==sides.length||sides.some(s=>stands.filter(i=>i.bedroomSide===s).length!==1)){issues.push({code:'incomplete_bedroom_group',item:b.id});continue;}
  for(const stand of stands){const [x,y]=local(b,stand.bedroomSide*(b.w/2+GAP+stand.w/2),-b.d/2+stand.d/2);
   if(!validBox(stand)||!near(x,stand.x)||!near(y,stand.y)||!near(Math.sin((angle(b)-angle(stand))*Math.PI/360),0)||(Number(stand.mount)||0)!==0||stand.d>b.d/2)issues.push({code:'bedroom_nightstand_alignment',item:stand.id});
  }
 }
 for(const stand of proposed.filter(i=>i.bedroomRole==='nightstand'))if(!beds.some(b=>b.id===stand.bedroomGroup&&String(b.roomId)===String(stand.roomId)))issues.push({code:'orphan_bedroom_nightstand',item:stand.id});
 return {valid:!issues.length,issues};
}
