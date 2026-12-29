/* v301: constructive fittings and a 1 mm plan-contact tolerance. */
const CONTACT_TOL301=1.05, HOST_TOL301=2;
function localFoot301(host,it){
 const B=furnBox(host),points=footprint242(it).map(([x,y])=>{const dx=x-host.x,dy=y-host.y;return [dx*B.u[0]+dy*B.u[1],dx*B.v[0]+dy*B.v[1]];});
 return {B,points};
}
function countertopHosted301(a,b,roomA,roomB){
 if(!roomA||roomA!==roomB)return false;
 const built=new Set(['sink','hob','hooddown']),hosts=new Set(['kmod','kcorn','kblind266','island','penins']);
 const item=built.has(a.type)&&hosts.has(b.type)?a:built.has(b.type)&&hosts.has(a.type)?b:null;
 if(!item)return false;
 const host=item===a?b:a,t=HOST_TOL301,z=furnitureZ242(item),hz=furnitureZ242(host);
 if(Math.abs(z[1]-hz[1])>t)return false;
 const {B,points}=localFoot301(host,item),hw=B.w/2,hd=B.d/2;
 // The peninsula has a separate raised bar; fixtures belong to the lower counter.
 const front=host.type==='penins'?hd-350:hd;
 return points.every(([u,v])=>u>=-hw-t&&u<=hw+t&&v>=-hd-t&&v<=front+t&&
  (host.type!=='kcorn'||u/hw+v/hd<=.85+t/Math.min(hw,hd)));
}
function sinkOnKitchenModule242(a,b,roomA,roomB){return countertopHosted301(a,b,roomA,roomB);}
function robotNiche301(a,b,roomA,roomB){
 if(!roomA||roomA!==roomB)return null;
 const robot=a.type==='robot'&&ROBOT_HOSTS.has(b.type)?a:b.type==='robot'&&ROBOT_HOSTS.has(a.type)?b:null;
 if(!robot)return null;
 const host=robot===a?b:a,N=host.rniche;
 if(!N?.on)return {fits:false,reason:'в корпусе не задана ниша для базы'};
 const {B,points}=localFoot301(host,robot),z=furnitureZ242(robot),hz=furnitureZ242(host),t=HOST_TOL301;
 const nw=Math.min(+N.w||400,B.w),nh=Math.max(0,Math.min(+N.h||400,hz[1]-hz[0]-50));
 const u0=N.pos==='l'?-B.w/2:N.pos==='r'?B.w/2-nw:-nw/2;
 const us=points.map(q=>q[0]),vs=points.map(q=>q[1]);
 const left=Math.max(0,u0-Math.min(...us)),right=Math.max(0,Math.max(...us)-u0-nw);
 const rear=Math.max(0,-B.d/2-Math.min(...vs)),reasons=[];
 if(z[0]<hz[0]-t||z[1]>hz[0]+nh+t)reasons.push('высота базы '+Math.round(z[1]-hz[0])+' мм при высоте ниши '+Math.round(nh)+' мм');
 if(left>t||right>t)reasons.push('база выходит за боковую грань ниши на '+Math.ceil(Math.max(left,right))+' мм');
 if(rear>t)reasons.push('база выходит за заднюю грань корпуса на '+Math.ceil(rear)+' мм');
 // A robot may protrude forward of the open niche; never through its side or back.
 if(Math.min(...vs)>B.d/2+t)reasons.push('база находится перед нишей, а не внутри');
 return {fits:reasons.length===0,reason:reasons.join('; ')};
}
function robotNicheFits301(a,b,roomA,roomB){return robotNiche301(a,b,roomA,roomB)?.fits===true;}
function collisionPairMessage301(a,b,roomA,roomB){
 const n=robotNiche301(a,b,roomA,roomB);
 return n&&!n.fits?'Робот-пылесос и мебель: '+n.reason:null;
}
function significantOverlap301(it,other,intersection){
 // Evaluate penetration width, not area: a long 0.5 mm rounding sliver is contact.
 const A=furnBox(it),B=furnBox(other),axes=[A.u,A.v,B.u,B.v];
 return intersection.reduce((sum,p)=>{
   const ring=p[0]||[],area=area242([p]);
   if(area<=1||!ring.length)return sum;
   const contact=axes.some(axis=>{const v=ring.map(q=>q[0]*axis[0]+q[1]*axis[1]);return Math.max(...v)-Math.min(...v)<=CONTACT_TOL301;});
   return sum+(contact?0:area);
 },0);
}
