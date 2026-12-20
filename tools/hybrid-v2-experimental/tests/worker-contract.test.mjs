import test from 'node:test';
import assert from 'node:assert/strict';
test('Worker message path returns tagged validation and errors without a network',async()=>{
  const results=[];
  globalThis.self={postMessage:r=>results.push(r)};
  try {
    await import('../src/solver/solver.worker.js');
    self.onmessage({data:{type:'VALIDATE_ONLY',requestId:'local',
      scene:{rooms:[{id:'r',points:[[0,0],[1000,0],[1000,1000],[0,1000]]}],entryPoints:[]},
      items:[]}});
    self.onmessage({data:{type:'unsupported',requestId:'invalid'}});
    assert.equal(results[0].requestId,'local');
    assert.equal(results[0].type,'VALIDATION_RESULT');
    assert.equal(results[1].type,'ERROR');
  } finally {delete globalThis.self;}
});
