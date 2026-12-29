import { Renderer } from './renderer.js';
import { Mesh, mat, rgb } from './geometry.js';
import { M, clamp, damp, angleDiff } from './math.js';
import { settings } from './settings.js';
import { profile, weapon, skin, rewardElim, rewardMatch, gearColors, WEAPONS, owns, outfit, record, persist } from './profile.js';
import { MAPS } from '../maps/index.js';
import { buildHuman, buildDevice, HumanAnimator, TEAMS } from '../characters/human.js';
import { BaseMatch } from '../gameplay/base.js';
import { Shop } from '../ui/shop.js';
import { ZombieMatch } from '../gameplay/zombie.js';
import { setupLayout } from '../mobile/layout.js';
import { Match } from '../gameplay/match.js';
import { lineOfSight, throwGrenade } from '../gameplay/combat.js';
import { Particles, beamMatrix } from '../effects/particles.js';
import { Audio } from '../audio/audio.js';
import { DesktopControls } from '../desktop/desktop.js';
import { TouchControls } from '../mobile/touch.js';
import { HUD } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';

const SMALL = new Float32Array([0.6,0,0,0, 0,0.6,0,0, 0,0,0.6,0, 0,0,0,1]);

export class Game {
  constructor(root) {
    this.canvas = root.querySelector('canvas');
    this.renderer = new Renderer(this.canvas); this.renderer.setQuality(settings.quality);
    this.audio = new Audio(settings); this.fx = new Particles();
    this.platform = 'desktop'; this.match = null; this.paused = false; this.time = 0; this.clock = 0;
    this.hud = new HUD(root, this);
    this.desktop = new DesktopControls(this.canvas, this);
    this.touch = new TouchControls(root, this); this.editLayout = setupLayout(this.touch);
    for (const [id, k] of [['#t-use', 'useReq'], ['#t-nade', 'nadeReq'], ['#t-swap', 'swapReq']]) this.touch.el.querySelector(id).addEventListener('pointerdown', e => { e.preventDefault(); this[k] = true; });
    addEventListener('keydown', e => { if (e.code === 'KeyF') this.useReq = true; if (e.code === 'KeyG') this.nadeReq = true; if (e.code === 'KeyX' && !e.repeat) this.swapReq = true; if (e.code === 'KeyZ' && !e.repeat) this.prone = !this.prone; });
    const box = (w, h, d, c, e = 0) => { const m = new Mesh(); m.box(0, h/2, 0, w, h, d, mat(c, {e}), 0.06); return this.renderer.upload(m); };
    this.carGeo = [0x2f6fb0, 0x56663d].map(c => { const m = new Mesh(); m.box(0, 0.75, 0, 2, 0.6, 3.8, mat(c, {m:0.5, r:0.4}), 0.2); m.box(0, 1.35, 0.3, 1.8, 0.65, 1.8, mat(c), 0.25); for (const x of [-1, 1]) for (const z of [-1.3, 1.3]) m.box(x, 0.4, z, 0.35, 0.8, 0.8, mat(0x111317), 0.3); return this.renderer.upload(m); });
    this.lootGeo = { ar: 0x3aa0ff, sniper: 0xb060ff, pistol: 0xdddddd, shotgun: 0xff8830, ammo: 0xffd23f, med: 0xff3355, armor: 0x44dd88, nade: 0x667733 };
    for (const k in this.lootGeo) this.lootGeo[k] = box(0.6, 0.25, 0.4, this.lootGeo[k], 1.2);
    this.touch.el.querySelector('#t-prone').addEventListener('pointerdown', e => { e.preventDefault(); this.prone = !this.prone; e.target.classList.toggle('on', this.prone); });
    this.fpsEl = root.appendChild(document.createElement('div')); this.fpsEl.style.cssText = 'position:absolute;left:8px;top:50%;z-index:30;font-size:12px;pointer-events:none';
    this.menu = new Menu(root, this);
    this.parts = [0, 1].map(team => [0, 1, 2].map(v => buildHuman(this.renderer, team, v)));
    this.shop = new Shop(this);
    this.beamGeo = TEAMS.map(t => { const m = new Mesh(); m.box(0, 0, -0.5, 0.035, 0.035, 1, mat(t.glow, {e:3}), 0); return this.renderer.upload(m); });
    const sh = new Mesh(); sh.ellipsoid(0, 0.95, 0, 0.75, 1.15, 0.75, mat(0x66ccff, {e:0.8, r:0.2}), 18, 12); this.shieldGeo = this.renderer.upload(sh);
    this.mapCache = {};
    this.loadMap('industrial');
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.match && !this.paused) this.pause(); });
    this.refreshLook();
    this.menu.show(profile.nick ? 'platform' : 'nick');
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }
  refreshLook(team = 0) {
    const l = this.shop.look(), key = team + JSON.stringify(l);
    if (key !== this.lookKey) { this.lookKey = key; this.mine = buildHuman(this.renderer, team, 0, { ...l, main: outfit().main ?? TEAMS[team].main }); }
  }
  viewFor(team, id) { return (this.views ||= {})[[team, id, profile.skins[id], profile.outfit, profile.gear?.gloves]] ||= this.buildView(team, id); }
  buildView(team, id) {
    const l = this.shop.look({ weapon: id }), t = { ...l, main: outfit().main ?? TEAMS[team].main }, body = new Mesh();
    buildDevice(body, t);
    const sleeve = mat(t.main, {p:6, r:0.9}), glove = mat(gearColors().gloves ?? 0x262a31), flesh = mat(0xc68f6a);
    const arm = (x, y, z, ry, rx) => {
      const T = M.trs(x, y, z, ry, rx);
      body.tube(T, 0.034, 0.06, 0.75, sleeve, 10);
      body.tube(M.mul(T, M.trs(0, 0.02, 0)), 0.038, 0.04, 0.04, mat(t.glow, {e:1.8}), 10, false);
      body.ellipsoid(x, y, z, 0.043, 0.038, 0.05, glove);
    };
    arm(0.015, -0.1, 0.035, 0.25, 1.85); arm(-0.05, -0.065, -0.13, -0.65, 1.95);
    for (let i = 0; i < 3; i++) body.box(0.02, -0.065 - i*0.026, -0.025, 0.07, 0.021, 0.024, i ? glove : flesh, 0.008);
    return this.renderer.upload(body);
  }
  loadMap(id) {
    if (!this.mapCache[id]) { const map = MAPS[id].build(); map.id = id; map.geo = this.renderer.upload(map.mesh); this.mapCache[id] = map; }
    this.map = this.mapCache[id];
    this.showcase = [[-3, -1.5, 0, 0.5], [3, 1.5, 1, 3.6]].map(([x, z, team, yaw]) => ({
      a: { pos: [x, 0, z], vel: [0,0,0], yaw, pitch: -0.25, crouching: false, grounded: true, alive: true, flinch: 0 },
      anim: new HumanAnimator(), team }));
  }
  start(config) {
    this.config = config;
    this.loadMap(config.map);
    config = { ...config, nick: profile.nick, weapon: weapon() };
    this.streak = 0;
    const on = (t, d) => this.onEvent(t, d);
    this.match = config.mode === 'base' ? new BaseMatch(this.map, config, on, this.platform === 'mobile' ? 60 : 100) : config.mode === 'zombie' ? new ZombieMatch(this.map, config, on, this.platform === 'mobile' ? 8 : 12) : new Match(this.map, config, on);
    this.refreshLook(config.team);
    this.zparts ||= buildHuman(this.renderer, 1, 1, { main: 0x4f6b45, glow: 0xff3322 });
    this.anims = this.match.actors.map(() => new HumanAnimator());
    this.fx.clear(); this.paused = false; this.view = { aim: 0, kick: 0, bob: 0 };
    this.audio.unlock(); this.audio.ambience(this.map.ambience);
    this.useReq = this.nadeReq = this.swapReq = this.prone = false; this.touch.el.querySelector('#t-use').hidden = config.mode !== 'base'; this.touch.el.querySelector('#t-prone').classList.remove('on');
    const me = this.match.player; me.free = me.nades || 0; me.nades = me.free + (profile.nades || 0); me.mags = {};
    me.bag = [config.weapon, ...WEAPONS.filter(w => w !== config.weapon && owns(w.id))];
    this.menu.hide(); this.hud.start(); this.enableControls(true);
    this.emitMessage('TAYYORLANING', 1);
  }
  swap(p) {
    const bag = p.bag; if (bag.length < 2) return;
    p.mags[p.weapon.id] = p.ammo;
    p.weapon = bag[(bag.findIndex(w => w.id === p.weapon.id) + 1) % bag.length];
    p.ammo = p.mags[p.weapon.id] ?? p.weapon.mag; p.reload = 0; p.cool = 0.35; this.view.swap = 1;
    this.hud.message(p.weapon.name, 1); this.audio.play('swap');
  }
  enableControls(on) {
    const mobile = this.platform === 'mobile';
    this.desktop.enabled = on && !mobile; this.desktop.clear();
    this.touch.show(on && mobile);
    if (on && !mobile) this.desktop.lock(); else this.desktop.unlock();
  }
  pause() {
    if (!this.match || this.paused || this.match.state === 'matchEnd' || this.match.state === 'roundEnd') return;
    this.paused = true; this.enableControls(false); this.menu.show('pause');
  }
  resume() { this.paused = false; this.menu.hide(); this.enableControls(true); this.audio.unlock(); }
  togglePause() { this.paused ? this.resume() : this.pause(); }
  nextRound() { this.match.startRound(); this.fx.clear(); this.menu.hide(); this.enableControls(true); }
  quit() {
    this.match = null; this.paused = false; this.enableControls(false); for (const b of this.touch.el.querySelectorAll('.tb')) b.hidden = false; this.hud.stop(); this.audio.stopAmbience(); this.fx.clear();
    this.menu.show('main');
  }
  look(dx, dy, scale) {
    const p = this.match?.player; if (!p || !p.alive) return;
    const k = scale * settings.sens * (p.aiming ? 0.6*settings.aimSens : 1);
    p.yaw -= dx*k;
    p.pitch = clamp(p.pitch - dy*k*(settings.invertY ? -1 : 1), -1.35, 1.35);
  }
  // gentle magnetism for touch players
  assist(dt) {
    const p = this.match.player;
    if (this.platform !== 'mobile' || !settings.aimAssist || !(p.intent.fire || p.intent.aim)) return;
    for (const e of this.match.actors) {
      if (e.team === p.team || !e.alive) continue;
      const dx = e.pos[0]-p.pos[0], dz = e.pos[2]-p.pos[2], d = Math.hypot(dx, dz);
      const yaw = angleDiff(Math.atan2(-dx, -dz), p.yaw), pitch = Math.atan2(e.pos[1]+e.height*0.65-p.eye[1], d) - p.pitch;
      if (Math.abs(yaw) < 0.11 && Math.abs(pitch) < 0.11 && lineOfSight(this.map.colliders, p.eye, [e.pos[0], e.pos[1]+e.height*0.65, e.pos[2]])) {
        p.yaw += yaw*Math.min(1, dt*5); p.pitch += pitch*Math.min(1, dt*5); return;
      }
    }
  }
  emitMessage(text, t) { this.hud.message(text, t); }
  onEvent(type, d) {
    const m = this.match, p = m?.player, A = this.audio, fx = this.fx;
    const near = a => p ? clamp(1 - Math.hypot(a.pos[0]-p.pos[0], a.pos[2]-p.pos[2])/45, 0, 1) : 0;
    const col = team => team ? [1, 0.6, 0.15] : [0.25, 0.7, 1];
    if (type === 'shot') {
      const a = d.a, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), f = 0.7, r = 0.18;
      const muzzle = [d.from[0] - sy*f + cy*r, d.from[1] - 0.17 + Math.sin(a.pitch)*f, d.from[2] - cy*f - sy*r];
      fx.beam(muzzle, d.to, a.team); fx.burst(d.to, col(a.team), 7, 2);
      if (a === p) this.view.kick = 1;
      A.play({ sniper: 'heavy', shotgun: 'heavy', melee: 'swing' }[a.weapon?.id] || 'shot', a === p ? 1 : near(a)*0.7);
    } else if (type === 'hit') {
      fx.burst(d.at, col(d.a.team), 14, 2.5, 0.09);
      if (d.a === p) { this.hud.hitmark(d.head); A.play('hit'); }
      if (d.target === p) { this.hud.damage(d.a); A.play('hurt'); }
    } else if (type === 'wave') { const c = 30 + d.n*10; profile.coins += c; persist(); this.hud.message(`${d.n}-to‘lqin tugadi  +${c} tanga`, 2.5); }
    else if (type === 'loot') { this.hud.message('Olindi: ' + d.name, 1.2); A.play('reload'); }
    else if (type === 'boom') { fx.burst(d.at, [1, 0.6, 0.15], 80, 8, 0.2, 0.8); A.play('boom'); fx.burst(d.at, [0.5, 0.5, 0.5], 40, 3, 0.35, 1.6); }
    else if (type === 'blocked') fx.burst(d.at, [0.6, 0.95, 1], 12, 3);
    else if (type === 'elim') {
      this.hud.feed(d.a, d.target);
      fx.burst([d.target.pos[0], d.target.pos[1]+1, d.target.pos[2]], col(d.target.team), 40, 3, 0.1, 0.9);
      if (d.target === p) this.streak = 0;
      if (d.a === p) { A.play('elim'); this.hud.message(`NOKAUT: ${d.target.name}  +${rewardElim(++this.streak)} tanga`, 1.2); }
    } else if (type === 'shield' || type === 'boost' || type === 'reload') A.play(type, d.a === p ? 1 : near(d.a)*0.4);
    else if (type === 'step') A.play('step', d.a === p ? 0.35 : near(d.a)*0.7);
    else if (type === 'count') { this.hud.message(String(d.n), 0.8); A.play('count'); }
    else if (type === 'go') { this.hud.message('BOSHLANDI!', 1); A.play('go'); }
    else if (type === 'zone') A.play('zone', d.team === p.team ? 1 : 0.4);
    else if (type === 'roundEnd' || type === 'matchEnd') {
      A.play(d.winner === p.team ? 'win' : 'lose');
      if (type === 'matchEnd') { this.earned = rewardMatch(m, d.winner === p.team); record(m.use ? 'Military Base: nokaut' : m.wave ? 'Zombi: to‘lqin' : 'Arena: nokaut', m.wave || p.stats.elims); }
      this.enableControls(false); this.hud.scoreboard(false);
      this.menu.show(type === 'roundEnd' ? 'round' : 'result', { winner: d.winner });
    }
  }
  frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last)/1000)); this.last = now;
    try { this.tick(dt); if (this.match || !this.shop.frame()) this.draw(dt); } catch (e) { console.error(e); }
    this.fps = (this.fps || 60)*0.95 + (dt ? 0.05/dt : 3); this.fpsEl.textContent = settings.fps ? Math.round(this.fps) + ' FPS' : '';
    requestAnimationFrame(t => this.frame(t));
  }
  tick(dt) {
    this.time += dt;
    const m = this.match;
    if (!m || this.paused) return;
    const p = m.player;
    if (p.alive && (m.state === 'live')) {
      (this.platform === 'mobile' ? this.touch : this.desktop).fill(p.intent);
      this.assist(dt);
      p.intent.prone = this.prone;
      if (m.use && this.useReq) m.use();
      if (this.nadeReq && throwGrenade(m, (t, d) => this.onEvent(t, d))) { if (p.free > 0) p.free--; else { profile.nades--; persist(); } }
      if (this.swapReq) this.swap(p);
      this.useReq = this.nadeReq = this.swapReq = false;
    }
    m.update(dt);
    this.fx.update(dt); this.fx.ambient(p.pos, this.map.ambience, dt);
  }
  draw(dt) {
    const R = this.renderer, m = this.match, map = this.map;
    const items = [{ geo: map.geo }], view = [];
    let camera;
    this.fx.density = R.q.particles;
    if (!m) {
      const a = this.time*0.06;
      camera = { pos: [Math.sin(a)*13, 4.2, Math.cos(a)*13], yaw: a, pitch: -0.2, fov: 1.05 };
      for (const s of this.showcase) items.push(...s.anim.pose(s.a, s.team === 0 && this.mine || this.parts[s.team][0], dt));
    } else {
      const p = m.player, v = this.view, live = !this.paused;
      v.aim = damp(v.aim, p.aiming && p.alive ? 1 : 0, 14, dt);
      v.kick = damp(v.kick, 0, 12, dt); v.swap = damp(v.swap || 0, 0, 8, dt);
      const speed = Math.hypot(p.vel[0], p.vel[2]);
      if (live && p.grounded) v.bob += dt*speed*1.9;
      v.eye = damp(v.eye ?? p.height, p.height, 14, dt);
      const bobY = Math.sin(v.bob*2)*0.022*Math.min(speed/4, 1)*(1-v.aim);
      const fov = (settings.fov*Math.PI/180) * (1 - v.aim*0.38) * (p.sprinting || p.boost > 0 ? 1.07 : 1);
      // widen the vertical FOV on very wide phone screens less aggressively
      const aspect = this.canvas.width/this.canvas.height;
      const vfov = 2*Math.atan(Math.tan(fov/2) * Math.min(1, 1.6/aspect) * (aspect < 1 ? 1.3 : 0.9));
      camera = p.alive
        ? { pos: [p.pos[0], p.pos[1] + v.eye - 0.17 + bobY, p.pos[2]], yaw: p.yaw, pitch: p.pitch, fov: vfov }
        : { pos: [p.pos[0] + Math.sin(p.yaw)*3, p.pos[1]+3, p.pos[2] + Math.cos(p.yaw)*3], yaw: p.yaw, pitch: -0.65, fov: vfov };
      for (const a of m.actors) {
        if (a === p && a.alive) continue;
        if (a.idle || (m.use && a !== p && Math.hypot(a.pos[0]-p.pos[0], a.pos[2]-p.pos[2]) > (this.platform === 'mobile' || settings.quality === 'low' ? 45 : 75))) continue;
        const z = m.wave && a !== p, parts = z ? this.zparts : a === p && this.mine || this.parts[a.team][a.slot];
        let pose = this.anims[a.id].pose(a, parts, live ? dt : 0);
        if (z) { const [x, y, q] = a.pos, k = a.scale, S = new Float32Array([k,0,0,0, 0,k,0,0, 0,0,k,0, 0,0,0,1]); pose = pose.filter(i => i.geo !== parts.device).map(i => ({ ...i, model: M.mul(M.translate(x, y, q), M.mul(S, M.mul(M.translate(-x, -y, -q), i.model))) })); }
        items.push(...pose);
        if (a.alive && (a.shield > 0 || a.protect > 0))
          items.push({ geo: this.shieldGeo, model: M.trs(a.pos[0], a.pos[1], a.pos[2]), alpha: 0.2, noShadow: true });
      }
      if (m.use) {
        for (const c of m.cars) items.push({ geo: this.carGeo[c.army], model: M.trs(c.pos[0], 0, c.pos[2], c.yaw) });
        for (const l of m.loot) if (Math.hypot(l.pos[0]-p.pos[0], l.pos[2]-p.pos[2]) < 50) items.push({ geo: this.lootGeo[l.type], model: M.trs(l.pos[0], 0.1, l.pos[2], this.time), noShadow: true });
        if (m.car) camera = { ...camera, pos: [p.pos[0] + Math.sin(m.car.yaw)*8, 4, p.pos[2] + Math.cos(m.car.yaw)*8], yaw: m.car.yaw, pitch: -0.3 };
      }
      for (const b of this.fx.beams) items.push({ geo: this.beamGeo[b.color], model: beamMatrix(b.from, b.to), noShadow: true });
      if (p.alive && !m.car) {
        const base = M.mul(M.mul(M.translate(...camera.pos), M.rotY(p.yaw)), M.rotX(p.pitch));
        const dip = p.reload > 0 ? Math.sin(Math.min(1, 1 - p.reload/(p.weapon?.reload ?? 1.5))*Math.PI) : 0;
        const x = (0.17 - v.aim*0.17) * Math.min(1, aspect/1.5), y = -0.165 + v.aim*0.075 + bobY*0.6 - dip*0.14 - v.swap*0.25 - (p.sprinting ? 0.05 : 0);
        view.push({ geo: this.viewFor(p.team, p.weapon.id), model: M.mul(M.mul(base, M.trs(x, y, -0.56 + v.kick*0.05, 0.06*(1-v.aim), v.kick*0.09 - dip*0.6)), SMALL) });
      }
      this.hud.update(m, camera, dt);
    }
    R.render({ env: map.env, camera, items, view, points: this.fx.points(), time: this.time });
  }
}
