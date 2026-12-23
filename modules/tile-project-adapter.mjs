/* Native Obmerka JSON adapter for the professional tile workspace.
 * Preserves explicit tile zones; never invents tiled walls or mutates project data.
 */
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const round=v=>Math.round(v*1000)/1000;
const materialKey=z=>[z.kind||"",z.name||"",z.col||"",z.gcol||"",n(z.w),n(z.h),n(z.gap),n(z.thick)].join("|");
export function getTileZones(room){
  const source=Array.isArray(room?.tiles)?room.tiles:[];
  const valid=source.filter(z=>Number.isInteger(Number(z.wall))&&Number(z.wall)>=0&&Number(z.wall)<(room.points||[]).length&&n(z.t2)>n(z.t1)&&n(z.h2)>n(z.h1));
  const groups=new Map();
  for(const z of valid){
    const key=[z.wall,materialKey(z),n(z.h1),n(z.h2)].join("::");
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({...z});
  }
  const zones=[],warnings=[];
  for(const list of groups.values()){
    list.sort((a,b)=>n(a.t1)-n(b.t1));
    let current=null;
    for(const z of list){
      if(!current){current={...z};continue;}
      if(n(z.t1)<=n(current.t2)+0.5){
        if(n(z.t2)>n(current.t2))current.t2=z.t2;
        warnings.push({code:"DUPLICATE_ZONE_MERGED",wall:current.wall,ids:[current.id,z.id],message:"Перекрывающиеся зоны одного материала объединены, чтобы не считать участок дважды."});
      }else{zones.push(current);current={...z};}
    }
    if(current)zones.push(current);
  }
  // Different materials overlapping on one wall are ambiguous: retain both but report.
  for(let i=0;i<zones.length;i++)for(let j=i+1;j<zones.length;j++){
    const a=zones[i],b=zones[j];
    if(a.wall!==b.wall)continue;
    const overlap=Math.min(n(a.t2),n(b.t2))-Math.max(n(a.t1),n(b.t1));
    const vertical=Math.min(n(a.h2),n(b.h2))-Math.max(n(a.h1),n(b.h1));
    if(overlap>0.5&&vertical>0.5&&materialKey(a)!==materialKey(b))
      warnings.push({code:"MATERIAL_ZONE_OVERLAP",wall:a.wall,ids:[a.id,b.id],message:"На стене пересекаются зоны разных материалов. Проверьте границы вручную; обе зоны сохранены."});
  }
  zones.sort((a,b)=>a.wall-b.wall||n(a.h1)-n(b.h1)||n(a.t1)-n(b.t1));
  return {zones,warnings,sourceCount:source.length,validCount:valid.length};
}
export function zoneLayoutOptions(zone,defaults={}){
  const w=n(zone.w,n(defaults.tileWidth,600)),h=n(zone.h,n(defaults.tileHeight,1200));
  const startX=zone.startX==="center"?"center":zone.startX==="right"?"right":"left";
  const offsetX=n(zone.off)+n(zone.shift);
  const offsetY=n(zone.offY291);
  return {tileWidth:w>0?w:600,tileHeight:h>0?h:1200,joint:n(zone.gap,n(defaults.joint,2)),
    offsetX,offsetY,anchor:startX,stagger:n(zone.stagger,0),minPhysicalDim:10};
}
export function zoneLabel(zone,index){
  return zone.name||zone.kind||("Зона "+(index+1));
}
