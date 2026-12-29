import { Actor, newIntent, stepPhysics } from '../player/actor.js';
import { tickAbilities, useAbilities, tryFire } from './combat.js';
import { Bot, DIFFICULTY } from '../ai/bot.js';
import { NavGrid } from '../ai/nav.js';

const NAMES = [['Aziz', 'Bekzod', 'Laylo'], ['Rustam', 'Kamola', 'Jasur']];
export const RESPAWN = 3;
export const scoreTarget = (size) => 10 + size*5;

export class Match {
  // config: { size:1|2|3, team:0|1, minutes, rounds:1|3, difficulty }
  constructor(map, config, emit) {
    this.map = map; this.config = config; this.emit = emit;
    this.nav = new NavGrid(map.colliders, map.half);
    this.actors = []; this.bots = [];
    for (let team = 0; team < 2; team++) for (let n = 0; n < config.size; n++) {
      const isPlayer = team === config.team && n === 0;
      const a = new Actor(this.actors.length, isPlayer ? config.nick || 'Siz' : NAMES[team][n], team, isPlayer);
      a.slot = n; if (isPlayer) a.weapon = config.weapon; this.actors.push(a);
      if (!isPlayer) this.bots.push(new Bot(a, this, DIFFICULTY[config.difficulty], n));
    }
    this.player = this.actors.find(a => a.isPlayer);
    this.clock = 0; this.wins = [0, 0]; this.round = 0; this.history = [];
    this.startRound();
  }
  startRound() {
    this.round++; this.score = [0, 0]; this.time = this.config.minutes*60; this.state = 'countdown'; this.count = 3.5;
    this.zone = { team: -1, hold: 0 };
    for (const a of this.actors) { a.reset(this.map.spawns[a.team][a.slot], 0); a.yaw = Math.atan2(a.pos[0], a.pos[2]); }
    for (const b of this.bots) b.reset();
  }
  spawn(a) {
    const enemies = this.actors.filter(e => e.alive && e.team !== a.team);
    const safety = p => Math.min(999, ...enemies.map(e => Math.hypot(e.pos[0]-p[0], e.pos[2]-p[2])));
    const p = [...this.map.spawns[a.team]].sort((x, y) => safety(y) - safety(x))[0];
    a.reset(p, Math.atan2(p[0], p[2]));
    this.bots.find(b => b.a === a)?.reset();
    this.emit('spawn', { a });
  }
  update(dt) {
    if (this.state === 'countdown') {
      const before = Math.ceil(this.count);
      this.count -= dt;
      if (this.count <= 0) { this.state = 'live'; this.emit('go', {}); }
      else if (Math.ceil(this.count) !== before) this.emit('count', { n: Math.ceil(this.count) });
      return;
    }
    if (this.state !== 'live') return;
    this.time -= dt; this.clock += dt;
    const cols = this.map.colliders;
    const emit = (type, d) => {
      if (type === 'elim') { this.score[d.a.team]++; d.target.respawn = RESPAWN; }
      if (type === 'shot' || type === 'hit') for (const b of this.bots) b.notice(type, d);
      this.emit(type, d);
    };
    for (const b of this.bots) b.update(dt);
    for (const a of this.actors) {
      if (!a.alive) {
        a.vel = [0, 0, 0]; a.intent = newIntent(); a.respawn -= dt;
        if (a.respawn <= 0) this.spawn(a);
        continue;
      }
      tickAbilities(a, dt);
      useAbilities(a, emit);
      stepPhysics(a, cols, this.map.half, dt);
      if (a.intent.fire) tryFire(a, this.actors, cols, emit, this.clock);
      const sp = Math.hypot(a.vel[0], a.vel[2]);
      if (a.grounded && !a.crouching && (a.stepDist += sp*dt) > 2.1) { a.stepDist = 0; this.emit('step', { a }); }
    }
    this.updateZone(dt);
    if (this.time <= 0 || Math.max(...this.score) >= scoreTarget(this.config.size)) this.endRound();
  }
  // Objective: a team alone inside the central ring earns a point every 5 seconds.
  updateZone(dt) {
    const inside = [false, false];
    for (const a of this.actors) if (a.alive && Math.hypot(a.pos[0], a.pos[2]) < 4.5) inside[a.team] = true;
    const owner = inside[0] !== inside[1] ? (inside[0] ? 0 : 1) : -1;
    if (owner !== this.zone.team) this.zone = { team: owner, hold: 0 };
    else if (owner >= 0 && (this.zone.hold += dt) >= 5) {
      this.zone.hold = 0; this.score[owner]++;
      for (const a of this.actors) if (a.team === owner && a.alive && Math.hypot(a.pos[0], a.pos[2]) < 4.5) a.stats.objective++;
      this.emit('zone', { team: owner });
    }
  }
  endRound() {
    this.time = Math.max(0, this.time);
    const [x, y] = this.score, winner = x === y ? -1 : x > y ? 0 : 1;
    if (winner >= 0) this.wins[winner]++;
    this.history.push({ score: [...this.score], winner });
    const need = Math.ceil(this.config.rounds/2);
    const over = this.round >= this.config.rounds || Math.max(...this.wins) >= need;
    this.state = over ? 'matchEnd' : 'roundEnd';
    this.emit(this.state, { winner: over ? this.matchWinner() : winner });
  }
  matchWinner() { const [a, b] = this.wins; return a === b ? -1 : a > b ? 0 : 1; }
}
