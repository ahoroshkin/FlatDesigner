export class PlannerProvider {
  constructor({id, generateRequirements, proposePlacements} = {}) {
    this.id = id == null ? 'unknown' : String(id);
    this.generateRequirements = typeof generateRequirements === 'function' ? generateRequirements : null;
    this.proposePlacements = typeof proposePlacements === 'function' ? proposePlacements : null;
  }
  describe() { return {id: this.id, network: this.id !== 'local', storesApiKey: false}; }
  async translateIntent(...args) {
    if (!this.generateRequirements) throw new Error('provider_intent_method_missing');
    return this.generateRequirements(...args);
  }
  async propose(...args) {
    if (!this.proposePlacements) throw new Error('provider_placement_method_missing');
    return this.proposePlacements(...args);
  }
}
export function createLocalProvider() {
  return new PlannerProvider({id: 'local', generateRequirements: async request => request,
    proposePlacements: async () => ({status: 'not_applicable', proposals: []})});
}
export function createExternalProvider({id, call} = {}) {
  if (typeof call !== 'function') throw new TypeError('external_provider_requires_call');
  return new PlannerProvider({id, generateRequirements: payload => call({operation: 'requirements', payload}),
    proposePlacements: payload => call({operation: 'placements', payload})});
}
