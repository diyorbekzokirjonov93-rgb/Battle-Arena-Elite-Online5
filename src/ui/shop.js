// 3D shop: live orbit preview plus thumbnails rendered from the same game models.
import { Mesh, mat, rgb } from '../core/geometry.js';
import { M, clamp } from '../core/math.js';
import { buildHuman, HumanAnimator, TEAMS } from '../characters/human.js';
import { buildWeapon } from '../characters/weapons.js';
import { profile, WEAPONS, SKINS, OUTFITS, GEAR, owns, weapon } from '../core/profile.js';
const ENV = { sunDir: [0.4, 0.6, 0.7], sunColor: [1.5, 1.45, 1.4], skyTop: rgb(0x081430), fog: rgb(0x0b1a38), fogDensity: 0, ambSky: [0.45, 0.5, 0.65], ambGround: [0.2, 0.2, 0.24], lights: [] };
const FOCUS = { full: [0.95, 3.3], hat: [1.68, 1], mask: [1.62, 0.9], glasses: [1.65, 0.85], gloves: [0.9, 1.5], boots: [0.2, 1.3], gun: [0, 1.25] };

export class Shop {
  constructor(game) {
    this.game = game; this.cache = {}; this.thumbs = {}; this.try = {}; this.spin = 0.5; this.zoom = 1;
    const m = new Mesh(); m.tube(M.trs(0, -0.03, 0), 0.75, 0.65, 0.05, mat(0x14306a, {m:0.6, r:0.3}), 32); this.stand = game.renderer.upload(m);
    const pts = new Map(), of = e => e.target.id === 'pv';
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0]-b[0], a[1]-b[1]); };
    addEventListener('pointerdown', e => { if (of(e)) pts.set(e.pointerId, [e.clientX, e.clientY]); });
    addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const before = pts.size > 1 && gap(); if (pts.size === 1) this.spin += (e.clientX - p[0])*0.012;
      pts.set(e.pointerId, [e.clientX, e.clientY]); if (before) this.scale(gap()/before);
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => pts.delete(e.pointerId));
    addEventListener('wheel', e => { if (of(e)) { e.preventDefault(); this.scale(e.deltaY < 0 ? 1.1 : 0.9); } }, { passive: false });
  }
  scale(k) { this.zoom = clamp(this.zoom*k, 0.6, 2.2); }
  look(o = {}) {
    const fit = OUTFITS.find(x => x.id === (o.outfit ?? profile.outfit)) || OUTFITS[0];
    const gear = {}; for (const [slot, id] of Object.entries({ ...profile.gear, ...o.gear })) { const g = GEAR.find(x => x.id === id); if (g) gear[slot] = g.color; }
    const id = o.weapon || profile.weapon, skin = SKINS.find(s => s.id === (o.skin || profile.skins[id])) || SKINS[0];
    return { ...TEAMS[0], ...(fit.main && { main: fit.main }), outfit: fit.id, gear, weapon: id, gun: skin.gun, glow: skin.glow ?? TEAMS[0].glow };
  }
  // spec: { kind: 'full'|gear slot|'gun', look }
  render({ kind, look }, spin, zoom) {
    const R = this.game.renderer, gun = kind === 'gun', key = (gun ? 'g' + [look.weapon, look.gun, look.glow] : JSON.stringify(look));
    let geo = this.cache[key];
    if (!geo) { if (gun) { const m = new Mesh(); buildWeapon(m, look); geo = R.upload(m); } else geo = buildHuman(R, 0, 0, look); this.cache[key] = geo; }
    const [y, dist] = FOCUS[kind], d = (gun && look.weapon === 'sniper' ? 1.75 : dist)/zoom;
    const items = gun
      ? [{ geo, model: M.mul(M.rotY(spin + 1.1), M.translate(0, 0, look.weapon === 'sniper' ? 0.23 : look.weapon === 'nade' ? 0 : 0.12)), noShadow: true }]
      : [{ geo: this.stand }, ...new HumanAnimator().pose({ pos: [0,0,0], vel: [0,0,0], yaw: Math.PI + spin, pitch: 0, crouching: false, grounded: true, alive: true, flinch: 0 }, geo, 0.016)];
    R.render({ env: ENV, camera: { pos: [0, y, d], yaw: 0, pitch: 0, fov: 0.65 }, items, view: [], points: [], time: 0 });
  }
  copy(target) {
    const c = this.game.canvas, w = target.width, h = target.height, sh = c.height, sw = Math.min(c.width, sh*w/h);
    const g = target.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(c, (c.width-sw)/2, 0, sw, sh, 0, 0, w, h);
  }
  // called every frame while the shop is open; returns false otherwise
  frame() {
    const pv = document.getElementById('pv'); if (!pv || pv.closest('[hidden]')) return false;
    const img = document.querySelector('img[data-thumb]:not([src])');
    if (img) {
      const k = img.dataset.thumb;
      if (!this.thumbs[k]) { this.render(this.specs[k], 0.35, 1); const t = document.createElement('canvas'); t.width = 200; t.height = 130; this.copy(t); this.thumbs[k] = t.toDataURL(); }
      img.src = this.thumbs[k];
    }
    this.render(this.view, this.spin, this.zoom); this.copy(pv); return true;
  }
  card(key, spec, name, info, price, button, tryData) {
    this.specs[key] = spec;
    const tier = price >= 1200 ? 'legendary' : price >= 700 ? 'premium' : '';
    return `<div class="item ${tier}" data-try='${JSON.stringify(tryData)}'><img data-thumb="${key}" alt="${name}">${tier ? `<em>${tier.toUpperCase()}</em>` : ''}<b>${name}</b><span>${info}</span><strong>${price ? price + ' tanga' : 'Bepul'}</strong>${button}</div>`;
  }
  btn(attr, owned, on, price, onText = 'TANLANGAN') {
    return `<button ${attr} ${!owned && profile.coins < price ? 'disabled' : ''}>${on ? onText : owned ? 'KIYISH' : 'SOTIB OLISH'}</button>`;
  }
  html(kind) {
    this.specs = {}; const t = this.try, wid = t.weapon || weapon().id;
    let list = '';
    if (kind === 'character') {
      this.view = { kind: t.focus || 'full', look: this.look(t) };
      list = '<h3>Kiyimlar va skinlar</h3>' + OUTFITS.map(o => { const own = !o.price || profile.owned.includes('o:' + o.id), on = (profile.outfit || 'team') === o.id;
        return this.card('o' + o.id, { kind: 'full', look: this.look({ outfit: o.id }) }, o.name, on ? 'Kiyilgan' : own ? 'Sizda bor' : 'Sinash uchun bosing', o.price, this.btn(`data-fit="${on ? 'team' : o.id}"`, own, on, o.price, on && o.id !== 'team' ? 'TANLANGAN · YECHISH' : 'TANLANGAN'), { outfit: o.id }); }).join('')
        + '<h3>Bosh kiyim, niqob, ko‘zoynak, qo‘lqop, etik</h3>' + GEAR.map(x => { const own = profile.owned.includes(x.id), on = profile.gear?.[x.slot] === x.id;
          return this.card(x.id, { kind: x.slot, look: this.look({ gear: { [x.slot]: x.id } }) }, x.name, own ? 'Sizda bor' : 'Sinash uchun bosing', x.price, this.btn(`data-gear="${x.id}"`, own, on, x.price, 'TANLANGAN · YECHISH'), { gear: { [x.slot]: x.id }, focus: x.slot }); }).join('');
    } else {
      this.view = { kind: 'gun', look: this.look({ weapon: wid, skin: t.skin }) };
      const stat = w => `Zarar ${w.body} · O‘q ${w.mag} · Tezlik ${(1/w.gap).toFixed(1)}/s`;
      list = '<h3>Qurollar</h3>' + WEAPONS.map(w => this.card('w' + w.id + profile.skins[w.id], { kind: 'gun', look: this.look({ weapon: w.id }) }, w.name, `${w.cat} · ${stat(w)}`, w.price, this.btn(`data-shop="${owns(w.id) ? 'equip' : 'buy'}" data-id="${w.id}" data-w=""`, owns(w.id), profile.weapon === w.id, w.price), { weapon: w.id })).join('')
        + this.card('nade', { kind: 'gun', look: { ...this.look(), weapon: 'nade', gun: 0x56663d } }, 'Granata', `Zarar 100 · Radius 6 m · Bor: ${profile.nades || 0}`, 50, `<button data-act="nade" ${profile.coins < 50 ? 'disabled' : ''}>SOTIB OLISH</button>`, { weapon: 'nade' });
      if (wid !== 'nade') list += `<h3>${WEAPONS.find(w => w.id === wid).name} skinlari${owns(wid) ? '' : ' (avval qurolni sotib oling)'}</h3>` + SKINS.map(s => { const own = owns(s.id, wid), on = (profile.skins[wid] || 'classic') === s.id;
        return this.card('s' + wid + s.id, { kind: 'gun', look: this.look({ weapon: wid, skin: s.id }) }, s.name, own ? 'Sizda bor' : 'Sinash uchun bosing', s.price, this.btn(`data-shop="${own ? 'equip' : 'buy'}" data-id="${s.id}" data-w="${wid}" ${owns(wid) ? '' : 'disabled'}`, own, on && owns(wid), s.price), { weapon: wid, skin: s.id }); }).join('');
    }
    return `<div class="shop"><div class="stage"><canvas id="pv" width="480" height="520"></canvas><p>Aylantirish: suring · Zoom: g‘ildirak / ikki barmoq</p><div><button data-zoom="1.2">＋</button><button data-zoom="0.83">－</button><button data-go="main">← Orqaga</button></div><p>Tangalar: <b>${profile.coins}</b></p></div><div class="list">${list}</div></div>`;
  }
}
