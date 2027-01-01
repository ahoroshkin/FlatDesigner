import assert from 'node:assert/strict';
import {bedroomPoseAlternatives,validateBedroomGroups} from '../../../src/solver-local/bedroom-group.mjs';
import {hasLocalApproaches,checkApartmentAccess} from '../../../src/solver-local/access-routes.mjs';
import {createApartmentGenerator} from '../../../src/solver-local/apartment-generator.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
const room={id:'bedroom',name:'Спальня',ceiling:2700,points:[[0,0],[4200,0],[4200,3600],[0,3600]]};
const bed={id:'b',roomId:room.id,semanticType:'bed',type:'bed2',x:2100,y:1053,w:1500,d:2100,h:1050,ang:0};
const stand={id:'stand',semanticType:'nightstand',type:'nstand',w:450,d:400,h:500};
const pairs=bedroomPoseAlternatives(room,bed,[stand],2,[],[]);const full=pairs.find(g=>g.items.length===3);assert(full);assert.equal(full.warnings.length,0);assert(full.items.slice(1).every(i=>i.w===450&&i.d===400&&i.catalogId==='stand'));
assert(validateBedroomGroups({rooms:[room]},full.items).valid);assert(hasLocalApproaches(room,full.items,[],700));assert(checkApartmentAccess({rooms:[room]},full.items,{width:700}).valid);
assert(!validateBedroomGroups({rooms:[room]},full.items.slice(0,2)).valid);assert(!validateBedroomGroups({rooms:[room]},[...full.items.slice(0,2),{...full.items[2],x:full.items[2].x+40}]).valid);
const blocked={id:'fixed-cab',roomId:room.id,x:3100,y:360,w:500,d:700,h:2000,ang:0}; const partial=bedroomPoseAlternatives(room,bed,[stand],2,[blocked],[]);assert(!partial.some(g=>g.items.length===3));assert(partial.some(g=>g.items.length===2&&g.warnings[0].actual===1));
const narrow={...room,points:[[0,0],[2400,0],[2400,3200],[0,3200]]};const compact={...bed,x:800};assert(!bedroomPoseAlternatives(narrow,compact,[stand],2,[],[]).some(g=>g.items.length===3));
const fallback=bedroomPoseAlternatives(room,bed,[],2,[],[]);assert.equal(fallback[0].items.length,1);assert.equal(fallback[0].warnings[0].actual,0);
const a=Math.PI/5,rotate=([x,y])=>[500+x*Math.cos(a)-y*Math.sin(a),200+x*Math.sin(a)+y*Math.cos(a)];const [x,y]=rotate([bed.x,bed.y]);const inclined={...room,points:room.points.map(rotate)};const rb={...bed,x,y,ang:a*180/Math.PI};assert(bedroomPoseAlternatives(inclined,rb,[stand],2,[],[]).some(g=>g.items.length===3));
const stockBed={...bed,id:'bed-stock'};const wardrobe={id:'closet',semanticType:'wardrobe',type:'wardrobe',w:1200,d:600,h:2200};const req={projectSnapshot:{rooms:[room],items:[],openings:[]},requirements:[{id:'bed',roomId:room.id,semanticType:'bed',priority:'required',constraints:{bedsideCount:2}},{id:'wardrobe',roomId:room.id,semanticType:'wardrobe',priority:'required',constraints:{}}],options:{maxVariants:3}};
for(const stock of [[stockBed,wardrobe,stand],[stockBed,wardrobe]]){const r=await solveLocal(req,{generateCandidates:createApartmentGenerator({catalog:stock})});assert.equal(r.status,'ready',JSON.stringify(r.unresolved));assert(r.variants.every(v=>v.validation.valid&&v.access.valid&&v.items.some(i=>i.semanticType==='wardrobe')));if(stock.length===3){assert(r.variants.some(v=>v.items.filter(i=>i.bedroomRole==='nightstand').length===2));}else assert(r.variants.every(v=>v.requiresReview&&v.warnings.some(w=>w.code==='bedroom_nightstands_missing')));}
console.log('PASS bedroom bed/nightstand group, two reachable sides, rotation, blocked side and compact fallback, wardrobe and solver integration');
