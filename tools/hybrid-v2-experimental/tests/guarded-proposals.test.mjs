import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyGuardedProposals} from '../src/solver/guarded-proposals.mjs';
test('Candidates keep mandatory items, dimensions, locks and existing access',()=>{
  const base=[{id:'one',room:'r',x:0,y:0,ang:0,w:600},{id:'two',room:'r',x:0,y:0,ang:0,w:400,locked:true}];
  const guesses=[{id:'one',room:'r',x:100,y:0,ang:90,w:1},{id:'two',room:'r',x:900,y:0,ang:0}];
  const check=items=>({missing:[],changedProtected:[],issues:[],blocked:items[0].x===0?1:0,rooms:[],access:[]});
  const result=applyGuardedProposals(base,guesses,check);
  assert.deepEqual(result.items.map(i=>[i.id,i.x,i.w]),[['one',100,600],['two',0,400]]);
  const regression=items=>({...check(items),rooms:[{room:'r',status:items[0].x===0?'passed':'blocked'}]});
  assert.deepEqual(applyGuardedProposals(base,guesses,regression).items,base);
});

import {computeLexParetoScore,compareLexPareto} from '../src/solver/objective.mjs';
test('Optimization cannot trade away required inventory for an easier access score at equal physical validity',()=>{
  const validation=(blocked)=>({summary:{geometricViolations:0,totalRooms:1,accessibleRooms:1,blockedApproaches:blocked,
    p10PassageMm:600,storageVolumeM3:0},categories:{permanentPhysicalObstacles:[],engineeringConstraints:[],ergonomicConstraints:[]}});
  const complete=computeLexParetoScore(validation(1),2,[{},{}]);
  const incomplete=computeLexParetoScore(validation(0),2,[{}]);
  assert(compareLexPareto(complete,incomplete)<0);
});
