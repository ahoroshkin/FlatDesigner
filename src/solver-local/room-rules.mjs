import rules from './room-layout-rules.json' with {type:'json'};

const arr = value => Array.isArray(value) ? value : [];
const profile = roomType => rules.profiles[roomType] ?? {hard:[], soft:[]};

export function getRoomRules(roomType, scenario = 'owner-occupied') {
  const selected = profile(roomType);
  const scenarioRules = rules.scenarios[scenario] ?? rules.scenarios['owner-occupied'];
  return {roomType, scenario, hard:arr(selected.hard), soft:arr(selected.soft),
    scenario: {maxFurnitureDensity:scenarioRules.maxFurnitureDensity, priorities:arr(scenarioRules.priorities)}};
}

export function scoreRuleChecks({hardViolations = [], softViolations = [], roomArea = 0, furnitureArea = 0} = {}) {
  const density = roomArea > 0 ? furnitureArea / roomArea : 0;
  const hardPenalty = hardViolations.length * 1000;
  const softPenalty = softViolations.reduce((sum, item) => sum + (Number(item.priority) || 1), 0);
  return {valid: hardViolations.length === 0, density, hardViolations, softViolations,
    score: Math.max(0, 10000 - hardPenalty - softPenalty)};
}
