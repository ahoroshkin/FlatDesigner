import {fitWallRunSequence} from './fit-wall-runs.mjs';
/* Adapter for measured-fit engines. The engine is injected so the browser build
 * can use a Worker module and Node benchmarks can use the same contract. */
const clone = value => JSON.parse(JSON.stringify(value));
const arr = value => Array.isArray(value) ? value : [];
const roomMap = rooms => new Map(arr(rooms).map(room => [String(room.id), room]));

function matchingCatalog(catalog, requirement) {
  return arr(catalog).filter(item => {
    const type = String(item.semanticType ?? item.type ?? '');
    const roomOk = item.roomId == null || requirement.roomId == null ||
      String(item.roomId) === String(requirement.roomId);
    return roomOk && (type === requirement.semanticType ||
      arr(item.tags).includes(requirement.semanticType));
  });
}

export function createMeasuredGenerator({fitWallRuns, rooms = [], catalog = [], options = {}} = {}) {
  const engine = typeof fitWallRuns === 'function'
    ? fitWallRuns
    : async (room, items, fitOptions) => {
        const fitted = fitWallRunSequence(room, fitOptions.others ?? [], items, fitOptions);
        return fitted.acceptedForProject ? [fitted] : [];
      };
  const roomsById = roomMap(rooms);
  return async request => {
    const current = arr(request.projectSnapshot?.items);
    const candidates = [];
    const unresolved = [];
    const groups = new Map();

    for (const requirement of request.requirements) {
      const room = roomsById.get(String(requirement.roomId));
      const source = matchingCatalog(catalog, requirement);
      if (!room || source.length < requirement.quantity) {
        unresolved.push({code: 'catalog_or_room_missing', requirementId: requirement.id});
        continue;
      }
      const key = String(requirement.roomId) + '|' + requirement.semanticType;
      const group = groups.get(key) ?? {room, requirement, items: []};
      group.items.push(...source.slice(0, requirement.quantity).map(clone));
      groups.set(key, group);
    }

    for (const group of groups.values()) {
      const fitted = await engine(group.room, group.items, {
        others: current,
        mode: options.mode ?? 'mixed',
        step: options.step ?? 25,
        maxFiller: options.maxFiller ?? 0,
        leftGap: options.leftGap,
        rightGap: options.rightGap,
        backGap: options.backGap
      });
      const accepted = arr(fitted).filter(candidate => candidate.acceptedForProject !== false);
      if (!accepted.length) {
        unresolved.push({code: 'measured_fit_not_found', requirementId: group.requirement.id,
          roomId: group.room.id});
        continue;
      }
      for (const candidate of accepted.slice(0, options.maxCandidatesPerGroup ?? 3)) {
        const ids = new Set(candidate.items.map(item => String(item.id)));
        candidates.push({
          id: 'measured-' + group.requirement.id + '-' + candidates.length,
          items: [...current.filter(item => !ids.has(String(item.id))), ...candidate.items],
          unresolved: [],
          warnings: candidate.filler ? [{code: 'unfilled_width', mm: candidate.filler}] : [],
          measured: {roomId: group.room.id, width: candidate.width, filler: candidate.filler ?? 0}
        });
      }
    }

    if (!candidates.length) return [{id: 'measured-empty', items: current.map(clone), unresolved, warnings: []}];
    return candidates.map(candidate => ({...candidate, unresolved, acceptedForProject: true}));
  };
}
