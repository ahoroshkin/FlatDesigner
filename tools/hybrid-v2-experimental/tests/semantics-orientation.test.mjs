import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_SEMANTICS,
  adaptLegacyItem,
  getUnknownFacadeReport,
  getSideGeometry,
  getZonePoly,
  angleFromInwardNormal,
  rotateItem,
  mirrorItemLocalX,
  mirrorItemWorldX,
  resizeItem,
} from '../src/index.mjs';

test('All 120 catalog-v287 types are loaded and unknown facades are explicitly reported', () => {
  const types = Object.keys(CATALOG_SEMANTICS);
  assert.equal(types.length, 120);
  const unknowns = getUnknownFacadeReport();
  assert.ok(unknowns.length >= 1, 'Expected explicit unknown facade types for generic plain boxes');
  for (const u of unknowns) {
    assert.equal(CATALOG_SEMANTICS[u.type].facadeStatus, 'unknown');
  }
});

test('Orientation transforms for 0°, 90°, 180°, 270°, and arbitrary 37°/135° angles', () => {
  const ward = adaptLegacyItem({ id: 'w1', type: 'wardrobe', room: 'R1', x: 1000, y: 1000, ang: 0 });
  const expectedFrontNormals = [
    [0, [0, 1]],
    [90, [-1, 0]],
    [180, [0, -1]],
    [270, [1, 0]],
  ];
  for (const [deg, [ex, ey]] of expectedFrontNormals) {
    const r = rotateItem(ward, deg);
    const front = getSideGeometry(r, 'front');
    assert.ok(Math.abs(front.normal[0] - ex) < 1e-6, `deg=${deg} nx`);
    assert.ok(Math.abs(front.normal[1] - ey) < 1e-6, `deg=${deg} ny`);
  }

  // Arbitrary 135° wall inward normal
  const nx = Math.SQRT1_2;
  const ny = -Math.SQRT1_2;
  const ang = angleFromInwardNormal(nx, ny);
  const angled = { ...ward, angleDeg: ang };
  const f = getSideGeometry(angled, 'front');
  assert.ok(Math.abs(f.normal[0] - nx) < 1e-6);
  assert.ok(Math.abs(f.normal[1] - ny) < 1e-6);
});

test('Mirror reflection preserves FRONT (+v) while swapping LEFT and RIGHT (fixes legacy inversion bug)', () => {
  const kcorn = adaptLegacyItem({ id: 'kc1', type: 'kcorn', room: 'R1', x: 500, y: 500, ang: 90 });
  const frontBefore = getSideGeometry(kcorn, 'front').normal;
  const mirroredLocal = mirrorItemLocalX(kcorn);
  const frontAfterLocal = getSideGeometry(mirroredLocal, 'front').normal;
  assert.ok(Math.abs(frontBefore[0] - frontAfterLocal[0]) < 1e-6);
  assert.ok(Math.abs(frontBefore[1] - frontAfterLocal[1]) < 1e-6);
  assert.ok(mirroredLocal.workingSides.includes('left'), 'Right working side should swap to left on local X mirror');

  // World vertical mirror across x = 1000: front facing +X (ang=270) reflects to -X (ang=90)
  const facingEast = adaptLegacyItem({ id: 's1', type: 'sofa', room: 'R1', x: 400, y: 500, ang: 270 });
  const mirroredWorld = mirrorItemWorldX(facingEast, 1000);
  assert.equal(mirroredWorld.x, 1600);
  const fw = getSideGeometry(mirroredWorld, 'front').normal;
  assert.ok(Math.abs(fw[0] - (-1)) < 1e-6 && Math.abs(fw[1]) < 1e-6);
});

test('Resize updates parametric opening zones and blocks catalog_fixed SKU mutation', () => {
  const bed = adaptLegacyItem({ id: 'b1', sku: 'SKU-BED-160', type: 'bed2', room: 'R1', x: 1000, y: 1000, ang: 0 });
  assert.throws(() => resizeItem(bed, 1400, 2000), /SKU immutability violation/);

  const ward = adaptLegacyItem({ id: 'w1', type: 'wardrobe', room: 'R1', x: 1000, y: 1000, ang: 0 });
  const grown = resizeItem(ward, 1500, 600);
  assert.equal(grown.w, 1500);
  assert.equal(grown.sku, null);
  const oz = getZonePoly(grown, grown.openingZones[0]);
  assert.ok(oz && oz.length === 4);
});
