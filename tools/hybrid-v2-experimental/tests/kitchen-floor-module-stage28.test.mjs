import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {plannerCatalog} from '../../../src/solver-local/browser-session.mjs';
import {generateKitchenRows} from '../../../src/solver-local/kitchen-row.mjs';
import {applyPlannerVariant,projectToPlannerScene} from '../../../src/solver-local/project-adapter.mjs';
const html=fs.readFileSync(new URL('../../../index.html',import.meta.url),'utf8');
const cat=vm.runInNewContext(html.match(/const CAT = (\[[\s\S]*?\n\]);/)[1]);
const stock=plannerCatalog(cat),room={id:'k',points:[[0,0],[5000,0],[5000,4000],[0,4000]],items:[],ceiling:2700};
const tasks=['refrigerator','kitchen-sink','base-cabinet','cooktop','base-cabinet'].map((semanticType,i)=>({room,j:0,req:{id:'r'+i,semanticType,constraints:{allowedWallIndices:[0]}},matches:stock.filter(x=>x.semanticType===semanticType)}));
const rows=generateKitchenRows(room,tasks,[],[],[]);
assert(rows.length);
const row=rows[0],items=row.items.filter(i=>['sink','hob'].includes(i.type));
assert.equal(items.length,2);
for(const i of items){assert(i.kitchenBaseModule);assert.equal(i.d,600);assert.equal(i.h,850);assert.equal(i.catalogId,null);}
assert.equal(items.find(i=>i.type==='hob').applianceDepthMm,520);
const exported=applyPlannerVariant({rooms:[room]}, {items:row.items});
assert.equal(projectToPlannerScene(exported).items.filter(i=>i.kitchenBaseModule&&i.d===600).length,2);
// Exercise the actual renderer helper with geometry recording, not just string presence.
const calls=[],ctx=vm.createContext({v3Cab:(g,w,d,h,o)=>calls.push({kind:'cab',w,d,h,o}),v3B:(g,x0,x1,y0,y1,z0,z1,mat)=>calls.push({kind:'box',x0,x1,y0,y1,z0,z1,mat}),v3Faucet:()=>{},v3Mesh:()=>({rotation:{},position:{set(){}}}),v3M:()=>{},THREE:{TorusGeometry:class{}}});
vm.runInContext(html.slice(html.indexOf('function kitchenBase325('),html.indexOf('function v3Furn(it, c, room)'))+'\nthis.isModule=kitchenBase325;this.draw=v3KitchenBase325;',ctx);
for(const i of items){calls.length=0;assert(ctx.isModule(i));ctx.draw({add(){}},i,i.w,i.d,i.h,null);const cabinet=calls.find(c=>c.kind==='cab');assert.equal(cabinet.h,812);assert(cabinet.o.plinth&&cabinet.o.openTop);assert.equal(calls.filter(c=>c.mat==='stone').length,4);assert(!calls.some(c=>c.mat==='stone'&&c.x0<0&&c.x1>0&&c.z0<0&&c.z1>0),'worktop must have a cutout');}
assert(!ctx.isModule({type:'sink'}));assert(ctx.isModule({type:'hob',generatedBy:'local-planner',kitchenGroup:'legacy'}));
console.log('PASS kitchen sink/hob floor module dimensions, saved roundtrip, 3D cabinet and cutout, legacy generated model, manual appliance unchanged');
