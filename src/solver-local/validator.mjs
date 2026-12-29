const finite = n => Number.isFinite(n);
const bounds = i => ({left: i.x - i.w/2, right: i.x + i.w/2, top: i.y - i.d/2, bottom: i.y + i.d/2});
const overlaps = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left) > 0 &&
  Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top) > 0;
export function validateCandidate(candidate = {}, snapshot = {}, {strict = true} = {}) {
  const items = Array.isArray(candidate.items) ? candidate.items : [], issues = [], seen = new Set();
  for (const i of items) {
    if (!i || !i.id || seen.has(i.id)) issues.push({code:'duplicate_or_missing_id', item:i?.id ?? null});
    seen.add(i?.id);
    if (!['x','y','w','d','h'].every(k => finite(i?.[k])) || i.w <= 0 || i.d <= 0 || i.h <= 0)
      issues.push({code:'invalid_dimensions', item:i?.id ?? null});
  }
  for (let a=0;a<items.length;a++) for (let b=a+1;b<items.length;b++)
    if (overlaps(bounds(items[a]),bounds(items[b]))) issues.push({code:'physical_collision', items:[items[a].id,items[b].id]});
  for (const i of items) for (const o of Array.isArray(snapshot.openings) ? snapshot.openings : [])
    if (i.roomId && o.roomId && i.roomId === o.roomId && ['x','y','w','d'].every(k=>finite(o[k])) &&
        overlaps(bounds(i),bounds(o))) issues.push({code:'opening_overlap', items:[i.id,o.id ?? null]});
  const unresolved = Array.isArray(candidate.unresolved) ? candidate.unresolved : [];
  return {valid: issues.length === 0 && (!strict || unresolved.length === 0), issues,
    warnings: Array.isArray(candidate.warnings) ? candidate.warnings : [], unresolved};
}
