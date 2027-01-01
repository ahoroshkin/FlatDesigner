/* Inventory alternatives without modifying any catalogue SKU. The standard
 * mattress size is distinct from the estimated furniture outer envelope. */
import {polygonArea,roomPolygon} from './geometry.mjs';
const number=n=>typeof n==='number'&&Number.isFinite(n);
const type=i=>String(i.semanticType??i.type??'');
const footprint=i=>i.w*i.d;
export const compactDoubleBed=Object.freeze({
 id:'template-bed-140x200',type:'bed2',semanticType:'bed',n:'Кровать под матрас 140×200 (эскиз)',
 w:1500,d:2100,h:1050,mattressWidthMm:1400,mattressLengthMm:2000,planningTemplate:true,editorWidthMm:1460,bSide:30,bHeadT:90,bHead:1050
});
export const mattressBedTemplate=width=>width===1400?compactDoubleBed:Object.freeze({...compactDoubleBed,id:'template-bed-'+(width/10)+'x200',n:'Кровать под матрас '+(width/10)+'×200 (эскиз)',w:width+100,editorWidthMm:width+60,mattressWidthMm:width});
export const compactStudyDesk=Object.freeze({
 id:'template-desk-1100x600',type:'desk',semanticType:'desk',n:'Компактный письменный стол 110×60 (эскиз)',
 w:1100,d:600,h:750,planningTemplate:true
});
// Small-room schematic alternatives. Deliberately separate from stock SKUs.
export const narrowStudyDesk=Object.freeze({id:'template-desk-900x500',type:'desk',semanticType:'desk',n:'Компактный письменный стол 90×50 (эскиз)',w:900,d:500,h:750,planningTemplate:true});
export const compactStudentWardrobe=Object.freeze({id:'template-wardrobe-1000x500',type:'wardrobe',semanticType:'wardrobe',n:'Компактный шкаф 100×50 (эскиз)',w:1000,d:500,h:2200,planningTemplate:true});
export const compactHallWardrobe=Object.freeze({id:'template-hall-wardrobe-800x400',type:'wardrobe',semanticType:'wardrobe',n:'Неглубокий шкаф для прихожей 80×40 (эскиз)',w:800,d:400,h:2200,planningTemplate:true});
function matches(req,i,room){
 const c=req.constraints??{};
 if(i.type==='hall'&&!c.hallway)return false;
 if(req.semanticType==='refrigerator'&&Boolean(i.integratedFridge)!==Boolean(c.integratedFridge))return false;
 if(!(type(i)===req.semanticType||i.tags?.includes(req.semanticType))||i.roomId!=null&&String(i.roomId)!==String(room.id)||![i.w,i.d,i.h].every(n=>number(n)&&n>0))return false;
 for(const [key,value,cmp] of [['minWidthMm',i.w, (a,b)=>a>=b],['maxWidthMm',i.w,(a,b)=>a<=b],['maxDepthMm',i.d,(a,b)=>a<=b],['minDepthMm',i.d,(a,b)=>a>=b]])if(c[key]!=null&&(!number(c[key])||!cmp(value,c[key])))return false;
 if(number(i.mattressWidthMm)&&(!(i.mattressWidthMm>0)||i.mattressWidthMm>i.w))return false;
 if(number(i.mattressLengthMm)&&(!(i.mattressLengthMm>0)||i.mattressLengthMm>i.d))return false;
 if(number(c.exactMattressWidthMm)&&i.mattressWidthMm!==c.exactMattressWidthMm)return false;
 if(number(c.minMattressWidthMm)&&number(i.mattressWidthMm)&&i.mattressWidthMm<c.minMattressWidthMm)return false;
 return true;
}
export function candidateInventory(catalog,req,room){
 const raw=[...catalog],c=req.constraints??{};
 // A separate editor-compatible schematic bed, never a resized real product.
 // The scenario must explicitly permit it; known 1400 mm models are preferred.
 if(req.semanticType==='bed'&&c.allowCompactBed140===true&&raw.some(i=>i.type==='bed2')&&!raw.some(i=>i.id===compactDoubleBed.id))raw.push(compactDoubleBed);
 if(req.semanticType==='bed'&&[1400,1600,1800,2000].includes(c.exactMattressWidthMm)&&raw.some(i=>i.type==='bed2')){const t=mattressBedTemplate(c.exactMattressWidthMm);if(!raw.some(i=>i.id===t.id))raw.push(t);}
 if(req.semanticType==='desk'&&c.allowCompactDesk===true&&raw.some(i=>i.type==='desk')&&!raw.some(i=>i.id===compactStudyDesk.id))raw.push(compactStudyDesk);
 if(req.semanticType==='desk'&&c.allowNarrowStudyDesk===true&&raw.some(i=>i.type==='desk')&&!raw.some(i=>i.id===narrowStudyDesk.id))raw.push(narrowStudyDesk);
 if(req.semanticType==='wardrobe'&&c.allowCompactStudentWardrobe===true&&(!c.fitWidth||c.autoFitStorage===true)&&raw.some(i=>i.type==='wardrobe')&&!raw.some(i=>i.id===compactStudentWardrobe.id))raw.push(compactStudentWardrobe);
 if(req.semanticType==='wardrobe'&&c.allowCompactHallWardrobe===true&&raw.some(i=>i.type==='wardrobe')&&!raw.some(i=>i.id===compactHallWardrobe.id))raw.push(compactHallWardrobe);
 return raw.filter(i=>matches(req,i,room));
}
export function inventoryPenalty(item,req,room){
 const area=Math.abs(polygonArea(roomPolygon(room)))/1e6;
 if(req.constraints?.hallway&&req.semanticType==='wardrobe')return item.d/200+(item.type==='hall'?0:1);
 if(req.constraints?.hallway&&req.semanticType==='hallway-mirror')return item.h>=1500?0:1.5;
 if(req.semanticType==='bed'&&req.constraints?.allowCompactBed140===true){
   const wanted=Number(req.preferred?.mattressWidthMm)||(area>0&&area<=12?1400:1600);
   // Legacy catalog width is a ranking proxy only, not a mattress declaration.
   const width=item.mattressWidthMm??item.w;
   return Math.abs(wanted-width)/100+(item.planningTemplate?0.35:0)+(item.mattressWidthMm==null?.15:0);
 }
 // For compact rooms, preserve usable floor space rather than favoring
 // an arbitrary catalogue order. Explicit user size preferences take priority.
 if(Number(req.preferred?.widthMm)>0)return Math.abs(req.preferred.widthMm-item.w)/200;
 if(area>0&&area<=12&&['desk','wardrobe','sofa','table'].includes(req.semanticType))return footprint(item)/1e6;
 return 0;
}
export function diverseInventory(items,req,room,limit=8){
 const rank=(a,b)=>inventoryPenalty(a,req,room)-inventoryPenalty(b,req,room)||footprint(a)-footprint(b);
 const sorted=[...items].sort(rank),bySize=new Map();
 for(const i of sorted){const k=[i.w,i.d,i.h,i.mattressWidthMm??'',i.planningTemplate??false].join(':');if(!bySize.has(k))bySize.set(k,i);}
 const sizes=[...bySize.values()],best=sizes[0];if(!best)return [];
 // Reserve the smallest envelope, narrowest and shallowest independent of
 // catalogue ordering; then sample the preferred dimensional variants.
 const extremes=[best,[...sizes].sort((a,b)=>footprint(a)-footprint(b))[0],[...sizes].sort((a,b)=>a.w-b.w||a.d-b.d)[0],[...sizes].sort((a,b)=>a.d-b.d||a.w-b.w)[0],...sizes];
 return [...new Set(extremes)].slice(0,limit);
}
