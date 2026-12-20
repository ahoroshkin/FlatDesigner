const {footprint,outsideArea}=require('./geometry-core.cjs');

// Measure free intervals on interior wall faces. A rectangular strip is
// checked against the actual polygon, including slanted edges.
function wallSpace(room, {depth,minimum,step,items=[]}) {
  if(!(depth>0&&minimum>0&&step>0))throw Error('Invalid wall-space dimensions');
  const ring=room.points;
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  const sum=ring.reduce((s,[x,y],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+x*v-y*u;},0);
  const inward=Math.sign(sum);
  const free=[],niches=[];
  const point=i=>ring[(i+ring.length)%ring.length];
  const turn=i=>cross(point(i-1),point(i),point(i+1))*inward;
  for(let i=0;i<ring.length;i++) {
    if(ring.length>=6&&turn(i)<0&&turn(i+1)>0&&turn(i+2)>0&&turn(i+3)<0) {
      const contour=[point(i),point(i+1),point(i+2),point(i+3)];
      if(outsideArea(contour,ring)<=1)niches.push({contour,faces:[0,1,2].map(j=>({points:contour.slice(j,j+2),inward}))});
    }
    const a=point(i), b=point(i+1),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(!length)continue;
    const project=([x,y])=>[(x-a[0])*dx/length+(y-a[1])*dy/length,
      inward*(-(x-a[0])*dy/length+(y-a[1])*dx/length)];
    const blocked=(room.fixed||[]).filter(o=>o.wall===i&&Number.isFinite(o.w)&&
      ['door','entry','arch','radiator','window'].includes(o.type)).map(o=>[o.t||0,(o.t||0)+o.w]);
    for(const item of items) {
      const p=footprint(item).map(project),normal=p.map(v=>v[1]);
      if(Math.min(...normal)<depth&&Math.max(...normal)>0)
        blocked.push([Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0]))]);
    }
    let start=null;
    for(let t=0;t<length;t+=step){
      const end=Math.min(length,t+step),middle=(t+end)/2;
      const strip=footprint({x:a[0]+middle*dx/length-inward*depth/2*dy/length,
        y:a[1]+middle*dy/length+inward*depth/2*dx/length,w:end-t,d:depth,ang:Math.atan2(dy,dx)*180/Math.PI});
      const ok=!blocked.some(([l,r])=>t<r&&end>l)&&outsideArea(strip,ring)<=1;
      if(ok&&start===null)start=t;
      if(!ok||end===length){const stop=ok?end:t;
        if(start!==null&&stop-start>=minimum)free.push({edge:i,start,stop,depth});
        start=null;
      }
    }
  }
  return {free,niches};
}
module.exports={wallSpace};
