#!/usr/bin/env node
/**
 * Reproducible comparative benchmark script:
 * Compares Legacy Greedy Orthogonal Solver vs Hybrid V2 Solver across all 10 mandatory scenarios
 * using identical inputs, fixed random seeds [42, 101, 202], and independent Validator V2.
 *
 * Usage:
 *   node benchmarks/compare-legacy-vs-v2.mjs [results.json]
 */
import fs from 'node:fs';
import {
  getFootprintPoly,
  evaluateConstructiveOverlap,
  satIntersect,
  polyInsideRoom,
  getBBox,
  validateLayoutV2,
  solveSingleVariant,
} from '../src/index.mjs';
import { getAll10Scenarios } from './scenarios-10.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Reference Legacy Greedy Orthogonal Solver (fixed angles 0/90/180/270, no macro-assemblies, no LNS, no resize)
 * used as an apples-to-apples baseline on identical 10 scenarios.
 */
function solveLegacyGreedyOrthogonal(scene, items, seed = 42) {
  const rng = mulberry32(seed);
  const roomsById = new Map(scene.rooms.map((r) => [r.id, r]));
  const placed = [];
  const placedPolys = [];
  const ordered = [...items].sort((a, b) => b.w * b.d - a.w * a.d);

  for (const it of ordered) {
    const room = roomsById.get(it.roomId);
    if (!room) continue;
    const bb = getBBox(room.points);
    let chosen = null;
    for (let attempt = 0; attempt < 220; attempt++) {
      const x = bb.minX + rng() * (bb.maxX - bb.minX);
      const y = bb.minY + rng() * (bb.maxY - bb.minY);
      const angleDeg = [0, 90, 180, 270][Math.floor(rng() * 4)];
      const cand = { ...it, x, y, angleDeg };
      const poly = getFootprintPoly(cand);
      if (!polyInsideRoom(poly, room.points, 5.0)) continue;
      let bad = false;
      for (const p of scene.portals || []) {
        if (p.poly && cand.zMin < 1900 && cand.type !== 'rug' && satIntersect(poly, p.poly, 3.0)) {
          bad = true; break;
        }
      }
      if (bad) continue;
      for (let j = 0; j < placed.length; j++) {
        if (satIntersect(poly, placedPolys[j], 3.0) && !evaluateConstructiveOverlap(cand, placed[j]).allowed) {
          bad = true; break;
        }
      }
      if (!bad) { chosen = { cand, poly }; break; }
    }
    if (chosen) {
      placed.push(chosen.cand);
      placedPolys.push(chosen.poly);
    }
  }
  return placed;
}

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function stddev(arr) {
  if (arr.length <= 1) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

const SEEDS = [42, 101, 202];
const scenarios = getAll10Scenarios();
const summaryRows = [];

for (const sc of scenarios) {
  for (const algo of ['LegacyGreedyOrthogonal', 'HybridV2']) {
    const runs = [];
    for (const seed of SEEDS) {
      const memBefore = process.memoryUsage().heapUsed;
      const t0 = performance.now();
      let placed, val;
      if (algo === 'LegacyGreedyOrthogonal') {
        placed = solveLegacyGreedyOrthogonal(sc.scene, sc.items, seed);
        val = validateLayoutV2(sc.scene, placed, { resMm: 35 });
      } else {
        const res = solveSingleVariant(sc.scene, sc.items, {
          seed, profile: 'balanced', maxLnsIters: sc.items.length > 20 ? 30 : 20, searchResMm: 45, certResMm: 35,
        });
        placed = res.items;
        val = res.validation;
      }
      const dtMs = performance.now() - t0;
      const memDeltaMb = Math.max(0, (process.memoryUsage().heapUsed - memBefore) / (1024 * 1024));
      runs.push({
        seed,
        placed: placed.length,
        total: sc.items.length,
        geomViol: val.summary.geometricViolations,
        blocked: val.summary.blockedApproaches,
        accRooms: val.summary.accessibleRooms,
        totRooms: val.summary.totalRooms,
        p10PassageMm: val.summary.p10PassageMm,
        storageM3: val.summary.storageVolumeM3,
        runtimeMs: dtMs,
        memMb: memDeltaMb,
      });
    }
    summaryRows.push({
      scenario: sc.id,
      algorithm: algo,
      placedMean: Number(mean(runs.map((r) => r.placed)).toFixed(1)),
      totalItems: sc.items.length,
      geomViolMean: Number(mean(runs.map((r) => r.geomViol)).toFixed(2)),
      blockedMean: Number(mean(runs.map((r) => r.blocked)).toFixed(2)),
      blockedStd: Number(stddev(runs.map((r) => r.blocked)).toFixed(2)),
      roomsReachableMean: `${mean(runs.map((r) => r.accRooms)).toFixed(1)}/${sc.scene.rooms.length}`,
      p10PassageMmMean: Math.round(mean(runs.map((r) => r.p10PassageMm))),
      storageM3Mean: Number(mean(runs.map((r) => r.storageM3)).toFixed(2)),
      runtimeMsMean: Number(mean(runs.map((r) => r.runtimeMs)).toFixed(1)),
      heapDeltaMbMax: Number(Math.max(...runs.map((r) => r.memMb)).toFixed(2)),
    });
  }
}

console.table(summaryRows);
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], JSON.stringify({ seeds: SEEDS, results: summaryRows }, null, 2) + '\n', 'utf8');
  console.log(`Saved benchmark results to ${process.argv[2]}`);
}
