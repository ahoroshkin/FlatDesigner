const {footprint,outsideArea,overlapArea}=require('./geometry-core.cjs');
const {profiles,classify,sizeOptions,installationFootprint}=require('./furniture-sizing.cjs');
const {measuredSize}=require('./measured-fit.cjs');

// The caller supplies measured interior niche and mounting faces. Each face
// is an oriented pair of wall points with an explicit inward sign.
function fitNiche(item, room, {contour, faces, obstacles=[]}) {
  const profile=profiles.types[item.type],classification=classify(item);
  if(classification.lockedPosition||!classification.resizable||['product','customer','modular'].includes(classification.category)||item.shape239?.length)return [];
  if(!profile||!profile.axes.w||!Array.isArray(contour)||contour.length<3||!Array.isArray(faces))return [];
  const variants=sizeOptions(item).filter(p=>p.furnitureSpec?.category==='custom');
  const results=[];
  for(const [index,face] of faces.entries()){
    if(![-1,1].includes(face.inward))continue;
    const [a,b]=face.points, dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(!length)continue;
    const x=dx/length,y=dy/length;
    const angle=Math.atan2(dy,dx)*180/Math.PI+(face.inward===1?0:180);
    const rail=[];
    const width=Math.min(profile.axes.w[2],Math.floor(length-2*profile.gap+1e-8));
    const exact=[item,...variants].map(p=>{
      if(width<profile.axes.w[0])return null;
      const h=Math.min(p.h,Math.floor(room.ceiling-p.mount-profile.gap));
      return measuredSize(p,{w:width,h});
    }).filter(p=>p?.furnitureSpec?.category==='custom');
    for(const variant of [...exact,...variants]){
      if(variant.h+variant.mount+profile.gap>room.ceiling)continue;
      const end=length-profile.gap-variant.w/2;
      for(const offset of [profile.gap+variant.w/2,length/2,end]){
        if(offset<profile.gap+variant.w/2||offset>end)continue;
        const inset=(variant.d/2+profile.gap)*face.inward;
        const pose={...variant,x:a[0]+x*offset-y*inset,y:a[1]+y*offset+x*inset,ang:angle};
        const envelope=installationFootprint(pose);
        if(outsideArea(envelope,contour)>1||outsideArea(envelope,room.points)>1||
           obstacles.some(o=>overlapArea(envelope,o)>1))continue;
        rail.push({face:index,pose,volumeM3:pose.w*pose.d*pose.h/1e9,envelope});
      }
    }
    results.push(...rail.sort((l,r)=>r.volumeM3-l.volumeM3).slice(0,4));
  }
  const options=results.map(r=>({configuration:"linear",parts:[r.pose],volumeM3:r.volumeM3,
    constructionStatus:"experimental"}));
  for(const [i,left] of results.entries())for(const right of results.slice(i+1)){
    if(left.face===right.face||overlapArea(left.envelope,right.envelope)>1)continue;
    const gap=Math.min(...footprint(left.pose).flatMap(a=>footprint(right.pose).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1]))));
    if(gap>profile.gap*4)continue;
    const parts=[left.pose,right.pose].map((pose,n)=>({...pose,id:item.id+'-part-'+(n+1),
      furnitureSpec:{...pose.furnitureSpec,id:item.id+'-part-'+(n+1),assemblyId:item.id}}));
    options.push({configuration:"compound",parts,volumeM3:left.volumeM3+right.volumeM3,
      constructionStatus:"experimental"});
  }
  return options.sort((a,b)=>b.volumeM3-a.volumeM3);
}
module.exports={fitNiche};
