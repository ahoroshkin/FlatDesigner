"""Rebuild v287 from v286; no project data changes."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v286.html').read_text()
def replace(a,b):
    global s
    assert s.count(a)==1,(a[:100],s.count(a))
    s=s.replace(a,b)
a=s.index('function bathRimPoses286(')
b=s.index('function acceptFurniture257(',a)
s=s[:a]+'''// Clip the full glass thickness to the actual room polygon before fitting along a rim.
function bathRimIntervals287(r,bath,along,across,q,limit,thickness){
  const pt=(t,d)=>[bath.x+along[0]*t+across[0]*d,bath.y+along[1]*t+across[1]*d];
  const half=thickness/2+.5;
  const strip=[pt(-limit,q-half),pt(limit,q-half),pt(limit,q+half),pt(-limit,q+half)];
  const outside=polygonClipping.difference([strip],region242([r.points]));
  let intervals=[[-limit,limit]];
  for(const poly of outside){
    if(area242([poly])<.001)continue;
    const t=poly[0].map(p=>(p[0]-bath.x)*along[0]+(p[1]-bath.y)*along[1]);
    const lo=Math.min(...t),hi=Math.max(...t);
    intervals=intervals.flatMap(([l,h])=>hi<=l||lo>=h?[[l,h]]:[[l,Math.min(h,lo)],[Math.max(l,hi),h]].filter(x=>x[1]-x[0]>=100));
  }
  return intervals;
}
function bathRimPoses286(r,it,allowResize=false){
  const out=[],thickness=furnitureDepth200(it);
  if(!r?.points||r.points.length<3)return out;
  for(const bath of r.items||[]){
    if(bath.type!=='bath')continue;
    const B=furnBox(bath),z=(+bath.mount||0)+(+bath.h||byType.bath.h);
    for(const side of ['end-','end+','long-','long+']){
      const end=side.startsWith('end'),sign=side.endsWith('+')?1:-1;
      const along=end?B.v:B.u,across=end?B.u:B.v;
      const span=end?B.d:B.w,depth=end?B.w:B.d,limit=span/2-Math.min(35,span*.05);
      const x=it.x-bath.x,y=it.y-bath.y,p=x*along[0]+y*along[1],v=x*across[0]+y*across[1];
      if(depth<70||thickness>25)continue;
      // Measure from the tapped rim segment, not the centre of an 800 mm screen.
      const distance=Math.hypot(Math.max(0,Math.abs(p)-span/2),v-sign*depth/2);
      const inside=Math.abs(p)<=span/2+60&&Math.abs(v)<=depth/2+60;
      const options=[];
      for(const offset of [35,45,55,20]){
        if(offset+thickness/2>70||offset<thickness/2)continue;
        const q=sign*(depth/2-offset);
        for(const [lo,hi] of bathRimIntervals287(r,bath,along,across,q,limit,thickness)){
          const maxW=Math.floor((hi-lo)*1000)/1000,requested=+it.w||800;
          const width=allowResize?Math.min(requested,maxW):requested;
          if(width<100||width>maxW+.001)continue;
          const t=clamp(p,lo+width/2,hi-width/2);
          const pose={...it,x:bath.x+along[0]*t+across[0]*q,y:bath.y+along[1]*t+across[1]*q,
            ang:Math.atan2(along[1],along[0])*180/Math.PI,w:width,mount:z};
          if(area242(polygonClipping.difference([footprint242(pose)],region242([r.points])))>1)continue;
          options.push({side,pose,distance,bath,inside,offset,shift:Math.abs(t-p)});
        }
      }
      options.sort((a,b)=>b.pose.w-a.pose.w||Math.abs(a.offset-35)-Math.abs(b.offset-35)||a.shift-b.shift);
      if(options.length)out.push(options[0]);
    }
  }
  return out.sort((a,b)=>a.distance-b.distance);
}
function bathScreenPose286(r,it,side=null,auto=false){
  const poses=bathRimPoses286(r,it,true);
  return poses.find(q=>(!side||q.side===side)&&(!auto||q.inside||q.distance<=140))?.pose||null;
}
'''+s[b:]
replace("const rim=it.type==='bathscr'?bathScreenPose286(r,it,null,true):null;", "const rim=it.type==='bathscr'?bathScreenPose286(r,{...it,x:w[0],y:w[1]},null,true):null;")
# Glass remains a separate object; if auto-snap fails no change in global guard.
replace('const APP_VER="v286", APP_DATE="19.12.2026";','const APP_VER="v287", APP_DATE="19.12.2026";')
for name in ['index.html','obmerka-v287.html']:(root/name).write_text(s)
