const {chromium}=require('playwright');
const {createServer}=require('node:http');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
for(const s of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(s[1]);
function fixture(){
    const rect=(t1,h1,t2,h2)=>({t1,h1,t2,h2});
    const covers=(arr,t,h)=>arr.some(r=>t>r.t1&&t<r.t2&&h>r.h1&&h<r.h2);
    const bands=v3TileBoundary309([rect(0,0,500,1000),rect(500,0,1000,1000)],4,false);
    const notch=v3TileBoundary309([rect(0,0,300,1000),rect(300,0,700,400),rect(700,0,1000,1000),rect(300,700,700,1000)],4,true);
    const F={gap:4,w:1000,h:1000,col:'#cccccc',gcol:'#333333',shift:0,dir:'h'};
    const room={id:'fixture',points:[[0,0],[1500,0],[1500,1500],[0,1500]],ceiling:1000,items:[],tiles:[]};
    for(let i=0;i<4;i++)room.tiles.push({...F,id:'wall'+i,wall:i,t1:0,t2:1500,h1:0,h2:1000});
    const groups=[];
    for(let i=0;i<4;i++){
      const g=new THREE.Group(),a=room.points[i],d=segDir(room.points,i),n=outNormal(room.points,i).map(x=>-x);
      v3TileZones(g,room,i,t=>[a[0]+d[0]*t,a[1]+d[1]*t],n,1500,1000);groups.push(g);
    }
    const box={id:'box',type:'gkbox',w:500,d:300,h:900,x:750,y:750,ang:0,mount:0,gkn:true,gknw:300,gknh:400,gknb:250,gknd:200,finish288:{base:F}};
    room.items.push(box);
    const bg=new THREE.Group();boxMesh288(bg,room,box);
    const grout=g=>g.children.filter(m=>m.isMesh&&!m.material.map&&m.material.opacity===1);
    const materialOK=[...groups.flatMap(g=>g.children),...bg.children].filter(m=>m.material.opacity===1).every(m=>m.material.depthTest&&m.material.depthWrite&&m.renderOrder===0&&!m.material.transparent&&!m.material.polygonOffset&&m.material.side===THREE.FrontSide);
    const faces=grout(bg).map(m=>m.userData.pick.boxFace291).sort();
    // Render a real surface with a real opaque wall in front of it. Sample
    // at a known grout edge: it must be dark without the wall and bright
    // with the wall, using the very same material as the application.
    const scene=new THREE.Scene();scene.background=new THREE.Color('#ffffff');
    scene.add(new THREE.AmbientLight(0xffffff,2));
    const surface=new THREE.Group();scene.add(surface);
    v3TileFace309(surface,{F,zw:1000,zh:1000},[rect(0,0,1000,1000)],(t,h)=>[t,h,1],{},null,false,[0,0,1]);
    const base=new THREE.Mesh(new THREE.BoxGeometry(1000,1000,20),new THREE.MeshBasicMaterial({color:0xffffff}));base.position.set(500,500,-10);scene.add(base);
    const camera=new THREE.OrthographicCamera(0,1000,1000,0,1,10000);camera.position.set(0,0,1000);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(1000,1000);renderer.setClearColor(0xffffff);
    const sample=()=>{renderer.render(scene,camera);const gl=renderer.getContext(),p=new Uint8Array(4);gl.readPixels(1,500,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return p[0];};
    const visible=sample();const blocker=new THREE.Mesh(new THREE.BoxGeometry(1000,1000,50),new THREE.MeshBasicMaterial({color:0xffffff}));blocker.position.set(500,500,100);scene.add(blocker);
    const occluded=sample();renderer.dispose();
    // Regression: compare complete frames, not a single frontal pixel.
    // The thin tile plane is enclosed behind an opaque shared wall/cabinet.
    // Check near-parallel and normal views using the app's camera depth range.
    const sc2=new THREE.Scene();sc2.background=new THREE.Color('#ffffff');
    sc2.add(new THREE.AmbientLight(0xffffff,2));
    sc2.add(surface);
    const wall=new THREE.Mesh(new THREE.BoxGeometry(1300,1300,100),new THREE.MeshBasicMaterial({color:0xffffff}));wall.position.set(500,500,-60);sc2.add(wall);
    const cabinet=new THREE.Mesh(new THREE.BoxGeometry(1300,1300,80),new THREE.MeshBasicMaterial({color:0xffffff}));cabinet.position.set(500,500,50);sc2.add(cabinet);
    const rr2=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});rr2.setSize(640,640);
    const cam2=new THREE.PerspectiveCamera(40,1,20,200000);
    const pixels=()=>{rr2.render(sc2,cam2);const gl=rr2.getContext(),p=new Uint8Array(640*640*4);gl.readPixels(0,0,640,640,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;};
    const diff=()=>{surface.visible=false;const a=pixels();surface.visible=true;const b=pixels();let count=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])count++;return count;};
    const occlusionFrames=[];
    for(const eye of [[500,500,3500],[500,500,-3500],[6500,1700,180],[6500,1700,-180],[-6500,3000,350],[-6500,3000,-350]]){
      cam2.position.set(...eye);cam2.lookAt(500,500,0);cam2.updateMatrixWorld();occlusionFrames.push(diff());
    }
    // With no obstruction, a tile face is still not drawn from its back.
    wall.visible=cabinet.visible=false;cam2.position.set(500,500,-3500);cam2.lookAt(500,500,0);cam2.updateMatrixWorld();
    const backFace=diff();cam2.position.set(500,500,3500);cam2.lookAt(500,500,0);cam2.updateMatrixWorld();const frontFace=diff();
    rr2.dispose();

    if(location.hostname==='127.0.0.1'&&location.hash==='#visual'){
      const sc=new THREE.Scene();sc.background=new THREE.Color('#fafafa');
      sc.add(new THREE.AmbientLight(0xffffff,1.3));
      const light=new THREE.DirectionalLight(0xffffff,1);light.position.set(1000,2000,1500);sc.add(light);
      sc.add(groups[0],groups[3]);
      const solid=(w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:0xcccccc}));m.position.set(x,y,z);sc.add(m);};
      solid(1500,1000,100,750,500,-50);solid(100,1000,1500,-50,500,750);
      const boxG=v3Furn(box,byType.gkbox,room);boxG.position.set(450,0,180);sc.add(boxG);
      const cam=new THREE.PerspectiveCamera(36,1.6,1,10000);cam.position.set(1800,1450,2250);cam.lookAt(400,470,250);
      const rr=new THREE.WebGLRenderer({antialias:true});rr.setSize(1120,700);rr.render(sc,cam);
      rr.domElement.style='position:fixed;inset:30px;z-index:1000000;max-width:95vw;max-height:90vh';document.body.append(rr.domElement);
    }
    return {sharedEdge: covers(bands,499.5,500)||covers(bands,500.5,500),outer: covers(bands,1,500)&&covers(bands,999,500),notch: covers(notch,299,550)&&covers(notch,701,550),notchEmpty: !covers(notch,500,550),walls:groups.map(g=>grout(g).length),faces,materialOK,visible,occluded,occlusionFrames,backFace,frontFace};
}
function verify(result){
  console.log(result);
  assert.equal(result.sharedEdge,false);assert.equal(result.outer,true);assert.equal(result.notch,true);assert.equal(result.notchEmpty,true);
  assert.deepEqual(result.walls,[1,1,1,1]);for(const f of ['front','left','right','nback','nleft','nright','ntop','nbottom'])assert(result.faces.includes(f),f);
  assert(result.materialOK);assert(result.visible<200,'grout visible');assert(result.occluded>240,'opaque wall hides grout');assert.deepEqual(result.occlusionFrames,[0,0,0,0,0,0]);assert.equal(result.backFace,0);assert(result.frontFace>0);
  console.log('PASS seam geometry, box/niche, material and actual WebGL occlusion');
}
const testHTML=html.replace('})();\n})();\n</script>','})();\nwindow.__testTile309='+fixture.toString()+';\n})();\n</script>');
assert.notEqual(testHTML,html);
const server=createServer((req,res)=>{
 if(req.url!=='/'){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type','text/html; charset=utf-8');
 if(!process.argv.includes('--serve'))return res.end(testHTML);
 res.end(testHTML+'<script>(()=>{const show=x=>{const e=document.createElement("pre");e.id="test309";e.style="position:fixed;inset:10px;z-index:999999;background:white;color:black;padding:20px;white-space:pre-wrap";e.textContent=x;document.body.append(e);};let attempts=0,clicked=false;const timer=setInterval(()=>{const b=document.querySelector("[data-studio-view300=\\"3d\\"]");if(b&&!clicked){clicked=true;b.click();}if(typeof THREE==="undefined"||!clicked){if(++attempts>150){clearInterval(timer);show("THREE unavailable");}return;}clearInterval(timer);try{const result=window.__testTile309();show(JSON.stringify(result,null,2));}catch(e){show(e.stack);}},200);})();</script>');
});
(async()=>{
 await new Promise(r=>server.listen(process.argv.includes('--serve')?8769:0,'127.0.0.1',r));
 if(process.argv.includes('--serve')){console.log('http://127.0.0.1:8769/');return;}
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:800}});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
  await page.locator('[data-studio-view300="3d"]').click();
  await page.waitForFunction(()=>typeof THREE!=='undefined'&&typeof window.__testTile309==='function');
  verify(await page.evaluate(()=>window.__testTile309()));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
