import { Actor, stepPhysics, overlaps, newIntent } from '../player/actor.js';
import { tickAbilities, useAbilities, tryFire, lineOfSight, stats } from './combat.js';
import { WEAPONS } from '../core/profile.js';
const d2 = (a, b) => Math.hypot(a[0]-b[0], a[2]-b[2]);
const LOOT = ['ar', 'sniper', 'pistol', 'shotgun', 'ammo', 'med', 'armor', 'nade'];

export class BaseMatch {
  constructor(map, config, emit, npcs = 100) {
    Object.assign(this, { map, config, emit, wave: 0, round: 1, score: [0, 0], wins: [0, 0], history: [], time: 0, clock: 0, tick: 0, state: 'countdown', count: 3.5, zone: { team: -1, hold: 0 }, bots: [], car: null });
    const free = () => { for (;;) { const [x, z] = map.spot(); if (!overlaps(map.colliders, x, 0, z, 1.8)) return [x, 0, z]; } };
    const p = this.player = new Actor(0, config.nick || 'Siz', 0, true); p.slot = 0; p.weapon = config.weapon; p.reset(map.spawns[0][0], Math.PI); p.nades = 2; p.armor = 0;
    this.actors = [p]; this.squads = [];
    for (let i = 0; i < npcs; i++) {
      if (i % 4 === 0) { let at = free(); while (d2(at, p.pos) < 45) at = free(); this.squads.push({ at, goal: free() }); }
      const a = new Actor(i+1, `NPC ${i+1}`, 1, false), s = this.squads.at(-1); a.slot = i % 3; a.squad = s; a.n = i % 4; a.cd = Math.random();
      const x = s.at[0] + (a.n % 2)*1.5, z = s.at[2] + (a.n > 1)*1.5;
      a.reset(overlaps(map.colliders, x, 0, z, 1.8) ? s.at : [x, 0, z], 0); a.protect = 0; this.actors.push(a);
    }
    this.cars = [[4,-92],[-55,-50],[55,50],[-4,40],[60,-4],[-60,4]].map(([x, z], i) => ({ pos: [x, 0, z], yaw: 0, speed: 0, army: i % 2 }));
    this.loot = Array.from({ length: 120 }, (_, i) => ({ pos: i < 8 ? [(i-4)*2, 0, -94] : map.lootSpots?.[i-8] || free(), type: LOOT[i % LOOT.length] }));
    this.label = 'Military Base';
  }
  get alive() { return this.actors.filter(a => a.alive && !a.isPlayer).length; }
  // F / button: leave the vehicle, else enter the nearest one, else pick up loot
  use() {
    const p = this.player, car = this.car;
    if (car) {
      const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
      const out = [[-2,0],[2,0],[0,3]].map(([x, z]) => [car.pos[0]+c*x+s*z, 0, car.pos[2]-s*x+c*z]).find(q => !overlaps(this.map.colliders, q[0], 0, q[2], 1.8));
      if (out) { p.pos = out; car.speed = 0; this.car = null; }
      return;
    }
    const near = this.cars.find(c => d2(c.pos, p.pos) < 3);
    if (near) { this.car = near; return; }
    const i = this.loot.findIndex(l => d2(l.pos, p.pos) < 1.8); if (i < 0) return;
    const [{ type }] = this.loot.splice(i, 1), w = WEAPONS.find(w => w.id === (type === 'ar' ? 'std' : type));
    if (w) { if (p.bag && !p.bag.includes(w)) p.bag.push(w); p.weapon = w; p.ammo = w.mag; p.reload = 0; }
    else if (type === 'ammo') p.ammo = stats(p).mag;
    else if (type === 'med') p.meds = (p.meds || 0) + 1;
    else if (type === 'armor') p.armor = 50;
    else p.nades += 2;
    this.emit('loot', { name: w?.name || { ammo: 'O‘q-dori', med: 'Aptechka', armor: 'Himoya jileti', nade: 'Granata ×2' }[type] });
  }
  drive(dt) {
    const car = this.car, p = this.player, i = p.intent;
    car.speed += i.mz*14*dt; car.speed *= Math.exp(-(i.jump ? 5 : 0.5)*dt); car.speed = Math.max(-7, Math.min(car.army ? 17 : 22, car.speed));
    car.yaw -= i.mx*dt*1.8*Math.min(1, Math.abs(car.speed)/5)*Math.sign(car.speed);
    const x = car.pos[0] - Math.sin(car.yaw)*car.speed*dt, z = car.pos[2] - Math.cos(car.yaw)*car.speed*dt;
    if (Math.abs(x) < this.map.half-2 && Math.abs(z) < this.map.half-2 && !overlaps(this.map.colliders.filter(c => c.max[1] > 0.5), x, 0.1, z, 1.5)) car.pos = [x, 0, z]; else car.speed *= -0.25;
    p.pos = [...car.pos]; p.vel = [0, 0, 0];
  }
  update(dt) {
    if (this.state === 'countdown') { this.count -= dt; if (this.count <= 0) { this.state = 'live'; this.emit('go', {}); } return; }
    if (this.state !== 'live') return;
    this.time += dt; this.clock += dt; this.tick++;
    const p = this.player, cols = this.map.colliders;
    const emit = (type, d) => { if (type === 'elim') this.score[0]++; this.emit(type, d); };
    tickAbilities(p, dt);
    if (this.car) this.drive(dt); else { useAbilities(p, emit); stepPhysics(p, cols, this.map.half, dt); if (p.intent.fire) tryFire(p, this.actors, cols, emit, this.clock); }
    for (const s of this.squads) {
      s.leader = this.actors.find(a => a.squad === s && a.alive);
      if (s.leader && (d2(s.leader.pos, s.goal) < 5 || (s.t = (s.t || 0) + dt) > 40)) { s.goal = [(Math.random()-0.5)*180, 0, (Math.random()-0.5)*180]; s.t = 0; }
    }
    for (const a of this.actors) {
      if (a.isPlayer || !a.alive) continue;
      const far = d2(a.pos, p.pos) > 60, every = far ? 4 : 1;
      if ((this.tick + a.id) % every) continue;
      const step = Math.min(0.1, dt*every), s = a.squad;
      if ((a.cd -= step) <= 0) {
        a.cd = 0.8 + Math.random()*0.6;
        a.foe = this.actors.find(e => e.alive && e.squad !== s && d2(e.pos, a.pos) < (e.isPlayer ? 35 : 22) && lineOfSight(cols, a.eye, e.eye));
        if (a.foe) this.shoot(a, a.foe);
      }
      const lead = s.leader === a, to = a.foe?.alive ? a.foe.pos : lead ? s.goal : [s.leader.pos[0] + (a.n % 2 ? 2 : -2), 0, s.leader.pos[2] + (a.n > 1 ? 2 : -2)];
      const d = d2(a.pos, to), before = a.pos;
      a.yaw = Math.atan2(-(to[0]-a.pos[0]), -(to[2]-a.pos[2]));
      a.intent = newIntent(); a.intent.mz = d > (a.foe ? 12 : 1.5) ? 1 : 0; a.intent.sprint = !lead && d > 8;
      if (a.dodge > 0) { a.dodge -= step; a.intent.mx = a.side; a.intent.jump = true; }
      stepPhysics(a, cols, this.map.half, step);
      if (a.intent.mz && d2(a.pos, before) < step) { a.dodge = 0.8; a.side = Math.random() < 0.5 ? -1 : 1; }
    }
    if (p.hp <= 0 || !this.alive) {
      const won = p.hp > 0; p.alive = won; this.state = 'matchEnd'; this.emit('matchEnd', { winner: won ? 0 : 1 });
    }
  }
  shoot(a, e) {
    if (d2(a.pos, this.player.pos) < 50) this.emit('shot', { a, from: a.eye, to: e.eye });
    if (Math.random() > 0.35) return;
    if (e.isPlayer) {
      let dmg = this.car ? 3 : 7; if (e.shield > 0) dmg = 2;
      const soak = Math.min(e.armor, dmg >> 1); e.armor -= soak; e.hp -= dmg - soak;
      this.emit('hit', { a, target: e, at: e.eye, dmg });
    } else if ((e.hp -= 15) <= 0) e.alive = false;
  }
}
