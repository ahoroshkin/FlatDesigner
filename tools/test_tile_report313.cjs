/* Exercise the actual report generator and takeoff engine, with synthetic fixtures.
   Optional local project JSON is never embedded: node tools/test_tile_report313.cjs [project.json] */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j);};
const ctx=vm.createContext({console,structuredClone,S:{},localStorage:{getItem:()=>null},esc:s=>String(s??''),WTILES:[],compactTileNodes298:()=>[]});
vm.runInContext(html.match(/<script[^>]+data-v296-runtime="1"[^>]*>([\s\S]*?)<\/script>/)[1],ctx);
ctx.window={__v296:ctx.__v296};
vm.runInContext(cut('const FLOOR_KINDS=[','/* ---- v96:')+'\n'+cut('const FINISH288 = [','const rect288=')+'\nconst kindOf=k=>FLOOR_KINDS.find(x=>x.k===k)||null;\nlet activeReport279=null;\n'+cut('function reportRoom279(','function tagReportSections279(')+'\n'+cut('function isCeramicFloor313(','/* v295: conservative purchase worksheet')+'\n'+cut('function tilePurchaseSheet299(','const printBase298=')+`\nObject.assign(globalThis,{isCeramicFloor313,tilePurchaseSheet299,tileReportOptions313,selectRooms:ids=>activeReport279=ids===null?null:{rooms:ids},catalogFloor:k=>{const f=kindOf(k);return {...f,kind:k,name:f.n};}});`,ctx);
const make=(id,kind,extra={})=>({id,name:id,ceiling:2700,points:[[0,0],[2000,0],[2000,2000],[0,2000]],items:[],floor:{...ctx.catalogFloor(kind),...extra}});
const p={rooms:[make('lam','lamImd8247'),make('vinyl','vinylCiro40362'),make('lvt','lvt'),make('parquet','parquet'),make('tile-a','finish288_por600'),make('tile-b','t3030',{article:'CERAMIC-1'})]};
const run=p=>ctx.__v296.buildV296TakeoffFromProject(p,ctx.tileReportOptions313(p));
const render=p=>ctx.tilePurchaseSheet299(p,'');
let t=run(p);assert.equal(t.groups.length,2);assert.equal(t.surfaceResults.length,2);assert(t.surfaceResults.every(s=>s.roomId.startsWith('tile-')));assert.match(render(p),/Керамогранит/);assert.doesNotMatch(render(p),/Quick-Step|Кварцвинил|Паркет|Для ёлочки/);console.log('PASS mixed floor materials: only tile groups enter calculation and report');
ctx.selectRooms(['tile-a']);t=run(p);assert.equal(t.groups.length,1);assert(t.surfaceResults.every(s=>s.roomId==='tile-a'));assert.equal(t.surfaceResults.length,1);assert.doesNotMatch(render(p),/Плитка 300×300/);console.log('PASS selected rooms respected');
ctx.selectRooms(['lam']);assert.equal(run(p).groups.length,0);assert.equal(render(p),'');console.log('PASS laminate-only selection yields no tile report');
ctx.selectRooms(['tile-b']);p.rooms[5].floor.pattern='herringbone';assert.match(render(p),/Для ёлочки/);console.log('PASS ceramic herringbone note retained');
ctx.selectRooms(['tile-a']);const shared={rooms:p.rooms,zones:[{id:'z',rooms:['tile-a','tile-b'],cov:ctx.catalogFloor('tile')}]};t=run(shared);assert(t.surfaceResults.every(s=>s.roomId==='tile-a'));assert.equal(t.surfaceResults.length,1);console.log('PASS shared floor zone counts selected rooms only');
if(process.argv[2]){const project=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));ctx.selectRooms(null);const t=run(project);assert(!t.groups.some(g=>/Quick-Step|ламинат|кварцвинил/i.test(g.material.name)));assert(t.groups.some(g=>g.where.includes('Пол')));assert(t.groups.some(g=>g.where.includes('Экраны ванн')));assert(t.groups.some(g=>g.where.includes('Короба и ниши')));assert.doesNotMatch(render(project),/Quick-Step|Для ёлочки/); console.log('PASS local project: '+t.groups.map(g=>g.material.name+' '+g.summary.purchaseTiles+' шт.').join('; '));}
