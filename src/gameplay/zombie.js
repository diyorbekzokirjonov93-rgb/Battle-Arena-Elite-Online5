import { Actor, newIntent, stepPhysics } from '../player/actor.js';
import { tickAbilities, useAbilities, tryFire, lineOfSight } from './combat.js';
import { NavGrid } from '../ai/nav.js';
const TYPES = { walker: ['Zombi', 60, 0.45, 1, 8], runner: ['Tez zombi', 40, 0.95, 0.9, 6], brute: ['Kuchli zombi', 160, 0.38, 1.18, 18], boss: ['BOSS', 700, 0.5, 1.6, 30] };
export const waveList = n => [...Array.from({ length: 3 + n*2 }, (_, i) => n > 2 && i % 5 === 4 ? 'brute' : n > 1 && i % 3 === 2 ? 'runner' : 'walker'), ...(n % 5 === 0 ? ['boss'] : [])];

export class ZombieMatch {
  constructor(map, config, emit, max = 10) {
    Object.assign(this, { map, config, emit, nav: new NavGrid(map.colliders, map.half), wave: 0, round: 1, score: [0, 0], wins: [0, 0], history: [], time: 0, clock: 0, state: 'countdown', count: 3.5, zone: { team: -1, hold: 0 }, bots: [], queue: [], pause: 0 });
    const p = this.player = new Actor(0, config.nick || 'Siz', 0, true); p.slot = 0; p.weapon = config.weapon; p.reset(map.spawns[0][0], Math.PI);
    this.actors = [p];
    for (let i = 1; i <= max; i++) { const z = new Actor(i, 'Zombi', 1, false); z.slot = i % 3; z.alive = false; z.idle = true; this.actors.push(z); }
    this.nextWave();
  }
  nextWave() { this.wave++; this.queue = waveList(this.wave); this.label = `${this.wave}-to‘lqin`; }
  spawn(z, type) {
    const [name, hp, speedMul, scale, bite] = TYPES[type], p = this.player.pos;
    const far = [...this.map.zspawns].sort(() => Math.random()-0.5).find(s => Math.hypot(s[0]-p[0], s[1]-p[2]) > 16) || this.map.zspawns[0];
    Object.assign(z, { scale, speedMul: speedMul * (1 + Math.min(this.wave, 12)*0.02), name, bite });
    z.reset([far[0], 0, far[1]], 0); Object.assign(z, { hp, protect: 0, idle: false, path: [], repath: 0, hitT: 1, stuck: 0, last: [...z.pos] });
  }
  update(dt) {
    if (this.state === 'countdown') { this.count -= dt; if (this.count <= 0) { this.state = 'live'; this.emit('go', {}); } return; }
    if (this.state !== 'live') return;
    this.time += dt; this.clock += dt;
    const p = this.player, cols = this.map.colliders;
    const emit = (type, d) => { if (type === 'elim') { this.score[0]++; d.target.down = 2; } this.emit(type, d); };
    tickAbilities(p, dt); useAbilities(p, emit); stepPhysics(p, cols, this.map.half, dt);
    if (p.intent.fire) tryFire(p, this.actors, cols, emit, this.clock);
    let paths = 1, alive = 0;
    for (const z of this.actors.slice(1)) {
      if (!z.alive) {
        if ((z.down -= dt) > 0) continue;
        z.idle = true; if (this.queue.length) this.spawn(z, this.queue.shift()); else continue;
      }
      alive++; tickAbilities(z, dt);
      const dx = p.pos[0]-z.pos[0], dz = p.pos[2]-z.pos[2], d = Math.hypot(dx, dz);
      let goal = [p.pos[0], p.pos[2]];
      if (!this.nav.clearLine(z.pos[0], z.pos[2], p.pos[0], p.pos[2])) {
        if ((z.repath -= dt) <= 0 && paths) { paths--; z.path = this.nav.path(z.pos, p.pos); z.repath = 1 + Math.random(); }
        while (z.path.length && Math.hypot(z.path[0][0]-z.pos[0], z.path[0][1]-z.pos[2]) < 0.7) z.path.shift();
        goal = z.path[0] || goal;
      }
      z.yaw = Math.atan2(-(goal[0]-z.pos[0]), -(goal[1]-z.pos[2]));
      const reach = 1.1*z.scale, near = d < reach && Math.abs(p.pos[1]-z.pos[1]) < 1.5 && lineOfSight(cols, z.eye, p.eye);
      z.intent = newIntent(); z.intent.mz = near ? 0 : 1;
      if ((z.stuck += dt) > 1) { if (!near && Math.hypot(z.pos[0]-z.last[0], z.pos[2]-z.last[2]) < 0.3) { z.intent.jump = true; z.repath = 0; z.yaw += (Math.random()-0.5)*3; } z.stuck = 0; z.last = [...z.pos]; }
      stepPhysics(z, cols, this.map.half, dt);
      if (near && (z.hitT -= dt) <= 0) {
        z.hitT = 1; const dmg = p.shield > 0 ? Math.round(z.bite*0.2) : z.bite; p.hp -= dmg; p.stats.deaths += p.hp <= 0;
        this.emit('hit', { a: z, target: p, at: p.eye, dmg });
      }
    }
    if (p.hp <= 0) { p.hp = 0; p.alive = false; this.state = 'matchEnd'; this.emit('matchEnd', { winner: 1 }); return; }
    if (!alive && !this.queue.length && (this.pause += dt) > 3) { this.pause = 0; p.hp = Math.min(100, p.hp + 35); this.emit('wave', { n: this.wave }); this.nextWave(); }
  }
}
