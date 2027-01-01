import assert from 'node:assert/strict';
import {generateViewingGroups,inspectViewingPair,validateViewingGroups,viewingPoseAlternatives} from '../../../src/solver-local/viewing-group.mjs';
import {wallBox,wallsOf} from '../../../src/solver-local/geometry.mjs';

const rect={id:'living',points:[[0,0],[4200,0],[4200,3400],[0,3400]],ceiling:2700};
const sofa=(r,wall=0)=>({id:'s',type:'sofa',semanticType:'sofa',roomId:r.id,h:850,...wallBox(wallsOf(r)[wall],700,2000,900,3)});
const tv={id:'tv-stock',type:'tv',semanticType:'tv',w:1200,d:80,h:700,mount:900};
const s=sofa(rect);
const before=JSON.stringify({rect,s,tv});
const candidates=generateViewingGroups(rect,s,[tv]);
assert(candidates.length>0);
const {items,result}=candidates[0],screen=items[1];
assert.equal(screen.catalogId,tv.id);assert.equal(screen.w,1200);assert.equal(screen.d,80);assert.equal(screen.h,700);assert.equal(screen.mount,900);
assert.equal(screen.wallIndex,2);assert(result.distanceMm>=1800&&result.distanceMm<=4200);assert(result.seatAngleDeg<=25&&result.screenAngleDeg<=25);
assert(validateViewingGroups({rooms:[rect]},items).valid);
assert.equal(JSON.stringify({rect,s,tv}),before);
assert(!validateViewingGroups({rooms:[rect]},[items[0]]).valid);
assert(!validateViewingGroups({rooms:[rect]},[screen]).valid);
const screenBackwards={...screen,ang:0};assert(inspectViewingPair(rect,items[0],screenBackwards).issues.includes('viewing_no_mounting_wall'));
const midpoint={x:(s.x+screen.x)/2,y:(s.y+screen.y)/2};
const low={id:'low',roomId:rect.id,...midpoint,w:800,d:600,h:450};
const high={...low,id:'high',h:1800};
assert(inspectViewingPair(rect,s,screen,[low]).valid);
assert(inspectViewingPair(rect,s,screen,[high]).issues.includes('viewing_furniture_occlusion'));
assert(validateViewingGroups({rooms:[rect]},[...items,high]).issues.some(x=>x.code==='viewing_furniture_occlusion'&&x.occluders.includes('high')));
const other={...high,roomId:'another'};assert(inspectViewingPair(rect,s,screen,[other]).valid);
const door={id:'door',roomId:rect.id,kind:'portal',...wallBox(wallsOf(rect)[2],0,4200,700)};
assert.equal(generateViewingGroups(rect,s,[tv],[],[door]).length,0);
const window={...door,kind:'window'};assert.equal(generateViewingGroups(rect,s,[tv],[],[window]).length,0);
const openWall={...rect,wopen:[false,false,true,false]};assert.equal(generateViewingGroups(openWall,s,[tv]).length,0);
const shallow={...rect,points:[[0,0],[4200,0],[4200,1700],[0,1700]]};assert.equal(generateViewingGroups(shallow,sofa(shallow),[tv]).length,0);
const tooHigh={...tv,mount:2400};assert.equal(generateViewingGroups(rect,s,[tooHigh]).length,0);
const fallback=viewingPoseAlternatives(rect,s,[],[],[]);assert.equal(fallback.length,1);assert.equal(fallback[0].items.length,1);assert.equal(fallback[0].warnings[0].code,'viewing_group_not_placed');
assert.equal(viewingPoseAlternatives(rect,s,[tv]).at(-1).items.length,1);
// Rotation must not rely on fixed wall numbers or axis-aligned rooms.
const a=Math.PI/5,rotate=p=>[100+Math.cos(a)*p[0]-Math.sin(a)*p[1],300+Math.sin(a)*p[0]+Math.cos(a)*p[1]];
const inclined={...rect,id:'inclined',points:rect.points.map(rotate)};
assert(generateViewingGroups(inclined,sofa(inclined),[tv]).length);
// Concave notch splits the direct line between sofa and TV while both end
// rectangles fit. The wall cannot be viewed through.
const concave={id:'u',ceiling:2700,points:[[0,0],[5000,0],[5000,4000],[3200,4000],[3200,1400],[1800,1400],[1800,4000],[0,4000]]};
const left={...s,roomId:'u',x:700,y:2800,w:1400,d:900,ang:-90};
const right={...tv,roomId:'u',x:4957,y:2800,ang:90};
assert(inspectViewingPair(concave,left,right).issues.includes('viewing_wall_occlusion'));
console.log('PASS sofa–TV grouping; fixed catalog dimensions; view angle; screen wall; height-aware occlusion; door/window/open wall; rotated/concave geometry; optional fallback; independent revalidation');

// Integrate with the complete beam search, including optional TV fallback.
const {createApartmentGenerator}=await import('../../../src/solver-local/apartment-generator.mjs');
const {solveLocal}=await import('../../../src/solver-local/solver.mjs');
const sofaStock={id:'sofa-stock',type:'sofa',semanticType:'sofa',w:2000,d:900,h:850};
const req={projectSnapshot:{rooms:[rect],items:[],openings:[]},requirements:[{id:'living-sofa',roomId:rect.id,semanticType:'sofa',priority:'required',constraints:{viewingTV:true}}],options:{maxVariants:2}};
for(const stock of [[sofaStock,tv],[sofaStock]]){
 const result=await solveLocal(req,{generateCandidates:createApartmentGenerator({catalog:stock})});
 assert.equal(result.status,'ready');
 assert(result.variants.every(v=>v.validation.valid&&v.access.valid&&v.items.some(i=>i.semanticType==='sofa')));
 if(stock.length===2)assert(result.variants.every(v=>v.items.some(i=>i.viewingRole==='tv')));
 else assert(result.variants.every(v=>v.requiresReview&&v.warnings.some(w=>w.code==='viewing_group_not_placed')&&!v.items.some(i=>i.viewingRole==='tv')));
}
console.log('PASS integrated sofa/TV beam search and review-required sofa-only fallback');
// A large living room needs a freestanding sofa if all opposing walls are
// farther than the maximum viewing distance. Do not enlarge the TV SKU.
const large={...rect,points:[[0,0],[6500,0],[6500,6000],[0,6000]]};
const largeReq={...req,projectSnapshot:{rooms:[large],items:[],openings:[]}};
const largeResult=await solveLocal(largeReq,{generateCandidates:createApartmentGenerator({catalog:[sofaStock,tv]})});
assert.equal(largeResult.status,'ready');for(const v of largeResult.variants){const s=v.items.find(i=>i.viewingRole==='sofa'),t=v.items.find(i=>i.viewingRole==='tv');assert(s&&t&&s.viewingAnchorWall!=null&&s.wallIndex==null);assert.equal(s.w,sofaStock.w);assert.equal(t.w,tv.w);assert(inspectViewingPair(large,s,t,v.items).valid);assert(v.access.valid);}
console.log('PASS free-standing sofa fallback for deep living room');
