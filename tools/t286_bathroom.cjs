const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {chromium}=require('playwright');
const hook='window.t286={S,newProject,newRoom,bathScreenPose286,furnitureConflicts242,furnBox,seedCollision242,guardFurniture242,v3Frame,v3B,v3Furn,byType,attachWallFurniture244,mixerGeo286,furnDet};';
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'obmerka-v286.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'index.html'),'utf8'));
for(const s of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(s[1]);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FLATDESIGNER_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1200,height:850}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='warning'&&e.text().startsWith('3D:'))errors.push(e.text())});
 await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
 await page.route('http://127.0.0.1:8765/**',r=>{const file=new URL(r.request().url()).pathname;
 if(file==='/'||file==='/index.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace('window.__reports215.build=reportParts215;', 'window.__reports215.build=reportParts215;'+hook)});
 const f=path.join(root,file);return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort();
 });
 await page.goto('http://127.0.0.1:8765/');
 await page.waitForFunction(()=>window.t286?.S.project);
 const res=await page.evaluate(()=>{
 const {S,newProject,newRoom,bathScreenPose286,furnitureConflicts242,furnBox,seedCollision242,guardFurniture242,v3Frame,v3B,v3Furn,byType,attachWallFurniture244,mixerGeo286,furnDet}=window.t286;
 const p=newProject('Bathroom regression (synthetic)');p.netReady=false;
 const r=newRoom('Санузел');r.points=[[0,0],[3600,0],[3600,3000],[0,3000]];r.wallT=[100,100,100,100];r.ceiling=2700;p.rooms=[r];
 const bath={id:'bath',type:'bath',x:1100,y:400,w:1700,d:800,h:650,mount:0,ang:0,free:true};
 const scr={id:'screen',type:'bathscr',x:300,y:400,w:800,d:8,h:1400,mount:600,ang:0,free:true};
 r.items=[bath];S.project=p;S.roomId=r.id;S.ro=false;
 const hit=o=>furnitureConflicts242(p,o,o.id,null,r).map(x=>x.key);
 const end=bathScreenPose286(r,scr,'end-'),long=bathScreenPose286(r,{...scr,x:1000,y:775},'long+');
 const blocked={...end,mount:500},wall={...end,x:-200};
 const bad={id:'obstacle',type:'dresser',x:end.x,y:end.y,w:300,d:300,h:1800,mount:0,ang:0};
 r.items.push(bad);const obstacle=hit(end);r.items.pop();
 const installed=[hit(end),hit(long)],thick=furnBox({...scr,d:100}).d;
 r.items.push(end);seedCollision242(p);
 end.w-=100;end.y+=15;guardFurniture242();const resized=end.w;
 end.mount=500;guardFurniture242();const rejected=end.mount;
 const after=JSON.parse(JSON.stringify(p)).rooms[0].items.find(o=>o.id==='screen');
 const modelResults=[];
 for(const a of [0,90,180,270,37]){
  const ang=a*Math.PI/180,u=[Math.cos(ang),Math.sin(ang)],n=[-u[1],u[0]],base=[1000,1000];
  const R={id:'r',points:[base,[base[0]+u[0]*3000,base[1]+u[1]*3000],[base[0]+u[0]*3000+n[0]*2000,base[1]+u[1]*3000+n[1]*2000],[base[0]+n[0]*2000,base[1]+n[1]*2000]],items:[]};
  const it={id:'mix',type:'bmix',w:300,d:220,h:1250,mount:850,ang:a,x:base[0]+u[0]*1000+n[0]*110,y:base[1]+u[1]*1000+n[1]*110,trop:true,tropD:300,tropA:400,hsH:900};
  const root=new THREE.Group(),wallG=new THREE.Group();root.add(wallG);root.userData.wallHosts244=[{rid:R.id,i:0,group:wallG}];
  const tile=v3Frame(base,n,0);wallG.add(tile);const tileMesh=v3B(tile,0,3000,0,2700,0,14,'white');tileMesh.userData.pick={kind:'tile'};
  const g=v3Frame([it.x,it.y],furnBox(it).v,it.mount);const obj=v3Furn(it,byType.bmix,R);g.add(obj);attachWallFurniture244(g,R,it,byType.bmix,root);
  const hose=obj.children.find(o=>o.userData.hose286),q=mixerGeo286(it,it.w,it.d,it.h,R),curve=hose.geometry.parameters.path;
  const minZ=Math.min(...curve.getPoints(128).map(v=>v.z));const box=new THREE.Box3().setFromObject(hose);
  const disabled=v3Furn({...it,type:'smix',trop:false},byType.smix,R);
  modelResults.push({host:g.userData.wallMount244,ends:[curve.getPoint(0).toArray(),curve.getPoint(1).toArray()],expected:[q.outlet,q.hand],minZ,back:q.back,low:Math.min(...curve.getPoints(128).map(v=>v.y)),rain:obj.children.some(o=>o.userData.rain286),off:disabled.children.some(o=>o.userData.rain286),plan:furnDet('bmix',it.w,it.d,'r',false,0,it).includes('400'),box:box.min.y});
 }
 // Real scene to inspect in browser; no existing project is opened or changed.
 r.items=[bath,long,{id:'mix',type:'bmix',x:1000,y:100,w:300,d:200,h:1250,mount:850,ang:0,trop:true,tropD:250,tropA:350,free:true}];S.project=p;S.roomId=r.id;seedCollision242(p);
 return {end,long,installed,blocked:hit(blocked),wall:hit(wall),obstacle,thick,resized,rejected,after,modelResults};
 });
 console.log(JSON.stringify(res,null,2));
 assert.deepEqual(res.installed,[[],[]]);assert(res.blocked.includes('bath'));assert(res.wall.includes('wall'));assert(res.obstacle.includes('obstacle'));assert.equal(res.thick,8);assert.equal(res.rejected,650);assert.equal(res.after.mount,650);assert(res.resized<res.long.w);
 for(const m of res.modelResults){assert(m.host&&Math.abs(m.host.surface-14)<.1);assert(m.ends.every((v,i)=>v.every((n,j)=>Math.abs(n-m.expected[i][j])<1e-6)));assert(m.minZ>m.back+5);assert(m.low<-50);assert(m.rain&&!m.off);}
 assert.deepEqual(errors,[]);
 console.log('PASS bathroom geometry, guarded placement/resize, JSON round-trip, tile contact, arbitrary wall orientations and hose endpoints');
 // Render a separate real Three.js scene with the very same models for visual inspection.
 await page.evaluate(()=>{
  const {S,v3Frame,furnBox,v3Furn,byType}=window.t286;
  const r=S.project.rooms[0], scene=new THREE.Scene();scene.background=new THREE.Color(0xe9ebee);
  scene.add(new THREE.HemisphereLight(0xffffff,0x809099,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2000,4000,3000);scene.add(light);
  for(const it of r.items){const g=v3Frame([it.x,it.y],furnBox(it).v,it.mount);g.add(v3Furn(it,byType[it.type],r));scene.add(g);}
  const wall=new THREE.Mesh(new THREE.BoxGeometry(2100,2600,100),new THREE.MeshStandardMaterial({color:0xe6e1d8}));wall.position.set(1100,1300,-50);scene.add(wall);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(2300,30,1600),new THREE.MeshStandardMaterial({color:0xcacccd}));floor.position.set(1100,-15,650);scene.add(floor);
  const camera=new THREE.PerspectiveCamera(42,1.4,10,15000);camera.position.set(2600,2000,3250);camera.lookAt(1100,1050,250);
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,715);renderer.setPixelRatio(1);
  document.body.replaceChildren(renderer.domElement);renderer.render(scene,camera);
 });
 await page.screenshot({path:process.env.FLATDESIGNER_SCREENSHOT||'/tmp/bathroom286.png'});
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
