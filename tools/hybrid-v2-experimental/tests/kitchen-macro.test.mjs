import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptLegacyItem,buildMacroUnits,instantiateMacro} from '../src/index.mjs';
test('Measured sink, dishwasher and hob positions stay separate after translating and turning their macro',()=>{
  const units=['sink','dish','hob'].map((type,n)=>adaptLegacyItem({
    id:type,type,groupId:'run',room:'R',w:600,d:600,x:1000+600*n,y:1200,ang:0
  }));
  const {rootIds,children,byId}=buildMacroUnits(units);
  const items=instantiateMacro(rootIds[0],{x:1600,y:1000,angleDeg:90},children,byId);
  assert.deepEqual(items.map(i=>Math.round(i.y)),[1000,1600,2200]);
});
