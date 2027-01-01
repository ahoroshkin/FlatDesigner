import assert from 'node:assert/strict';
import {getRoomRules, scoreRuleChecks} from '../../../src/solver-local/room-rules.mjs';
import {solveLocal} from '../../../src/solver-local/solver.mjs';

const kitchen = getRoomRules('kitchen', 'two-students');
assert.equal(kitchen.hard.find(rule => rule.id === 'work-aisle-single').value, 1000);
assert.equal(kitchen.scenario.maxFurnitureDensity, 0.68);
const bedroom = getRoomRules('bedroom', 'rental');
assert.ok(bedroom.soft.some(rule => rule.id === 'bed-access-side'));
assert.equal(scoreRuleChecks({hardViolations:[],softViolations:[{priority:7}],roomArea:12000000,furnitureArea:6000000}).valid, true);
assert.equal(scoreRuleChecks({hardViolations:[{id:'door'}]}).valid, false);
console.log('room rules: 2 scenarios passed');

const blocked = await solveLocal({projectSnapshot:{items:[], openings:[]}, requirements:[]},
  {evaluateRules: async () => ({valid:false, hardViolations:[{id:'work-aisle-single'}]})});
assert.equal(blocked.status, 'infeasible');
assert.equal(blocked.unresolved[0].code, 'room_rule_violation');
