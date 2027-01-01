import {boxesOverlap,wallBox} from './geometry.mjs';

// A shallow access envelope, not an electrical-code compliance check.
// A point is relevant only on its own wall, at an intersecting height.
export function electricalPoint(roomId,item,wall){
 if(!wall||!['socket','switch','weak'].includes(item.type)||item.t==null||item.h==null)return null;
 const t=Number(item.t),z=Number(item.h);
 if(!Number.isFinite(t)||!Number.isFinite(z)||t<0||t>wall.len||z<0)return null;
 const start=Math.max(0,t-35),end=Math.min(wall.len,t+35);
 if(end<=start)return null;
 return {...wallBox(wall,start,end-start,100),roomId,id:item.id,kind:item.type,z,mark:item.mark||item.id};
}
export function electricalObstructions(items,points=[]){
 const warnings=[];
 for(const i of items){if(i.plannerFixed)continue;const bottom=Number(i.mount)||0,top=bottom+Number(i.h);
  for(const p of points){if(String(i.roomId)!==String(p.roomId)||p.z<=bottom||p.z>=top-30||!boxesOverlap(i,p))continue;
   warnings.push({code:'electrical_point_obstructed',roomId:p.roomId,itemId:i.id,pointId:p.id,mark:p.mark,kind:p.kind});
  }
 }
 return warnings;
}
export const electricalPenalty=warnings=>warnings.reduce((sum,w)=>sum+(w.kind==='switch'?100:20),0);
