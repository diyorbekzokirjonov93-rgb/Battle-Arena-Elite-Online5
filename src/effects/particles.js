export class Particles {
  constructor() { this.list = []; this.beams = []; this.density = 1; }
  clear() { this.list.length = 0; this.beams.length = 0; }
  burst(p, color, n, speed = 3, size = 0.07, life = 0.45, gravity = 6) {
    for (let i = 0; i < n*this.density; i++) this.list.push({
      p: [...p], v: [(Math.random()-0.5)*speed*2, (Math.random()-0.3)*speed*1.5, (Math.random()-0.5)*speed*2],
      c: color, size: size*(0.6+Math.random()*0.8), life, max: life, gravity });
  }
  beam(from, to, color) { this.beams.push({ from, to, color, life: 0.09 }); }
  ambient(cam, kind, dt) {
    if (Math.random() > dt*30*this.density || this.list.length > 500) return;
    const p = [cam[0]+(Math.random()-0.5)*30, Math.random()*5+0.3, cam[2]+(Math.random()-0.5)*30];
    const s = { desert: [[1,0.8,0.5], [2.2, 0, 0.6], 0.05, 0], forest: [[0.7,0.9,0.3], [0.2,-0.25,0.1], 0.045, 0],
      industrial: [[0.6,0.7,0.8], [0.15, 0.05, 0.1], 0.03, 0] }[kind] || [[1,1,1],[0,0,0],0.03,0];
    this.list.push({ p, v: s[1], c: s[0], size: s[2], life: 3, max: 3, gravity: 0 });
  }
  update(dt) {
    for (const q of this.list) {
      q.life -= dt; q.v = q.v === undefined ? [0,0,0] : q.v;
      q.p[0] += q.v[0]*dt; q.p[1] += q.v[1]*dt; q.p[2] += q.v[2]*dt;
      if (q.gravity) q.v = [q.v[0], q.v[1]-q.gravity*dt, q.v[2]];
    }
    this.list = this.list.filter(q => q.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter(b => b.life > 0);
  }
  points() {
    const out = new Float32Array(this.list.length*8);
    this.list.forEach((q, i) => out.set([...q.p, ...q.c, Math.min(1, q.life/q.max*2)*0.85, q.size], i*8));
    return out;
  }
}
// model matrix stretching a unit beam (along -Z, length 1) from a to b
export function beamMatrix(a, b) {
  const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], len = Math.hypot(...d) || 1;
  const z = d.map(v => -v/len), up = Math.abs(z[1]) > 0.99 ? [1,0,0] : [0,1,0];
  let x = [up[1]*z[2]-up[2]*z[1], up[2]*z[0]-up[0]*z[2], up[0]*z[1]-up[1]*z[0]];
  const xl = Math.hypot(...x); x = x.map(v => v/xl);
  const y = [z[1]*x[2]-z[2]*x[1], z[2]*x[0]-z[0]*x[2], z[0]*x[1]-z[1]*x[0]];
  return new Float32Array([...x,0, ...y,0, ...z.map(v => v*len),0, ...a,1]);
}
