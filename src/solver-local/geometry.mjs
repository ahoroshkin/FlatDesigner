// Millimetres; x/y are the centre of an item, ang is the editor's angle in degrees.
const EPS=1e-5;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(p,a,b)=>Math.abs(cross(a,b,p))<EPS*Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]))&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;
export const polygonArea=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;
export function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if(on(p,a,b))return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
export function roomPolygon(room={}){if(room.points?.length>=3)return room.points;const w=room.width||room.w,h=room.height||room.d;return w>0&&h>0?[[0,0],[w,0],[w,h],[0,h]]:[];}
export function boxPolygon(item){const a=Number(item.ang??item.rot??item.rotation??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[item.x+u*item.w/2*c-v*item.d/2*s,item.y+u*item.w/2*s+v*item.d/2*c]);}
export const validBox=i=>i&&['x','y','w','d'].every(k=>Number.isFinite(i[k]))&&i.w>0&&i.d>0&&Number.isFinite(Number(i.ang??i.rot??i.rotation??0));
function properCross(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS;}
export function boxInRoom(item,room){const p=roomPolygon(room);if(p.length<3||!validBox(item))return false;const b=boxPolygon(item);if(!b.every(q=>inside(q,p)))return false;
 for(let i=0;i<4;i++){const a=b[i],c=b[(i+1)%4];if(!inside([(a[0]+c[0])/2,(a[1]+c[1])/2],p))return false;for(let j=0;j<p.length;j++)if(properCross(a,c,p[j],p[(j+1)%p.length]))return false;}
 // Concave vertices can enter the rectangle without a proper edge crossing.
 if(p.some(q=>inside(q,b)&&!b.some((a,i)=>on(q,a,b[(i+1)%4]))))return false;return true;
}
export function boxesOverlap(a,b,gap=0){if(!validBox(a)||!validBox(b))return false;const pa=boxPolygon(a),pb=boxPolygon(b);for(const poly of [pa,pb])for(let i=0;i<2;i++){const u=poly[i],v=poly[i+1],len=Math.hypot(v[0]-u[0],v[1]-u[1]),ax=-(v[1]-u[1])/len,ay=(v[0]-u[0])/len;const x=pa.map(q=>q[0]*ax+q[1]*ay),y=pb.map(q=>q[0]*ax+q[1]*ay);if(Math.max(...x)+gap<=Math.min(...y)+EPS||Math.max(...y)+gap<=Math.min(...x)+EPS)return false;}return true;}
export function heightOverlap(a,b){const za=Number(a.mount)||0,zb=Number(b.mount)||0;return za+(Number(a.h)||Infinity)>zb+EPS&&zb+(Number(b.h)||Infinity)>za+EPS;}
export function wallsOf(room){const pts=roomPolygon(room),sign=polygonArea(pts)>=0?1:-1;return pts.map((a,i)=>{const b=pts[(i+1)%pts.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[-u[1]*sign,u[0]*sign];return {i,a,b,len,u,n,ang:Math.atan2(-n[0],n[1])*180/Math.PI,wid:room.wids?.[i],open:!!room.wopen?.[i]};}).filter(w=>w.len>EPS);}
export function wallBox(wall,start,width,depth,back=0){const t=start+width/2,z=back+depth/2;return {x:wall.a[0]+wall.u[0]*t+wall.n[0]*z,y:wall.a[1]+wall.u[1]*t+wall.n[1]*z,w:width,d:depth,ang:wall.ang};}
