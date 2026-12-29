import { M, cross, dot, norm } from './math.js';
export const PAT = { PLAIN:0, CONCRETE:1, METAL:2, SAND:3, GRASS:4, WOOD:5, FABRIC:6, CORRUGATED:7, FOLIAGE:8 };
export const STRIDE = 13; // position, normal, color, material(rough, metal, emissive, pattern)

export const rgb = (hex) => [16, 8, 0].map(s => Math.pow(((hex >> s) & 255) / 255, 2.2));
export const mat = (hex, o = {}) => ({ c: rgb(hex), r: o.r ?? 0.8, m: o.m ?? 0, e: o.e ?? 0, p: o.p ?? PAT.PLAIN });

export class Mesh {
  constructor() { this.v = []; }
  vert(p, n, m) { this.v.push(p[0],p[1],p[2], n[0],n[1],n[2], m.c[0],m.c[1],m.c[2], m.r,m.m,m.e,m.p); }
  tri(a, b, c, na, nb, nc, m) { this.vert(a,na,m); this.vert(b,nb,m); this.vert(c,nc,m); }
  // Flat polygon of a convex solid centred at `o`; the normal is oriented outward.
  face(pts, m, o) {
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    if (dot(n, sub(pts[0], o)) < 0) n = [-n[0], -n[1], -n[2]];
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i+1], n, n, n, m);
  }
  // Chamfered box centred at (x,y,z). Chamfered edges catch light and avoid the "plain cube" look.
  box(x, y, z, w, h, d, m, bevel = 0.04, ry = 0) {
    const hw = w/2, hh = h/2, hd = d/2, b = Math.min(bevel, hw*0.45, hh*0.45, hd*0.45);
    const T = M.trs(x, y, z, ry), o = [x, y, z];
    const P = (sx, sy, sz, axis) => M.point(T,
      sx * (axis === 0 ? hw : hw - b), sy * (axis === 1 ? hh : hh - b), sz * (axis === 2 ? hd : hd - b));
    const S = [-1, 1];
    for (const s of S) {
      this.face([P(s,-1,-1,0), P(s,1,-1,0), P(s,1,1,0), P(s,-1,1,0)], m, o);
      this.face([P(-1,s,-1,1), P(1,s,-1,1), P(1,s,1,1), P(-1,s,1,1)], m, o);
      this.face([P(-1,-1,s,2), P(1,-1,s,2), P(1,1,s,2), P(-1,1,s,2)], m, o);
    }
    if (b > 0.001) {
      for (const a of S) for (const c of S) {
        this.face([P(a,c,-1,0), P(a,c,1,0), P(a,c,1,1), P(a,c,-1,1)], m, o);
        this.face([P(a,-1,c,0), P(a,1,c,0), P(a,1,c,2), P(a,-1,c,2)], m, o);
        this.face([P(-1,a,c,1), P(1,a,c,1), P(1,a,c,2), P(-1,a,c,2)], m, o);
      }
      for (const a of S) for (const c of S) for (const e of S)
        this.face([P(a,c,e,0), P(a,c,e,1), P(a,c,e,2)], m, o);
    }
    return this;
  }
  // Tapered cylinder along local +Y from 0 to h, transformed by T.
  tube(T, r0, r1, h, m, seg = 10, caps = true) {
    const slope = (r0 - r1) / h;
    const nrm = (a) => norm(sub(M.point(T, Math.cos(a), slope, Math.sin(a)), M.point(T, 0, 0, 0)));
    const ring = (a, r, y) => M.point(T, Math.cos(a)*r, y, Math.sin(a)*r);
    const c0 = M.point(T,0,0,0), c1 = M.point(T,0,h,0), up = norm(sub(c1, c0)), dn = up.map(v => -v);
    for (let i = 0; i < seg; i++) {
      const a = i/seg*Math.PI*2, b = (i+1)/seg*Math.PI*2, na = nrm(a), nb = nrm(b);
      this.tri(ring(a,r0,0), ring(b,r0,0), ring(b,r1,h), na, nb, nb, m);
      this.tri(ring(a,r0,0), ring(b,r1,h), ring(a,r1,h), na, nb, na, m);
      if (caps) {
        this.tri(c0, ring(a,r0,0), ring(b,r0,0), dn, dn, dn, m);
        this.tri(c1, ring(a,r1,h), ring(b,r1,h), up, up, up, m);
      }
    }
    return this;
  }
  ellipsoid(x, y, z, rx, ry, rz, m, seg = 12, rings = 8, jitter = 0, rand = Math.random) {
    const g = [];
    for (let j = 0; j <= rings; j++) {
      const t = j/rings*Math.PI, row = [];
      for (let i = 0; i < seg; i++) {
        const a = i/seg*Math.PI*2, k = j === 0 || j === rings ? 1 : 1 + (rand()-0.5)*jitter;
        const u = [Math.sin(t)*Math.cos(a), Math.cos(t), Math.sin(t)*Math.sin(a)];
        row.push({ p: [x+u[0]*rx*k, y+u[1]*ry*k, z+u[2]*rz*k], n: norm([u[0]/rx, u[1]/ry, u[2]/rz]) });
      }
      g.push(row);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = g[j][i], b = g[j][(i+1)%seg], c = g[j+1][(i+1)%seg], d = g[j+1][i];
      this.tri(a.p, b.p, c.p, a.n, b.n, c.n, m);
      this.tri(a.p, c.p, d.p, a.n, c.n, d.n, m);
    }
    return this;
  }
}
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
