/**
 * Adapter between FlatDesigner legacy catalog-v287.json / scene JSON and the Unified Semantic Model.
 * Pure ES Module (no fs required in browser; JSON loaded via import or passed explicitly).
 */
import catalogSemantics from './catalog-semantics.json' with { type: 'json' };
import { normalizeAngleDeg } from './coordinate-frame.mjs';

export const CATALOG_SEMANTICS = catalogSemantics;

export function getSemanticProfile(type) {
  const profile = CATALOG_SEMANTICS[type];
  if (profile) return profile;
  return {
    type,
    nameRu: type,
    det: 'unknown',
    category: 'unknown',
    facadeStatus: 'unknown',
    facadeEvidence: `Type "${type}" not found in catalog-v287 semantics`,
    localFrame: { front: '+v', back: '-v', right: '+u', left: '-u' },
    frontSide: 'front',
    backSide: 'back',
    sideSides: ['left', 'right'],
    usageDirection: '+v',
    workingSides: [],
    alternativeWorkingSides: [],
    requiredAccessibleSides: 0,
    dimensionsMm: { w: 600, d: 600, h: 800 },
    zIntervalMm: { zMin: 0, zMax: 800 },
    mountType: 'floor',
    doorType: 'none',
    movable: false,
    isStorage: false,
    workingZones: [],
    openingZones: [],
    serviceZones: [],
    utilityZones: [],
    ventilationClearancesMm: { back: 0, left: 0, right: 0, top: 0 },
    allowedConstructiveRules: [],
    wallPlacement: { backToWall: false, maxWallGapMm: 0, canFloat: true },
    interactionRules: { preferredNeighbors: [] },
    allowedAnglesDeg: 'wall_aligned_or_90',
    mirrorPolicy: { allowLocalXMirror: true, swapsLeftRight: true, preservesFront: true },
    sizingPolicy: { mode: 'catalog_fixed', wMin: 600, wMax: 600, dMin: 600, dMax: 600, stepMm: 50 },
  };
}

/**
 * Returns list of all catalog types whose facade direction cannot be reliably determined
 * from catalog-v287.json alone and therefore carry facadeStatus === 'unknown'.
 */
export function getUnknownFacadeReport() {
  return Object.values(CATALOG_SEMANTICS)
    .filter((entry) => entry.facadeStatus === 'unknown')
    .map((entry) => ({
      type: entry.type,
      nameRu: entry.nameRu,
      det: entry.det,
      reason: entry.facadeEvidence,
    }));
}

/**
 * Convert a legacy FlatDesigner item (from scene.json / workside-refined-plan.json / index.html)
 * into a canonical SemanticItem in millimeters.
 */
export function adaptLegacyItem(raw) {
  const prof = getSemanticProfile(raw.type);
  const w = Number.isFinite(raw.w) ? raw.w : prof.dimensionsMm.w;
  const d = Number.isFinite(raw.d) ? raw.d : prof.dimensionsMm.d;
  const h = Number.isFinite(raw.h) ? raw.h : prof.dimensionsMm.h;
  const zMin = Number.isFinite(raw.zMin)
    ? raw.zMin
    : Number.isFinite(raw.mount)
      ? raw.mount
      : prof.zIntervalMm.zMin;
  const zMax = Number.isFinite(raw.zMax) ? raw.zMax : zMin + h;

  return {
    id: raw.id,
    sku: raw.sku ?? null,
    type: raw.type,
    nameRu: prof.nameRu,
    category: prof.category,
    roomId: raw.roomId ?? raw.room,
    groupId: raw.groupId ?? null,
    parentId: raw.parentId ?? null,
    x: Number(raw.x ?? 0),
    y: Number(raw.y ?? 0),
    w,
    d,
    h,
    zMin,
    zMax,
    angleDeg: normalizeAngleDeg(Number(raw.angleDeg ?? raw.ang ?? 0)),
    mirroredX: Boolean(raw.mirroredX ?? false),
    facadeStatus: raw.facadeStatus ?? prof.facadeStatus,
    mountType: raw.mountType ?? prof.mountType,
    doorType: raw.doorType ?? prof.doorType,
    movable: raw.movable ?? prof.movable,
    isStorage: raw.isStorage ?? prof.isStorage,
    workingSides: raw.workingSides ? [...raw.workingSides] : [...prof.workingSides],
    alternativeWorkingSides: raw.alternativeWorkingSides
      ? [...raw.alternativeWorkingSides]
      : [...prof.alternativeWorkingSides],
    requiredAccessibleSides: raw.requiredAccessibleSides ?? prof.requiredAccessibleSides,
    workingZones: (raw.workingZones ?? prof.workingZones).map((z) => ({ ...z })),
    openingZones: (raw.openingZones ?? prof.openingZones).map((z) => ({ ...z })),
    serviceZones: (raw.serviceZones ?? prof.serviceZones).map((z) => ({ ...z })),
    utilityZones: (raw.utilityZones ?? prof.utilityZones).map((z) => ({ ...z })),
    ventilationClearancesMm: { ...prof.ventilationClearancesMm, ...(raw.ventilationClearancesMm || {}) },
    wallPlacement: { ...prof.wallPlacement, ...(raw.wallPlacement || {}) },
    interactionRules: { ...prof.interactionRules, ...(raw.interactionRules || {}) },
    sizingPolicy: { ...prof.sizingPolicy, ...(raw.sizingPolicy || {}) },
  };
}
