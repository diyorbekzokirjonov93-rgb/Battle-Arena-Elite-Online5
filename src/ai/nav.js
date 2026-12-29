// Grid navigation on the ground floor with A* and path smoothing.
export class NavGrid {
  constructor(colliders, half) {
    this.half = half; const n = this.n = Math.floor(half*2);
    this.blocked = new Uint8Array(n*n);
    for (const c of colliders) {
      if (c.min[1] > 1.6 || c.max[1] <= 0.46) continue;
      const x0 = this.idx(c.min[0]-0.4), x1 = this.idx(c.max[0]+0.4), z0 = this.idx(c.min[2]-0.4), z1 = this.idx(c.max[2]+0.4);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const cx = this.pos(x), cz = this.pos(z);
        if (cx > c.min[0]-0.4 && cx < c.max[0]+0.4 && cz > c.min[2]-0.4 && cz < c.max[2]+0.4) this.blocked[z*n+x] = 1;
      }
    }
  }
  idx(v) { return Math.max(0, Math.min(this.n-1, Math.floor(v + this.half))); }
  pos(i) { return i - this.half + 0.5; }
  free(x, z) { return x >= 0 && z >= 0 && x < this.n && z < this.n && !this.blocked[z*this.n+x]; }
  nearestFree(x, z) {
    for (let r = 0; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++)
      if (this.free(x+dx, z+dz)) return [x+dx, z+dz];
    return [x, z];
  }
  clearLine(ax, az, bx, bz) {
    const d = Math.hypot(bx-ax, bz-az), steps = Math.ceil(d/0.4);
    for (let i = 1; i <= steps; i++) {
      const t = i/steps;
      if (!this.free(this.idx(ax+(bx-ax)*t), this.idx(az+(bz-az)*t))) return false;
    }
    return true;
  }
  path(from, to) {
    const n = this.n;
    const [sx, sz] = this.nearestFree(this.idx(from[0]), this.idx(from[2]));
    const [gx, gz] = this.nearestFree(this.idx(to[0]), this.idx(to[2]));
    const start = sz*n+sx, goal = gz*n+gx;
    const g = new Float32Array(n*n).fill(Infinity), came = new Int32Array(n*n).fill(-1), closed = new Uint8Array(n*n), heap = [];
    const push = (node, f) => {
      let i = heap.push([f, node]) - 1;
      while (i > 0) { const p = (i-1) >> 1; if (heap[p][0] <= f) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0;;) {
          let m = i; const l = i*2+1, r = l+1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
        }
      }
      return top[1];
    };
    g[start] = 0; push(start, 0);
    while (heap.length) {
      const cur = pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % n, cz = (cur/n) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const x = cx+dx, z = cz+dz;
        if (!this.free(x, z) || (dx && dz && (!this.free(cx+dx, cz) || !this.free(cx, cz+dz)))) continue;
        const id = z*n+x, cost = g[cur] + (dx && dz ? 1.414 : 1);
        if (cost < g[id]) { g[id] = cost; came[id] = cur; push(id, cost + Math.hypot(x-gx, z-gz)); }
      }
    }
    if (came[goal] < 0) return [];
    const raw = [];
    for (let c = goal; c !== start && c >= 0; c = came[c]) raw.push([this.pos(c % n), this.pos((c/n) | 0)]);
    raw.reverse();
    const out = []; let ax = from[0], az = from[2];
    for (let i = 0; i < raw.length; i++) {
      if (i === raw.length-1 || !this.clearLine(ax, az, raw[i+1][0], raw[i+1][1])) { out.push(raw[i]); [ax, az] = raw[i]; }
    }
    return out;
  }
}
