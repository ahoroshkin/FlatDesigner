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
assert(html.includes('APP_VER="v316"')&&fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').includes('obmerka-v316'));
console.log('PASS static toolbar structure, button handlers, version/cache agreement');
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
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
