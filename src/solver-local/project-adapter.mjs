const arr = value => Array.isArray(value) ? value : [];
const clone = value => JSON.parse(JSON.stringify(value));
const n = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function projectToPlannerScene(project = {}) {
  const rooms = arr(project.rooms).map(room => ({
    id: String(room.id),
    name: room.name ?? '',
    points: arr(room.points).map(p => [n(p[0] ?? p.x), n(p[1] ?? p.y)]),
    ceiling: n(room.ceiling, 2700),
    width: n(room.width),
    height: n(room.height)
  }));
  const items = [];
  for (const room of arr(project.rooms)) {
    for (const item of arr(room.items)) {
      items.push({
        ...clone(item),
        roomId: String(room.id),
        semanticType: item.semanticType ?? item.type,
        w: n(item.w), d: n(item.d), h: n(item.h),
        x: item.x == null ? null : n(item.x),
        y: item.y == null ? null : n(item.y)
      });
    }
  }
  return {rooms, items, openings: arr(project.openings)};
}

export function plannerRequestFromProject(project, {scenario = 'owner-occupied', requirements = [], options = {}} = {}) {
  const scene = projectToPlannerScene(project);
  return {
    projectId: project.id == null ? null : String(project.id),
    projectSnapshot: scene,
    scenario, requirements, options
  };
}

export function applyPlannerVariant(project, variant, {replaceGenerated = false} = {}) {
  if (!variant || !Array.isArray(variant.items)) throw new TypeError('planner_variant_required');
  const next = clone(project);
  const byRoom = new Map(arr(next.rooms).map(room => [String(room.id), room]));
  if (replaceGenerated) {
    for (const room of arr(next.rooms)) room.items = arr(room.items).filter(item => item.generatedBy !== 'local-planner');
  }
  for (const item of variant.items) {
    const room = byRoom.get(String(item.roomId));
    if (!room) continue;
    const copy = clone(item);
    copy.generatedBy = 'local-planner';
    delete copy.roomId;
    const index = room.items.findIndex(existing => String(existing.id) === String(copy.id));
    if (index >= 0) room.items[index] = copy;
    else room.items.push(copy);
  }
  return next;
}
