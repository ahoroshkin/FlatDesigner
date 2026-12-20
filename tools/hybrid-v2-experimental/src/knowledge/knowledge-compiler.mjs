/**
 * Safe Declarative Compiler for FlatDesigner Design Knowledge v3.1.
 *
 * SECURITY INVARIANT:
 *   Strictly declarative compilation with zero dynamic code execution.
 *   All rules are mapped into an 8-tier taxonomy with strict separation between
 *   Hard Physical/Normative Constraints (Tiers 1-5) and Soft Ergonomic/Design Preferences (Tiers 6-8).
 */

export const TAXONOMY_TIERS = Object.freeze({
  1: { name: 'PHYSICAL_MANDATORY', mode: 'hard' },
  2: { name: 'NORMATIVE_VERIFIED', mode: 'hard' },
  3: { name: 'ENGINEERING_CONSTRAINT', mode: 'hard' },
  4: { name: 'MANUFACTURER_REQUIREMENT', mode: 'hard' },
  5: { name: 'USER_MANDATORY_FUNCTION', mode: 'hard' },
  6: { name: 'ERGONOMIC_RECOMMENDATION', mode: 'soft_penalty' },
  7: { name: 'DESIGN_PREFERENCE', mode: 'candidate_prior' },
  8: { name: 'AESTHETIC_CRITERION', mode: 'soft_bonus' },
});

function classifyRuleTier(rule, unverifiedRuleIds) {
  if (unverifiedRuleIds.has(rule.id) || rule.verification_status === 'unverified') {
    return { tier: 8, mode: 'advisory_only', quarantined: true };
  }
  const rt = String(rule.rule_type || '').toLowerCase();
  const sev = String(rule.severity || '').toLowerCase();
  const cat = String(rule.category || '').toLowerCase();

  if (rt.includes('physical') || sev === 'critical_physical') return { tier: 1, mode: 'hard', quarantined: false };
  if (rt.includes('normative') || rt.includes('code') || (sev === 'mandatory' && rule.jurisdiction)) {
    return { tier: 2, mode: 'hard', quarantined: false };
  }
  if (cat.includes('plumbing') || cat.includes('electrical') || cat.includes('ventilation') || cat.includes('heating')) {
    return { tier: 3, mode: sev === 'mandatory' ? 'hard' : 'soft_penalty', quarantined: false };
  }
  if (rt.includes('manufacturer')) return { tier: 4, mode: 'hard', quarantined: false };
  if (rt.includes('ergonomic') || cat.includes('accessibility') || sev === 'recommended') {
    // NEVER escalate ergonomic recommendations to hard constraints without justification!
    return { tier: 6, mode: 'soft_penalty', quarantined: false };
  }
  if (cat.includes('zoning') || cat.includes('pattern')) return { tier: 7, mode: 'candidate_prior', quarantined: false };
  return { tier: 8, mode: 'soft_bonus', quarantined: false };
}

/**
 * Compile loaded JSON artifacts from FlatDesigner_Design_Knowledge_v3.1.zip
 * into a deterministic, typed runtime knowledge bundle.
 */
export function compileKnowledgeBundle({
  designRules = { rules: [] },
  designPatterns = { patterns: [] },
  adjacencyMatrix = { pair_relationships: [] },
  compromises = { sequences: [] },
  unverified = { items: [] },
} = {}) {
  const unverifiedIds = new Set();
  for (const item of unverified.items || []) {
    for (const rid of item.affected_rules || []) unverifiedIds.add(rid);
  }

  const compiledRules = [];
  const quarantinedRules = [];

  for (const r of designRules.rules || []) {
    const cls = classifyRuleTier(r, unverifiedIds);
    const params = r.parameters || {};
    const entry = {
      ruleId: r.id,
      category: r.category,
      tier: cls.tier,
      mode: cls.mode,
      objects: Array.isArray(r.objects) ? r.objects : [],
      minMm: Number.isFinite(params.min_mm) ? params.min_mm : Number.isFinite(params.min_cm) ? params.min_cm * 10 : null,
      idealMm: Number.isFinite(params.ideal_mm) ? params.ideal_mm : Number.isFinite(params.ideal_cm) ? params.ideal_cm * 10 : null,
      maxMm: Number.isFinite(params.max_mm) ? params.max_mm : Number.isFinite(params.max_cm) ? params.max_cm * 10 : null,
      weight: cls.mode === 'soft_penalty' ? 1.0 : cls.mode === 'soft_bonus' ? 0.5 : 0.0,
    };
    if (cls.quarantined) quarantinedRules.push(entry);
    else compiledRules.push(entry);
  }

  // Build symmetric adjacency weight lookup map
  const adjacencyWeights = new Map();
  for (const rel of adjacencyMatrix.pair_relationships || []) {
    if (rel.source && rel.target && Number.isFinite(rel.score)) {
      const k1 = `${rel.source}|${rel.target}`;
      const k2 = `${rel.target}|${rel.source}`;
      adjacencyWeights.set(k1, rel.score);
      adjacencyWeights.set(k2, rel.score);
    }
  }

  return {
    version: designRules.version || '3.1.0',
    compiledRules,
    quarantinedRules,
    patterns: designPatterns.patterns || [],
    adjacencyWeights,
    compromiseLadder: compromises.sequences || [],
    getAdjacencyScore(roleA, roleB) {
      return adjacencyWeights.get(`${roleA}|${roleB}`) ?? 0;
    },
  };
}
