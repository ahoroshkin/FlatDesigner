import assert from 'node:assert/strict';
import {normalizePlannerRequest} from '../../../src/solver-local/contracts.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';
const snapshot = {items:[{id:'fixed-fridge',roomId:'kitchen',x:700,y:300,w:600,d:600,h:2100}],
  openings:[{id:'door',roomId:'kitchen',x:1600,y:450,w:800,d:100}]};
const catalog = [{id:'kitchen-module-600',roomId:'kitchen',semanticType:'base-cabinet',x:0,y:0,w:600,d:600,h:900}];
const request = normalizePlannerRequest({projectId:'empty-galerny',scenario:'rental',projectSnapshot:snapshot,
  requirements:[{id:'base-row',roomId:'kitchen',semanticType:'base-cabinet',sizePolicy:'resizable'}]});
const result = await solveLocal(request,{catalog});
assert.equal(result.provenance.source,'local');
assert.equal(result.provenance.apiKeyUsed,false);
assert.equal(result.status,'ready');
assert.equal(result.variants.length,1);
assert.equal(result.variants[0].validation.valid,true);
const blocked = await solveLocal({projectSnapshot:snapshot,requirements:[{roomId:'kitchen',semanticType:'base-cabinet'}]},
  {catalog:[{...catalog[0],x:700,y:300}]});
assert.equal(blocked.status,'infeasible');
assert.ok(blocked.unresolved.some(x => x.code === 'physical_collision'));
console.log('local planner contract: 2 scenarios passed');
