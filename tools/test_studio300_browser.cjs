/* Browser acceptance test for the actual GitHub candidate. No user project needed. */
const {chromium}=require('playwright');const {createServer}=require('node:http');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const input=path.resolve(process.argv[2]||'index.html'),out=path.resolve(process.argv[3]||'studio-screenshots');fs.mkdirSync(out,{recursive:true});
// Expose the private functions ONLY in the in-memory browser-test document.
const raw=fs.readFileSync(input,'utf8'),marker='function divanOverlap281(p,r,it){';
const html=raw.includes('const CONTACT_TOL301')?raw.replace(marker,'window.__collisionTest301={divanOverlap281,collisionPairMessage301};\n'+marker):raw;
assert(html.includes('window.__collisionTest301='),'collision test hook must be attached inside the application closure');
const server=createServer((req,res)=>{if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}if(req.url==='/sw.js'){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);});
function between(x,a,b){return x>=a&&x<=b;}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let errors=[];const page=await browser.newPage({viewport:{width:1586,height:992},colorScheme:'light'});page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror:',e.message);});
 try{
  await page.addInitScript(()=>{localStorage.setItem('obmerka-tour','1');});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load',timeout:90000});await page.locator('body.studio300 #studioGrid300').waitFor({state:'visible',timeout:60000});await page.locator('#studioInspector300[data-active="tools"] #workspace239').waitFor({state:'visible',timeout:30000});
  const layout=await page.evaluate(()=>{const rect=id=>{let b=document.getElementById(id).getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}};return {rail:rect('studioRail300'),center:rect('studioCenter300'),dock:rect('studioInspector300'),plan:rect('plan'),foot:rect('studioFooter300'),full:innerWidth,navParent:document.querySelector('#taskNav242').parentElement.id,propsParent:document.querySelector('#sheet').parentElement.id,view:document.querySelector('#studioViews300 [aria-pressed=true]')?.textContent};});
  console.log('actual layout',JSON.stringify(layout));assert(between(layout.rail.w,180,250));assert(between(layout.dock.w,300,390));assert(layout.rail.right<=layout.center.x+1);assert(layout.center.right<=layout.dock.x+1);assert(layout.plan.w>700&&layout.plan.h>600);assert(layout.foot.y>=layout.center.bottom-1);assert.equal(layout.navParent,'studioRail300');assert.equal(layout.propsParent,'studioInspector300');assert.equal(layout.view,'План');
  const collision=await page.evaluate(()=>{
    const {divanOverlap281,collisionPairMessage301}=window.__collisionTest301;
    const r={id:'synthetic-collision-test',items:[],points:[[0,0],[6000,0],[6000,5000],[0,5000]]},p={rooms:[r],netReady:false};
    const base={id:'base',type:'kmod',x:2000,y:1000,w:1200,d:600,h:850,mount:0,ang:0},sink={id:'sink',type:'sink',x:2100,y:1050,w:770,d:500,h:850,mount:0,ang:0};
    r.items=[base,sink];const fittedSink=divanOverlap281(p,r,sink).length;
    sink.x=2500;const actualConflict=divanOverlap281(p,r,sink).length;
    const hob={id:'hob',type:'hob',x:2000,y:1000,w:600,d:600,h:850,mount:0,ang:0};
    r.items=[{...base,w:600,ang:359.9},hob];const fittedHob=divanOverlap281(p,r,hob).length;
    const wardrobe={id:'ward',type:'wardrobe',x:2000,y:1000,w:1000,d:600,h:2700,ang:0,mount:0,rniche:{on:true,w:400,h:450,pos:'c'}},robot={id:'robot',type:'robot',x:2000,y:1000,w:350,d:470,h:400,mount:0,ang:0};
    r.items=[wardrobe,robot];const fittedRobot=divanOverlap281(p,r,robot).length;
    robot.h=480;const tooTall=divanOverlap281(p,r,robot).length,reason=collisionPairMessage301(robot,wardrobe,r,r);
    return {fittedSink,actualConflict,fittedHob,fittedRobot,tooTall,reason};
  });
  assert.equal(collision.fittedSink,0);assert.equal(collision.fittedHob,0);assert.equal(collision.fittedRobot,0);assert(collision.actualConflict>0&&collision.tooTall>0);assert.match(collision.reason,/высота базы/);console.log('PASS actual browser collision highlight pipeline',JSON.stringify(collision));
  await page.screenshot({path:path.join(out,'01-plan.png')});
  await page.locator('#studioGrid300 #taskNav242 summary').filter({hasText:'Отделка'}).click();await page.locator('#studioGrid300 [data-task242="wallfin"]').click();await page.locator('#studioInspector300[data-active="sheet"] #sheet').waitFor({state:'visible',timeout:30000});
  const props=await page.locator('#sheet').boundingBox();assert(props&&props.x>=layout.center.right-1&&props.width<=layout.dock.w+1);await page.screenshot({path:path.join(out,'02-wall-finishes.png')});
  await page.locator('#btnProjects').click();await page.locator('#projectSearch299').waitFor({state:'visible'});await page.screenshot({path:path.join(out,'03-projects.png')});await page.waitForTimeout(300);await page.locator('#sheetClose').click();
  await page.locator('[data-studio-view300="3d"]').click();await page.locator('#studioCenter300 #v3d').waitFor({state:'visible',timeout:30000});await page.locator('#v3host canvas:not(.v3map)').first().waitFor({state:'visible',timeout:30000});assert.equal(await page.locator('#studioViews300 [aria-pressed=true]').textContent(),'3D');await page.screenshot({path:path.join(out,'04-3d.png')});
  await page.locator('[data-studio-view300="plan"]').click();await page.locator('#v3d').waitFor({state:'hidden'});
  await page.locator('#studioToggle300').click();await page.locator('body.rail-collapsed300').waitFor();await page.locator('#studioToggle300').click();
  await page.setViewportSize({width:800,height:900});await page.waitForFunction(()=>!document.body.classList.contains('studio300')&&document.querySelector('#app .stage').parentElement.id==='app');await page.screenshot({path:path.join(out,'05-compact.png')});
  assert.deepEqual(errors,[]);console.log('PASS actual desktop grid, properties, projects, 3D, collapse, compact layout');
 }catch(e){try{await page.screenshot({path:path.join(out,'failure.png')});}catch{}throw e;}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
