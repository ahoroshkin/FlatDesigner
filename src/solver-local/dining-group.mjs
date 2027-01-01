/* A dining group is atomic: table, oriented seats and their pull-out envelopes.
 * The reserve is a planning preference, not a normative accessibility claim. */
import {wallsOf,wallBox,boxInRoom,boxesOverlap,heightOverlap,validBox} from './geometry.mjs';
import {hasLocalApproaches} from './access-routes.mjs';
const overlap=(a,b)=>boxesOverlap(a,b)&&heightOverlap(a,b);
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const local=(i,x,y)=>{const a=angle(i)*Math.PI/180;return [i.x+x*Math.cos(a)-y*Math.sin(a),i.y+x*Math.sin(a)+y*Math.cos(a)];};
export const DINING_PULLOUT_MM=250;
export function diningPullout(i){
 if(i.diningRole!=='chair'||!validBox(i))return null;
 const [x,y]=local(i,0,-(i.d+DINING_PULLOUT_MM)/2);
 return {...i,x,y,d:DINING_PULLOUT_MM};
}
function seatPatterns(table,chair,count){
 const slots=(length)=>length>=chair.w*2+120?[-length/4,length/4]:length>=chair.w+100?[0]:[];
 const long=slots(table.w),short=slots(table.d),sides=[long.map(x=>[x,table.d/2,0,1]),long.map(x=>[x,-table.d/2,0,-1]),short.map(y=>[table.w/2,y,1,0]),short.map(y=>[-table.w/2,y,-1,0])];
 const patterns=[];if(count===1)for(const side of sides)for(const seat of side)patterns.push([seat]);
 // Prefer balanced or same-side seating, then ends if necessary. Only exact counts.
 if(count===2){if(long.length===2)patterns.push(sides[0],sides[1]);if(long.length)patterns.push([sides[0][0],sides[1][0]],[[0,table.d/2,0,1],[0,-table.d/2,0,-1]]);if(short.length)patterns.push([[table.w/2,0,1,0],[-table.w/2,0,-1,0]]);}
 if(count===4&&long.length===2)patterns.push([...sides[0],...sides[1]]);
 const all=sides.flat();
 if(all.length>=count&&count>2){const combos=(at,chosen)=>{if(chosen.length===count){patterns.push(chosen);return;}for(let n=at;n<=all.length-(count-chosen.length);n++)combos(n+1,[...chosen,all[n]]);};combos(0,[]);}
 const seen=new Set();return patterns.filter(p=>p.length===count&&!seen.has(JSON.stringify(p))&&seen.add(JSON.stringify(p)));
}
function placeSeats(table,chair,pattern){
 return pattern.map(([u,v,nx,ny],index)=>{
   const gap=20,offset=chair.d/2+gap,[x,y]=local(table,u+nx*offset,v+ny*offset);
   // Chair front (+local y) points towards the table; back faces outwards.
   const ang=angle(table)+Math.atan2(nx,-ny)*180/Math.PI;
   return {...chair,id:`${table.id}-chair-${index+1}`,catalogId:chair.id,roomId:table.roomId,semanticType:'chair',generatedBy:'local-planner',diningGroup:table.id,diningRole:'chair',x,y,ang,rot:ang,rotation:ang,wallIndex:table.wallIndex};
 });
}
export function generateDiningGroups(room,table,chair,count,occupied,zones,{step=200,clearWidth=700,clearances=[],limit=20}={}){
 if(!Number.isInteger(count)||count<1||count>8||!chair||(room.ceiling>0&&(chair.h>room.ceiling||table.h>room.ceiling)))return [];
 const patterns=seatPatterns(table,chair,count);if(!patterns.length)return [];
 const candidates=[],seen=new Set();
 // Search actual wall directions, including offset island placements. The
 // bounding footprint and chair reservations must fit the room polygon.
 for(const wall of wallsOf(room)){
  if(wall.open||wall.len<table.w)continue;
  const max=wall.len-table.w,starts=new Set([0,max,max/2]);for(let t=0;t<=max;t+=Math.max(150,step))starts.add(t);
  for(const back of [3,chair.d+DINING_PULLOUT_MM+40,chair.d+clearWidth+40,2*(chair.d+DINING_PULLOUT_MM)+40])for(const start of starts){
   const pose={...table,...wallBox(wall,start,table.w,table.d,back),wallIndex:wall.i,diningGroup:table.id,diningRole:'table',diningSeatCount:count};pose.rot=pose.rotation=pose.ang;
   const key=[Math.round(pose.x),Math.round(pose.y),Math.round(pose.ang)].join(':');if(seen.has(key))continue;seen.add(key);
   const fits=i=>boxInRoom(i,room)&&!occupied.some(o=>overlap(i,o))&&!zones.some(o=>boxesOverlap(i,o))&&!clearances.some(o=>overlap(i,o));
   if(!fits(pose))continue;
   for(let p=0;p<patterns.length;p++){
    const seats=placeSeats(pose,chair,patterns[p]),reserve=seats.map(diningPullout);
    if(!seats.every(fits)||!reserve.every(fits))continue;
    if(seats.some((s,j)=>overlap(s,pose)||seats.some((o,k)=>j!==k&&overlap(s,o))||reserve.some((o,k)=>j!==k&&overlap(s,o))))continue;
    if(reserve.some((s,j)=>overlap(s,pose)||reserve.some((o,k)=>j!==k&&overlap(s,o))))continue;
    const items=[{...pose,diningLayout:p},...seats];
    // Cheap geometric screens above are independent of path reachability.
    candidates.push({items,wall:wall.i,score:back/600+p*.03+Math.min(start,max-start)/1500});
   }
  }
 }
 // Interleave distinct wall configurations, then check reachability. This
 // keeps bounded candidates even in a large open-plan polygon.
 const buckets=new Map();for(const c of candidates.sort((a,b)=>a.score-b.score)){if(!buckets.has(c.wall))buckets.set(c.wall,[]);buckets.get(c.wall).push(c);}
 const out=[];while(out.length<limit&&[...buckets.values()].some(b=>b.length))for(const b of buckets.values())if(b.length&&out.length<limit){const c=b.shift();if(hasLocalApproaches(room,[...occupied,...c.items],zones,clearWidth))out.push(c);}
 return out;
}
