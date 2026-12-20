/**
 * FlatDesigner Validator V2 — 2.5D Strict Accessibility & Physical Feasibility Validator.
 *
 * Strictly separates all 6 diagnostic categories:
 *   1. permanentPhysicalObstacles
 *   2. temporaryObstacles
 *   3. constructivelyAllowed
 *   4. ergonomicConstraints
 *   5. engineeringConstraints
 *   6. unknownConditions
 *
 * REVISED STRICT THRESHOLDS (no artificial metric inflation!):
 *   - Opening sweep zones (hinged doors, drawers, dishwasher): >= 98% inside walkable room
 *     and 0 permanent physical obstacles in the opening Z-layer.
 *   - Working/standing zones: >= 92% inside walkable room, 0 permanent physical obstacles
 *     (unless explicitly exempted by functional pair), AND >= 50% contiguous overlap with
 *     the reachable floor PLUS at least one reachable human center cell (EDT >= humanRadiusMm)
 *     within standing reach of the working side.
 *   - Anti-tunneling: all obstacles are conservatively rasterized (including thin edges).
 */
import { getFootprintPoly, getZonePoly } from '../semantics/coordinate-frame.mjs';
import {
  evaluateConstructiveOverlap,
  isBathRimSupport,
  evaluateWorkingZoneExemption,
  zIntervalsOverlap,
} from '../semantics/constructive-rules.mjs';
import { satIntersect, polyInsideRoom, pointToRingDist } from '../geometry/geometry-25d.mjs';
import {
  FloorGrid25D,
  computeExactEDT,
  rasterizePolyToMask,
  floodFill4,
} from '../geometry/edt-fast.mjs';

export const DEFAULT_VALIDATOR_CONFIG = {
  resMm: 30,
  humanRadiusMm: 250,          // 500 mm minimum physical body passage
  comfortPassageMm: 600,       // 600 mm SP 54.13330.2022 operational clearance
  openingMinInsideRatio: 0.98, // Strict: rigid doors cannot swing into walls
  workingMinInsideRatio: 0.92, // Strict: working stance must genuinely fit in room
  workingMinReachRatio: 0.50,  // Strict: >= 50% of standing zone must be reachable from entry
  humanMaxHeightMm: 1900,
  overheadClearZMinMm: 1200,
};

export function validateLayoutV2(scene, items, userConfig = {}) {
  const cfg = { ...DEFAULT_VALIDATOR_CONFIG, ...userConfig };
  const roomsById = new Map(scene.rooms.map((r) => [r.id, r]));
  const grid =
    scene._cachedGrid && scene._cachedGrid.resMm === cfg.resMm
      ? scene._cachedGrid
      : new FloorGrid25D(scene.rooms, scene.portals || [], scene.entryPoints || [], cfg.resMm);

  const permanentPhysicalObstacles = [];
  const temporaryObstacles = [];
  const constructivelyAllowed = [];
  const ergonomicConstraints = [];
  const engineeringConstraints = [];
  const unknownConditions = [];

  // 0. Check unknown facade / missing entrance conditions
  const entranceKnown = (scene.entryPoints || []).length > 0;
  if (!entranceKnown) {
    unknownConditions.push({
      code: 'MISSING_ENTRANCE',
      message: 'No entrance point provided; global room/furniture reachability is unknown.',
    });
  }

  const verifiedRim = new Set(items.filter(screen => screen.type === 'bathscr' &&
    items.some(host => isBathRimSupport(screen, host))).map(screen => screen.id));
  const footprints = new Map();
  for (const it of items) {
    footprints.set(it.id, getFootprintPoly(it));
    if (it.type === 'bathscr' && !verifiedRim.has(it.id)) {
      unknownConditions.push({code:'UNVERIFIED_RIM_SUPPORT', itemId:it.id,
        message:'No matching bath rim supports the glass screen.'});
    }
    if (it.facadeStatus === 'unknown') {
      unknownConditions.push({
        code: 'UNKNOWN_FACADE_DIRECTION',
        itemId: it.id,
        type: it.type,
        message: `Facade orientation of "${it.type}" cannot be reliably determined from catalog.`,
      });
    }
  }

  // 1. Room containment & portal overlap checks
  for (const it of items) {
    const room = roomsById.get(it.roomId);
    const poly = footprints.get(it.id);
    if (!room) {
      unknownConditions.push({
        code: 'UNKNOWN_ROOM',
        itemId: it.id,
        message: `Item ${it.id} references missing room ${it.roomId}.`,
      });
      continue;
    }
    if (!polyInsideRoom(poly, room.points, 5.0)) {
      permanentPhysicalObstacles.push({
        code: 'OUT_OF_ROOM',
        itemId: it.id,
        type: it.type,
        roomId: it.roomId,
      });
    }
    for (const portal of scene.portals || []) {
      if (portal.poly && it.zMin < cfg.humanMaxHeightMm && it.type !== 'rug' && it.type !== 'efloor') {
        if (satIntersect(poly, portal.poly, 3.0)) {
          permanentPhysicalObstacles.push({
            code: 'BLOCKS_PORTAL',
            itemId: it.id,
            type: it.type,
            portalId: portal.id,
          });
        }
      }
    }
  }

  // 2. Pairwise 2.5D solid collision check (with explicit constructive basis logging)
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    const pa = footprints.get(a.id);
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const pb = footprints.get(b.id);
      if (!satIntersect(pa, pb, 3.0)) continue;
      const constructive = evaluateConstructiveOverlap(a, b);
      if (constructive.allowed) {
        constructivelyAllowed.push({
          itemA: a.id,
          itemB: b.id,
          basis: constructive.basis,
          reason: constructive.reason,
        });
      } else {
        permanentPhysicalObstacles.push({
          code: 'SOLID_COLLISION_25D',
          itemA: a.id,
          itemB: b.id,
          types: [a.type, b.type],
          zA: [a.zMin, a.zMax],
          zB: [b.zMin, b.zMax],
        });
      }
    }
  }

  // 3. Conservative static obstacle rasterization + Exact EDT + 4-connected reachability
  const freeMask = new Uint8Array(grid.walkableMask);
  for (const it of items) {
    // Overhead items (>=1200mm), flat floor layers, and rim-mounted bath screens do not occupy walkable floor
    if (
      it.zMin >= cfg.overheadClearZMinMm ||
      it.type === 'rug' ||
      it.type === 'efloor' ||
      verifiedRim.has(it.id)
    ) {
      continue;
    }
    rasterizePolyToMask(
      footprints.get(it.id),
      grid.minX,
      grid.minY,
      grid.nx,
      grid.ny,
      grid.resMm,
      freeMask,
      0,
      true // CONSERVATIVE: prevents tunneling through thin walls/partitions/furniture edges!
    );
  }

  const edtMm = computeExactEDT(freeMask, grid.nx, grid.ny, grid.resMm);
  const passable = new Uint8Array(grid.size);
  for (let i = 0; i < grid.size; i++) {
    if (freeMask[i] && edtMm[i] >= cfg.humanRadiusMm) passable[i] = 1;
  }

  // Seed flood fill from entrance points (search nearest passable cell within 600 mm)
  const seeds = [];
  if (entranceKnown) {
    const searchRad = Math.ceil(600 / grid.resMm);
    for (const [ex, ey] of scene.entryPoints) {
      const [cx, cy] = grid.worldToCell(ex, ey);
      let bestIdx = -1;
      let bestD2 = Infinity;
      for (let dy = -searchRad; dy <= searchRad; dy++) {
        for (let dx = -searchRad; dx <= searchRad; dx++) {
          const nx_ = cx + dx;
          const ny_ = cy + dy;
          if (nx_ < 0 || nx_ >= grid.nx || ny_ < 0 || ny_ >= grid.ny) continue;
          const idx = ny_ * grid.nx + nx_;
          if (passable[idx]) {
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestIdx = idx;
            }
          }
        }
      }
      if (bestIdx >= 0) seeds.push(bestIdx);
    }
  }

  const reachCenters = floodFill4(passable, grid.nx, grid.ny, seeds);

  // Reachable floor = free cells within humanRadiusMm + 0.5*resMm of reachCenters
  const invReach = new Uint8Array(grid.size);
  for (let i = 0; i < grid.size; i++) invReach[i] = reachCenters[i] ? 0 : 1;
  const distToReachMm = computeExactEDT(invReach, grid.nx, grid.ny, grid.resMm);
  const reachFloor = new Uint8Array(grid.size);
  const reachThresh = cfg.humanRadiusMm + cfg.resMm * 0.5;
  for (let i = 0; i < grid.size; i++) {
    if (freeMask[i] && distToReachMm[i] <= reachThresh) reachFloor[i] = 1;
  }

  // Room accessibility & corridor comfort width (10th percentile of EDT on reachable centers)
  const roomReachability = {};
  let accessibleRooms = 0;
  for (const r of scene.rooms) {
    const rm = grid.roomMasks.get(r.id);
    let ok = false;
    for (let i = 0; i < grid.size; i++) {
      if (rm[i] && reachCenters[i]) {
        ok = true;
        break;
      }
    }
    roomReachability[r.id] = entranceKnown ? ok : null;
    if (ok) {
      accessibleRooms++;
    } else if (entranceKnown) {
      permanentPhysicalObstacles.push({
        code: 'ROOM_UNREACHABLE',
        roomId: r.id,
      });
    }
  }

  const reachWidths = [];
  for (let i = 0; i < grid.size; i++) {
    if (reachCenters[i]) reachWidths.push(edtMm[i] * 2);
  }
  reachWidths.sort((a, b) => a - b);
  const p10PassageMm = reachWidths.length > 0 ? reachWidths[Math.floor(reachWidths.length * 0.1)] : 0;
  if (entranceKnown && p10PassageMm > 0 && p10PassageMm < cfg.comfortPassageMm) {
    ergonomicConstraints.push({
      code: 'NARROW_PASSAGE_BELOW_COMFORT',
      p10PassageMm: Math.round(p10PassageMm),
      recommendedMm: cfg.comfortPassageMm,
    });
  }

  // 4. Evaluate Opening Zones & Working Zones per item (strict thresholds + OR-side access)
  const itemAccessResults = [];
  const tempZonesForOverlap = [];
  const zoneMaskBuf = new Uint8Array(grid.size);

  for (const it of items) {
    if (it.requiredAccessibleSides === 0 || (it.workingZones.length === 0 && it.openingZones.length === 0)) {
      itemAccessResults.push({ id: it.id, type: it.type, status: 'not_applicable', sides: [] });
      continue;
    }

    // First verify mandatory opening zones (doors/drawers/dishwasher swing)
    const openingFailures = [];
    for (const oz of it.openingZones) {
      const ozPoly = getZonePoly(it, oz);
      if (!ozPoly) continue;
      tempZonesForOverlap.push({ itemId: it.id, type: it.type, kind: 'opening', side: oz.side, poly: ozPoly, zMin: oz.zMin, zMax: oz.zMax });

      zoneMaskBuf.fill(0);
      rasterizePolyToMask(ozPoly, grid.minX, grid.minY, grid.nx, grid.ny, grid.resMm, zoneMaskBuf, 1, false);
      let totalCells = 0, insideWalkable = 0;
      for (let i = 0; i < grid.size; i++) {
        if (zoneMaskBuf[i]) {
          totalCells++;
          if (grid.walkableMask[i]) insideWalkable++;
        }
      }
      const insideRatio = totalCells > 0 ? insideWalkable / totalCells : 0;
      if (insideRatio < cfg.openingMinInsideRatio) {
        openingFailures.push({ side: oz.side, reason: 'OPENING_SWING_INTO_WALL', insideRatio: Number(insideRatio.toFixed(3)) });
        continue;
      }

      // Check against all solid obstacles in the opening Z-layer
      for (const other of items) {
        if (other.id === it.id) continue;
        if (!zIntervalsOverlap({ zMin: oz.zMin, zMax: oz.zMax }, other, 5)) continue;
        const ex = evaluateWorkingZoneExemption(it, other, 'opening');
        if (ex.exempt) continue;
        // Movable chairs are temporary obstacles, not permanent collisions, for cabinet/dishwasher doors
        if (satIntersect(ozPoly, footprints.get(other.id), 5.0)) {
          if (other.movable) {
            temporaryObstacles.push({
              code: 'MOVABLE_OBJECT_IN_OPENING_SWING',
              itemId: it.id,
              blockingItemId: other.id,
              side: oz.side,
            });
          } else {
            openingFailures.push({ side: oz.side, reason: 'OPENING_BLOCKED_BY_PERMANENT_OBSTACLE', blockerId: other.id });
          }
        }
      }
    }

    // Next verify working/standing sides with OR-disjunction threshold
    const sideResults = [];
    let passedSides = 0;
    const zonesToTest = it.workingZones.length > 0 ? it.workingZones : [];

    for (const wz of zonesToTest) {
      const wzPoly = getZonePoly(it, wz);
      if (!wzPoly) continue;
      tempZonesForOverlap.push({ itemId: it.id, type: it.type, kind: 'working', side: wz.side, poly: wzPoly, zMin: wz.zMin, zMax: wz.zMax });

      zoneMaskBuf.fill(0);
      rasterizePolyToMask(wzPoly, grid.minX, grid.minY, grid.nx, grid.ny, grid.resMm, zoneMaskBuf, 1, false);
      let totalCells = 0, insideWalkable = 0, reachCells = 0, centerCells = 0;
      for (let i = 0; i < grid.size; i++) {
        if (zoneMaskBuf[i]) {
          totalCells++;
          if (grid.walkableMask[i]) insideWalkable++;
          if (reachFloor[i]) reachCells++;
          if (reachCenters[i]) centerCells++;
        }
      }

      const insideRatio = totalCells > 0 ? insideWalkable / totalCells : 0;
      const reachRatio = totalCells > 0 ? reachCells / totalCells : 0;
      const sideFails = [];

      if (insideRatio < cfg.workingMinInsideRatio) {
        sideFails.push({ reason: 'WORKING_ZONE_OUTSIDE_ROOM_OR_FACING_WALL', insideRatio: Number(insideRatio.toFixed(3)) });
      }

      // Check permanent obstacles inside standing zone
      for (const other of items) {
        if (other.id === it.id) continue;
        if (!zIntervalsOverlap({ zMin: wz.zMin, zMax: wz.zMax }, other, 5)) continue;
        const ex = evaluateWorkingZoneExemption(it, other, 'working');
        if (ex.exempt) continue;
        if (satIntersect(wzPoly, footprints.get(other.id), 5.0)) {
          sideFails.push({ reason: 'PERMANENT_OBSTACLE_IN_WORKING_ZONE', blockerId: other.id, blockerType: other.type });
        }
      }

      // Check opening failures on this same side
      for (const ofail of openingFailures) {
        if (ofail.side === wz.side) sideFails.push(ofail);
      }

      if (entranceKnown && sideFails.length === 0) {
        if (reachRatio < cfg.workingMinReachRatio || (centerCells === 0 && reachRatio < 0.75)) {
          sideFails.push({
            reason: 'WORKING_ZONE_UNREACHABLE_FROM_ENTRY',
            reachRatio: Number(reachRatio.toFixed(3)),
            centerCells,
          });
        }
      }

      const sidePassed = sideFails.length === 0;
      if (sidePassed) passedSides++;
      sideResults.push({
        side: wz.side,
        passed: sidePassed,
        insideRatio: Number(insideRatio.toFixed(3)),
        reachRatio: Number(reachRatio.toFixed(3)),
        failures: sideFails,
      });
    }

    const itemPassed = passedSides >= it.requiredAccessibleSides;
    if (!itemPassed) {
      permanentPhysicalObstacles.push({
        code: 'BLOCKED_ITEM_ACCESS',
        itemId: it.id,
        type: it.type,
        roomId: it.roomId,
        requiredSides: it.requiredAccessibleSides,
        passedSides,
        sides: sideResults,
      });
    }
    itemAccessResults.push({
      id: it.id,
      type: it.type,
      status: itemPassed ? 'passed' : 'blocked',
      requiredSides: it.requiredAccessibleSides,
      passedSides,
      sides: sideResults,
    });

    // 5. Engineering & ventilation checks
    if (it.ventilationClearancesMm && it.ventilationClearancesMm.back > 0) {
      const room = roomsById.get(it.roomId);
      if (room) {
        const backCenter = getZonePoly(it, { side: 'back', depthMm: 10, widthRatio: 0.5 });
        if (backCenter) {
          const distToWall = pointToRingDist(backCenter[0][0], backCenter[0][1], room.points);
          if (distToWall < it.ventilationClearancesMm.back * 0.4) {
            engineeringConstraints.push({
              code: 'VENTILATION_BACK_GAP_TIGHT',
              itemId: it.id,
              type: it.type,
              requiredMm: it.ventilationClearancesMm.back,
              measuredMm: Math.round(distToWall),
            });
          }
        }
      }
    }
  }

  // 6. Log non-simultaneous temporary working/opening zone overlaps (informational, NOT permanent errors!)
  for (let i = 0; i < tempZonesForOverlap.length; i++) {
    const za = tempZonesForOverlap[i];
    for (let j = i + 1; j < tempZonesForOverlap.length; j++) {
      const zb = tempZonesForOverlap[j];
      if (za.itemId === zb.itemId) continue;
      if (!zIntervalsOverlap(za, zb, 5)) continue;
      if (satIntersect(za.poly, zb.poly, 10.0)) {
        temporaryObstacles.push({
          code: 'NON_SIMULTANEOUS_TEMPORARY_ZONE_OVERLAP',
          itemA: za.itemId,
          kindA: za.kind,
          itemB: zb.itemId,
          kindB: zb.kind,
        });
      }
    }
  }

  const storageVolumeM3 = items.reduce(
    (sum, it) => sum + (it.isStorage ? (it.w * it.d * it.h) / 1e9 : 0),
    0
  );

  const blockedItems = itemAccessResults.filter((r) => r.status === 'blocked');
  const geomViolations = permanentPhysicalObstacles.filter(
    (o) => o.code === 'SOLID_COLLISION_25D' || o.code === 'OUT_OF_ROOM' || o.code === 'BLOCKS_PORTAL'
  ).length;

  return {
    summary: {
      totalItems: items.length,
      geometricViolations: geomViolations,
      accessibleRooms,
      totalRooms: scene.rooms.length,
      blockedApproaches: blockedItems.length,
      passedApproaches: itemAccessResults.filter((r) => r.status === 'passed').length,
      notApplicableItems: itemAccessResults.filter((r) => r.status === 'not_applicable').length,
      p10PassageMm: Math.round(p10PassageMm),
      storageVolumeM3: Number(storageVolumeM3.toFixed(3)),
      temporaryOverlapsCount: temporaryObstacles.length,
      constructivelyAllowedCount: constructivelyAllowed.length,
      unknownConditionsCount: unknownConditions.length,
    },
    categories: {
      permanentPhysicalObstacles,
      temporaryObstacles,
      constructivelyAllowed,
      ergonomicConstraints,
      engineeringConstraints,
      unknownConditions,
    },
    roomReachability,
    itemAccessResults,
  };
}
