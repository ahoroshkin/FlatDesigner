import assert from 'node:assert/strict';
import {fitWallRun, fitWallRunSequence} from '../../../src/solver-local/fit-wall-runs.mjs';

const room = {width: 3000, height: 2400};
const existing = [{id:'window', x:2500, y:500, w:700, d:100}];
const cabinet = {id:'cab-1', semanticType:'cabinet', w:800, d:600, h:2200};

const one = fitWallRun(room, existing, [cabinet], {walls:['north'], gap:20});
assert.equal(one.length, 1);
assert.equal(one[0].item.rot, 0);
assert.ok(one[0].item.x > 400 && one[0].item.x < 2200);
assert.ok(one[0].filler >= 0);

const sequence = fitWallRunSequence(room, [], [
  {id:'a', w:900, d:600},
  {id:'b', w:600, d:600},
  {id:'c', w:500, d:600}
], {walls:['north'], gap:20});
assert.equal(sequence.acceptedForProject, true);
assert.equal(sequence.placements.length, 3);
assert.ok(sequence.placements.every(p => p.item.rot === 0));
assert.ok(sequence.filler > 0);

const blocked = fitWallRun(room, [{x:1500,y:300,w:1500,d:800}], [{id:'too-wide',w:1400,d:700}], {walls:['north'], gap:50});
assert.equal(blocked.length, 0);

console.log('wall-run fitting: 3 scenarios passed');
