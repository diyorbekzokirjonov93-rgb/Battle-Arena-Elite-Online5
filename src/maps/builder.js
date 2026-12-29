import { Mesh, mat, PAT, rgb } from '../core/geometry.js';
import { M, rng } from '../core/math.js';

// Builds render geometry and collision boxes together so they never drift apart.
export class MapBuilder {
  constructor(seed, half) { this.mesh = new Mesh(); this.colliders = []; this.lights = []; this.half = half; this.rand = rng(seed); }
  solid(x, y, z, w, h, d) { this.colliders.push({ min: [x-w/2, y, z-d/2], max: [x+w/2, y+h, z+d/2] }); }
  // y is the BOTTOM of the block
  block(x, y, z, w, h, d, m, bevel = 0.05) { this.mesh.box(x, y+h/2, z, w, h, d, m, bevel); this.solid(x, y, z, w, h, d); }
  deco(x, y, z, w, h, d, m, ry = 0, bevel = 0.02) { this.mesh.box(x, y+h/2, z, w, h, d, m, bevel, ry); }
  lamp(x, y, z, color, r = 11, power = 1.6) {
    this.deco(x, y, z, 0.5, 0.1, 0.5, { c: color, r: 0.5, m: 0, e: 2.5, p: 0 });
    this.lights.push({ p: [x, y-0.2, z], r, c: color.map(v => v*power) });
  }
  ground(m, size) { this.mesh.box(0, -0.5, 0, size, 1, size, m, 0); }

  // Hollow building with door gaps and window bands. doors: subset of 'NSEW'.
  building(x, z, w, d, o = {}) {
    const { h = 3.6, wall, trim, floor, roof = true, doors = 'NS', dw = 2.6 } = o, t = 0.35;
    this.deco(x, 0, z, w, 0.04, d, floor || wall, 0, 0);
    const side = (dir) => {
      const horiz = dir === 'N' || dir === 'S', len = horiz ? w : d;
      const off = (dir === 'N' || dir === 'W') ? -1 : 1;
      const px = horiz ? x : x + off*(w/2 - t/2), pz = horiz ? z + off*(d/2 - t/2) : z;
      const seg = (a, b, y0, y1) => {
        const c = (a+b)/2, l = b-a;
        if (l > 0.05) this.block(horiz ? px+c : px, y0, horiz ? pz : pz+c, horiz ? l : t, y1-y0, horiz ? t : l, wall);
      };
      const gaps = doors.includes(dir) ? [[-dw/2, dw/2]] : [];
      // windows are real openings, so pulses pass through them
      if (len > 7) for (const s of [-1, 1]) gaps.push([s*len*0.32 - 0.75, s*len*0.32 + 0.75, true]);
      gaps.sort((a, b) => a[0]-b[0]);
      let cur = -len/2;
      for (const [a, b, win] of gaps) {
        seg(cur, a, 0, h);
        if (win) { seg(a, b, 0, 1.15); seg(a, b, 2.2, h); } else seg(a, b, 2.7, h);
        cur = b;
      }
      seg(cur, len/2, 0, h);
      if (trim) this.deco(px, h-0.25, pz, horiz ? len+0.1 : t+0.1, 0.18, horiz ? t+0.1 : len+0.1, trim);
    };
    'NSEW'.split('').forEach(side);
    if (roof) {
      this.block(x, h, z, w+0.4, 0.22, d+0.4, trim || wall);
      this.lamp(x, h-0.12, z, rgb(0xffe2b0), Math.max(w, d), 1.4);
      for (let i = 0; i < 2; i++) this.deco(x - w/4 + i*w/2, h+0.22, z, 1.1, 0.55, 1.1, mat(0x777f86, {m:0.6, r:0.5, p:PAT.METAL}));
    }
  }
  // Elevated deck with walkable stairs and railings.
  platform(x, z, w, d, y, m, rail, stairDir = 1) {
    this.block(x, y-0.2, z, w, 0.2, d, m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.block(x+sx*(w/2-0.2), 0, z+sz*(d/2-0.2), 0.22, y-0.2, 0.22, rail);
    const steps = Math.ceil(y/0.3), rise = y/steps;
    for (let i = 0; i < steps; i++)
      this.block(x + stairDir*(w/2 + (steps-i)*0.42 - 0.21), 0, z, 0.42, rise*(i+1), 1.8, m, 0.02);
    const bar = (bx, bz, bw, bd) => {
      this.deco(bx, y+1.0, bz, bw, 0.08, bd, rail);
      const n = Math.max(2, Math.round(Math.max(bw, bd)/1.6));
      for (let i = 0; i <= n; i++) this.deco(bx + (bw > bd ? -bw/2 + bw*i/n : 0), y, bz + (bd > bw ? -bd/2 + bd*i/n : 0), 0.07, 1.0, 0.07, rail);
    };
    bar(x, z-d/2+0.05, w, 0.08); bar(x, z+d/2-0.05, w, 0.08); bar(x - stairDir*(w/2-0.05), z, 0.08, d);
  }
  crate(x, z, s, m, edge, y = 0) {
    this.block(x, y, z, s, s, s, m, 0.06);
    for (const dy of [0.04, s-0.14]) this.deco(x, y+dy, z, s+0.04, 0.1, s+0.04, edge);
  }
  barrel(x, z, m, band) {
    this.mesh.tube(M.trs(x, 0, z), 0.42, 0.42, 1.15, m, 14);
    for (const y of [0.2, 0.9]) this.mesh.tube(M.trs(x, y, z), 0.45, 0.45, 0.08, band, 14, false);
    this.solid(x, 0, z, 0.8, 1.15, 0.8);
  }
  barrier(x, z, len, alongX, m, stripe) {
    const w = alongX ? len : 0.7, d = alongX ? 0.7 : len;
    this.block(x, 0, z, w, 0.45, d, m, 0.12);
    this.block(x, 0.45, z, alongX ? len : 0.34, 0.75, alongX ? 0.34 : len, m, 0.1);
    if (stripe) this.deco(x, 0.98, z, alongX ? len*0.9 : 0.37, 0.12, alongX ? 0.37 : len*0.9, stripe);
  }
  perimeter(h, m, cap) {
    const H = this.half;
    for (const s of [-1, 1]) {
      this.block(0, 0, s*(H+0.5), 2*H+2, h, 1, m); this.block(s*(H+0.5), 0, 0, 1, h, 2*H, m);
      this.deco(0, h, s*(H+0.5), 2*H+2, 0.25, 1.2, cap); this.deco(s*(H+0.5), h, 0, 1.2, 0.25, 2*H, cap);
      for (let i = -H; i <= H; i += 8) { this.deco(i, 0, s*(H-0.05), 0.5, h, 0.3, cap); this.deco(s*(H-0.05), 0, i, 0.3, h, 0.5, cap); }
    }
  }
  objectiveRing(color) {
    for (let i = 0; i < 24; i++) {
      const a = i/24*Math.PI*2;
      this.deco(Math.sin(a)*4.5, 0.02, Math.cos(a)*4.5, 0.8, 0.05, 0.14, { c: rgb(color), r: 0.5, m: 0, e: 1.2, p: 0 }, a);
    }
  }
}

MapBuilder.prototype.finish = function (info) {
  info.env.lights = this.lights;
  info.spawns = info.spawns.map(team => team.map(([x, z]) => [x, 0, z]));
  return { ...info, half: this.half, mesh: this.mesh, colliders: this.colliders };
};
