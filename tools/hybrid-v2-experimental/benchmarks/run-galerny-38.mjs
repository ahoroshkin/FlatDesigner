#!/usr/bin/env node
/**
 * Dedicated optimization scenario for the real 38-item "Galerny" apartment.
 * Preserves ALL 38 item IDs and mandatory functions, compares:
 *   (A) Legacy workside-refined-plan.json evaluated under strict Validator V2
 *   (B) Hybrid V2 optimized portfolio (balanced, max_circulation, max_storage)
 *
 * Usage:
 *   node benchmarks/run-galerny-38.mjs [output.json]
 */
import fs from 'node:fs';
import { validateLayoutV2, solvePortfolio } from '../src/index.mjs';
import { buildGalernySceneWithPortals } from './scenarios-10.mjs';
import galernyPlan from '../tests/fixtures/galerny-workside-plan.json' with { type: 'json' };
import { adaptLegacyItem } from '../src/semantics/catalog-adapter.mjs';

const scene = buildGalernySceneWithPortals();
const legacyItems = galernyPlan.items.map(adaptLegacyItem);
const requiredIds = new Set(legacyItems.map((i) => i.id));

console.log(`Loaded Galerny real project: ${scene.rooms.length} rooms, ${scene.portals.length} portals, ${legacyItems.length} items.`);

// 1. Evaluate legacy workside-refined-plan.json with Validator V2
const legacyEval = validateLayoutV2(scene, legacyItems, { resMm: 35 });

// 2. Run Hybrid V2 optimization preserving all 38 items
const portfolio = solvePortfolio(scene, legacyItems, {
  seed: 42,
  profiles: ['balanced', 'max_circulation', 'max_storage'],
  maxLnsIters: 36,
  searchResMm: 45,
  certResMm: 30,
  minDiversityShiftMm: 300,
});

const report = {
  project: 'Galerny (Real 38-item apartment)',
  mandatoryItemCount: legacyItems.length,
  legacyPlanEvaluatedByV2: legacyEval.summary,
  hybridV2Variants: portfolio.variants.map((v) => {
    const placedIds = new Set(v.items.map((i) => i.id));
    const missingIds = [...requiredIds].filter((id) => !placedIds.has(id));
    return {
      variantId: v.variantId,
      profile: v.profile,
      seed: v.seed,
      runtimeMs: v.runtimeMs,
      placedCount: v.items.length,
      all38Preserved: missingIds.length === 0,
      missingIds,
      validationSummary: v.validation.summary,
    };
  }),
};

console.log(JSON.stringify(report, null, 2));
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], JSON.stringify({ report, portfolio }, null, 2) + '\n', 'utf8');
  console.log(`Saved full Galerny V2 report to ${process.argv[2]}`);
}
