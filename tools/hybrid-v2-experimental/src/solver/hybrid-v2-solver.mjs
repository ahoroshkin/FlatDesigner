/**
 * FlatDesigner Hybrid V2 Mathematical Solver (Pure ES Module).
 *
 * Combines:
 *   1. Universal Semantic Macro-Assemblies (no hardcoded apartment IDs)
 *   2. C-Space Wall-Normal & Niche Candidate Generation (0/90/180/270/arbitrary angles)
 *   3. Bidirectional Parametric/Modular Sizing with strict catalog_fixed SKU guard
 *   4. MRV Multi-Start Constructive Initialization
 *   5. Cluster Destroy-and-Repair LNS (Worst + Shaw Removal) with fast 40mm EDT
 *   6. Independent Strict 25mm EDT Validator V2 Certification & Diverse Pareto Portfolio
 */
import { getFootprintPoly } from '../semantics/coordinate-frame.mjs';
import { evaluateConstructiveOverlap } from '../semantics/constructive-rules.mjs';
import { satIntersect, polyInsideRoom } from '../geometry/geometry-25d.mjs';
import { FloorGrid25D } from '../geometry/edt-fast.mjs';
import { validateLayoutV2 } from '../validator/validator-v2.mjs';
import { buildMacroUnits, instantiateMacro } from './macro-assemblies.mjs';
import { generateCandidatesForRoot } from './cspace-candidates.mjs';
import { computeLexParetoScore, compareLexPareto } from './objective.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function itemsQuickCompatible(instA, polysA, exItems, exPolys) {
  for (let i = 0; i < instA.length; i++) {
    for (let j = 0; j < exItems.length; j++) {
      if (!satIntersect(polysA[i], exPolys[j], 3.0)) continue;
      if (!evaluateConstructiveOverlap(instA[i], exItems[j]).allowed) return false;
    }
  }
  return true;
}

export function solveSingleVariant(scene, semanticItems, options = {}) {
  const seed = options.seed ?? 42;
  const profile = options.profile ?? 'balanced';
  const maxLnsIters = options.maxLnsIters ?? 24;
  const searchResMm = options.searchResMm ?? 45;
  const certResMm = options.certResMm ?? 30;
  const rng = mulberry32(seed);

  if (semanticItems.length === 0) {
    const val = validateLayoutV2(scene, [], { resMm: certResMm });
    return { items: [], validation: val };
  }

  const roomsById = new Map(scene.rooms.map((r) => [r.id, r]));
  const searchGrid = new FloorGrid25D(scene.rooms, scene.portals || [], scene.entryPoints || [], searchResMm);
  const searchScene = { ...scene, _cachedGrid: searchGrid };

  const { rootIds, children, byId } = buildMacroUnits(semanticItems);

  // Pre-filter C-Space candidates per macro root (inside room & clear of portals)
  const validPools = new Map();
  for (const rid of rootIds) {
    const rootItem = byId.get(rid);
    const room = roomsById.get(rootItem.roomId);
    if (!room) {
      validPools.set(rid, []);
      continue;
    }
    // WC depth describes the bowl, not the complete bowl + cistern frame.
    // Use the actual assembled footprint in local coordinates for its wall offset.
    let envelope;
    if (['wc','bidet'].includes(rootItem.type) &&
        (children.get(rid)||[]).some(id=>byId.get(id).type==='inst')) {
      const local = instantiateMacro(rid, {x:0,y:0,angleDeg:0}, children, byId)
        .flatMap(getFootprintPoly);
      envelope = {
        rearExtensionMm: Math.max(0, -Math.min(...local.map(p=>p[1]))-rootItem.d/2),
        wallSpanMm: 2*Math.max(...local.map(p=>Math.abs(p[0]))),
      };
    }
    const rawCands = generateCandidatesForRoot(room, rootItem, rng, envelope);
    const pool = [];
    for (const c of rawCands) {
      const inst = instantiateMacro(rid, c, children, byId);
      const polys = inst.map((it) => getFootprintPoly(it));
      let ok = true;
      for (let k = 0; k < inst.length; k++) {
        if (!polyInsideRoom(polys[k], room.points, 5.0)) {
          ok = false;
          break;
        }
        for (const p of scene.portals || []) {
          if (p.poly && inst[k].zMin < 1900 && inst[k].type !== 'rug' && satIntersect(polys[k], p.poly, 3.0)) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
      }
      if (ok) {
        for(let i=0;i<inst.length&&ok;i++) for(let j=i+1;j<inst.length;j++) {
          if(satIntersect(polys[i],polys[j],3.0)&&!evaluateConstructiveOverlap(inst[i],inst[j]).allowed) {
            ok=false;
            break;
          }
        }
      }
      if (ok) pool.push({ c, inst, polys });
    }
    validPools.set(rid, pool);
  }

  // MRV ordering: smallest valid candidate pool first, tie-break by larger footprint
  const baseOrder = [...rootIds].sort((a, b) => {
    const pa = validPools.get(a).length;
    const pb = validPools.get(b).length;
    if (pa !== pb) return pa - pb;
    const ia = byId.get(a);
    const ib = byId.get(b);
    return ib.w * ib.d - ia.w * ia.d;
  });

  const evalAssign = (assignMap) => {
    const flat = [];
    for (const lst of assignMap.values()) flat.push(...lst);
    const val = validateLayoutV2(searchScene, flat, { resMm: searchResMm });
    const score = computeLexParetoScore(val, semanticItems.length, flat, profile);
    return { flat, val, score };
  };

  // Multi-start MRV constructive initialization
  let bestAssign = new Map();
  let bestPolys = new Map();
  let bestEval = null;

  for (let restart = 0; restart < 3; restart++) {
    const assign = new Map();
    const polysMap = new Map();
    const order = [...baseOrder];
    if (restart > 0) {
      for (let i = 0; i < order.length - 1; i++) {
        if (rng() < 0.35) [order[i], order[i + 1]] = [order[i + 1], order[i]];
      }
    }
    for (const rid of order) {
      const pool = validPools.get(rid);
      if (!pool || pool.length === 0) continue;
      const exItems = [];
      const exPolys = [];
      for (const lst of assign.values()) exItems.push(...lst);
      for (const lst of polysMap.values()) exPolys.push(...lst);

      const limit = Math.min(pool.length, 48);
      let chosen = null;
      let bestHeuristic = Infinity;
      for (let k = 0; k < limit; k++) {
        const idx = pool.length <= limit ? k : Math.floor(rng() * pool.length);
        const entry = pool[idx];
        if (!itemsQuickCompatible(entry.inst, entry.polys, exItems, exPolys)) continue;
        const stor = entry.inst.reduce((s, it) => s + (it.isStorage ? (it.w * it.d * it.h) / 1e9 : 0), 0);
        const hVal = entry.c.wallBonus * 10 - (profile === 'max_storage' ? stor * 50 : stor * 10) + rng();
        if (hVal < bestHeuristic) {
          bestHeuristic = hVal;
          chosen = entry;
        }
      }
      if (chosen) {
        assign.set(rid, chosen.inst);
        polysMap.set(rid, chosen.polys);
      }
    }
    const ev = evalAssign(assign);
    if (!bestEval || compareLexPareto(ev.score, bestEval.score) < 0) {
      bestEval = ev;
      bestAssign = new Map(assign);
      bestPolys = new Map(polysMap);
    }
  }

  // Cluster Destroy-and-Repair LNS (Worst Removal + Shaw Spatial Neighbor)
  let curAssign = new Map(bestAssign);
  let curPolys = new Map(bestPolys);
  let curEval = bestEval;

  for (let iter = 0; iter < maxLnsIters; iter++) {
    const blockedIds = new Set(
      curEval.val.itemAccessResults.filter((r) => r.status === 'blocked').map((r) => r.id)
    );
    let badRoots = rootIds.filter((rid) => {
      if (!curAssign.has(rid)) return true;
      return curAssign.get(rid).some((it) => blockedIds.has(it.id));
    });
    if (badRoots.length === 0) {
      if (curEval.score.hardTuple.every((v) => v === 0) && iter > maxLnsIters * 0.5) break;
      badRoots = [rootIds[Math.floor(rng() * rootIds.length)]];
    }

    const target = badRoots[Math.floor(rng() * badRoots.length)];
    const destroy = [target];
    const targetRoom = byId.get(target).roomId;
    const sameRoomRoots = [...curAssign.keys()].filter(
      (r) => r !== target && byId.get(r).roomId === targetRoom
    );
    if (sameRoomRoots.length > 0 && rng() < 0.65) {
      destroy.push(sameRoomRoots[Math.floor(rng() * sameRoomRoots.length)]);
    }

    const candAssign = new Map(curAssign);
    const candPolys = new Map(curPolys);
    for (const rid of destroy) {
      candAssign.delete(rid);
      candPolys.delete(rid);
    }

    for (const rid of destroy) {
      const pool = validPools.get(rid);
      if (!pool || pool.length === 0) continue;
      const exItems = [];
      const exPolys = [];
      for (const lst of candAssign.values()) exItems.push(...lst);
      for (const lst of candPolys.values()) exPolys.push(...lst);

      const compat = [];
      const tries = Math.min(pool.length, 40);
      for (let k = 0; k < tries; k++) {
        const idx = pool.length <= tries ? k : Math.floor(rng() * pool.length);
        const entry = pool[idx];
        if (itemsQuickCompatible(entry.inst, entry.polys, exItems, exPolys)) {
          compat.push(entry);
          if (compat.length >= 4) break;
        }
      }

      let bestSub = null;
      let bestSubEval = null;
      for (const entry of compat) {
        candAssign.set(rid, entry.inst);
        candPolys.set(rid, entry.polys);
        const evTry = evalAssign(candAssign);
        if (!bestSubEval || compareLexPareto(evTry.score, bestSubEval.score) < 0) {
          bestSubEval = evTry;
          bestSub = entry;
        }
      }
      if (bestSub) {
        candAssign.set(rid, bestSub.inst);
        candPolys.set(rid, bestSub.polys);
      } else {
        candAssign.delete(rid);
        candPolys.delete(rid);
      }
    }

    const newEval = evalAssign(candAssign);
    const cmp = compareLexPareto(newEval.score, curEval.score);
    if (cmp < 0) {
      curAssign = candAssign;
      curPolys = candPolys;
      curEval = newEval;
      if (compareLexPareto(curEval.score, bestEval.score) < 0) {
        bestAssign = new Map(curAssign);
        bestEval = curEval;
      }
    } else if (
      newEval.score.hardTuple.every((v, i) => v === curEval.score.hardTuple[i]) &&
      rng() < 0.1
    ) {
      curAssign = candAssign;
      curPolys = candPolys;
      curEval = newEval;
    }
  }

  const finalItems = [];
  for (const lst of bestAssign.values()) finalItems.push(...lst);

  // Strict SKU immutability post-check
  for (const it of finalItems) {
    const orig = byId.get(it.id);
    if ((orig.sizingPolicy?.mode ?? 'catalog_fixed') === 'catalog_fixed') {
      if (Math.abs(it.w - orig.w) > 1e-6 || Math.abs(it.d - orig.d) > 1e-6 || Math.abs(it.h - orig.h) > 1e-6) {
        throw new Error(`SKU immutability violated for ${it.id}`);
      }
    }
  }

  // Independent high-resolution certification
  const certValidation = validateLayoutV2(scene, finalItems, { resMm: certResMm });
  return { items: finalItems, validation: certValidation };
}

/**
 * Generate a diverse Pareto portfolio of variants (min centroid shift >= minDiversityShiftMm).
 */
export function solvePortfolio(scene, semanticItems, options = {}) {
  const baseSeed = options.seed ?? 42;
  const profiles = options.profiles ?? ['balanced', 'max_circulation', 'max_storage'];
  const minDiversityShiftMm = options.minDiversityShiftMm ?? 350;
  const variants = [];

  for (let idx = 0; idx < profiles.length; idx++) {
    const profile = profiles[idx];
    const seed = baseSeed + idx * 59;
    const t0 = performance.now();
    const res = solveSingleVariant(scene, semanticItems, { ...options, seed, profile });
    const runtimeMs = Number((performance.now() - t0).toFixed(1));

    const curMap = new Map(res.items.map((it) => [it.id, [it.x, it.y]]));
    let isDuplicate = false;
    for (const prev of variants) {
      const prevMap = new Map(prev.items.map((it) => [it.id, [it.x, it.y]]));
      let sumShift = 0;
      let count = 0;
      for (const [id, [x, y]] of curMap.entries()) {
        if (prevMap.has(id)) {
          const [px, py] = prevMap.get(id);
          sumShift += Math.hypot(x - px, y - py);
          count++;
        }
      }
      if (count > 0 && sumShift / count < minDiversityShiftMm) {
        isDuplicate = true;
        break;
      }
    }

    if (!isDuplicate || variants.length === 0) {
      variants.push({
        variantId: `var_${idx + 1}_${profile}`,
        profile,
        seed,
        runtimeMs,
        items: res.items,
        validation: res.validation,
      });
    }
  }
  return { schemaVersion: '2.0.0', variants };
}
