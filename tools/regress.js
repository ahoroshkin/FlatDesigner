// Полная регрессия: все помещения, все виды, карточки, смета, печать, 3D — на трёх проектах.
// Сначала: node tools/make_test.js "<программа>.html"; затем: node tools/regress.js
const {chromium}=require('playwright'), fs=require('fs'), path=require('path');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 const url='file://'+path.join(__dirname,'_test.html'); let bad=0;
 for(const proj of ['builtin','data/project_kv109.json','data/project_friend.json','data/project_kv109_testwall.json','data/project_user_v105.json','data/project_user_1011.json']){
  const p=await b.newPage({viewport:{width:1300,height:900}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('C:'+m.text()); });
  await p.goto(url); await p.waitForTimeout(1500); await p.click('[data-tour="skip"]').catch(()=>{});
  if(proj!=='builtin'){ const local=path.join(__dirname,'..',proj),fallback=path.join(__dirname,'../../..',proj); const fr=fs.readFileSync(fs.existsSync(local)?local:fallback,'utf8');
    await p.evaluate(fr=>{ const T=__T,S=T.S; S.project=JSON.parse(fr); T.migrateNet&&T.migrateNet(S.project); T.rebuildRooms&&T.rebuildRooms(S.project); S.roomId=S.project.rooms[0].id; T.fitView(); T.render(); },fr); }
  const res=await p.evaluate(async()=>{ const T=__T,S=T.S, out=[];
    for(const r of S.project.rooms){ if(!r.points||r.points.length<3) continue; S.roomId=r.id;
      for(const vm of ["plan","wall","ceil","floor"]){ T.setVMode(vm); T.render(); }
      T.setVMode("wall");
      for(const k of ["summary","elev","floor","plast","item"]){ try{ if(k==="item"){ const i=r.items.findIndex(x=>x.type==="door"); if(i<0) continue; S.sel={kind:"item",i}; } T.openSheet(k); }catch(e){ out.push(r.name+" "+k+": "+e.message); } } }
    for(const k of ["cost","obj","circ","out","lgroups","check","history","keys","rapid","projects"]){ try{ T.openSheet(k); }catch(e){ out.push(k+": "+e.message); } }
    const E=T.estimate(S.project); out.push("смета "+Math.round(E.kg)+" кг"); out.push("проверка: "+T.projectIssues(S.project).length+" замечаний");
    await T.buildPrint(); out.push("печать ok"); try{ T.kitParts(S.project,""); out.push("комплект электрика ok"); }catch(e){ out.push("kit: "+e.message); }
    T.V3.scope="all"; T.open3D(); return out; });
  await p.waitForTimeout(2500);
  console.log(proj, '|', res.join(' | ')); console.log('  ошибки:', errs.length?errs:'нет'); bad+=errs.length;
  await p.close(); }
 await b.close(); process.exit(bad?1:0);
})();
