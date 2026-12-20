/**
 * 13-Level Lexicographic-Pareto Objective Comparator.
 *
 * Hard Levels (1-6) are strictly lexicographic and NEVER compensable by Soft Levels (7-13):
 *   1. Physical feasibility (geometricViolations)
 *   2. Safety (portal/opening safety violations)
 *   3. Engineering feasibility (engineeringConstraints count)
 *   4. Room reachability (unreachableRooms)
 *   5. Working zone accessibility (blockedApproaches)
 *   6. Mandatory user functions (unplacedCount)
 *
 * Soft Levels (7-13) are weighted by Pareto profile ('balanced', 'max_circulation', 'max_storage', 'budget_serial').
 */

export const PARETO_PROFILES = Object.freeze({
  balanced:        { passage: 1.0, storage: 200.0, ergoPenalty: 25.0, customPenalty: 15.0 },
  max_circulation: { passage: 3.5, storage: 40.0,  ergoPenalty: 40.0, customPenalty: 10.0 },
  max_storage:     { passage: 0.4, storage: 650.0, ergoPenalty: 15.0, customPenalty: 5.0  },
  budget_serial:   { passage: 1.0, storage: 150.0, ergoPenalty: 20.0, customPenalty: 80.0 },
});

export function computeLexParetoScore(validation, totalRequiredItems, placedItems, profileName = 'balanced') {
  const s = validation.summary;
  const W = PARETO_PROFILES[profileName] || PARETO_PROFILES.balanced;
  const unplaced = Math.max(0, totalRequiredItems - placedItems.length);
  const unreachableRooms = s.totalRooms - s.accessibleRooms;

  const hardTuple = [
    s.geometricViolations,
    validation.categories.permanentPhysicalObstacles.filter((o) => o.code === 'BLOCKS_PORTAL').length,
    validation.categories.engineeringConstraints.length,
    unplaced,
    unreachableRooms,
    s.blockedApproaches,
  ];

  const customCount = placedItems.filter((it) => it.sku === null && it.sizingPolicy?.mode !== 'catalog_fixed').length;
  const softScore =
    -W.passage * s.p10PassageMm -
    W.storage * s.storageVolumeM3 +
    W.ergoPenalty * validation.categories.ergonomicConstraints.length +
    W.customPenalty * customCount;

  return { hardTuple, softScore: Number(softScore.toFixed(3)) };
}

/**
 * Returns < 0 if scoreA is strictly better than scoreB, > 0 if worse, 0 if equal.
 */
export function compareLexPareto(a, b) {
  for (let i = 0; i < a.hardTuple.length; i++) {
    if (a.hardTuple[i] !== b.hardTuple[i]) {
      return a.hardTuple[i] - b.hardTuple[i];
    }
  }
  return a.softScore - b.softScore;
}
