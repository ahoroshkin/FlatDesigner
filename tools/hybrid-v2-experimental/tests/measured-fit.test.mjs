import {createRequire} from 'node:module';
import test from 'node:test';
const require=createRequire(import.meta.url);
const {allocateWidths,fitCupboard,fitWallRuns}=require('../../ai-layout-benchmark/measured-fit.cjs');
const {allowedSize}=require('../../ai-layout-benchmark/furniture-sizing.cjs');
const {fitNiche}=require('../../ai-layout-benchmark/niche-layout.cjs');
const {arrangements}=require('../../ai-layout-benchmark/group-planner.cjs');
const {footprint,outsideArea,collision}=require('../../ai-layout-benchmark/geometry-core.cjs');
const cfg=require('../../ai-layout-benchmark/ergonomics-experimental.json');
const check=(condition,message)=>{if(!condition)throw Error(message||'Assertion failed');};
const eq=(a,b)=>check(JSON.stringify(a)===JSON.stringify(b),JSON.stringify({actual:a,expected:b}));
const item=(id,type,w,d=600,h=850,extra={})=>({id,type,w,d,h,mount:0,room:'R',x:0,y:0,ang:0,...extra});
const kitchen=()=>[item('sink','sink',600),item('dish','dish',600),item('hob','hob',600,520),
 item('a','kmod',600),item('b','kmod',600)];
const room={id:'R',ceiling:2700,points:[[0,0],[3170,0],[3170,2900],[0,2900]],fixed:[]};
test('Kitchen: exact 3170 opening, appliance widths fixed, 40 mm end gaps',()=>{
 const original=kitchen(), r=allocateWidths(original,3170,{leftGap:20,rightGap:20});
 eq(r.status,'candidate');eq(r.items.map(i=>i.w),[600,600,600,665,665]);
 eq(r.filled+r.leftGap+r.rightGap+r.filler,3170);
 check(r.items.slice(3).every((i,j)=>allowedSize(i,original[j+3])));
 eq(original.map(i=>i.w),[600,600,600,600,600]);
});
test('Narrow kitchen: shrink only permissible modules',()=>{
 const r=allocateWidths(kitchen(),2701,{leftGap:20,rightGap:20});
 eq(r.status,'candidate');eq(r.items.map(i=>i.w),[600,600,600,430,431]);
});
test('Not enough width, too much width, locked item and ready-only mode reject',()=>{
 eq(allocateWidths(kitchen(),2500).reason,'below_minimum_width');
 eq(allocateWidths(kitchen(),4000).reason,'unfilled_width');
 eq(allocateWidths(kitchen().map(i=>({...i,locked:true})),3170).status,'infeasible');
 eq(allocateWidths(kitchen(),3170,{mode:'ready'}).status,'infeasible');
});
test('Fixed SKU, appliance and customer inventory are never resized',()=>{
 const items=[item('x','kmod',600,600,850,{sku:'real'}),
 item('y','kmod',600,600,850,{furnitureSpec:{category:'customer'}}),item('z','kmod',600)];
 const r=allocateWidths(items,1917);
 eq(r.status,'candidate');eq(r.items.map(i=>i.w),[600,600,687]);
 eq(r.items[0].sku,'real');
});
test('Explicit filler only when allowed; invalid geometry inputs fail',()=>{
 const one=[item('a','kmod',600)];
 eq(allocateWidths(one,900).status,'infeasible');
 const r=allocateWidths(one,900,{maxFiller:70});
 eq(r.status,'candidate');eq(r.filler,70);
 eq(allocateWidths(one,900,{leftGap:-1}).status,'infeasible');
 eq(allocateWidths([...one,...one],900).status,'infeasible');
});
test('Cupboard dimensions use exact measured width and depth/height',()=>{
 const original=item('w','wardrobe',1200,600,2200);
 const r=fitCupboard(original,{width:1873,depth:605,height:2153});
 eq(r.status,'candidate');eq([r.items[0].w,r.items[0].d,r.items[0].h],[1833,585,2133]);
 check(allowedSize(r.items[0],original));
 eq(fitCupboard(original,{width:500,depth:605,height:2153}).status,'infeasible');
 eq(fitCupboard({...original,sku:'fixed'},{width:1873,depth:605,height:2153}).status,'infeasible');
});
test('Measured niche generates actual non-grid fit',()=>{
 const niche={id:'R',ceiling:2700,points:[[0,0],[1873,0],[1873,800],[0,800]]};
 const original=item('w','wardrobe',1200,600,2200);
 const options=fitNiche(original,niche,{contour:niche.points,faces:[{points:niche.points.slice(0,2),inward:1}]});
 check(options.some(o=>o.parts.some(p=>p.w===1833&&allowedSize(p,original))));
});
test('Wall-run coordinates have no overlapping bodies and all are inside',()=>{
 const candidates=fitWallRuns(room,kitchen(),{leftGap:20,rightGap:20});
 const r=candidates.find(c=>c.span.edge===0);check(r);
 eq(r.items.map(i=>i.w),[600,600,600,665,665]);
 check(r.items.every((i,j)=>outsideArea(footprint(i),room.points)<=1&&r.items.slice(j+1).every(o=>!collision(i,o))));
 check(!r.acceptedForProject);eq(r.engineering,'unknown');
});
test('Clockwise wall: same widths, fronts face room',()=>{
 const reversed={...room,points:[...room.points].reverse()};
 const r=fitWallRuns(reversed,kitchen(),{leftGap:20,rightGap:20}).find(c=>c.span.width===3170);
 check(r);check(r.items.every(i=>outsideArea(footprint(i),room.points)<=1));
 eq([...r.items.map(i=>i.w)].sort((a,b)=>a-b),[600,600,600,665,665]);
});
test('Door interrupts the usable wall; fixed obstacle cannot be occupied',()=>{
 const blocked={...room,fixed:[{type:'door',wall:0,t:1300,w:850,oh:2100}]};
 check(!fitWallRuns(blocked,kitchen()).some(c=>c.span.edge===0));
 const obstacle=item('fixed','wardrobe',1000,600,2200,{x:1600,y:300,locked:true});
 check(!fitWallRuns(room,kitchen(),{others:[obstacle]}).some(c=>c.span.edge===0));
});
test('Template explicitly requests measured wall run in mixed mode',()=>{
 const items=kitchen(),group={id:'kit',members:items.map(i=>i.id),fit:'wall-run',fitOptions:{leftGap:20,rightGap:20}};
 const options=arrangements(group,room,new Map(items.map(i=>[i.id,i])),[],cfg,{mode:'mixed'});
 eq(arrangements(group,room,new Map(items.map(i=>[i.id,i])),[],cfg,{mode:'mixed',lockedIds:['a']}),[]);
 check(options.length);check(options.some(o=>o.measuredFit.width===3170&&o.poses.some(i=>i.w===665)));
 check(options.every(o=>o.poses.length===5&&o.poses.every(i=>i.groupId==='kit')));
});
