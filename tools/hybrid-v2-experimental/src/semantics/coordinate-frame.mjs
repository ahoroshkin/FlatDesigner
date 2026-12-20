/**
 * Canonical 2.5D Local Coordinate Frame for FlatDesigner Furniture.
 *
 * Verified directly from FlatDesigner index.html (furnBox & v3Furn):
 *   - Local origin (0, 0) = geometric center of footprint
 *   - Local +X (u = [cos(ang), sin(ang)])  = RIGHT side
 *   - Local -X (-u)                        = LEFT side
 *   - Local -Y (-v = [sin(ang), -cos(ang)])= BACK side (wall-facing edge c[0]->c[1])
 *   - Local +Y (+v = [-sin(ang), cos(ang)])= FRONT side (facade edge c[2]->c[3])
 *
 * IMPORTANT: Never hardcode "edge=2 is front" without going through this frame.
 * Mirror reflection preserves FRONT (+v) while swapping LEFT (-u) and RIGHT (+u).
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function normalizeAngleDeg(deg) {
  let a = deg % 360;
  if (a < 0) a += 360;
  return Math.abs(a - 360) < 1e-9 ? 0 : a;
}

/**
 * Compute item angle (deg) so that local FRONT (+v) points along room inward normal [nx, ny],
 * placing the item's BACK (-v) flush against the wall.
 * Since v = [-sin(a), cos(a)], a = atan2(-nx, ny).
 */
export function angleFromInwardNormal(nx, ny) {
  return normalizeAngleDeg(Math.atan2(-nx, ny) * RAD2DEG);
}

/**
 * Compute orthonormal basis vectors { u (right), v (front) } for a semantic item.
 * If item.mirroredX is true, local +X (right) is reflected while FRONT (+v) is preserved.
 */
export function getLocalBasis(angleDeg, mirroredX = false) {
  const rad = normalizeAngleDeg(angleDeg) * DEG2RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const signX = mirroredX ? -1 : 1;
  return {
    u: [c * signX, s * signX],
    v: [-s, c],
  };
}

/**
 * Transform local point [lx, ly] to world coordinates [wx, wy].
 */
export function localToWorld(item, lx, ly) {
  const { u, v } = getLocalBasis(item.angleDeg, Boolean(item.mirroredX));
  return [
    item.x + u[0] * lx + v[0] * ly,
    item.y + u[1] * lx + v[1] * ly,
  ];
}

/**
 * Compute 4 world corners of the item's OBB in canonical CCW order:
 *   0: back-left (-hw, -hd)
 *   1: back-right (+hw, -hd)
 *   2: front-right (+hw, +hd)
 *   3: front-left (-hw, +hd)
 * Note: if mirroredX is true, vertex order is reversed to preserve CCW winding for SAT.
 */
export function getFootprintPoly(item) {
  const hw = item.w * 0.5;
  const hd = item.d * 0.5;
  const pts = [
    localToWorld(item, -hw, -hd),
    localToWorld(item, hw, -hd),
    localToWorld(item, hw, hd),
    localToWorld(item, -hw, hd),
  ];
  return item.mirroredX ? [pts[1], pts[0], pts[3], pts[2]] : pts;
}

/**
 * Map a semantic side name ('front' | 'back' | 'left' | 'right') to its world outward unit normal,
 * tangent vector, edge midpoint, and edge length.
 */
export function getSideGeometry(item, side) {
  const { u, v } = getLocalBasis(item.angleDeg, Boolean(item.mirroredX));
  const hw = item.w * 0.5;
  const hd = item.d * 0.5;
  switch (side) {
    case 'front':
      return {
        side,
        normal: [v[0], v[1]],
        tangent: [u[0], u[1]],
        midpoint: [item.x + v[0] * hd, item.y + v[1] * hd],
        lengthMm: item.w,
      };
    case 'back':
      return {
        side,
        normal: [-v[0], -v[1]],
        tangent: [-u[0], -u[1]],
        midpoint: [item.x - v[0] * hd, item.y - v[1] * hd],
        lengthMm: item.w,
      };
    case 'right':
      return {
        side,
        normal: [u[0], u[1]],
        tangent: [-v[0], -v[1]],
        midpoint: [item.x + u[0] * hw, item.y + u[1] * hw],
        lengthMm: item.d,
      };
    case 'left':
      return {
        side,
        normal: [-u[0], -u[1]],
        tangent: [v[0], v[1]],
        midpoint: [item.x - u[0] * hw, item.y - u[1] * hw],
        lengthMm: item.d,
      };
    default:
      throw new Error(`Unknown semantic side: ${side}`);
  }
}

/**
 * Build world-space OBB polygon for a zone (working, opening, service, utility) attached to a side.
 */
export function getZonePoly(item, zone) {
  if (!zone || zone.depthMm <= 0) return null;
  const sg = getSideGeometry(item, zone.side);
  const widthRatio = zone.widthRatio ?? 0.9;
  const offsetMm = zone.offsetMm ?? 0;
  const zw = Math.max(50, sg.lengthMm * widthRatio);
  const zd = zone.depthMm;
  const cx = sg.midpoint[0] + sg.normal[0] * (offsetMm + zd * 0.5);
  const cy = sg.midpoint[1] + sg.normal[1] * (offsetMm + zd * 0.5);
  const tx = sg.tangent[0];
  const ty = sg.tangent[1];
  const nx = sg.normal[0];
  const ny = sg.normal[1];
  const hw = zw * 0.5;
  const hd = zd * 0.5;
  const poly = [
    [cx - tx * hw - nx * hd, cy - ty * hw - ny * hd],
    [cx + tx * hw - nx * hd, cy + ty * hw - ny * hd],
    [cx + tx * hw + nx * hd, cy + ty * hw + ny * hd],
    [cx - tx * hw + nx * hd, cy - ty * hw + ny * hd],
  ];
  // Ensure CCW winding
  const area2 =
    (poly[1][0] - poly[0][0]) * (poly[2][1] - poly[0][1]) -
    (poly[1][1] - poly[0][1]) * (poly[2][0] - poly[0][0]);
  return area2 < 0 ? poly.reverse() : poly;
}

/**
 * Pure immutable transforms that preserve all semantic invariants.
 */
export function translateItem(item, dx, dy) {
  return { ...item, x: item.x + dx, y: item.y + dy };
}

export function rotateItem(item, deltaDeg) {
  return { ...item, angleDeg: normalizeAngleDeg(item.angleDeg + deltaDeg) };
}

/**
 * Mirror across local YZ plane (left <-> right flip):
 *   - FRONT (+v) and BACK (-v) remain unchanged!
 *   - LEFT and RIGHT swap!
 *   - Asymmetric workingSides / zones referencing left/right are swapped automatically.
 */
export function mirrorItemLocalX(item) {
  const swapSide = (s) => (s === 'left' ? 'right' : s === 'right' ? 'left' : s);
  const swapZones = (zs) => (zs || []).map((z) => ({ ...z, side: swapSide(z.side) }));
  return {
    ...item,
    mirroredX: !item.mirroredX,
    workingSides: (item.workingSides || []).map(swapSide),
    alternativeWorkingSides: (item.alternativeWorkingSides || []).map(swapSide),
    workingZones: swapZones(item.workingZones),
    openingZones: swapZones(item.openingZones),
    serviceZones: swapZones(item.serviceZones),
    utilityZones: swapZones(item.utilityZones),
  };
}

/**
 * Mirror across a world vertical line x = axisX (fixes the legacy group-planner.cjs:24 inversion bug!).
 * A point (x, y) maps to (2*axisX - x, y).
 * Basis front vector v = [-sin(a), cos(a)] reflects to [+sin(a), cos(a)] = [-sin(-a), cos(-a)],
 * so the reflected angle is normalizeAngleDeg(-a) and mirroredX toggles!
 */
export function mirrorItemWorldX(item, axisX = 0) {
  const flipped = mirrorItemLocalX(item);
  return {
    ...flipped,
    x: 2 * axisX - item.x,
    angleDeg: normalizeAngleDeg(-item.angleDeg),
  };
}

/**
 * Resize item while enforcing catalog_fixed immutability and updating hinged opening depths.
 */
export function resizeItem(item, newW, newD, newH = item.h) {
  const mode = item.sizingPolicy?.mode ?? 'catalog_fixed';
  if (mode === 'catalog_fixed') {
    if (Math.abs(newW - item.w) > 1e-6 || Math.abs(newD - item.d) > 1e-6 || Math.abs(newH - item.h) > 1e-6) {
      throw new Error(`SKU immutability violation: cannot resize catalog_fixed item ${item.id} (${item.type})`);
    }
    return item;
  }
  const w = Math.max(item.sizingPolicy.wMin ?? 200, Math.min(item.sizingPolicy.wMax ?? 5000, newW));
  const d = Math.max(item.sizingPolicy.dMin ?? 100, Math.min(item.sizingPolicy.dMax ?? 3000, newD));
  const h = Math.max(50, newH);
  const openingZones = (item.openingZones || []).map((oz) => {
    if (item.doorType === 'hinged_swing' && item.category === 'storage') {
      return { ...oz, depthMm: Math.min(550, Math.round(w * 0.5)), zMax: item.zMin + h };
    }
    return { ...oz, zMax: item.zMin + h };
  });
  return {
    ...item,
    w,
    d,
    h,
    zMax: item.zMin + h,
    openingZones,
    sku: mode === 'parametric' || mode === 'custom_polygon' ? null : item.sku,
  };
}
