import { clamp, damp } from '../core/math.js';
export const RADIUS = 0.34;

export class Actor {
  constructor(id, name, team, isPlayer) {
    Object.assign(this, { id, name, team, isPlayer, pos: [0,0,0], vel: [0,0,0], yaw: 0, pitch: 0 });
    this.stats = { elims: 0, deaths: 0, assists: 0, shots: 0, hits: 0, damage: 0, objective: 0 };
    this.intent = newIntent(); // filled by a controller: keyboard, touch, AI (or a network peer later)
    this.reset([0,0,0], 0);
  }
  reset(p, yaw) {
    this.pos = [...p]; this.vel = [0,0,0]; this.yaw = yaw; this.pitch = 0;
    this.hp = 100; this.alive = true; this.ammo = this.weapon?.mag ?? 20; this.reload = 0; this.cool = 0; this.flinch = 0;
    this.shield = 0; this.shieldCd = 0; this.boost = 0; this.boostCd = 0; this.respawn = 0; this.protect = 2;
    this.crouching = false; this.prone = false; this.grounded = true; this.sprinting = false; this.aiming = false; this.stepDist = 0;
    this.lastHitBy = new Map();
  }
  get height() { return this.prone ? 0.75 : (this.crouching ? 1.3 : 1.78) * (this.scale || 1); }
  get eye() { return [this.pos[0], this.pos[1] + this.height - 0.17, this.pos[2]]; }
}
export const newIntent = () => ({ mx: 0, mz: 0, fire: false, aim: false, jump: false, crouch: false, sprint: false, shield: false, boost: false, reload: false });

export const overlaps = (cols, x, y, z, h) => cols.find(c =>
  x + RADIUS > c.min[0] && x - RADIUS < c.max[0] && z + RADIUS > c.min[2] && z - RADIUS < c.max[2] && y + h > c.min[1] && y < c.max[1] - 0.001);

// intent.mx = strafe (+right), intent.mz = forward
export function stepPhysics(a, cols, half, dt) {
  const i = a.intent;
  a.prone = !!i.prone || (!!a.prone && !!overlaps(cols, a.pos[0], a.pos[1], a.pos[2], 1.3));
  if (i.crouch || a.prone) a.crouching = true;
  else if (a.crouching && !overlaps(cols, a.pos[0], a.pos[1], a.pos[2], 1.78)) a.crouching = false;
  a.aiming = i.aim;
  const len = Math.hypot(i.mx, i.mz), k = len > 1 ? 1/len : 1;
  a.sprinting = i.sprint && i.mz > 0.3 && !a.crouching && !i.aim && !i.fire;
  let speed = a.crouching ? 2.2 : a.sprinting ? 7 : 4.4;
  if (a.aiming) speed *= 0.65;
  if (a.prone) speed = 1.1;
  speed *= a.speedMul || 1;
  if (a.boost > 0) speed *= 1.55;
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
  const tx = (fx*i.mz - fz*i.mx) * k * speed, tz = (fz*i.mz + fx*i.mx) * k * speed;
  const accel = a.grounded ? 14 : 3;
  a.vel[0] = damp(a.vel[0], tx, accel, dt); a.vel[2] = damp(a.vel[2], tz, accel, dt);
  if (i.jump && a.grounded && !a.crouching) { a.vel[1] = 6.2; a.grounded = false; }
  a.vel[1] -= 17 * dt;

  for (const axis of [0, 2]) {
    const next = [...a.pos];
    next[axis] = clamp(next[axis] + a.vel[axis]*dt, -half + RADIUS, half - RADIUS);
    const hit = overlaps(cols, next[0], next[1], next[2], a.height);
    if (!hit) { a.pos = next; continue; }
    const top = hit.max[1]; // step up onto low ledges and stairs
    if (a.grounded && top - a.pos[1] <= 0.46 && !overlaps(cols, next[0], top, next[2], a.height)) { a.pos = [next[0], top, next[2]]; }
    else a.vel[axis] = 0;
  }
  let ny = a.pos[1] + a.vel[1]*dt;
  a.grounded = false;
  const hit = overlaps(cols, a.pos[0], ny, a.pos[2], a.height);
  if (hit) {
    if (a.vel[1] <= 0) { ny = hit.max[1]; a.grounded = true; } else ny = hit.min[1] - a.height - 0.001;
    a.vel[1] = 0;
  }
  if (ny <= 0) { ny = 0; a.vel[1] = 0; a.grounded = true; }
  a.pos[1] = ny;
}
