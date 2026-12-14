const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch(process.env.FLATDESIGNER_CHROMIUM
    ? {executablePath:process.env.FLATDESIGNER_CHROMIUM} : {});
  try{
    const page=await browser.newPage({viewport:{width:1450,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
    const html=fs.readFileSync(path.join(__dirname,'../obmerka-v249.html'),'utf8');
    const anchor='window.__reports215.build=reportParts215;';
    const hook='window.t249={S,room,applyMode,workPick,setVMode,hitTest,fitView,render,itemPos,W2S,byType,closeSheet,pointPlan210};';
    assert(html.includes(anchor));
    await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(anchor,anchor+'\n'+hook)}));
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(()=>window.t249?.S.project);
    const spot=await page.evaluate(()=>{
      const t=t249;
      t.applyMode('office');
      const r=t.S.project.rooms.find(x=>x.name.includes('столовая'));
      t.S.roomId=r.id; t.workPick('rooms'); t.closeSheet(); t.fitView(); t.render();
      const bounds=document.querySelector('#plan').getBoundingClientRect();
      for(const it of r.items.filter(i=>i.type==='spot'||i.type==='chand')){
        const [x,y]=t.W2S(t.S.view,t.itemPos(r,it).pos);
        const hit=t.hitTest([x,y]);
        if(hit?.iid===it.id) return {id:it.id,rid:r.id,x:bounds.left+x,y:bounds.top+y};
      }
      throw Error('Нет светильника для проверки');
    });
    const panel=page.locator('.stage .edit-route248');
    await page.mouse.click(spot.x,spot.y);
    await panel.getByText('Перейти в режим «Потолок»?').waitFor();
    await panel.getByRole('button',{name:'Нет',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[t249.S.vmode,t249.S.work,t249.S.roomId]),['plan','rooms',spot.rid]);
    await page.mouse.click(spot.x,spot.y);
    await panel.getByRole('button',{name:'Да',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[t249.S.vmode,t249.S.work,t249.room().items[t249.S.sel.i].id]),['ceil','lite',spot.id]);

    const socket=await page.evaluate(()=>{
      const t=t249,r=t.room();
      t.workPick('sock'); t.closeSheet(); t.fitView(); t.render();
      t.S.editLayers195={elec:false};
      const bounds=document.querySelector('#plan').getBoundingClientRect();
      for(const it of r.items.filter(i=>i.type==='socket')){
        const {cx,cy}=t.pointPlan210(r,it,t.S.view);
        if(t.hitTest([cx,cy])?.iid===it.id) return {id:it.id,x:bounds.left+cx,y:bounds.top+cy};
      }
      throw Error('Нет розетки для проверки');
    });
    await page.mouse.click(socket.x,socket.y);
    await panel.getByText('Правка этого слоя выключена.').waitFor();
    await panel.getByRole('button',{name:'Нет',exact:true}).click();
    assert.equal(await page.evaluate(()=>t249.S.editLayers195.elec),false);
    await page.mouse.click(socket.x,socket.y);
    await panel.getByRole('button',{name:'Да',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[t249.S.editLayers195.elec,t249.room().items[t249.S.sel.i].id]),[true,socket.id]);

    const furniture=await page.evaluate(()=>{
      t249.workPick('src');
      return t249.room().items.find(i=>t249.byType[i.type]?.furn).id;
    });
    await page.getByRole('button',{name:'Переместить объект'}).click();
    await panel.locator('[data-edit-choice248]').selectOption(furniture);
    await panel.getByRole('button',{name:'Далее',exact:true}).click();
    await panel.getByRole('button',{name:'Нет',exact:true}).click();
    assert.equal(await page.evaluate(()=>t249.S.stage),'src');
    await page.getByRole('button',{name:'Переместить объект'}).click();
    await panel.locator('[data-edit-choice248]').selectOption(furniture);
    await panel.getByRole('button',{name:'Далее',exact:true}).click();
    await panel.getByRole('button',{name:'Да',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[t249.S.stage,t249.S.work,t249.room().items[t249.S.sel.i].id]),['final','furn',furniture]);
    const door=await page.evaluate(()=>{
      const t=t249,r=t.room();
      t.workPick('rooms'); t.closeSheet(); t.fitView(); t.render();
      const bounds=document.querySelector('#plan').getBoundingClientRect();
      for(const it of r.items.filter(i=>i.type==='door')){
        const [x,y]=t.W2S(t.S.view,t.itemPos(r,it).pos);
        const hit=t.hitTest([x,y]);
        if(hit?.kind==='item'&&r.items[hit.i]?.id===it.id) return {id:it.id,x:bounds.left+x,y:bounds.top+y};
      }
      throw Error('Нет двери для проверки');
    });
    const moveDoor=async()=>{
      await page.mouse.move(door.x,door.y);
      await page.mouse.down();
      await page.mouse.move(door.x+35,door.y+25,{steps:5});
      await page.mouse.up();
    };
    await moveDoor();
    await panel.getByText('Перейти в режим «Исходный план»?').waitFor();
    await panel.getByRole('button',{name:'Нет',exact:true}).click();
    assert.equal(await page.evaluate(()=>t249.S.stage),'final');
    await moveDoor();
    await panel.getByRole('button',{name:'Да',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[t249.S.stage,t249.room().items[t249.S.sel.i].id]),['src',door.id]);
    assert.deepEqual(errors,[]);
    console.log('PASS ceiling fixture, locked socket, furniture and door: No stays, Yes opens the original item');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
