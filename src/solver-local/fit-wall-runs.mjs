const arr = value => Array.isArray(value) ? value : [];
const num = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clone = value => JSON.parse(JSON.stringify(value));

function roomBounds(room = {}) {
  if (Number(room.width) > 0 && Number(room.height) > 0) return {x: 0, y: 0, w: Number(room.width), h: Number(room.height)};
  if (Number(room.w) > 0 && Number(room.d) > 0) return {x: 0, y: 0, w: Number(room.w), h: Number(room.d)};
  const points = arr(room.points);
  if (points.length < 3) return null;
  const xs = points.map(p => num(p[0] ?? p.x)), ys = points.map(p => num(p[1] ?? p.y));
  return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)};
}

function itemBox(item = {}) {
  const w = Math.max(1, num(item.w, num(item.width, 0)));
  const d = Math.max(1, num(item.d, num(item.depth, 0)));
  return {w, d};
}

function overlaps(a, b, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
    a.y < b.y + b.d + gap && a.y + a.d + gap > b.y;
}

function candidateForWall(room, items, source, wall, options) {
  const bounds = roomBounds(room);
  if (!bounds) return null;
  const gap = Math.max(0, num(options.gap, 20));
  const backGap = Math.max(0, num(options.backGap, 0));
  const {w, d} = itemBox(source);
  const horizontal = wall === 'north' || wall === 'south';
  const run = horizontal ? bounds.w : bounds.h;
  const depth = horizontal ? d : w;
  const length = horizontal ? w : d;
  if (length > run + 0.001) return null;
  const fixed = [];
  for (const raw of arr(items)) {
    const b = itemBox(raw);
    fixed.push({
      x: num(raw.x) - b.w / 2,
      y: num(raw.y) - b.d / 2,
      w: b.w, d: b.d
    });
  }
  const span = [];
  for (const b of fixed) {
    const onNorth = b.y < bounds.y + depth + gap && b.y + b.d > bounds.y - gap;
    const onSouth = b.y + b.d > bounds.y + bounds.h - depth - gap && b.y < bounds.y + bounds.h + gap;
    const onWest = b.x < bounds.x + depth + gap && b.x + b.w > bounds.x - gap;
    const onEast = b.x + b.w > bounds.x + bounds.w - depth - gap && b.x < bounds.x + bounds.w + gap;
    if (horizontal && ((wall === 'north' && onNorth) || (wall === 'south' && onSouth))) {
      span.push([Math.max(0, b.x - gap), Math.min(run, b.x + b.w + gap)]);
    }
    if (!horizontal && ((wall === 'west' && onWest) || (wall === 'east' && onEast))) {
      span.push([Math.max(0, b.y - gap), Math.min(run, b.y + b.d + gap)]);
    }
  }
  span.sort((a, b) => a[0] - b[0]);
  const free = [];
  let cursor = 0;
  for (const [a, b] of span) {
    if (a - cursor >= length - 0.001) free.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (run - cursor >= length - 0.001) free.push([cursor, run]);
  if (!span.length) free.push([0, run]);
  const preferred = options.preferStart === 'end' ? [...free].reverse() : free;
  const slot = preferred.find(([a, b]) => b - a >= length - 0.001);
  if (!slot) return null;
  const at = slot[0] + (slot[1] - slot[0] - length) / 2;
  const placed = clone(source);
  placed.x = horizontal ? bounds.x + at + w / 2 : bounds.x + bounds.w - depth - backGap - w / 2;
  placed.y = horizontal ? (wall === 'north' ? bounds.y + backGap + d / 2 : bounds.y + bounds.h - backGap - d / 2)
    : bounds.y + at + d / 2;
  placed.rot = horizontal ? 0 : 90;
  placed.rotation = placed.rot;
  const placedBox = {x: placed.x - w / 2, y: placed.y - d / 2, w, d};
  if (fixed.some(f => overlaps(placedBox, f, gap))) return null;
  return {item: placed, wall, slot: [slot[0], slot[1]], filler: Math.max(0, slot[1] - slot[0] - length)};
}

export function fitWallRun(room, existing = [], sources = [], options = {}) {
  const walls = arr(options.walls).length ? arr(options.walls) : ['north', 'south', 'west', 'east'];
  const candidates = [];
  for (const source of arr(sources)) {
    for (const wall of walls) {
      const result = candidateForWall(room, existing, source, wall, options);
      if (result) candidates.push({...result, score: result.filler + (wall === 'north' ? 0 : 10)});
    }
  }
  return candidates.sort((a, b) => a.score - b.score).slice(0, Math.max(1, num(options.maxCandidates, 8)));
}

export function fitWallRunSequence(room, existing = [], sources = [], options = {}) {
  const ordered = [...arr(sources)].sort((a, b) => itemBox(b).w - itemBox(a).w);
  const result = [];
  const occupied = [...arr(existing)];
  for (const source of ordered) {
    const candidates = fitWallRun(room, occupied, [source], options);
    if (!candidates.length) return {acceptedForProject: false, unresolved: [{code: 'wall_run_no_slot', itemId: source.id ?? null}], items: occupied};
    const best = candidates[0];
    result.push(best);
    occupied.push(best.item);
  }
  const filler = result.reduce((sum, item) => sum + item.filler, 0);
  return {acceptedForProject: true, items: occupied, placements: result, filler};
}
