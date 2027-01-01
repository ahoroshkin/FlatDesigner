/* Conservative recognition of manually arranged furniture. No project mutation.
 * All thresholds are design heuristics, not installation/accessibility standards. */
import {validBox,wallsOf} from './geometry.mjs';
import {projectToPlannerScene} from './project-adapter.mjs';
import {inspectViewingPair} from './viewing-group.mjs';
const types={bedroom:['bed1','bed2'],dining:['table','dtable'],viewing:['sofa']};
const companions={bedroom:'nstand',dining:'chair',viewing:'tv'};
const angle=i=>Number(i.ang??i.rot??i.rotation??0);
const rad=i=>angle(i)*Math.PI/180;
const angleDiff=(a,b)=>Math.abs(((a-b+180)%360+360)%360-180);
const local=(a,b)=>{const t=rad(a),x=b.x-a.x,y=b.y-a.y;return [x*Math.cos(t)+y*Math.sin(t),-x*Math.sin(t)+y*Math.cos(t)];};
const usable=i=>i.id!=null&&validBox(i)&&Number.isFinite(i.h)&&i.h>0&&Number.isFinite(angle(i));
const unmarked=i=>!['kitchen','bedroom','dining','viewing','hallway'].some(k=>i[k+'Group']!=null||i[k+'Role']!=null);
const floor=i=>!(Number(i.mount)||0);
export function bedside(b,s){
 if(!floor(b)||!floor(s)||s.d>b.d/2||angleDiff(angle(b),angle(s))>15)return false;
 const [x,y]=local(b,s),gap=Math.abs(x)-(b.w+s.w)/2;
 return gap>=-5&&gap<=180&&Math.abs(y+b.d/2-s.d/2)<=180;
}
export function dining(t,c){
 if(!floor(t)||!floor(c)||t.h<650||t.h>900)return false;
 const [x,y]=local(t,c);
 const distance=Math.hypot(Math.max(0,Math.abs(x)-t.w/2),Math.max(0,Math.abs(y)-t.d/2));
 // Chairs point at the table, not a neighbouring desk or another seat.
 const [u,v]=local(c,t);
 return distance>0&&distance<=c.d/2+300&&v>0&&Math.abs(Math.atan2(u,v))<=35*Math.PI/180;
}
export function viewing(room,sofa,tv,items,zones){
 if(!floor(sofa)||!(Number(tv.mount)>0))return false;
 // Manual mounting can have a different small offset than generated TVs.
 const a=rad(tv),back=[tv.x+Math.sin(a)*tv.d/2,tv.y-Math.cos(a)*tv.d/2];
 for(const w of wallsOf(room)){
  if(w.open||angleDiff(angle(tv),w.ang)>.5)continue;
  const gap=(back[0]-w.a[0])*w.n[0]+(back[1]-w.a[1])*w.n[1];
  if(gap>=-0.01&&gap<=35&&inspectViewingPair(room,sofa,tv,items,zones,{wallGapMm:gap}).valid)return true;
 }
 return false;
}
export function inferManualGroups(project,rawRoom){
 const scene=projectToPlannerScene(project),room=scene.rooms.find(r=>r.id===String(rawRoom.id));
 if(!room)return [];
 const items=scene.items.filter(i=>i.roomId===room.id),zones=scene.openings.filter(i=>i.roomId===room.id);
 // Keep marked/locked candidates in ambiguity checks; never silently choose
 // an alternative because the actual matching member cannot be moved.
 const raw=rawRoom.items??[],byId=new Map(raw.map(i=>[String(i.id),i]));
 const valid=items.filter(i=>usable(i)&&usable(byId.get(String(i.id))??{})),candidates=[];
 for(const [kind,anchors] of Object.entries(types)){
  for(const anchor of valid.filter(i=>anchors.includes(i.type))){
   const members=valid.filter(i=>i.type===companions[kind]&&(kind==='bedroom'?bedside(anchor,i):kind==='dining'?dining(anchor,i):viewing(room,anchor,i,items,zones)));
   if(members.length)candidates.push({kind,anchor,members});
  }
 }
 const count=id=>candidates.filter(c=>c.members.some(i=>i.id===id)).length;
 return candidates.filter(c=>c.members.every(i=>count(i.id)===1)&&
  (c.kind==='bedroom'?c.members.length<=2&&new Set(c.members.map(i=>Math.sign(local(c.anchor,i)[0]))).size===c.members.length:c.kind==='dining'?c.members.length<=7:c.members.length===1)&&
  [c.anchor,...c.members].every(i=>unmarked(byId.get(String(i.id))))).map(c=>({...c,anchor:byId.get(String(c.anchor.id)),members:[c.anchor,...c.members].map(i=>byId.get(String(i.id))),inferred:true}));
}
