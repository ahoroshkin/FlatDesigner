const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const css=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
const toolbar=html.slice(html.indexOf('<div class="v3bar">'),html.indexOf('<div id="v3host"'));
assert(html.includes('$("#v3png").addEventListener("click", v3Png)'));
assert(html.includes('$("#v3close").addEventListener("click", close3D)'));
assert(/<div class="v3actions316">\s*<button id="v3png"[^>]*>PNG<\/button>\s*<button id="v3close"[^>]*>✕<\/button>/.test(toolbar));
assert(css.includes('.v3bar .v3tools316{display:flex;flex:1 1 0;min-width:0;'));
assert(css.includes('.v3bar #v3png,.v3bar #v3close{position:static;'));
assert(!/v3close\{[^}]*position:absolute/.test(css));
assert.equal((html.match(/id="v3png"/g)||[]).length,1);
const version=html.match(/APP_VER="(v\d+)"/)[1];
assert(Number(version.slice(1))>=316&&html.includes('class="build-rev301">'+version+'</small>')&&fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').includes('obmerka-'+version));
assert(css.includes('body.studio300 #app:has(> #studioGrid300 > #studioCenter300 > #v3d:not([hidden])) > .compact-controls250{display:none!important}'));
console.log('PASS static toolbar structure, open-3D-only context hiding, button handlers, version/cache agreement');
if(process.argv.includes('--static'))process.exit(0);
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage();
  for(const studio of [true,false])for(const width of [320,375,768,1024,1440,2048]){
   await page.setViewportSize({width,height:800});
   await page.setContent('<style>'+css+'</style><body class="'+(studio?'studio300 studio-three300':'')+'"><div id="v3d" class="v3d">'+toolbar+'<div id="v3host"></div></div></body>');
   const result=await page.evaluate(()=>{
    const png=document.querySelector('#v3png'),close=document.querySelector('#v3close'),tools=document.querySelector('.v3tools316');
    const check=()=>[png,close].every(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
    const before=check();tools.scrollLeft=tools.scrollWidth;
    const a=png.getBoundingClientRect(),b=close.getBoundingClientRect();
    return {before,after:check(),separate:a.right<=b.left,scrollable:tools.scrollWidth>tools.clientWidth,pngWidth:a.width};
   });
   assert(result.before&&result.after&&result.separate&&result.pngWidth>30,JSON.stringify({studio,width,result}));
   console.log('PASS',studio?'studio':'classic',width,result);
  }
  // Real studio hierarchy: opening/closing 3D hides/restores only the
  // second header, leaving view switching and 3D actions visible.
  await page.setViewportSize({width:1440,height:800});
  await page.setContent('<style>'+css+'</style><body class="studio300"><div id="app"><div class="topbar"><div id="studioViews300"><button>План</button><button>3D</button></div></div><div class="compact-controls250"><button>Разделы</button></div><main id="studioGrid300"><div id="studioRail300"></div><div id="studioCenter300"><div id="v3d" class="v3d" hidden>'+toolbar+'<div id="v3host"></div></div></div><aside id="studioInspector300"></aside></main></div></body>');
  const state=()=>page.evaluate(()=>({row:getComputedStyle(document.querySelector('.compact-controls250')).display,top:getComputedStyle(document.querySelector('.topbar')).display,host:document.querySelector('#v3host').getBoundingClientRect().height}));
  assert.notEqual((await state()).row,'none');
  await page.evaluate(()=>{document.querySelector('#v3d').hidden=false;document.body.classList.add('studio-three300');});
  const opened=await state();assert.equal(opened.row,'none');assert.notEqual(opened.top,'none');assert(opened.host>0);
  await page.evaluate(()=>{document.querySelector('#v3d').hidden=true;document.body.classList.remove('studio-three300');});
  assert.notEqual((await state()).row,'none');console.log('PASS 3D context row hidden, restored on close');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
