const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

(async () => {
  const b = await chromium.launch(process.env.FLATDESIGNER_CHROMIUM
    ? {executablePath:process.env.FLATDESIGNER_CHROMIUM} : {});
  try {
    const page=await b.newPage({viewport:{width:1440,height:1000}});
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
    const html=fs.readFileSync(path.join(__dirname,'../obmerka-v246.html'),'utf8');
    const anchor='window.__reports215.build=reportParts215;';
    const hook='window.t246={S,room,render,fitView,setVMode,hitTest,wallRoom,wrK,furnSpan,furnHY,W2S,W2SW,moveFurniture246,furnitureToWall246,seedCollision242,furnitureConflicts242,save,openSheet,allProjects};';
    assert(html.includes(anchor));
    await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(anchor,anchor+'\n'+hook)}));
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(()=>window.t246?.S.project);
    const info=await page.evaluate(()=>{
      const t=t246, old=t.S.project, r=structuredClone(t.room());
      for(const key of ['wids','axis','roomBoundary','wopen','wallT','tiles','pins','covs','openEdges']) delete r[key];
      Object.assign(r,{id:'bath-246',name:'Совмещённый санузел',kind:'bath',points:[[0,0],[4000,0],[4000,3500],[0,3500]],pos:{x:0,y:0,rot:0},ceiling:2700,photos:[]});
      const inst={id:'inst',type:'inst',x:1200,y:400,w:460,d:230,h:1130,ang:0,mount:0,inst:{box:{on:true,w:1200,d:230,full:false}}};
      const cover={id:'chair',type:'rug',x:1200,y:400,w:460,d:230,h:10,ang:0,mount:0};
      Object.assign(r,{items:[inst,cover]});
      t.S.project={id:'v246-fixture',name:'Тест мебели',rooms:[r],netReady:false,net:{nodes:[],walls:[]}};
      t.S.roomId=r.id; t.S.stage='final'; t.S.sel={kind:'item',i:0}; t.S.vmode='plan'; t.S.mode='view'; t.S.work='furn';
      t.S.show.furn=true; t.S.editLayers195={};
      t.fitView(); t.render(); t.seedCollision242(t.S.project);
      const bounds=document.querySelector('#plan').getBoundingClientRect();
      const p=t.W2S(t.S.view,[inst.x,inst.y]);
      return {p:[p[0]+bounds.left,p[1]+bounds.top],scale:t.S.view.s,hit:t.hitTest(p),oldName:old.name};
    });
    assert.equal(info.hit.moveHandle,true);
    await page.mouse.move(...info.p);
    await page.mouse.down();
    await page.mouse.move(info.p[0],info.p[1]-440*info.scale,{steps:5});
    await page.mouse.up();
    const snapped=await page.evaluate(()=>({y:t246.room().items[0].y,sel:t246.S.sel,i:t246.room().items[1].y}));
    assert(Math.abs(snapped.y-115)<0.05,JSON.stringify(snapped));
    assert.equal(snapped.sel.i,0);
    assert.equal(snapped.i,400);
    const elevation=await page.evaluate(()=>{
      const t=t246; t.setVMode('wall'); t.S.wi=0; t.S.sel={kind:'item',i:0};t.fitView();t.render();
      const item=t.room().items[0], W=t.wallRoom(t.room()),k=t.wrK(W), span=t.furnSpan(W,item,k);
      const p=t.W2SW(t.S.view,(span.t1+span.t2)/2,t.furnHY(item,0,1130));
      const b=document.querySelector('#plan').getBoundingClientRect();
      return {p:[p[0]+b.left,p[1]+b.top], hit:t.hitTest(p), scale:t.S.view.s};
    });
    assert.equal(elevation.hit?.moveHandle,true,JSON.stringify(elevation));
    await page.mouse.move(...elevation.p);
    await page.mouse.down();
    await page.mouse.move(elevation.p[0]-1200*elevation.scale,elevation.p[1],{steps:7});
    await page.mouse.up();
    const slide=await page.evaluate(()=>({...t246.room().items[0]}));
    assert(Math.abs(slide.x-600)<.05,JSON.stringify(slide));
    assert(Math.abs(slide.y-115)<.05);
    await page.evaluate(()=>{
      const t=t246; t.setVMode('plan'); t.S.sel={kind:'item',i:0}; t.openSheet('item');
      const fields=[document.querySelector('#f_da'),document.querySelector('#f_db')];
      const refs=[document.querySelector('#f_ra'),document.querySelector('#f_rb')];
      const index=refs.findIndex(x=>+x.value===0);
      if(index<0) throw Error('Нет привязки к верхней стене');
      const inst=t.room().items[0]; inst.y=305; t.render(); t.openSheet('item');
      const distance=document.querySelector('#'+fields[index].id);
      distance.value=0; distance.dispatchEvent(new Event('change',{bubbles:true}));
    });
    const direct=await page.evaluate(()=>t246.room().items[0].y);
    assert(Math.abs(direct-115)<.05,direct);
    const geometry=await page.evaluate(()=>{
      const t=t246,r=t.room(), it=r.items[0];
      const overlap={id:'other',type:'dresser',x:1700,y:300,w:400,d:300,h:800,mount:0,ang:0};
      r.items.push(overlap);
      const near=t.furnitureToWall246(r,it,0), wallResult=it.y;
      t.moveFurniture246(r,it,{x:950,y:-200},true);
      const slideAlongWall=[it.x,it.y];
      const dresser={id:'move',type:'dresser',x:1000,y:300,w:400,d:300,h:800,mount:0,ang:0};
      r.items.push(dresser); t.moveFurniture246(r,dresser,{x:3000,y:300});
      const contact=dresser.x;
      // Wall at an angle and a notch in the room both use the same polygon check.
      r.items=[dresser]; r.points=[[0,0],[4000,180],[4000,3500],[2500,3500],[2500,1200],[0,1200]];
      dresser.x=2200; dresser.y=800; dresser.ang=0;
      t.moveFurniture246(r,dresser,{x:2200,y:2000});
      const notch=dresser.y;
      dresser.x=1200; dresser.y=500;
      t.furnitureToWall246(r,dresser,0);
      const diagonal=t.furnitureConflicts242(t.S.project,dresser);
      return {near,wallResult,slideAlongWall,contact,notch,diagonal,angle:dresser.ang};
    });
    assert.equal(geometry.near,0);
    assert(Math.abs(geometry.wallResult-115)<.05);
    assert(Math.abs(geometry.slideAlongWall[0]-950)<.05);
    assert(Math.abs(geometry.slideAlongWall[1]-115)<.05);
    assert(Math.abs(geometry.contact-1300)<.05);
    assert(Math.abs(geometry.notch-1050)<.05);
    assert.deepEqual(geometry.diagonal,[]);
    assert(Math.abs(geometry.angle)>1);
    assert.deepEqual(errors,[]);
    console.log('PASS plan handle, wall contact, elevation handle, cabinet edge, furniture, notch and oblique wall',geometry);
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exit(1)});
