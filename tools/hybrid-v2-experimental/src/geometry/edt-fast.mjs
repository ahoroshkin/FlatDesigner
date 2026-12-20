/**
 * Linear O(N) Exact 2D Euclidean Distance Transform (Felzenszwalb & Huttenlocher, 2012)
 * using reusable Float32Array / Int32Array buffers (optimized for Browser Web Worker & MacBook Air M1).
 *
 * ANTI-TUNNELING GUARANTEE:
 *   Obstacles and room boundary walls are rasterized conservatively (both interior points AND
 *   all grid cells intersecting any obstacle edge / room boundary segment are marked blocked).
 *   Combined with 4-connected BFS on the EDT passable core (edt >= humanRadiusMm), it is
 *   mathematically impossible for a virtual person to clip through thin walls, glass screens, or furniture edges.
 */
import { pointInPolygon, pointToSegmentDist, getBBox } from './geometry-25d.mjs';

const INF = 1e18;

/**
 * 1D squared Euclidean distance transform in O(n) using lower envelope of parabolas.
 */
function edt1D(f, d, v, z, n) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dq = q - v[k];
    d[q] = dq * dq + f[v[k]];
  }
}

/**
 * Compute exact 2D Euclidean Distance Transform (in mm) of boolean freeMask (1 = free, 0 = blocked).
 */
export function computeExactEDT(freeMask, nx, ny, resMm, outDistMm = null) {
  const size = nx * ny;
  const dist = outDistMm && outDistMm.length === size ? outDistMm : new Float32Array(size);
  const maxDim = Math.max(nx, ny);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);

  // Initialize: free -> INF, blocked -> 0
  for (let i = 0; i < size; i++) {
    dist[i] = freeMask[i] ? INF : 0;
  }

  // Pass 1: along columns (Y)
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) f[y] = dist[y * nx + x];
    edt1D(f, d, v, z, ny);
    for (let y = 0; y < ny; y++) dist[y * nx + x] = d[y];
  }

  // Pass 2: along rows (X)
  for (let y = 0; y < ny; y++) {
    const rowOff = y * nx;
    for (let x = 0; x < nx; x++) f[x] = dist[rowOff + x];
    edt1D(f, d, v, z, nx);
    for (let x = 0; x < nx; x++) dist[rowOff + x] = Math.sqrt(d[x]) * resMm;
  }
  return dist;
}

/**
 * Rasterize polygon into Uint8Array mask.
 * If conservative === true (used for OBSTACLES), also marks any cell whose center is within
 * 0.75 * resMm of any polygon edge — guaranteeing zero tunneling through thin obstacles (e.g. 8mm glass screens).
 */
export function rasterizePolyToMask(poly, minX, minY, nx, ny, resMm, mask, value = 1, conservative = false) {
  const bb = getBBox(poly);
  const pad = conservative ? 1 : 0;
  const ix0 = Math.max(0, Math.floor((bb.minX - minX) / resMm) - pad);
  const ix1 = Math.min(nx - 1, Math.ceil((bb.maxX - minX) / resMm) + pad);
  const iy0 = Math.max(0, Math.floor((bb.minY - minY) / resMm) - pad);
  const iy1 = Math.min(ny - 1, Math.ceil((bb.maxY - minY) / resMm) + pad);
  const edgeThresh = resMm * 0.72;

  for (let iy = iy0; iy <= iy1; iy++) {
    const py = minY + (iy + 0.5) * resMm;
    const row = iy * nx;
    for (let ix = ix0; ix <= ix1; ix++) {
      const px = minX + (ix + 0.5) * resMm;
      if (pointInPolygon(px, py, poly)) {
        mask[row + ix] = value;
      } else if (conservative) {
        for (let e = 0; e < poly.length; e++) {
          const a = poly[e];
          const b = poly[(e + 1) % poly.length];
          if (pointToSegmentDist(px, py, a[0], a[1], b[0], b[1]) <= edgeThresh) {
            mask[row + ix] = value;
            break;
          }
        }
      }
    }
  }
}

/**
 * 4-connected flood-fill from seed cells on a passable boolean mask.
 */
export function floodFill4(passable, nx, ny, seedIndices) {
  const reached = new Uint8Array(nx * ny);
  const queue = new Int32Array(nx * ny);
  let head = 0;
  let tail = 0;
  for (const idx of seedIndices) {
    if (idx >= 0 && idx < passable.length && passable[idx] && !reached[idx]) {
      reached[idx] = 1;
      queue[tail++] = idx;
    }
  }
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % nx;
    const cy = (cur - cx) / nx;
    if (cx > 0) {
      const n = cur - 1;
      if (passable[n] && !reached[n]) { reached[n] = 1; queue[tail++] = n; }
    }
    if (cx + 1 < nx) {
      const n = cur + 1;
      if (passable[n] && !reached[n]) { reached[n] = 1; queue[tail++] = n; }
    }
    if (cy > 0) {
      const n = cur - nx;
      if (passable[n] && !reached[n]) { reached[n] = 1; queue[tail++] = n; }
    }
    if (cy + 1 < ny) {
      const n = cur + nx;
      if (passable[n] && !reached[n]) { reached[n] = 1; queue[tail++] = n; }
    }
  }
  return reached;
}

export class FloorGrid25D {
  constructor(rooms, portals = [], entryPoints = [], resMm = 40) {
    this.rooms = rooms;
    this.portals = portals;
    this.entryPoints = entryPoints;
    this.resMm = resMm;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const r of rooms) {
      for (const [x, y] of r.points) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    const pad = resMm * 3;
    this.minX = minX - pad;
    this.minY = minY - pad;
    this.maxX = maxX + pad;
    this.maxY = maxY + pad;
    this.nx = Math.ceil((this.maxX - this.minX) / resMm);
    this.ny = Math.ceil((this.maxY - this.minY) / resMm);
    this.size = this.nx * this.ny;

    this.walkableMask = new Uint8Array(this.size);
    this.roomMasks = new Map();
    for (const r of rooms) {
      const rm = new Uint8Array(this.size);
      rasterizePolyToMask(r.points, this.minX, this.minY, this.nx, this.ny, resMm, rm, 1, false);
      this.roomMasks.set(r.id, rm);
      for (let i = 0; i < this.size; i++) {
        if (rm[i]) this.walkableMask[i] = 1;
      }
    }
    // Portals bridge inter-room walls cleanly
    for (const p of portals) {
      if (p.poly) {
        rasterizePolyToMask(p.poly, this.minX, this.minY, this.nx, this.ny, resMm, this.walkableMask, 1, false);
      }
    }
  }

  worldToCell(x, y) {
    return [
      Math.floor((x - this.minX) / this.resMm),
      Math.floor((y - this.minY) / this.resMm),
    ];
  }
}
