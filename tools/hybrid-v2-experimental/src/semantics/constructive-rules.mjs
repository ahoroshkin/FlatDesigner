import {getFootprintPoly, getLocalBasis} from './coordinate-frame.mjs';

/**
 * Strict Constructive Intersection Rules.
 *
 * POLICY:
 *   NEVER allow an intersection solely because two items share groupId or assemblyId!
 *   Every constructively permitted overlap MUST satisfy a concrete physical/engineering justification.
 */

const BUILTIN_HOSTS = new Set(['kmod', 'kcorn', 'kblind266', 'kpen', 'kpenov', 'kpenfr', 'washpen', 'island', 'penins', 'vansm', 'basin']);
const BUILTIN_APPLIANCES = new Set(['dish', 'oven', 'coffeem', 'hob', 'sink', 'hooddown', 'hoodtel', 'wash', 'dryer', 'fridge', 'freezer', 'winecab']);
const TABLE_SURFACES = new Set(['dtable', 'dtableR', 'table', 'desk', 'vanity', 'console', 'bar', 'penins', 'island']);
const SEATS_UNDER_TABLE = new Set(['chair', 'bstool', 'pouf']);
const WALL_OVER_FIXTURES = new Set(['mirror', 'mirrcab', 'mirrfull', 'bmix', 'smix', 'tv', 'hood', 'hoodtel', 'hoodslant', 'hoodflat', 'hooddome', 'hoodcorner', 'kmodw', 'kcornw', 'wshelf', 'pict', 'pscreen']);

// v287 bath screens sit on one straight side of the bath's 70 mm rim.
export function isBathRimSupport(fixture, host) {
  if (fixture.type !== 'bathscr' || host.type !== 'bath' ||
      (fixture.roomId && host.roomId && fixture.roomId !== host.roomId) ||
      Math.abs(fixture.zMin - host.zMax) > 0.5) return false;
  const {u, v} = getLocalBasis(host.angleDeg);
  const local = getFootprintPoly(fixture).map(([x, y]) => {
    const dx = x - host.x, dy = y - host.y;
    return [dx * u[0] + dy * u[1], dx * v[0] + dy * v[1]];
  });
  const tolerance = 0.001;
  const half = [host.w / 2, host.d / 2];
  return local.every(p => p.every((value, i) => Math.abs(value) <= half[i] + tolerance)) &&
    [0, 1].some(i => [-1, 1].some(side =>
      local.every(p => p[i] * side >= half[i] - 70 - tolerance)));
}

export function zIntervalsOverlap(a, b, epsMm = 5) {
  return a.zMin < b.zMax - epsMm && b.zMin < a.zMax - epsMm;
}

/**
 * Evaluates whether two spatially overlapping (in 2D) items have a valid constructive basis.
 * Returns { allowed: boolean, basis: string | null, reason: string | null }.
 */
export function evaluateConstructiveOverlap(a, b) {
  if (isBathRimSupport(a, b) || isBathRimSupport(b, a)) {
    return {allowed: true, basis: 'RIM_MOUNTED_FIXTURE', reason: 'Screen supported by the bath rim at its top elevation'};
  }
  // 1. Strict 3D vertical separation (Z-disjoint): e.g., dryer stacked above washer,
  //    sink over compact washer, wall cabinet over base cabinet, wall TV over TV stand,
  //    chair seat tucked under table underside.
  if (!zIntervalsOverlap(a, b, 5)) {
    return {
      allowed: true,
      basis: 'Z_SEPARATED',
      reason: `${a.type} [${a.zMin}..${a.zMax}mm] and ${b.type} [${b.zMin}..${b.zMax}mm] do not overlap vertically`,
    };
  }

  // 2. Chair / barstool partially tucked under table/desk/console underside
  const checkSeatUnder = (seat, surf) => {
    if (!SEATS_UNDER_TABLE.has(seat.type) || !TABLE_SURFACES.has(surf.type)) return false;
    const undersideMm = surf.type === 'console' ? surf.zMin : surf.zMax - 50;
    const seatHeightMm = seat.zMin + (seat.type === 'chair' ? Math.min(480, seat.h * 0.55) : seat.h);
    return seatHeightMm <= undersideMm + 10;
  };
  if (checkSeatUnder(a, b) || checkSeatUnder(b, a)) {
    return {
      allowed: true,
      basis: 'SEAT_TUCKED_UNDER_SURFACE',
      reason: `Seat height fits cleanly below tabletop underside (${a.type} / ${b.type})`,
    };
  }

  // 3. Built-in appliance physically recessed inside a compatible host cabinet/countertop
  const checkBuiltIn = (app, host) =>
    app.mountType === 'built_in' && BUILTIN_APPLIANCES.has(app.type) && BUILTIN_HOSTS.has(host.type);
  if (checkBuiltIn(a, b) || checkBuiltIn(b, a)) {
    return {
      allowed: true,
      basis: 'BUILTIN_ENCLOSURE',
      reason: `Built-in appliance recessed inside compatible host cabinetry (${a.type} / ${b.type})`,
    };
  }

  // 5. Concealed toilet installation frame flush behind wall-hung WC / bidet
  const checkInst = (x, y) => x.type === 'inst' && (y.type === 'wc' || y.type === 'bidet');
  if (checkInst(a, b) || checkInst(b, a)) {
    return {
      allowed: true,
      basis: 'CONCEALED_FRAME_PAIR',
      reason: `Concealed cistern frame connected to ${a.type}/${b.type}`,
    };
  }

  // 6. Wall-mounted fixture mounted above a lower fixture (e.g. mixer above bath, mirror above basin)
  const checkWallOver = (wallFix, lower) =>
    WALL_OVER_FIXTURES.has(wallFix.type) && wallFix.mountType === 'wall_mounted' && wallFix.zMin >= lower.zMax - 100;
  if (checkWallOver(a, b) || checkWallOver(b, a)) {
    return {
      allowed: true,
      basis: 'WALL_MOUNTED_OVER_FIXTURE',
      reason: `Wall-mounted ${a.type}/${b.type} positioned above lower fixture`,
    };
  }

  // 7. Flat floor decor (rug / heated floor zone)
  if (a.type === 'rug' || b.type === 'rug' || a.type === 'efloor' || b.type === 'efloor') {
    return {
      allowed: true,
      basis: 'FLOOR_SURFACE_LAYER',
      reason: 'Flat floor covering/heating layer',
    };
  }

  // Otherwise: NO constructive justification -> real permanent physical collision!
  return { allowed: false, basis: null, reason: null };
}

/**
 * Determines whether obstacle `other` can legally sit inside `item`'s working zone
 * (NOT opening swing zone!) due to a specific functional relationship (e.g. dining table in front of chair,
 * nightstand beside bed headboard, coffee table in front of sofa).
 * Again: NEVER granted solely by shared groupId — requires explicit functional pair!
 */
export function evaluateWorkingZoneExemption(item, other, zoneKind) {
  // Solid opening swing (door/drawer/dishwasher) can NEVER pass through another solid obstacle!
  if (zoneKind === 'opening') {
    if (other.type === 'rug' || other.type === 'efloor') {
      return { exempt: true, basis: 'FLOOR_SURFACE_LAYER' };
    }
    return { exempt: false, basis: null };
  }

  // Standing/working zone exemptions with explicit physical/functional rationale:
  if (other.type === 'rug' || other.type === 'efloor') {
    return { exempt: true, basis: 'FLOOR_SURFACE_LAYER' };
  }
  // Rim-mounted bath screen does not block the walkable floor outside the tub
  // Chair tucked at dining table/desk: table does not block chair's pull-out, and tucked chairs do not permanently block table access
  if (SEATS_UNDER_TABLE.has(item.type) && TABLE_SURFACES.has(other.type)) {
    return { exempt: true, basis: 'SEAT_TUCKED_UNDER_SURFACE' };
  }
  if (TABLE_SURFACES.has(item.type) && SEATS_UNDER_TABLE.has(other.type)) {
    return { exempt: true, basis: 'MOVABLE_SEAT_AT_TABLE' };
  }
  // Adjacent modules in a continuous kitchen cabinetry run (side-by-side flush cabinetry)
  const isKitchenUnit = (x) => BUILTIN_HOSTS.has(x.type) || BUILTIN_APPLIANCES.has(x.type);
  if (isKitchenUnit(item) && isKitchenUnit(other) && item.mountType === 'built_in') {
    return { exempt: true, basis: 'BUILTIN_ENCLOSURE' };
  }
  // Nightstand placed beside bed headboard does not block lateral approach to the sleeping area
  if ((item.type === 'bed2' || item.type === 'bed1') && other.type === 'nstand') {
    return { exempt: true, basis: 'HEADBOARD_NIGHTSTAND_PAIR' };
  }
  // Coffee table in front of sofa/armchair (functional lounge distance 350-500mm)
  if ((item.type === 'sofa' || item.type === 'sofaL' || item.type === 'armchair') &&
      (other.type === 'coffee' || other.type === 'coffeeR')) {
    return { exempt: true, basis: 'LOUNGE_COFFEE_TABLE_PAIR' };
  }
  return { exempt: false, basis: null };
}
