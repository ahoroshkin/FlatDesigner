const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch(process.env.FLATDESIGNER_CHROMIUM
    ? {executablePath:process.env.FLATDESIGNER_CHROMIUM} : {});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
    const html=fs.readFileSync(path.join(__dirname,'../obmerka-v247.html'),'utf8');
    const anchor='window.__reports215.build=reportParts215;';
    const hook='window.t247={S,newProject,netNode,netWall,rebuildRooms,srcShiftWall,srcAfter,projectIssues,seedCollision242,guardFurniture242,furnitureConflicts242};';
    assert(html.includes(anchor));
    await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(anchor,anchor+'\n'+hook)}));
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(()=>window.t247?.S.project);
    const result=await page.evaluate(()=>{
      const t=t247,p=t.newProject('Test wall translation');
      const nd=[[0,0],[4000,0],[4000,3000],[0,3000]].map(q=>t.netNode(p,...q).id);
      const wall=nd.map((id,i)=>t.netWall(p,id,nd[(i+1)%nd.length],100));
      t.S.project=p; t.S.stage='src';
      t.rebuildRooms(p);
      const room=()=>p.rooms[0];
      const unit=(id,x,y,w=600,d=400)=>({id,type:'dresser',free:true,x,y,w,d,h:800,ang:0});
      room().items=[unit('cab1',500,250),unit('cab2',1100,250),unit('free',2450,1200),unit('obstacle',3100,750),unit('blocked',3100,250)];
      t.S.roomId=room().id;
      t.seedCollision242(p);
      p.src={at:Date.now(),net:structuredClone(p.net),rooms:[]};
      const projectState=()=>Object.fromEntries(room().items.map(i=>[i.id,[i.x,i.y,i.w,i.d]]));
      t.srcShiftWall(p,wall[0].id,200);
      t.srcAfter(p);
      t.guardFurniture242();
      const push=projectState();
      const issues=t.projectIssues(p).map(x=>x.text).filter(x=>x.includes('чистовую грань'));
      const clean=room().items.filter(i=>i.id!=='blocked').every(i=>!t.furnitureConflicts242(p,i).length);
      t.srcShiftWall(p,wall[0].id,-100);
      t.srcAfter(p);
      const back=projectState();
      return {push,issues,clean,back};
    });
    assert(Math.abs(result.push.cab1[1]-450)<.05);
    assert(Math.abs(result.push.cab2[1]-450)<.05);
    assert.deepEqual(result.push.free,[2450,1200,600,400]);
    assert.deepEqual(result.push.blocked,[3100,250,600,400]);
    assert(result.issues.some(x=>x.includes('200 мм')),JSON.stringify(result));
    assert(result.clean);
    assert(Math.abs(result.back.cab1[1]-350)<.05);
    assert(Math.abs(result.back.cab2[1]-350)<.05);
    assert.deepEqual(errors,[]);
    console.log('PASS wall shift: attached row, free furniture, blocked item and geometry warning');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
