import { angleDiff, clamp } from '../core/math.js';
import { newIntent } from '../player/actor.js';
import { lineOfSight } from '../gameplay/combat.js';

export const DIFFICULTY = {
  easy:   { react: 0.8,  err: 0.085, turn: 3.5, burst: 0.35, sense: 40 },
  normal: { react: 0.45, err: 0.045, turn: 6,   burst: 0.6,  sense: 55 },
  hard:   { react: 0.22, err: 0.022, turn: 10,  burst: 0.85, sense: 70 },
};
const ROLES = ['assault', 'flanker', 'guard'];
const dist = (a, b) => Math.hypot(a[0]-b[0], a[2]-b[2]);

export class Bot {
  constructor(actor, match, skill, slot) {
    this.a = actor; this.match = match; this.skill = skill;
    this.role = ROLES[(slot + actor.team) % 3];
    this.reset();
  }
  reset() {
    Object.assign(this, { target: null, seenFor: 0, lastSeen: null, path: [], goal: null, state: 'patrol',
      think: Math.random()*0.3, repath: 0, strafe: 1, strafeT: 0, stuck: 0, prev: [...this.a.pos], err: [0, 0], errT: 0, alert: null });
  }
  // React to shots heard nearby and to teammates being tagged.
  notice(type, d) {
    const me = this.a;
    if (!me.alive || d.a.team === me.team) return;
    const hitFriend = type === 'hit' && d.target.team === me.team;
    if (hitFriend && d.target === me) this.alert = { pos: [...d.a.pos], t: 4, urgent: true };
    else if (!this.alert?.urgent && (hitFriend ? dist(me.pos, d.target.pos) < 28 : dist(me.pos, d.a.pos) < 22))
      this.alert = { pos: [...d.a.pos], t: hitFriend ? 4 : 2.5, urgent: false };
  }
  visible(e) {
    const me = this.a, d = dist(me.pos, e.pos);
    if (!e.alive || d > this.skill.sense) return false;
    const facing = Math.abs(angleDiff(Math.atan2(-(e.pos[0]-me.pos[0]), -(e.pos[2]-me.pos[2])), me.yaw));
    if (facing > 1.35 && d > 7 && e !== this.target) return false;
    const c = this.match.map.colliders, eye = me.eye;
    return lineOfSight(c, eye, [e.pos[0], e.pos[1]+e.height-0.25, e.pos[2]]) || lineOfSight(c, eye, [e.pos[0], e.pos[1]+e.height*0.55, e.pos[2]]);
  }
  findCover(threat) {
    const { nav, map } = this.match, me = this.a;
    let best = null, score = Infinity;
    for (let i = 0; i < 36; i++) {
      const ang = i*2.39996, r = 2 + (i % 9);
      const x = me.pos[0] + Math.cos(ang)*r, z = me.pos[2] + Math.sin(ang)*r;
      if (Math.abs(x) > map.half-1 || Math.abs(z) > map.half-1 || !nav.free(nav.idx(x), nav.idx(z))) continue;
      if (lineOfSight(map.colliders, [threat[0], threat[1]+1.5, threat[2]], [x, 1.1, z])) continue;
      const s = r + (dist([x,0,z], threat) < 6 ? 20 : 0);
      if (s < score) { score = s; best = [x, 0, z]; }
    }
    return best;
  }
  setGoal(p) {
    this.goal = p; this.path = this.match.nav.path(this.a.pos, p); this.repath = 1.2 + Math.random();
  }
  decide() {
    const me = this.a, { actors, map } = this.match;
    const mates = actors.filter(m => m !== me && m.team === me.team && m.alive);
    let best = null, bs = Infinity;
    for (const e of actors) {
      if (e.team === me.team || !this.visible(e)) continue;
      // prefer close, weakened targets and whoever is tagging a teammate
      const threat = mates.some(m => m.lastHitBy.has(e.id) && this.match.clock - m.lastHitBy.get(e.id) < 2.5);
      const s = dist(me.pos, e.pos) + e.hp*0.1 - (threat ? 12 : 0) - (e === this.target ? 6 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    if (best !== this.target) this.seenFor = 0;
    this.target = best;
    if (best) this.lastSeen = { pos: [...best.pos], t: 6 };

    const hurt = me.hp < 45, busy = me.reload > 0;
    const threat = best?.pos || this.alert?.pos;
    if (threat && (hurt || busy)) {
      if (this.state !== 'cover' || this.repath <= 0) { const c = this.findCover(threat); if (c) { this.state = 'cover'; this.setGoal(c); return; } }
      else return;
    }
    if (best) {
      this.state = 'engage';
      if (this.repath <= 0) {
        // shift position around the target instead of running straight at it
        const want = this.role === 'guard' ? 16 : this.role === 'flanker' ? 9 : 12;
        const base = Math.atan2(me.pos[2]-best.pos[2], me.pos[0]-best.pos[0]) + (Math.random()-0.5)*(this.role === 'flanker' ? 2.2 : 1);
        const lim = map.half - 2;
        this.setGoal([clamp(best.pos[0]+Math.cos(base)*want, -lim, lim), 0, clamp(best.pos[2]+Math.sin(base)*want, -lim, lim)]);
      }
      return;
    }
    const lead = this.alert?.pos || this.lastSeen?.pos;
    if (lead) {
      if (this.state !== 'hunt' || this.repath <= 0) {
        this.state = 'hunt';
        const off = this.role === 'flanker' ? 9 : this.role === 'guard' ? 4 : 0, ang = Math.random()*Math.PI*2;
        this.setGoal([lead[0]+Math.cos(ang)*off, 0, lead[2]+Math.sin(ang)*off]);
      }
      return;
    }
    if (this.path.length && this.repath > -5 && this.state !== 'cover') return;
    const mate = mates.find(m => m.isPlayer) || mates[0];
    if (this.role === 'guard' && mate && dist(me.pos, mate.pos) > 8) {
      // cover the teammate from a flank and slightly behind
      this.state = 'support';
      this.setGoal([mate.pos[0] + Math.sin(mate.yaw)*3 + Math.cos(mate.yaw)*3.5, 0, mate.pos[2] + Math.cos(mate.yaw)*3 - Math.sin(mate.yaw)*3.5]);
    } else {
      this.state = 'patrol';
      const spots = map.hotspots;
      const p = Math.random() < 0.35 ? [0, 0] : spots[(Math.random()*spots.length)|0];
      this.setGoal([p[0] + (Math.random()-0.5)*4, 0, p[1] + (Math.random()-0.5)*4]);
    }
  }
  update(dt) {
    const me = this.a, i = me.intent = newIntent();
    if (!me.alive) return;
    this.repath -= dt; this.think -= dt; this.strafeT -= dt; this.errT -= dt;
    if (this.alert && (this.alert.t -= dt) <= 0) this.alert = null;
    if (this.lastSeen && ((this.lastSeen.t -= dt) <= 0 || dist(me.pos, this.lastSeen.pos) < 2)) this.lastSeen = null;
    if (this.think <= 0) { this.think = 0.18 + Math.random()*0.12; this.decide(); }

    while (this.path.length && Math.hypot(this.path[0][0]-me.pos[0], this.path[0][1]-me.pos[2]) < 0.7) this.path.shift();
    let wx = 0, wz = 0;
    if (this.path.length) {
      wx = this.path[0][0]-me.pos[0]; wz = this.path[0][1]-me.pos[2];
      const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
    }
    // keep spacing between teammates
    for (const m of this.match.actors) {
      if (m === me || !m.alive || m.team !== me.team) continue;
      const d = dist(me.pos, m.pos);
      if (d < 2.2 && d > 0.01) { wx += (me.pos[0]-m.pos[0])/d*0.7; wz += (me.pos[2]-m.pos[2])/d*0.7; }
    }
    const t = this.target?.alive ? this.target : null;
    let look = null, pitch = 0;
    if (t) {
      this.seenFor += dt;
      const dx = t.pos[0]-me.pos[0], dz = t.pos[2]-me.pos[2], d = Math.hypot(dx, dz);
      if (this.errT <= 0) { this.errT = 0.35; const e = this.skill.err; this.err = [(Math.random()-0.5)*2*e, (Math.random()-0.5)*e*1.4]; }
      look = Math.atan2(-dx, -dz) + this.err[0];
      pitch = Math.atan2(t.pos[1]+t.height*0.62 - me.eye[1], d) + this.err[1];
      if (this.state === 'engage') {
        if (this.strafeT <= 0) { this.strafeT = 0.5 + Math.random()*1.1; this.strafe = Math.random() < 0.5 ? -1 : 1; this.duck = Math.random() < 0.2; }
        wx = wx*0.6 - dz/d*this.strafe; wz = wz*0.6 + dx/d*this.strafe;
        i.crouch = this.duck && d > 10; i.aim = d > 16;
      }
      if (this.seenFor > this.skill.react && Math.abs(angleDiff(look, me.yaw)) < 0.2)
        i.fire = (this.match.clock/0.9 + me.id*0.37) % 1 < this.skill.burst;
      if (me.shieldCd <= 0 && me.hp < 60) i.shield = true;
    } else {
      this.seenFor = 0;
      if (this.alert) look = Math.atan2(-(this.alert.pos[0]-me.pos[0]), -(this.alert.pos[2]-me.pos[2]));
      else if (wx || wz) look = Math.atan2(-wx, -wz);
      if (me.ammo < 10) i.reload = true;
    }
    if (look !== null) me.yaw += clamp(angleDiff(look, me.yaw), -this.skill.turn*dt, this.skill.turn*dt);
    me.pitch += clamp(pitch - me.pitch, -3*dt, 3*dt);
    if ((this.state === 'cover' && me.hp < 45) || (this.state === 'hunt' && this.path.length > 1)) {
      if (me.boostCd <= 0 && Math.random() < dt) i.boost = true;
    }
    // convert the world-space wish direction to local movement
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    i.mz = wx*fx + wz*fz; i.mx = -wx*fz + wz*fx;
    i.sprint = !t && this.path.length > 0 && i.mz > 0.8;
    // unstick: hop and re-plan if progress stalls
    const moved = dist(me.pos, this.prev); this.prev = [...me.pos];
    this.stuck = (wx || wz) && moved < dt*0.8 ? this.stuck + dt : 0;
    if (this.stuck > 0.6) { i.jump = true; this.strafe *= -1; }
    if (this.stuck > 1.2) { this.stuck = 0; this.path = []; this.lastSeen = null; this.alert = null; this.repath = 0; this.think = 0; }
  }
}
