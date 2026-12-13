const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.FLATDESIGNER_CHROMIUM?{executablePath:process.env.FLATDESIGNER_CHROMIUM}:{}),
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({viewport:{width:1450,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('obmerka-tour','1'));
    const html=fs.readFileSync(path.join(__dirname,'../obmerka-v248.html'),'utf8');
    const anchor='window.__reports215.build=reportParts215;';
    const hook='window.t248={S,room,applyMode,workPick,setVMode,hitTest,fitView,render,pointPlan210,byType,W2S,furnBox,layerOnIt,segDir,segLen,V3,open3D,v3View,v3M,REF213,guide3DEdit248,closeSheet};';
    assert(html.includes(anchor));
    await page.route('http://127.0.0.1:8765/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(anchor,anchor+'\n'+hook)}));
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(()=>window.t248?.S.project);
    if(process.env.FLATDESIGNER_PROJECT){
      await page.locator('#jsonIn').setInputFiles(process.env.FLATDESIGNER_PROJECT);
      await page.waitForFunction(()=>t248.S.project.name.includes('подгонка санузла'));
    }

    const sock=await page.evaluate(()=>{
      const t=t248;
      t.applyMode('office');
      const room=t.S.project.rooms.find(r=>r.name.includes('столовая'));
      t.S.roomId=room.id;
      t.workPick('sock');t.setVMode('plan');t.closeSheet();t.fitView();t.render();
      t.S.editLayers195={elec:false};
      const found=room.items.flatMap(it=>{
        if(it.type!=='socket') return [];
        const g=t.pointPlan210(room,it,t.S.view), hit=t.hitTest([g.cx,g.cy]);
        return hit?.iid===it.id?[[g,it.id]]:[];
      })[0];
      if(!found) throw Error('Нет доступной розетки для теста');
      const [g,id]=found, b=document.querySelector('#plan').getBoundingClientRect();
      return {id,x:b.left+g.cx,y:b.top+g.cy};
    });
    await page.mouse.click(sock.x,sock.y);
    await page.getByText('Правка этого слоя выключена.').waitFor({timeout:5000});
    await page.getByRole('button',{name:'Разрешить правку и открыть «Розетки и выводы»'}).click();
    assert.deepEqual(await page.evaluate(()=>[t248.S.work,t248.S.vmode,t248.room().items[t248.S.sel.i].id,t248.S.editLayers195.elec]),['sock','plan',sock.id,true]);

    const keyTest=await page.evaluate(()=>{
      const r=t248.room(), it=r.items[t248.S.sel.i], vector=t248.segDir(r.points,it.wall);
      const dir=it.t<t248.segLen(r.points,it.wall)/2?1:-1;
      const key=Math.abs(vector[0])>Math.abs(vector[1])
        ? (dir*vector[0]>0?"ArrowRight":"ArrowLeft")
        : (dir*vector[1]>0?"ArrowDown":"ArrowUp");
      return {key,t:it.t};
    });
    await page.keyboard.press(keyTest.key);
    assert.notEqual(await page.evaluate(()=>t248.room().items[t248.S.sel.i].t),keyTest.t);
    const target=await page.evaluate(()=>{
      const t=t248;
      t.workPick('src');
      return t.room().items.find(i=>t.byType[i.type]?.furn).id;
    });
    await page.getByRole('button',{name:'Переместить объект'}).click();
    await page.locator('[data-edit-choice248]').selectOption(target);
    await page.getByRole('button',{name:'Далее',exact:true}).click();
    await page.getByRole('button',{name:'Открыть «Мебель»'}).click();
    assert.deepEqual(await page.evaluate(()=>[t248.S.work,t248.S.stage,t248.S.vmode,t248.room().items[t248.S.sel.i].id]),['furn','final','plan',target]);

    const mirrors=await page.evaluate(()=>{
      const t=t248;
      t.open3D();
      if(!t.V3.renderer||!t.V3.root) throw Error('WebGL scene unavailable');
      const draw=(mode)=>{
        t.v3View(mode);
        t.V3.renderer.render(t.V3.scene,t.V3.camera);
        return t.REF213.list.filter(x=>x.visible).length;
      };
      const count=t.REF213.list.length, iso=draw('iso'), top=draw('top'), inside=draw('walk');
      const mat=t.v3M('mirror');
      return {count,iso,top,inside,color:mat.color.clone().convertLinearToSRGB().getHex(),emissive:mat.emissiveIntensity};
    });
    assert(mirrors.count>0);
    assert.deepEqual([mirrors.iso,mirrors.top],[0,0]);
    assert(mirrors.inside>0);
    assert.equal(mirrors.color,0xc2cbd1);
    assert(mirrors.emissive>0);
    await page.evaluate(()=>{t248.v3View('iso');t248.V3.renderer.render(t248.V3.scene,t248.V3.camera);});
    if(process.env.FLATDESIGNER_SCREENSHOT) await page.screenshot({path:process.env.FLATDESIGNER_SCREENSHOT});
    await page.evaluate(id=>t248.guide3DEdit248({pick:{kind:'item',iid:id}},true),target);
    await page.getByText('Сейчас открыт просмотр 3D.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Открыть «Мебель»'}).click();
    assert.equal(await page.evaluate(()=>t248.V3.open),false);
    assert.deepEqual(errors,[]);
    console.log('PASS editing routes and mirror previews',mirrors);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
