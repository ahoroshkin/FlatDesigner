import test from 'node:test';
import assert from 'node:assert/strict';
import galernyScene from './fixtures/galerny-scene.json' with { type: 'json' };
import galernyPlan from './fixtures/galerny-workside-plan.json' with { type: 'json' };
import { adaptLegacyItem, validateLayoutV2, getSideGeometry } from '../src/index.mjs';
import { pointInPolygon, pointToRingDist } from '../src/geometry/geometry-25d.mjs';

test('Galerny real 38-item plan audit confirms wall-facing inversions and Validator V2 separation', () => {
  const semanticItems = galernyPlan.items.map(adaptLegacyItem);
  assert.equal(semanticItems.length, 38);

  // Verify wall-facing inversions directly via semantic front normal (+v)
  const roomsById = new Map(galernyScene.rooms.map((r) => [r.id, r]));
  let frontHitsWallCount = 0;
  for (const it of semanticItems) {
    if (it.requiredAccessibleSides === 0) continue;
    const room = roomsById.get(it.roomId);
    const fg = getSideGeometry(it, 'front');
    const probeX = fg.midpoint[0] + fg.normal[0] * 300;
    const probeY = fg.midpoint[1] + fg.normal[1] * 300;
    const inRoom = pointInPolygon(probeX, probeY, room.points);
    const dist = pointToRingDist(probeX, probeY, room.points);
    if (!inRoom || dist < 250) frontHitsWallCount++;
  }
  assert.ok(frontHitsWallCount >= 14, `Expected >=14 wall-facing inversions in legacy Galerny plan, got ${frontHitsWallCount}`);

  // Run Validator V2 on adapted Galerny scene (entry in R2)
  const scene = {
    rooms: galernyScene.rooms.map((r) => ({ id: r.id, points: r.points })),
    portals: [],
    entryPoints: [[2400, 1200]],
  };
  const report = validateLayoutV2(scene, semanticItems, { resMm: 45 });
  assert.equal(report.summary.totalItems, 38);
  assert.ok(report.categories.permanentPhysicalObstacles.length > 0);
  assert.ok(Array.isArray(report.categories.constructivelyAllowed));
  assert.ok(Array.isArray(report.categories.temporaryObstacles));
});
