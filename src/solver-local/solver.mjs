import {createPlannerResult, normalizePlannerRequest} from './contracts.mjs';
import {validateCandidate} from './validator.mjs';
const clone = x => JSON.parse(JSON.stringify(x));
function fallbackCandidates(request, {catalog = []} = {}) {
  const current = Array.isArray(request.projectSnapshot?.items) ? request.projectSnapshot.items : [];
  const selected = [];
  for (const r of request.requirements) {
    const matches = catalog.filter(x => String(x.semanticType ?? x.type ?? '') === r.semanticType &&
      (x.roomId == null || r.roomId == null || String(x.roomId) === r.roomId));
    for (let n=0;n<Math.min(r.quantity,matches.length);n++) selected.push(matches[n]);
  }
  const ids = new Set(current.map(x => String(x.id))), items = current.map(clone);
  let cursor = 0;
  for (const source of selected) if (!ids.has(String(source.id))) {
    const item = {...clone(source), x:Number.isFinite(source.x) ? source.x : cursor + source.w/2,
      y:Number.isFinite(source.y) ? source.y : source.d/2};
    items.push(item); cursor += (item.w || 0) + 10;
  }
  return [{id:'local-fallback-1', items, unresolved:[], warnings:['fallback_sequential_placement']}];
}
export async function solveLocal(input, {catalog = [], generateCandidates = fallbackCandidates, evaluateRules = null} = {}) {
  const request = normalizePlannerRequest(input);
  const candidates = await generateCandidates(request, {catalog});
  const variants = [], unresolved = [];
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    const validation = validateCandidate(candidate, request.projectSnapshot, {...request.options,requirements:request.requirements});
    const ruleCheck = typeof evaluateRules === 'function' ? await evaluateRules(candidate, request) : null;
    const rulesValid = !ruleCheck || ruleCheck.valid !== false;
    if (validation.valid && rulesValid) variants.push({...candidate, validation, ruleCheck, source:'local'});
    else {
      const ruleIssues = rulesValid ? [] : [{code:'room_rule_violation', details:ruleCheck}];
      unresolved.push(...[...validation.issues, ...validation.unresolved, ...ruleIssues]
        .map(issue => ({...issue, variant:candidate.id ?? null})));
    }
  }
  return createPlannerResult({request, status:variants.length ? 'ready' : 'infeasible',
    variants:variants.slice(0, request.options.maxVariants), unresolved:variants.length?[]:unresolved,
    warnings:variants.flatMap(v => v.warnings ?? [])});
}
