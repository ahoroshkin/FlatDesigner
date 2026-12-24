const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.equal(html, fs.readFileSync(path.join(root, 'obmerka-v296.html'), 'utf8'));
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
for (const [,script] of scripts) new vm.Script(script);
const runtime = html.match(/<script[^>]+data-v296-runtime="1"[^>]*>([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({console, structuredClone});
vm.runInContext(runtime, context);
const api = context.__v296;
const room = {id:'control', name:'Контрольный пол', ceiling:2700, thickness:100,
  points:[[0,0],[2500,0],[2500,2073.07],[0,2073.07]], items:[],
  floor:{kind:'lvt', name:'Кварцвинил плиткой 610×305', w:610,h:305,gap:0,reserve:5,pattern:'herringbone'}};
const project={rooms:[room]};
const results=api.buildV296TakeoffFromProject(project,{mode:api.CUTTING_MODES.OPTIMIZED});
const group=results.groups.find(g=>g.patternEstimateOnly);
assert.deepEqual([group.summary.netStockTiles,group.summary.reserveTiles,group.summary.purchaseTiles],[28,5,33]);
assert.equal(group.stockSheets.length,0);
assert.match(html,/pattern:f\.pattern==="herringbone"\?"herringbone":"straight"/);
assert.match(html,/точные контуры подрезок и повторное использование обрезков не рассчитываются/i);
for(const [type, article] of [['smartWCFloor297','146.310.11.1'],['smartWCFloorRoca','A347688000 + A804053001'],
  ['smartWCHang297','146.350.01.1'],['smartWCHangSela','146.250.01.1']]){
  assert(html.split('\n').some(line=>line.includes('t:"'+type+'"')&&line.includes('article:"'+article+'"')));
  assert(html.includes('case "'+type+'"'));
}
console.log('PASS v296 script syntax, four WC models, herringbone 28 + 5 = 33 and zero cutting sheets');
