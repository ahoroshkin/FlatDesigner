const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v278.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'obmerka-v278.html'),'utf8'));
const actions=html.slice(html.indexOf('function outUI(){'),html.indexOf('function outUI(){')+3600);
assert(!actions.includes('План картинкой (PNG)'));assert(!actions.includes('Общий план квартиры (PNG)'));
assert.equal([...actions.matchAll(/data-act="finalplanpdf"/g)].length,2);
assert.equal([...actions.matchAll(/data-act="png"/g)].length,1);assert.equal([...actions.matchAll(/data-act="pngflat"/g)].length,1);
const grab=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
const room={name:'Room',points:[[0,0],[4000,0],[4000,3000],[0,3000]]},project={name:'Test',rooms:[room]},host={innerHTML:'',replaceChildren(){this.innerHTML='';}};
const calls=[],downloaded=[],hints=[],svgs={room:'<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1400"><g id="room"/></svg>',flat:'<svg xmlns="http://www.w3.org/2000/svg" width="2200" height="1500"><g id="flat"/></svg>'};
let imgSVG;
const ctx=vm.createContext({S:{project},room:()=>room,PRINT_PAL:{},fname:s=>s,hint:s=>hints.push(s),
 roomSVG:(r,w,h,p,o)=>{assert.equal(r,room);assert.equal(o.dimScale,1.6);calls.push('room');return svgs.room;},
 flatPlanSVG:(p,w,h,pal,o)=>{assert.equal(p,project);assert.equal(o.roomDims,true);calls.push('flat');return svgs.flat;},
 $:()=>host,kitHeader214:()=>'<header>Header</header>',
 Image:class{set src(s){imgSVG=decodeURIComponent(s.split(',')[1]);this.onload();}},
 document:{createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}}),toBlob:cb=>cb({})})},
 offer:(filename,blob,mime)=>{assert.equal(mime,'image/png');downloaded.push(filename);}});
vm.runInContext(grab('function finalPlan278(kind){','/* v118:')+'\nfunction exportFlatPNG(){exportFinalPNG278("flat");}',ctx);
for(const [kind,action]of [['room','exportPNG()'],['flat','exportFlatPNG()']]){
 vm.runInContext(action,ctx);assert.equal(imgSVG,svgs[kind]);vm.runInContext('buildFinalPlanPrint278("'+kind+'")',ctx);
 assert(host.innerHTML.includes(imgSVG));assert.equal([...host.innerHTML.matchAll(/<section /g)].length,1);assert(!host.innerHTML.includes('<table'));
}
assert.deepEqual(calls,['room','room','flat','flat']);assert.deepEqual(downloaded,['Room.png','Test_общий_план.png']);
room.points=[];vm.runInContext('buildFinalPlanPrint278("room")',ctx);assert.equal(host.innerHTML,'');assert(hints.length);
assert.match(html,/if\(A==="finalplanpdf"\)\{ await openReport278\(null,\(\)=>buildFinalPlanPrint278\(act.k\)\)/);
assert.match(html,/async function previewOpen\(builder\)\{ if\(builder\)await builder\(\);else await buildPrint\(\);/);
console.log('PASS exactly two plan rows, no obsolete duplicate PNG buttons; both formats share identical SVG and PDF contains one sheet');
