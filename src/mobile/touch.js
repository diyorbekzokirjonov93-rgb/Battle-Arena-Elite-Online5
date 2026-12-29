// Multi-touch controller: every control tracks its own pointer id.
export class TouchControls {
  constructor(root, game) {
    this.game = game; this.enabled = false;
    this.el = document.createElement('div'); this.el.id = 'touch'; this.el.hidden = true;
    this.el.innerHTML = `
      <div id="lookzone"></div>
      <div id="stickzone"><div id="stick"><div id="knob"></div></div></div>
      <button class="tb" data-hold="fire" id="t-fire">IMPULS</button>
      <button class="tb" data-toggle="aim" id="t-aim">NISHON</button>
      <button class="tb" data-hold="jump" id="t-jump">SAKRASH</button>
      <button class="tb" data-toggle="crouch" id="t-crouch">O‘TIRISH</button>
      <button class="tb" data-toggle="sprint" id="t-sprint">YUGURISH</button>
      <button class="tb" data-hold="shield" id="t-shield">QALQON</button>
      <button class="tb" data-hold="boost" id="t-boost">TEZLIK</button>
      <button class="tb" data-hold="reload" id="t-reload">QUVVAT</button>
      <button class="tb" id="t-use">OLISH / MINISH</button>
      <button class="tb" id="t-nade">GRANATA</button>
      <button class="tb" id="t-swap">QUROL</button>
      <button class="tb" id="t-prone">YOTISH</button>
      <button class="tb" id="t-pause">II</button>
      <button class="tb" id="t-score">HISOB</button>`;
    root.appendChild(this.el);
    this.state = {}; this.stick = { id: null, x: 0, y: 0 }; this.looks = new Map();
    const q = s => this.el.querySelector(s);
    const down = (el, fn) => el.addEventListener('pointerdown', e => {
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } fn(e);
    });
    const end = (el, fn) => ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, fn));

    const zone = q('#stickzone'), base = q('#stick'), knob = q('#knob');
    const move = e => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - this.stick.cx, dy = e.clientY - this.stick.cy;
      const R = base.offsetWidth*0.42, l = Math.hypot(dx, dy);
      if (l > R) { dx *= R/l; dy *= R/l; }
      this.stick.x = dx/R; this.stick.y = dy/R; knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    down(zone, e => {
      if (this.stick.id !== null) return;
      const r = base.getBoundingClientRect();
      Object.assign(this.stick, { id: e.pointerId, cx: r.left + r.width/2, cy: r.top + r.height/2 }); move(e);
    });
    zone.addEventListener('pointermove', move);
    end(zone, e => { if (e.pointerId === this.stick.id) { this.stick = { id: null, x: 0, y: 0 }; knob.style.transform = ''; } });

    const lookable = el => {
      down(el, e => this.looks.set(e.pointerId, [e.clientX, e.clientY]));
      el.addEventListener('pointermove', e => {
        const p = this.looks.get(e.pointerId); if (!p || game.paused) return;
        game.look(e.clientX - p[0], e.clientY - p[1], 0.0052);
        this.looks.set(e.pointerId, [e.clientX, e.clientY]);
      });
      end(el, e => this.looks.delete(e.pointerId));
    };
    lookable(q('#lookzone')); lookable(q('#t-fire'));

    for (const b of this.el.querySelectorAll('[data-hold]')) {
      const name = b.dataset.hold, ids = new Set();
      down(b, e => { ids.add(e.pointerId); this.state[name] = true; this.tap = name; this.pulse(name); b.classList.add('on'); });
      end(b, e => { ids.delete(e.pointerId); if (!ids.size) { this.state[name] = false; b.classList.remove('on'); } });
    }
    for (const b of this.el.querySelectorAll('[data-toggle]'))
      down(b, () => { const n = b.dataset.toggle; this.state[n] = !this.state[n]; b.classList.toggle('on', this.state[n]); });
    down(q('#t-pause'), () => game.pause());
    down(q('#t-score'), () => game.hud.scoreboard());
    this.pulses = {};
  }
  // remember very short taps until the next simulation step
  pulse(name) { this.pulses[name] = true; }
  show(v) { this.enabled = v; this.el.hidden = !v; if (!v) this.clear(); }
  clear() {
    this.state = {}; this.pulses = {}; this.looks.clear(); this.stick = { id: null, x: 0, y: 0 };
    this.el.querySelector('#knob').style.transform = '';
    this.el.querySelectorAll('.on').forEach(b => b.classList.remove('on'));
  }
  fill(i) {
    const s = this.state, p = this.pulses, dead = v => Math.abs(v) < 0.12 ? 0 : v;
    i.mx = dead(this.stick.x); i.mz = -dead(this.stick.y);
    for (const k of ['fire','jump','shield','boost','reload']) i[k] = !!(s[k] || p[k]);
    i.aim = !!s.aim; i.crouch = !!s.crouch; i.sprint = !!s.sprint;
    this.pulses = {};
  }
}
