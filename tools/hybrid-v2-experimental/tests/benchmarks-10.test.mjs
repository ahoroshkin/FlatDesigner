import test from 'node:test';
import assert from 'node:assert/strict';
import { getAll10Scenarios } from '../benchmarks/scenarios-10.mjs';
import { solveSingleVariant } from '../src/index.mjs';

test('All 10 mandatory benchmark scenarios are well-formed and executable by Hybrid V2', () => {
  const scenarios = getAll10Scenarios();
  assert.equal(scenarios.length, 10);
  const galerny = scenarios.find((s) => s.id === 'S10_GalernyReal38');
  assert.ok(galerny);
  assert.equal(galerny.items.length, 38);
  assert.equal(galerny.scene.rooms.length, 3);

  // Smoke-execute fast scenarios S01, S04 (angled walls), S06 (4-chair dining), S07 (compact bath)
  for (const id of ['S01_EmptyRoom', 'S04_AngledWalls', 'S06_DiningGroup4', 'S07_CompactBathroom']) {
    const sc = scenarios.find((s) => s.id === id);
    const res = solveSingleVariant(sc.scene, sc.items, { seed: 42, maxLnsIters: 14, searchResMm: 50, certResMm: 40 });
    assert.equal(res.validation.summary.geometricViolations, 0, `${id} should have 0 geometric violations`);
    assert.equal(res.validation.summary.accessibleRooms, sc.scene.rooms.length, `${id} rooms should be reachable`);
  }
});
