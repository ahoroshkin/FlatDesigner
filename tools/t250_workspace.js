const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch(process.env.FLATDESIGNER_CHROMIUM
    ? {executablePath:process.env.FLATDESIGNER_CHROMIUM} : {});
  try{
    const full={width:1440,height:950};
    const errors=[];
    async function launch(version,viewport=full){
      const page=await browser.newPage({viewport});
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
      const html=fs.readFileSync(path.join(__dirname,'../obmerka-v'+version+'.html'),'utf8');
      const anchor='window.__reports215.build=reportParts215;';
      const hook='window.t250={S,room,openSheet,closeSheet,applyMode,workPick,render,renderRooms,fitView,APP_VER};';
      assert(html.includes(anchor));
      await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(anchor,anchor+'\n'+hook)}));
      await page.goto('http://127.0.0.1:8765/');
      await page.waitForFunction(()=>window.t250?.S.project&&document.querySelector('#taskbar239'));
      return page;
    }
    const metric=page=>page.evaluate(()=>{
      const keys=['.topbar','#rooms','#taskbar239','.stage','#app','#sheet'];
      return Object.fromEntries(keys.map(key=>{
        const {top,bottom,width,height,left,right}=document.querySelector(key).getBoundingClientRect();
        return [key,{top,bottom,width,height,left,right}];
      }));
    });
    async function showRoom(page){
      await page.evaluate(()=>{
        t250.applyMode('office'); t250.workPick('rooms');t250.openSheet('room');t250.renderRooms();t250.fitView();t250.render();
      });
      await page.waitForTimeout(500);
    }
    const before=await launch(249), after=await launch(250);
    await showRoom(before); await showRoom(after);
    const old=await metric(before), compact=await metric(after);
    assert(compact['.stage'].top<old['.stage'].top-45,JSON.stringify({old,compact}));
    assert(compact['.stage'].left<old['.stage'].left-150,JSON.stringify({old,compact}));
    assert(Math.abs(compact['#rooms'].top-compact['#taskbar239'].top)<8);
    assert(Math.abs(compact['.stage'].right-compact['#app'].right)<2);
    if(process.env.FLATDESIGNER_SCREENSHOT) await after.screenshot({path:process.env.FLATDESIGNER_SCREENSHOT});
    await after.locator('#storageControl250 summary').click();
    await after.locator('#fileMark [data-saved197=local]').waitFor();
    await after.locator('#fileMark [data-saved197=html]').waitFor();
    await after.locator('#syncMark').click();
    await after.getByRole('button',{name:'Загрузить из файла'}).waitFor();
    assert.equal(await after.locator('#storageControl250').getAttribute('open'),null);
    await after.locator('#btnProjects').waitFor();
    await after.locator('#rooms [data-rmenu]').click();
    await after.locator('#rmenu [data-room]').first().waitFor();
    await after.keyboard.press('Escape');
    await after.getByRole('button',{name:'Разделы проекта'}).click();
    await after.locator('#taskNav242 [data-task242="src"]').waitFor();
    await after.getByRole('button',{name:'Разделы проекта'}).click();
    await after.locator('#taskNav242').waitFor({state:'hidden'});

    const mobile=await launch(250,{width:390,height:850});
    await mobile.evaluate(()=>{t250.applyMode('office');t250.workPick('rooms');t250.closeSheet();t250.renderRooms();t250.render();});
    await mobile.locator('.compact-more250 summary').waitFor();
    const m=await metric(mobile);
    assert(m['.stage'].top-m['.topbar'].bottom<46,JSON.stringify(m));
    assert(m['#taskbar239'].right<=390);
    await mobile.locator('.compact-more250 summary').click();
    await mobile.getByRole('button',{name:'Чертежи',exact:true}).filter({visible:true}).click();
    await mobile.getByRole('button',{name:'Листы для мастеров',exact:true}).waitFor();
    await mobile.evaluate(()=>{t250.closeSheet();t250.applyMode('field');t250.renderRooms();t250.render();});
    await mobile.locator('#dock195').waitFor();
    await mobile.locator('#taskbar239').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS compact workspace', {beforeTop:old['.stage'].top,afterTop:compact['.stage'].top,beforeLeft:old['.stage'].left,afterLeft:compact['.stage'].left,mobileTop:m['.stage'].top});
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
