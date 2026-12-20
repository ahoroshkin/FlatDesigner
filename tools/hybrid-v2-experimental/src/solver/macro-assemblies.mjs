/**
 * Universal Semantic Macro-Assembly Builder.
 * Replaces hardcoded galerny-groups.json with role-based local coordinate assemblies.
 */
import { getLocalBasis, normalizeAngleDeg, resizeItem } from '../semantics/coordinate-frame.mjs';

export function buildMacroUnits(items) {
  const byId = new Map(items.map((it) => [it.id, it]));
  const children = new Map();
  const attached = new Set();

  // 1. Explicit parentId links
  for (const it of items) {
    if (it.parentId && byId.has(it.parentId)) {
      if (!children.has(it.parentId)) children.set(it.parentId, []);
      children.get(it.parentId).push(it.id);
      attached.add(it.id);
    }
  }

  // 2. Semantic groupId clustering (anchor = largest floor footprint in the group)
  const byGroup = new Map();
  for (const it of items) {
    if (!attached.has(it.id) && it.groupId) {
      if (!byGroup.has(it.groupId)) byGroup.set(it.groupId, []);
      byGroup.get(it.groupId).push(it.id);
    }
  }
  for (const memberIds of byGroup.values()) {
    if (memberIds.length <= 1) continue;
    const anchorId = memberIds.reduce((best, id) => {
      const a = byId.get(best);
      const b = byId.get(id);
      return b.w * b.d > a.w * a.d ? id : best;
    }, memberIds[0]);
    for (const id of memberIds) {
      if (id !== anchorId) {
        if (!children.has(anchorId)) children.set(anchorId, []);
        children.get(anchorId).push(id);
        attached.add(id);
      }
    }
  }

  const rootIds = items.filter((it) => !attached.has(it.id)).map((it) => it.id);
  return { rootIds, children, byId };
}

/**
 * Instantiate a macro-assembly at world pose (x, y, angleDeg) with optional resize of root.
 * Uses canonical local basis { u = right, v = front } so facades NEVER invert!
 */
export function instantiateMacro(rootId, pose, children, byId) {
  const baseRoot = byId.get(rootId);
  let root = { ...baseRoot, x: pose.x, y: pose.y, angleDeg: normalizeAngleDeg(pose.angleDeg) };
  if (pose.w != null && pose.d != null && (pose.w !== baseRoot.w || pose.d !== baseRoot.d)) {
    root = resizeItem(root, pose.w, pose.d, root.h);
  }

  const { u, v } = getLocalBasis(root.angleDeg, Boolean(root.mirroredX));
  const placed = [root];
  const chIds = children.get(rootId) || [];

  const chairs = chIds.filter((id) => byId.get(id).type === 'chair');
  const nightstands = chIds.filter((id) => byId.get(id).type === 'nstand');
  const builtIns = chIds.filter((id) => byId.get(id).mountType === 'built_in');
  const others = chIds.filter(
    (id) => !chairs.includes(id) && !nightstands.includes(id) && !builtIns.includes(id)
  );

  // Dining table + tucked chairs (chairs face inward toward table center, back outward)
  if (root.type === 'dtable' || root.type === 'dtableR') {
    chairs.forEach((cid, idx) => {
      const ch = byId.get(cid);
      const sideSign = chairs.length === 4 ? (idx < 2 ? -1 : 1) : (idx % 2 === 0 ? -1 : 1);
      const colSign = chairs.length === 4 ? (idx % 2 === 0 ? -1 : 1) : 0;
      const along = colSign * Math.min(root.w * 0.26, 360);
      const out = sideSign * (root.d * 0.5 + ch.d * 0.18);
      // Chair front (+v) faces INTO the table -> opposite of sideSign * v
      const chairAngle = normalizeAngleDeg(root.angleDeg + (sideSign > 0 ? 180 : 0));
      placed.push({
        ...ch,
        x: root.x + u[0] * along + v[0] * out,
        y: root.y + u[1] * along + v[1] * out,
        angleDeg: chairAngle,
      });
    });
  } else if (root.type === 'desk' || root.type === 'vanity') {
    for (const cid of chairs) {
      const ch = byId.get(cid);
      const out = root.d * 0.5 + ch.d * 0.2;
      placed.push({
        ...ch,
        x: root.x + v[0] * out,
        y: root.y + v[1] * out,
        angleDeg: normalizeAngleDeg(root.angleDeg + 180),
      });
    }
  }

  // Bed + nightstands flush to back wall beside headboard
  nightstands.forEach((nid, idx) => {
    const ns = byId.get(nid);
    const sideSign = idx % 2 === 0 ? -1 : 1;
    const along = sideSign * (root.w * 0.5 + ns.w * 0.5 + 30);
    const backShift = -(root.d * 0.5 - ns.d * 0.5);
    placed.push({
      ...ns,
      x: root.x + u[0] * along + v[0] * backShift,
      y: root.y + u[1] * along + v[1] * backShift,
      angleDeg: root.angleDeg,
    });
  });

  // An explicit host can contain an appliance. A shared macro with a
  // sink or hob as its root represents adjacent units, not an enclosure.
  const sourceBasis = getLocalBasis(baseRoot.angleDeg, Boolean(baseRoot.mirroredX));
  let nextEdge = root.w / 2;
  for (const bid of builtIns) {
    const bi = byId.get(bid);
    const dx = bi.x - baseRoot.x, dy = bi.y - baseRoot.y;
    let along = dx * sourceBasis.u[0] + dy * sourceBasis.u[1];
    const front = dx * sourceBasis.v[0] + dy * sourceBasis.v[1];
    if (Math.hypot(dx, dy) < 1 && bi.parentId !== rootId) {
      along = nextEdge + bi.w / 2;
      nextEdge += bi.w;
    }
    placed.push({...bi,x:root.x+u[0]*along+v[0]*front,
      y:root.y+u[1]*along+v[1]*front,
      angleDeg:normalizeAngleDeg(root.angleDeg+bi.angleDeg-baseRoot.angleDeg)});
  }

  // Remaining coupled items (dryer/basin stacked on washer, bathscr on bath, coffee table in front of sofa, inst behind wc, tv over tvst)
  for (const oid of others) {
    const o = byId.get(oid);
    let x = root.x;
    let y = root.y;
    let ang = root.angleDeg;
    if (o.type === 'dryer' || o.type === 'basin') {
      // Vertically stacked directly above washer
    } else if (o.type === 'bathscr' || o.type === 'bcurt') {
      x = root.x - u[0] * (root.w * 0.22) + v[0] * (root.d * 0.5 - 15);
      y = root.y - u[1] * (root.w * 0.22) + v[1] * (root.d * 0.5 - 15);
    } else if (o.type === 'coffee' || o.type === 'coffeeR') {
      const dist = root.d * 0.5 + 420 + o.d * 0.5;
      x = root.x + v[0] * dist;
      y = root.y + v[1] * dist;
    } else if (o.type === 'inst' && (root.type === 'wc' || root.type === 'bidet')) {
      const back = -(root.d * 0.5 + o.d * 0.5);
      x = root.x + v[0] * back;
      y = root.y + v[1] * back;
    } else if (o.type === 'tv' || o.type === 'mirrcab' || o.type === 'mirror' || o.type === 'kmodw' || o.type === 'bmix') {
      const back = -(root.d * 0.5 - o.d * 0.5);
      x = root.x + v[0] * back;
      y = root.y + v[1] * back;
    } else {
      const out = root.d * 0.5 + o.d * 0.5 + 100;
      x = root.x + v[0] * out;
      y = root.y + v[1] * out;
    }
    const mount = o.type === 'bathscr' && root.type === 'bath' ? {zMin:root.zMax,zMax:root.zMax+o.h} : {};
    placed.push({ ...o, ...mount, x, y, angleDeg: ang });
  }

  return placed;
}
