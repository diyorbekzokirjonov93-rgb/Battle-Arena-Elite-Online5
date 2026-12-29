import { TEAMS } from '../characters/human.js';
import { RULES, lineOfSight } from '../gameplay/combat.js';
import { scoreTarget } from '../gameplay/match.js';

export const table = (m) => [0, 1].map(t => `
  <table class="board t${t}"><caption>${TEAMS[t].name} — ${m.score[t]} ochko · ${m.wins[t]} raund</caption>
  <tr><th>O‘yinchi</th><th>Nokaut</th><th>Chiqish</th><th>Yordam</th><th>Halqa</th><th>Aniqlik</th></tr>
  ${m.actors.filter(a => a.team === t).map(a => `<tr class="${a.isPlayer ? 'me' : ''}"><td>${a.name}${a.isPlayer ? '' : ' <small>AI</small>'}</td>
  <td>${a.stats.elims}</td><td>${a.stats.deaths}</td><td>${a.stats.assists}</td><td>${a.stats.objective}</td>
  <td>${a.stats.shots ? Math.round(a.stats.hits/a.stats.shots*100) : 0}%</td></tr>`).join('')}</table>`).join('');

export class HUD {
  constructor(root, game) {
    this.game = game;
    this.el = document.createElement('div'); this.el.id = 'hud'; this.el.hidden = true;
    this.el.innerHTML = `
      <div id="top"><b class="s t0" id="s0">0</b><div><div id="timer">0:00</div><div id="sub"></div></div><b class="s t1" id="s1">0</b></div>
      <div id="zone"></div><canvas id="radar" width="140" height="140"></canvas><div id="feed"></div>
      <div id="cross"><i></i><i></i><i></i><i></i></div><div id="mark">✕</div><div id="msg"></div>
      <div id="vignette"></div><div id="dmgdir"></div><div id="tags"></div>
      <div id="vitals"><div class="bar"><span id="hp"></span></div><label id="hptext"></label></div>
      <div id="gear"><div id="ammo"></div><div class="ab" id="ab-shield">Q · QALQON</div><div class="ab" id="ab-boost">E · TEZLIK</div></div>
      <div id="dead"></div>`;
    root.appendChild(this.el);
    this.board = document.createElement('div'); this.board.id = 'score'; this.board.hidden = true; root.appendChild(this.board);
    this.$ = id => this.el.querySelector('#' + id);
    this.board.addEventListener('pointerdown', () => this.scoreboard(false));
  }
  start() { this.el.hidden = false; this.$('feed').innerHTML = ''; this.$('tags').innerHTML = ''; this.tags = []; this.msgT = 0; this.hurtT = 0; this.markT = 0; this.scoreboard(false); this.el.classList.toggle('mobile', this.game.platform === 'mobile'); }
  stop() { this.el.hidden = true; this.board.hidden = true; }
  message(text, t) { this.$('msg').textContent = text; this.msgT = t; }
  hitmark(head) { this.markT = 0.18; this.$('mark').style.color = head ? '#ffd23f' : '#fff'; }
  damage(from) { this.hurtT = 0.7; this.hurtFrom = from; }
  feed(a, b) {
    const row = document.createElement('div');
    row.innerHTML = `<b class="t${a.team}">${a.name}</b> ⚡ <b class="t${b.team}">${b.name}</b>`;
    this.$('feed').prepend(row);
    while (this.$('feed').children.length > 4) this.$('feed').lastChild.remove();
    setTimeout(() => row.remove(), 5000);
  }
  scoreboard(show) {
    const el = this.board; el.hidden = !(show ?? el.hidden);
    if (!el.hidden && this.game.match) el.innerHTML = table(this.game.match);
  }
  update(m, cam, dt) {
    const p = m.player, $ = this.$;
    const t = Math.ceil(m.time);
    $('timer').textContent = `${Math.floor(t/60)}:${String(t%60).padStart(2, '0')}`;
    $('sub').textContent = m.label ? m.use ? `NPC: ${m.alive} · Granata ${p.nades} · Jilet ${p.armor}` : `${m.label} · ${m.score[0]} zombi` : `Raund ${m.round}/${m.config.rounds} · ${scoreTarget(m.config.size)} ochkogacha`;
    $('s0').textContent = m.score[0]; $('s1').textContent = m.score[1];
    const z = m.zone, inZone = Math.hypot(p.pos[0], p.pos[2]) < 4.5;
    $('zone').textContent = z.team >= 0 ? `Markaziy halqa: ${TEAMS[z.team].name} ${Math.round(z.hold/5*100)}%` : inZone ? 'Halqa uchun kurash' : '';
    $('hp').style.width = p.hp + '%'; $('hp').classList.toggle('low', p.hp < 35);
    $('hptext').textContent = `ENERGIYA ${Math.ceil(p.hp)}  ·  ${TEAMS[p.team].name}`;
    $('ammo').textContent = p.reload > 0 ? 'QUVVATLANMOQDA…' : `${p.ammo} / ${p.weapon?.mag ?? RULES.mag}`;
    for (const [id, active, cd] of [['ab-shield', p.shield, p.shieldCd], ['ab-boost', p.boost, p.boostCd]]) {
      const el = $(id); el.classList.toggle('active', active > 0); el.classList.toggle('wait', cd > 0 && active <= 0);
      el.dataset.cd = cd > 0 ? Math.ceil(cd) : '';
    }
    if (this.game.platform === 'mobile') {
      const set = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; };
      set('t-shield', p.shieldCd > 0 ? `QALQON ${Math.ceil(p.shieldCd)}` : 'QALQON');
      set('t-boost', p.boostCd > 0 ? `TEZLIK ${Math.ceil(p.boostCd)}` : 'TEZLIK');
      set('t-reload', p.reload > 0 ? '…' : `QUVVAT ${p.ammo}`);
    }
    this.msgT -= dt; if (this.msgT <= 0) $('msg').textContent = '';
    this.markT -= dt; $('mark').style.opacity = this.markT > 0 ? 1 : 0;
    this.hurtT -= dt; $('vignette').style.opacity = Math.max(0, this.hurtT) + (p.hp < 35 && p.alive ? 0.35 : 0);
    if (this.hurtT > 0 && this.hurtFrom) {
      const a = Math.atan2(-(this.hurtFrom.pos[0]-p.pos[0]), -(this.hurtFrom.pos[2]-p.pos[2])) - p.yaw;
      $('dmgdir').style.transform = `rotate(${-a}rad)`; $('dmgdir').style.opacity = 1;
    } else $('dmgdir').style.opacity = 0;
    $('cross').className = p.aiming ? 'aim' : Math.hypot(p.vel[0], p.vel[2]) > 1 ? 'wide' : '';
    $('cross').style.display = p.alive ? '' : 'none';
    $('dead').textContent = p.alive ? '' : `Siz safdan chiqdingiz — ${Math.max(1, Math.ceil(p.respawn))} soniyada qaytasiz`;
    if (!this.board.hidden && (this.boardT = (this.boardT || 0) + dt) > 0.5) { this.boardT = 0; this.board.innerHTML = table(m); }
    this.drawTags(m, cam); this.drawRadar(m);
  }
  drawTags(m, cam) {
    const box = this.$('tags'), p = m.player;
    const mates = m.actors.filter(a => a !== p && a.team === p.team);
    while (this.tags.length < mates.length) { const d = document.createElement('div'); d.className = 'tag'; box.appendChild(d); this.tags.push(d); }
    const w = this.el.clientWidth, h = this.el.clientHeight, f = 1/Math.tan(cam.fov/2);
    mates.forEach((a, i) => {
      const el = this.tags[i];
      const dx = a.pos[0]-cam.pos[0], dy = a.pos[1]+a.height+0.3-cam.pos[1], dz = a.pos[2]-cam.pos[2];
      const x1 = Math.cos(cam.yaw)*dx - Math.sin(cam.yaw)*dz, z1 = Math.sin(cam.yaw)*dx + Math.cos(cam.yaw)*dz;
      const y2 = Math.cos(cam.pitch)*dy + Math.sin(cam.pitch)*z1, z2 = -Math.sin(cam.pitch)*dy + Math.cos(cam.pitch)*z1;
      el.hidden = !a.alive || z2 > -0.5;
      if (el.hidden) return;
      el.style.left = (w/2 + x1*f/-z2*h/2) + 'px'; el.style.top = (h/2 - y2*f/-z2*h/2) + 'px';
      el.textContent = `▼ ${a.name} ${a.hp}`; el.style.color = TEAMS[a.team].css;
    });
  }
  // Radar: teammates always, opponents only when they fire or are in your line of sight.
  drawRadar(m) {
    const g = this.$('radar').getContext('2d'), p = m.player, k = 1.7;
    this.seen ??= new Map(); this.radarT = (this.radarT || 0) + 1;
    g.clearRect(0, 0, 140, 140); g.save(); g.beginPath(); g.arc(70, 70, 68, 0, 7); g.clip();
    g.fillStyle = 'rgba(5,12,28,.72)'; g.fillRect(0, 0, 140, 140);
    g.translate(70, 70); g.rotate(p.yaw); g.scale(k, k); g.translate(-p.pos[0], -p.pos[2]);
    g.fillStyle = 'rgba(160,190,230,.35)';
    for (const c of m.map.colliders) if (c.max[1] > 0.9 && c.min[1] < 1.5) g.fillRect(c.min[0], c.min[2], c.max[0]-c.min[0], c.max[2]-c.min[2]);
    g.strokeStyle = m.zone.team >= 0 ? TEAMS[m.zone.team].css : '#fff'; g.lineWidth = 0.6; g.beginPath(); g.arc(0, 0, 4.5, 0, 7); g.stroke();
    for (const a of m.actors) {
      if (!a.alive || a === p) continue;
      if (a.team !== p.team) {
        if (a.cool > 0 || (this.radarT + a.id*3) % 12 === 0 && lineOfSight(m.map.colliders, p.eye, a.eye)) this.seen.set(a.id, performance.now());
        if (performance.now() - (this.seen.get(a.id) || -1e9) > 900) continue;
      }
      g.fillStyle = TEAMS[a.team].css; g.beginPath(); g.arc(a.pos[0], a.pos[2], 1.6, 0, 7); g.fill();
    }
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(70, 62); g.lineTo(75, 76); g.lineTo(65, 76); g.fill();
  }
}
