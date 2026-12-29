/**
 * Configuration Space (C-Space) Candidate Generator.
 *
 * Generates wall-aligned poses along ALL room walls (0°, 90°, 180°, 270°, 45°/135°/arbitrary angles),
 * architectural niches (with bidirectional parametric/modular sizing), and freestanding interior poses.
 * Guarantees FRONT (+v) always faces INTO the room away from the wall!
 */
import { extractRoomWalls, pointInPolygon, getBBox } from '../geometry/geometry-25d.mjs';

export function buildSizeOptions(item) {
  const mode = item.sizingPolicy?.mode ?? 'catalog_fixed';
  const base = [{ w: item.w, d: item.d }];
  if (mode === 'catalog_fixed') return base;

  const wMin = item.sizingPolicy.wMin ?? item.w;
  const wMax = item.sizingPolicy.wMax ?? item.w;
  const dMin = item.sizingPolicy.dMin ?? item.d;
  const step = item.sizingPolicy.stepMm ?? 50;
  const opts = [];
  const seen = new Set();
  const add = (w, d) => {
    const rw = Math.round(w / 10) * 10;
    const rd = Math.round(d / 10) * 10;
    if (rw < wMin || rw > wMax || rd < dMin) return;
    const k = `${rw}x${rd}`;
    if (!seen.has(k)) {
      seen.add(k);
      opts.push({ w: rw, d: rd });
    }
  };

  if (mode === 'parametric') {
    for (const wf of [wMax, (item.w + wMax) * 0.5, item.w, (item.w + wMin) * 0.5, wMin]) {
      add(wf, item.d);
      if (dMin < item.d) add(wf, dMin);
    }
  } else if (mode === 'modular') {
    for (let w = wMax; w >= wMin - 1e-6; w -= step) {
      add(w, item.d);
    }
  }
  return opts.length > 0 ? opts : base;
}

export function generateCandidatesForRoot(room, item, rng, envelope = {}) {
  const walls = extractRoomWalls(room.points);
  const sizeOpts = buildSizeOptions(item);
  const mode = item.sizingPolicy?.mode ?? 'catalog_fixed';
  const canFloat = Boolean(item.wallPlacement?.canFloat);
  const backGap = Math.max(20, item.ventilationClearancesMm?.back ?? 20);
  const candidates = [];

  for (const wall of walls) {
    const { p1, p2, lengthMm, tangent, normal, angleDeg } = wall;

    // Auto-fit parametric furniture cleanly into architectural niches (wall length within [wMin, wMax])
    if (mode === 'parametric') {
      const nicheFitW = Math.floor((lengthMm - 40) / 20) * 20;
      if (nicheFitW >= (item.sizingPolicy.wMin ?? Infinity) && nicheFitW <= (item.sizingPolicy.wMax ?? 0)) {
        const cx = 0.5 * (p1[0] + p2[0]) + normal[0] * (item.d * 0.5 + backGap);
        const cy = 0.5 * (p1[1] + p2[1]) + normal[1] * (item.d * 0.5 + backGap);
        candidates.push({ x: cx, y: cy, angleDeg, w: nicheFitW, d: item.d, wallBonus: 0 });
      }
    }

    for (const { w, d } of sizeOpts) {
      const wallSpan = Math.max(w, envelope.wallSpanMm ?? 0);
      if (wallSpan > lengthMm + 10) continue;
      const endMargin = wallSpan * 0.5 + 20;
      const span = Math.max(0, lengthMm - 2 * endMargin);
      const fracs = span < 300 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
      const offsetN = canFloat && (item.type === 'dtable' || item.type === 'dtableR')
        ? d * 0.5 + 550
        : d * 0.5 + backGap + (envelope.rearExtensionMm ?? 0);
      for (const f of fracs) {
        const distAlong = endMargin + f * span;
        const x = p1[0] + tangent[0] * distAlong + normal[0] * offsetN;
        const y = p1[1] + tangent[1] * distAlong + normal[1] * offsetN;
        candidates.push({ x, y, angleDeg, w, d, wallBonus: 0 });
      }
    }
  }

  // Interior floating candidates for dining tables, islands, sofas, armchairs, desks
  if (canFloat) {
    const bb = getBBox(room.points);
    const uniqueAngles = [...new Set(walls.map((w) => Math.round(w.angleDeg)))].slice(0, 4);
    for (const angleDeg of uniqueAngles) {
      for (const fx of [0.3, 0.5, 0.7]) {
        for (const fy of [0.3, 0.5, 0.7]) {
          const x = bb.minX + fx * (bb.maxX - bb.minX);
          const y = bb.minY + fy * (bb.maxY - bb.minY);
          if (pointInPolygon(x, y, room.points)) {
            candidates.push({ x, y, angleDeg, w: item.w, d: item.d, wallBonus: 1 });
          }
        }
      }
    }
  }

  // Deterministic Fisher-Yates shuffle using seeded RNG
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }
  return candidates;
}
