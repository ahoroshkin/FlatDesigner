const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../obmerka-v288.html'),'utf8');
for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
console.log('PASS syntax');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('file://'+require('path').resolve(__dirname,'../obmerka-v288.html'));
 await page.waitForFunction(()=>window.__finish288&&typeof S!=='undefined'&&S.project);
 const result=await page.evaluate(()=>{
  const a=window.__finish288,m=a.catalog[1],mat={...m,kind:m.k,name:m.n,reserve:7,dir:'h'};
  const r={id:'test288',name:'Тест',points:[[0,0],[3000,0],[3000,3000],[0,3000]],ceiling:2700,items:[],tiles:[]};
  const it={id:'box288',type:'gkbox',w:1000,h:2000,d:342,x:1000,y:171,ang:0,mount:0,gkn:true,gknw:500,gknh:900,gknb:500,gknd:342-18,finish288:{base:mat}};
  r.items.push(it);
  const f=a.faces(r,it),areas=Object.fromEntries(f.map(x=>[x.id,x.C.area]));
  const layout=a.layout({...mat,t1:0,t2:1000,h1:0,h2:2000},[{t1:250,t2:750,h1:500,h2:1400},{t1:250,t2:750,h1:500,h2:1400}]);
  const z={...mat,id:'wall',wall:0,t1:0,t2:3000,h1:0,h2:2700};r.tiles.push(z);
  const wall=a.wall(r,z);
  const before=JSON.stringify(it);
  const group=v3Furn(it,byType.gkbox,r);
  const after=JSON.stringify(it);
  const sums=f.reduce((n,x)=>n+x.C.area,0);
  S.vmode='wall';render();
  const bar=document.getElementById('profile239'),stage=document.querySelector('.stage');
  return {areas,area:layout.area,wall:wall.area,sums,unchanged:before===after,mesh:group.children.length,bar:bar.parentNode===stage.parentNode&&bar.getBoundingClientRect().bottom<=stage.getBoundingClientRect().top+1,catalog:FLOOR_KINDS.some(k=>k.k===m.k)&&WTILES.some(k=>k.k===m.k),report:boxReport288(r,'').length};
 });
 console.log(result,errors);
 assert.equal(result.areas.front,1550000);assert.equal(result.areas.nback,450000);assert.equal(result.areas.nbottom,162000);assert.equal(result.areas.nleft,291600);assert(!('back'in result.areas));assert(!('bottom'in result.areas));assert.equal(result.area,1550000);assert.equal(result.wall,6100000);assert(result.mesh>8);assert(result.unchanged);assert(result.bar);assert(result.catalog);assert.equal(result.report,9);assert.deepEqual(errors,[]);
 console.log('PASS box faces, opening union, wall deduction, 3D, report, toolbar, common catalogue');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
