export const LOCAL_PLANNER_SCHEMA = 'local-planner/1';
const obj = value => value && typeof value === 'object' ? value : {};
const arr = value => Array.isArray(value) ? value : [];
export function normalizePlannerRequest(input = {}) {
  const s = obj(input), snap = obj(s.projectSnapshot ?? s.scene);
  const requirements = arr(s.requirements).map((v, i) => {
    const r = obj(v);
    return {id: String(r.id ?? ('requirement-' + (i + 1))), roomId: r.roomId == null ? null : String(r.roomId),
      semanticType: String(r.semanticType ?? r.type ?? 'generic'),
      priority: r.priority === 'optional' ? 'optional' : 'required',
      sizePolicy: ['catalog_fixed','resizable','custom_allowed'].includes(r.sizePolicy) ? r.sizePolicy : 'catalog_fixed',
      quantity: Number.isInteger(r.quantity) && r.quantity > 0 ? r.quantity : 1,
      catalogQuery: r.catalogQuery == null ? null : String(r.catalogQuery),
      preferred: obj(r.preferred), constraints: obj(r.constraints)};
  });
  return {schema: LOCAL_PLANNER_SCHEMA, mode: ['ai','hybrid'].includes(s.mode) ? s.mode : 'local',
    projectId: s.projectId == null ? null : String(s.projectId), projectSnapshot: snap,
    scenario: String(s.scenario ?? 'custom'), requirements,
    options: {maxVariants: Number.isInteger(s.options?.maxVariants) && s.options.maxVariants > 0 ? Math.min(s.options.maxVariants, 10) : 3,
      allowCustomFurniture: s.options?.allowCustomFurniture === true, completeKitchen: s.options?.completeKitchen === true, strict: s.options?.strict !== false},
    provenance: {source: 'ui', provider: null}};
}
export function createPlannerResult({request, status = 'infeasible', variants = [], warnings = [], unresolved = []} = {}) {
  return {schema: LOCAL_PLANNER_SCHEMA, status, provenance: {source: 'local', provider: null, apiKeyUsed: false},
    request: request ? normalizePlannerRequest(request) : null, variants: arr(variants), warnings: arr(warnings),
    unresolved: arr(unresolved), acceptedForProject: status === 'ready' && unresolved.length === 0 && arr(variants).some(v=>v.requiresReview!==true&&v.acceptedForProject!==false),
    generatedAt: new Date().toISOString()};
}
