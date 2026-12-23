/* FlatDesigner Tile Layout Professional
 * Deterministic wall-surface geometry and conservative tile takeoff.
 * Coordinates and dimensions are millimetres. Does not mutate imported project JSON.
 */
const EPS = 0.01;
export const TILE_DEFAULTS = Object.freeze({width:600,height:1200,joint:2,kerf:3,reserve:7,minCut:10,minOffcut:60,stagger:0});
const num = (v,d=0) => Number.isFinite(Number(v)) ? Number(v) : d;
const rect = (x1,y1,x2,y2) => x2-x1>EPS && y2-y1>EPS ? {x1,y1,x2,y2} : null;
const area = r => Math.max(0,r.x2-r.x1)*Math.max(0,r.y2-r.y1);
const intersection = (a,b) => rect(Math.max(a.x1,b.x1),Math.max(a.y1,b.y1),Math.min(a.x2,b.x2),Math.min(a.y2,b.y2));

function subtractOne(source, cut) {
  const hit = intersection(source,cut);
  if (!hit) return [source];
  return [
    rect(source.x1,source.y1,source.x2,hit.y1),
    rect(source.x1,hit.y2,source.x2,source.y2),
    rect(source.x1,hit.y1,hit.x1,hit.y2),
    rect(hit.x2,hit.y1,source.x2,hit.y2)
  ].filter(Boolean);
}
export function subtractRects(base,cuts=[]) {
  return cuts.reduce((parts,cut)=>parts.flatMap(p=>subtractOne(p,cut)),[base]);
}
function touches(a,b) {
  const vertical = (Math.abs(a.x2-b.x1)<EPS || Math.abs(b.x2-a.x1)<EPS) &&
    Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)>EPS;
  const horizontal = (Math.abs(a.y2-b.y1)<EPS || Math.abs(b.y2-a.y1)<EPS) &&
    Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)>EPS;
  return vertical || horizontal;
}
function connectedGroups(parts) {
  const pending=parts.slice(), groups=[];
  while(pending.length) {
    const group=[pending.pop()];
    for(let i=0;i<group.length;i++) {
      for(let j=pending.length-1;j>=0;j--) {
        if(touches(group[i],pending[j])) group.push(pending.splice(j,1)[0]);
      }
    }
    groups.push(group);
  }
  return groups.map(group=>{
    const x1=Math.min(...group.map(p=>p.x1)), y1=Math.min(...group.map(p=>p.y1));
    const x2=Math.max(...group.map(p=>p.x2)), y2=Math.max(...group.map(p=>p.y2));
    const a=group.reduce((s,p)=>s+area(p),0);
    return {parts:group,x1,y1,x2,y2,width:x2-x1,height:y2-y1,area:a,
      rectangular:Math.abs(a-(x2-x1)*(y2-y1))<0.5};
  });
}
export function wallLength(a,b) { return Math.hypot(b[0]-a[0],b[1]-a[1]); }
export function getWallGeometry(room,index) {
  if(!room || !Array.isArray(room.points) || room.points.length<2) throw new Error('В помещении отсутствует геометрия стен');
  const a=room.points[index], b=room.points[(index+1)%room.points.length];
  if(!a || !b) throw new Error('Некорректный индекс стены: '+index);
  return {index,a,b,length:wallLength(a,b),height:num(room.ceiling,2700),id:room.wids?.[index]||String(index+1)};
}
export function wallOpenings(room,index) {
  return (room.items||[]).filter(it=>['door','window','opening','arch'].includes(it.type) && num(it.wall,-1)===index)
    .map(it=>{const sill=it.type==='window'?num(it.h):0; const openingHeight=num(it.type==='window'?it.oh:it.oh,num(it.h,2100)); return {x1:num(it.t),x2:num(it.t)+num(it.w),y1:sill,y2:sill+openingHeight,id:it.id,type:it.type,label:it.label||it.type};});
}
export function boxWallCuts(room,index) {
  const wall=getWallGeometry(room,index), out=[];
  if(wall.length<EPS) return out;
  for(const it of room.items||[]) {
    if(it.type!=='gkbox' || it.x==null || it.y==null) continue;
    const ang=num(it.ang)*Math.PI/180, u=[Math.cos(ang),Math.sin(ang)], v=[-Math.sin(ang),Math.cos(ang)];
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>[
      num(it.x)+u[0]*sx*num(it.w)/2+v[0]*sy*num(it.d)/2,
      num(it.y)+u[1]*sx*num(it.w)/2+v[1]*sy*num(it.d)/2
    ]);
    const project=p=>[
      ((p[0]-wall.a[0])*(wall.b[0]-wall.a[0])+(p[1]-wall.a[1])*(wall.b[1]-wall.a[1]))/wall.length,
      ((p[0]-wall.a[0])*(wall.b[1]-wall.a[1])-(p[1]-wall.a[1])*(wall.b[0]-wall.a[0]))/wall.length
    ];
    for(let k=0;k<4;k++) {
      const p=project(corners[k]),q=project(corners[(k+1)%4]);
      if(Math.max(Math.abs(p[1]),Math.abs(q[1]))<=12) {
        let x1=Math.max(0,Math.min(p[0],q[0])), x2=Math.min(wall.length,Math.max(p[0],q[0]));
        if(x1<=5)x1=0; if(wall.length-x2<=5)x2=wall.length;
        if(x2-x1>EPS) out.push({x1,y1:num(it.mount),x2,y2:num(it.mount)+num(it.h,wall.height),id:it.id,type:'gkbox',label:'Короб ГКЛ'});
      }
    }
  }
  return out;
}
export function computeAlignmentOffset(target,origin,size,joint=2,mode='joint') {
  if(!(size>0)) throw new Error('Размер плитки должен быть больше нуля');
  const pitch=size+Math.max(0,num(joint));
  const anchor=mode==='tile_center'?origin+size/2:mode==='tile_start'?origin:origin+size+num(joint)/2;
  return Number((target-(anchor+Math.round((target-anchor)/pitch)*pitch)).toFixed(3));
}
export function computeSurfaceLayout({
  width,height,tileWidth=600,tileHeight=1200,joint=2,offsetX=0,offsetY=0,
  anchor='left',cuts=[],stagger=0,minPhysicalDim=10
}={}) {
  const W=num(width),H=num(height),tw=num(tileWidth),th=num(tileHeight),g=num(joint);
  if(!(W>0&&H>0&&tw>0&&th>0) || g<0) throw new Error('Размеры поверхности и плитки должны быть положительными; шов не может быть отрицательным');
  const pitchX=tw+g,pitchY=th+g, usableCuts=cuts.map(c=>rect(num(c.x1),num(c.y1),num(c.x2),num(c.y2))).filter(Boolean);
  const region=subtractRects({x1:0,y1:0,x2:W,y2:H},usableCuts);
  const countX=Math.max(1,Math.ceil((W+g)/pitchX));
  let baseX=anchor==='center'?(W-(countX*tw+(countX-1)*g))/2:anchor==='right'?W-(countX*tw+(countX-1)*g):0;
  baseX+=num(offsetX);
  const baseY=num(offsetY);
  const startCol=Math.floor((-baseX-tw)/pitchX)-1, endCol=Math.ceil((W-baseX)/pitchX)+1;
  const startRow=Math.floor((-baseY-th)/pitchY)-1, endRow=Math.ceil((H-baseY)/pitchY)+1;
  const pieces=[],micro=[],warnings=[],cellIds=new Set(); let pieceNo=0;
  const staggerFraction=Math.max(0,Math.min(1/3,num(stagger)));
  for(let row=startRow;row<=endRow;row++) {
    const y=baseY+row*pitchY;
    if(y>=H || y+th<=0) continue;
    const shift=(Math.abs(row%2)===1)?staggerFraction*pitchX:0;
    for(let col=startCol;col<=endCol;col++) {
      const x=baseX+col*pitchX+shift;
      if(x>=W || x+tw<=0) continue;
      const cell=rect(x,y,x+tw,y+th);
      const fragments=region.map(r=>intersection(cell,r)).filter(Boolean);
      if(!fragments.length) continue;
      const cellId='C-'+row+'-'+col;
      cellIds.add(cellId);
      for(const p of connectedGroups(fragments)) {
        const tooSmall=p.parts.some(q=>Math.min(q.x2-q.x1,q.y2-q.y1)<Math.max(0,minPhysicalDim));
        if(tooSmall) micro.push({cellId,x:p.x1,y:p.y1,width:p.width,height:p.height,area:p.area});
        pieceNo++;
        const whole=p.rectangular && Math.abs(p.width-tw)<0.5 && Math.abs(p.height-th)<0.5 && Math.abs(p.area-tw*th)<0.5;
        pieces.push({...p,id:'T-'+String(pieceNo).padStart(3,'0'),cellId,row:row+1,col:col+1,whole});
      }
    }
  }
  const wholeCells=new Set(pieces.filter(p=>p.whole).map(p=>p.cellId));
  const cutCells=new Set([...cellIds].filter(id=>!wholeCells.has(id)));
  const netArea=pieces.reduce((s,p)=>s+p.area,0)/1e6;
  if(micro.length) warnings.push({code:'MICRO_FRAGMENT',count:micro.length,message:'Обнаружены узкие фрагменты. Они показаны на чертеже и требуют проверки мастером; автоматически не удалены.'});
  if(num(stagger)>1/3) warnings.push({code:'STAGGER_LIMIT',message:'Смещение ограничено 1/3 длины плитки для крупного формата.'});
  return {
    width:W,height:H,tileWidth:tw,tileHeight:th,joint:g,region,pieces,micro,
    summary:{surfaceAreaM2:Number(netArea.toFixed(3)),whole:wholeCells.size,cuts:cutCells.size,
      netPieces:pieces.length,netTiles:cellIds.size,withReserve:cellIds.size,
      wastePct:Number((cellIds.size*tw*th>0?(1-netArea/(cellIds.size*tw*th/1e6))*100:0).toFixed(1)),
      minCutMm:pieces.filter(p=>!p.whole).length?Math.min(...pieces.filter(p=>!p.whole).flatMap(p=>p.parts.map(q=>Math.min(q.x2-q.x1,q.y2-q.y1)))):0},
    warnings
  };
}
export function computeWallLayout(room,index,zone,opts={}) {
  const wall=getWallGeometry(room,index), z=zone||{t1:0,t2:wall.length,h1:0,h2:wall.height};
  const t1=num(z.t1),t2=num(z.t2,wall.length),h1=num(z.h1),h2=num(z.h2,wall.height);
  if(t2<=t1||h2<=h1) throw new Error('Границы зоны облицовки имеют нулевой или отрицательный размер');
  const worldCuts=[...wallOpenings(room,index),...boxWallCuts(room,index)];
  const localCuts=worldCuts.map(c=>({x1:c.x1-t1,y1:c.y1-h1,x2:c.x2-t1,y2:c.y2-h1}))
    .filter(c=>c.x2>0&&c.x1<t2-t1&&c.y2>0&&c.y1<h2-h1);
  const layout=computeSurfaceLayout({width:t2-t1,height:h2-h1,...opts,cuts:localCuts});
  return {wall,zone:z,layout,cuts:localCuts};
}
/* Conservative rectangular stock-sheet heuristic. Non-fitting parts are reported,
 * never silently placed outside a stock sheet. Not a substitute for polygon nesting. */
export function optimizeCutting(pieces,{stockWidth=600,stockHeight=1200,kerf=3,minOffcut=60,allowRotate=false}={}) {
  const free=[{x:0,y:0,w:stockWidth,h:stockHeight,sheet:1}],placements=[],offcuts=[],unplaced=[];
  let sheets=1;
  const list=pieces.filter(p=>!p.whole).slice().sort((a,b)=>Math.max(b.width,b.height)-Math.max(a.width,a.height)||b.area-a.area);
  for(const p of list) {
    let best=-1,rot=false,score=Infinity;
    for(let i=0;i<free.length;i++) for(const r of (allowRotate?[false,true]:[false])) {
      const f=free[i],w=r?p.height:p.width,h=r?p.width:p.height;
      if(w+kerf<=f.w+EPS&&h+kerf<=f.h+EPS) {const s=f.w*f.h-w*h;if(s<score){score=s;best=i;rot=r;}}
    }
    if(best<0) {
      if(p.width+kerf>stockWidth+EPS&&(!allowRotate||p.height+kerf>stockWidth+EPS)||p.height+kerf>stockHeight+EPS&&(!allowRotate||p.width+kerf>stockHeight+EPS)) {unplaced.push({pieceId:p.id,reason:'DETAIL_EXCEEDS_STOCK'});continue;}
      sheets++;free.push({x:0,y:0,w:stockWidth,h:stockHeight,sheet:sheets});best=free.length-1;
    }
    const f=free.splice(best,1)[0],w=rot?p.height:p.width,h=rot?p.width:p.height;
    placements.push({pieceId:p.id,sheet:f.sheet,x:f.x,y:f.y,width:w,height:h,rotated:rot});
    const candidates=[{x:f.x+w+kerf,y:f.y,w:f.w-w-kerf,h:f.h},{x:f.x,y:f.y+h+kerf,w,h:f.h-h-kerf}];
    for(const q of candidates) if(q.w>=minOffcut&&q.h>=minOffcut){q.sheet=f.sheet;offcuts.push({...q,from:p.id});free.push(q);}
  }
  return {stockWidth,stockHeight,sheets,placements,offcuts,unplaced,algorithm:'Guillotine best-short-side heuristic; rectangular bounds only'};
}
export function buildTileTakeoff(layouts,{reservePct=7,stockWidth,stockHeight,kerf=3,minOffcut=60,allowRotate=false}={}) {
  // Prefix cell IDs by surface index: row/column coordinates repeat on every wall.
  const all=layouts.flatMap((x,i)=>x.layout.pieces.map(p=>({...p,id:'S'+(i+1)+'-'+p.id,cellId:i+':'+p.cellId,surfaceIndex:i})));
  const cellIds=new Set(all.map(p=>p.cellId));
  const tileWidth=layouts[0]?.layout.tileWidth||600,tileHeight=layouts[0]?.layout.tileHeight||1200;
  const baseTiles=cellIds.size, reserve=Math.max(0,num(reservePct));
  const wholeCells=new Set(all.filter(p=>p.whole).map(p=>p.cellId));
  const summary={surfaces:layouts.length,pieces:all.length,areaM2:Number((all.reduce((s,p)=>s+p.area,0)/1e6).toFixed(2)),
    whole:wholeCells.size,cut:baseTiles-wholeCells.size,
    baseTiles,purchaseTiles:Math.ceil(baseTiles*(1+reserve/100)),reservePct:reserve};
  const cutting=optimizeCutting(all,{stockWidth:stockWidth||tileWidth,stockHeight:stockHeight||tileHeight,kerf,minOffcut,allowRotate});
  return {summary,layouts,cutting,warnings:layouts.flatMap(x=>x.layout.warnings)};
}
