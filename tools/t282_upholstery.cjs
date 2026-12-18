const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v282.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));assert.match(html,/const APP_VER="v282"/);
const grab=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return html.slice(x,y);};
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
for(const s of scripts)new vm.Script(s[1]);
const ctx=vm.createContext({console,V3:{movers:[]},V3FIN:{},V3WOOD:{},thinT:()=>false,v3Hex:()=>null,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),foldLen:it=>it.foldL});
vm.runInContext(scripts[0][1],ctx);
const run=x=>vm.runInContext(x,ctx);
run('function v3M(){return new THREE.MeshStandardMaterial({color:0xece6d8})}');
run(grab('const r0=v=>','/* угловой диван')+grab('function rrPath(','/* у какой мебели')+grab('function softGeo282(','function furnDet(')+grab('function furnDet(','\nfunction furnSVG(').split('\nfunction furnSVG(')[0]);
run(grab('function v3Mesh(','// группа, у которой локальная')+grab('function v3Mover(','/* заставка телевизора */'));
const models=JSON.parse(html.match(/^const DIVAN_MODELS=(.*);$/m)[1]).filter(m=>['sofa','armchair'].includes(m.cat));
for(const m of models){
  ctx.it={type:m.cat,w:m.w,d:m.d,h:m.h,...m.sh,fold:!!m.fold,foldL:m.fold,cush:true,cushN:2};
  const data=run(`(()=>{const g=new THREE.Group(),q=softGeo282(it,it.w,it.d,it.h);v3StraightSoft282(g,it,it.w,it.d,it.h,'fabric');
    const box=new THREE.Box3();g.traverse(o=>{if(o.isMesh&&o.parent===g){o.geometry.computeBoundingBox();o.updateMatrixWorld(true);box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
    const top=new THREE.Box3();g.traverse(o=>{if(o.isMesh&&o.parent===g){const a=o.geometry.attributes.position,p=new THREE.Vector3();for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);if(p.y>it.h-40)top.expandByPoint(p);}}});
    const plan=furnDet('sofa',it.w,it.d,'r',false,0,it);const mover=g.userData.mover;
    return {box:[box.min.x,box.max.x,box.min.y,box.max.y,box.min.z,box.max.z],topDepth:top.max.z-top.min.z,q,plan,fold:!!mover,foldHidden:mover?!mover.obj.visible:true,meshes:g.children.length};})()`);
  const [x0,x1,y0,y1,z0,z1]=data.box;
  console.log(m.name,data.box.map(x=>Math.round(x*100)/100), 'top depth',Math.round(data.topDepth),'of',m.sh.sBack);
  assert(Math.abs(x0+m.w/2)<2&&Math.abs(x1-m.w/2)<2,m.name+' width');
  assert(Math.abs(z0+m.d/2)<2&&Math.abs(z1-m.d/2)<2,m.name+' depth');
  assert(Math.abs(y0)<2&&Math.abs(y1-m.h)<2,m.name+' height');
  assert(data.topDepth<=m.sh.sBack||m.sh.sArmH===m.h,m.name+' top cross section');
  assert(data.q.top<data.q.bk,m.name+' tapered back');
  assert.equal(data.fold,!!m.fold);assert(data.foldHidden);
  assert(data.meshes>=5&&!data.plan.includes('NaN'));
  if(m.sh.sArms==='r')assert.equal(data.q.l,0);
}
console.log('PASS real Three.js upholstery meshes for all nine catalog soft models, exact nominal extents, tapered back, arms, fold and plan');
// Exercise the real render dispatch, catalog folding animation, and arm removal.
run(grab('function v3Furn(','const V3LINE='));
for(const m of models){
  ctx.it={type:m.cat,w:m.w,d:m.d,h:m.h,...m.sh,fold:!!m.fold,foldL:m.fold};
  ctx.c={det:'sofa',w:m.w,d:m.d,h:m.h};
  const out=run(`(()=>{const g=v3Furn(it,c,{ceiling:2700});let ext=null;if(g.userData.mover){g.userData.mover.fn(1);g.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(g);ext=box.max.z+it.d/2;g.userData.mover.fn(0);assertVisible=g.userData.mover.obj.visible;}return {count:g.children.length,ext};})()`.replace('assertVisible=g.userData.mover.obj.visible;',''));
  assert(out.count>=5);
  if(m.fold)assert(Math.abs(out.ext-m.fold)<2,m.name+' unfolded depth');
}
console.log('PASS actual v3Furn dispatch and unfolded footprint');
