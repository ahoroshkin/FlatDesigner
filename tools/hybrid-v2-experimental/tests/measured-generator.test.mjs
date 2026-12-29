import assert from 'node:assert/strict';
import {createMeasuredGenerator} from '../../../src/solver-local/measured-generator.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';

const calls = [];
const generator = createMeasuredGenerator({
  rooms: [{id:'kitchen', ceiling:2800, points:[[0,0],[2400,0],[2400,1800],[0,1800]]}],
  catalog: [{id:'base-600', roomId:'kitchen', semanticType:'base-cabinet', w:600,d:600,h:900}],
  fitWallRuns: async (room, items, options) => {
    calls.push({room, items, options});
    return [{acceptedForProject:true, width:1200, filler:0,
      items: items.map((item, index) => ({...item, x:300 + index * 600, y:300}))}];
  }
});
const result = await solveLocal({
  projectSnapshot:{items:[], openings:[]},
  requirements:[{id:'kitchen-row', roomId:'kitchen', semanticType:'base-cabinet', quantity:1}]
}, {generateCandidates:generator});
assert.equal(result.status, 'ready');
assert.equal(result.variants[0].measured.width, 1200);
assert.equal(calls.length, 1);
assert.equal(calls[0].options.mode, 'mixed');

const localDefault = createMeasuredGenerator({
  rooms: [{id:'bedroom', width:3200, height:2800}],
  catalog: [{id:'wardrobe-1200', roomId:'bedroom', semanticType:'wardrobe', w:1200,d:600,h:2200}]
});
const localResult = await solveLocal({
  projectSnapshot:{items:[], openings:[]},
  requirements:[{id:'wardrobe', roomId:'bedroom', semanticType:'wardrobe'}]
}, {generateCandidates:localDefault});
assert.equal(localResult.status, 'ready');
assert.equal(localResult.variants[0].items.at(-1).id, 'wardrobe-1200');

const missing = createMeasuredGenerator({rooms:[], catalog:[], fitWallRuns: async () => []});
const blocked = await solveLocal({
  projectSnapshot:{items:[], openings:[]},
  requirements:[{id:'missing', roomId:'kitchen', semanticType:'base-cabinet'}]
}, {generateCandidates:missing});
assert.equal(blocked.status, 'infeasible');
assert.equal(blocked.unresolved[0].code, 'catalog_or_room_missing');
console.log('measured generator: 2 scenarios passed');
