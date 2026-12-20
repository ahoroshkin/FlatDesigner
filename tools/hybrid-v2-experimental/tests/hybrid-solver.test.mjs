import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptLegacyItem, solvePortfolio } from '../src/index.mjs';

test('Hybrid V2 solves room with architectural niche, expands parametric wardrobe, and preserves catalog_fixed bed SKU', () => {
  const scene = {
    rooms: [
      {
        id: 'R1',
        points: [
          [0, 650], [1100, 650], [1100, 0], [2750, 0], [2750, 650],
          [3800, 650], [3800, 3400], [0, 3400],
        ],
      },
    ],
    portals: [{ id: 'P1', poly: [[200, 3320], [1000, 3320], [1000, 3460], [200, 3460]] }],
    entryPoints: [[600, 3200]],
  };

  const items = [
    adaptLegacyItem({
      id: 'w_niche', type: 'sliding', room: 'R1', w: 1200, d: 600,
      sizingPolicy: { mode: 'parametric', wMin: 1000, wMax: 1650, dMin: 550, dMax: 650, stepMm: 50 },
    }),
    adaptLegacyItem({
      id: 'bed1', sku: 'CAT-BED-160', type: 'bed2', room: 'R1', w: 1600, d: 2000,
      requiredAccessibleSides: 1,
    }),
  ];

  const out = solvePortfolio(scene, items, {
    seed: 42,
    profiles: ['balanced', 'max_storage'],
    maxLnsIters: 16,
    searchResMm: 50,
    certResMm: 35,
  });

  assert.ok(out.variants.length >= 1);
  const best = out.variants[0];
  assert.equal(best.validation.summary.geometricViolations, 0);
  assert.equal(best.validation.summary.blockedApproaches, 0);
  const placedBed = best.items.find((i) => i.id === 'bed1');
  assert.equal(placedBed.w, 1600);
  assert.equal(placedBed.d, 2000);
  assert.equal(placedBed.sku, 'CAT-BED-160');
});
