const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v284.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));assert.match(html,/const APP_VER="v284"/);
const grab=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);};
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];for(const s of scripts)new vm.Script(s[1]);
const ctx=vm.createContext({console,V3FIN:{},V3WOOD:{},v3Hex:()=>null,thinT:()=>false});
const run=x=>vm.runInContext(x,ctx);
run(scripts[0][1]);run('function v3M(){return new THREE.MeshStandardMaterial()}');
run(grab('function v3Mesh(','// группа, у которой локальная')+grab('function v3Furn(','const V3LINE='));
run(grab('const r0=v=>','/* угловой диван')+grab('function rrPath(','/* у какой мебели')+grab('function furnDet(','\nfunction furnSVG('));
for(const [w,d,h] of [[1700,700,600],[1800,800,550],[1500,700,500]]){
 ctx.it={type:'bath',w,d,h};ctx.c={det:'bath',w,d,h};
 const result=run(`(()=>{const g=v3Furn(it,c,{ceiling:2700}),box=new THREE.Box3().setFromObject(g),metal=g.children.filter(o=>['chrome','anth'].includes(o.userData.mk));return {bounds:[box.min.x,box.max.x,box.min.y,box.max.y,box.min.z,box.max.z],metal:metal.map(o=>[o.position.x,o.position.y,o.position.z]),plan:furnDet('bath',it.w,it.d,'r',false,0,it)}})()`);
 assert.equal(result.metal.length,2,'only the drain rim and its dark aperture');
 assert(result.metal.every(m=>Math.abs(m[0]-(-w/2+w*.135))<.01&&m[1]<155&&m[2]===0));
 for(const [a,b] of result.bounds.map((v,i)=>[v,[-w/2,w/2,0,h,-d/2,d/2][i]]))assert(Math.abs(a-b)<.1);
 assert.equal((result.plan.match(/<circle/g)||[]).length,1);
}
assert.match(html,/case "bmix": case "smix":\{/);assert.match(html,/bath:\["san"\]/);
console.log('PASS bathtub keeps its extents, one 2D drain and two low drain meshes; no integrated spout, separate mixers retained');
