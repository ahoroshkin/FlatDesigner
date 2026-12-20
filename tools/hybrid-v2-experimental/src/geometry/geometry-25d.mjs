/**
 * 2.5D Computational Geometry Core (units: millimeters).
 * Pure ES Module: zero external dependencies, deterministic, browser & Node.js compatible.
 */
import { angleFromInwardNormal } from '../semantics/coordinate-frame.mjs';

export function polygonSignedArea(ring) {
  let sum = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    sum += x1 * y2 - x2 * y1;
  }
  return sum * 0.5;
}

export function pointInPolygon(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function pointToRingDist(px, py, ring) {
  let best = Infinity;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % n];
    const d = pointToSegmentDist(px, py, ax, ay, bx, by);
    if (d < best) best = d;
  }
  return best;
}

export function segmentsProperlyIntersect(a1, a2, b1, b2, eps = 1e-5) {
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const d1 = cr(a1, a2, b1);
  const d2 = cr(a1, a2, b2);
  const d3 = cr(b1, b2, a1);
  const d4 = cr(b1, b2, a2);
  return (
    ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
    ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
  );
}

export function getBBox(poly) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x, y] = poly[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Exact Separating Axis Theorem (SAT) for convex polygons (OBBs) with fast AABB reject.
 * epsMm: penetration tolerance in millimeters (default 3 mm to prevent float jitter).
 */
export function satIntersect(p1, p2, epsMm = 3.0) {
  const b1 = getBBox(p1);
  const b2 = getBBox(p2);
  if (
    b1.maxX <= b2.minX + epsMm ||
    b2.maxX <= b1.minX + epsMm ||
    b1.maxY <= b2.minY + epsMm ||
    b2.maxY <= b1.minY + epsMm
  ) {
    return false;
  }
  for (const poly of [p1, p2]) {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      let ax = -(b[1] - a[1]);
      let ay = b[0] - a[0];
      const len = Math.hypot(ax, ay);
      if (len < 1e-9) continue;
      ax /= len;
      ay /= len;
      let min1 = Infinity, max1 = -Infinity;
      for (let k = 0; k < p1.length; k++) {
        const v = p1[k][0] * ax + p1[k][1] * ay;
        if (v < min1) min1 = v;
        if (v > max1) max1 = v;
      }
      let min2 = Infinity, max2 = -Infinity;
      for (let k = 0; k < p2.length; k++) {
        const v = p2[k][0] * ax + p2[k][1] * ay;
        if (v < min2) min2 = v;
        if (v > max2) max2 = v;
      }
      if (max1 <= min2 + epsMm || max2 <= min1 + epsMm) return false;
    }
  }
  return true;
}

/**
 * Strict containment check of convex OBB inside arbitrary concave room polygon.
 * Shrinks OBB inward by marginMm (default 5 mm) to allow exact flush wall contact without false rejections.
 */
export function polyInsideRoom(itemPoly, roomRing, marginMm = 5.0) {
  let cx = 0, cy = 0;
  for (const [x, y] of itemPoly) {
    cx += x;
    cy += y;
  }
  cx /= itemPoly.length;
  cy /= itemPoly.length;

  const shrunk = itemPoly.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const s = Math.max(0, len - marginMm) / len;
    return [cx + dx * s, cy + dy * s];
  });

  for (let i = 0; i < shrunk.length; i++) {
    const a = shrunk[i];
    const b = shrunk[(i + 1) % shrunk.length];
    if (!pointInPolygon(a[0], a[1], roomRing)) return false;
    const mx = 0.5 * (a[0] + b[0]);
    const my = 0.5 * (a[1] + b[1]);
    if (!pointInPolygon(mx, my, roomRing)) return false;
    for (let j = 0; j < roomRing.length; j++) {
      if (segmentsProperlyIntersect(a, b, roomRing[j], roomRing[(j + 1) % roomRing.length])) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Extract all wall segments of a room polygon with exact inward unit normals and wall-aligned angles.
 * Works identically for CW and CCW room polygons, L-shaped rooms, niches, and angled walls (45°/135°/arbitrary).
 */
export function extractRoomWalls(roomRing) {
  const ccw = polygonSignedArea(roomRing) > 0;
  const walls = [];
  const n = roomRing.length;
  for (let i = 0; i < n; i++) {
    const p1 = roomRing[i];
    const p2 = roomRing[(i + 1) % n];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const lengthMm = Math.hypot(dx, dy);
    if (lengthMm < 50) continue;
    const tx = dx / lengthMm;
    const ty = dy / lengthMm;
    const nx = ccw ? -ty : ty;
    const ny = ccw ? tx : -tx;
    walls.push({
      index: i,
      p1,
      p2,
      lengthMm,
      tangent: [tx, ty],
      normal: [nx, ny],
      angleDeg: angleFromInwardNormal(nx, ny),
    });
  }
  return walls;
}
