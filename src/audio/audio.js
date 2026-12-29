// All sound is synthesised with the Web Audio API, so no audio files are needed.
export class Audio {
  constructor(settings) { this.s = settings; this.ctx = null; this.amb = []; }
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C();
      this.master = this.ctx.createGain(); this.sfx = this.ctx.createGain(); this.env = this.ctx.createGain();
      this.sfx.connect(this.master); this.env.connect(this.master); this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate*2, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
      this.volumes();
    }
    this.song ||= setInterval(() => {
      const n = this.beat = (this.beat || 0) + 1, f = [110, 110, 131, 98][(n >> 3) % 4] * [1, 2, 3, 2, 4, 3, 2, 3][n % 8], v = this.s.music*(this.amb.length ? 0.04 : 0.09);
      this.tone(f, f, 0.3, v, 'triangle', 0, this.master); if (!(n % 4)) this.tone(f/4, f/4, 0.8, v*1.4, 'sine', 0, this.master);
    }, 320);
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  volumes() { if (!this.ctx) return; this.master.gain.value = this.s.master; this.sfx.gain.value = this.s.sfx; this.env.gain.value = this.s.ambient; }
  tone(f0, f1, dur, vol, type = 'square', delay = 0, out = this.sfx) {
    if (!this.ctx || vol < 0.003) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t+dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t+dur);
  }
  hiss(freq, dur, vol, type = 'lowpass') {
    if (!this.ctx || vol < 0.003) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t+dur);
  }
  play(name, vol = 1) {
    const T = this.tone.bind(this);
    if (name === 'shot') { T(1500, 220, 0.12, 0.16*vol, 'sawtooth'); this.hiss(3500, 0.07, 0.1*vol, 'highpass'); }
    else if (name === 'heavy') { T(300, 50, 0.3, 0.3*vol, 'sawtooth'); this.hiss(1800, 0.25, 0.35*vol); }
    else if (name === 'swing') this.hiss(1200, 0.18, 0.25*vol, 'highpass');
    else if (name === 'boom') { T(120, 30, 0.9, 0.5*vol, 'sine'); this.hiss(700, 1.1, 0.7*vol); }
    else if (name === 'swap') { T(300, 600, 0.08, 0.1*vol); }
    else if (name === 'hit') T(900, 1400, 0.07, 0.2*vol, 'triangle');
    else if (name === 'hurt') { T(220, 80, 0.2, 0.3*vol, 'sawtooth'); }
    else if (name === 'elim') { T(600, 1200, 0.12, 0.2*vol); T(900, 1800, 0.18, 0.18*vol, 'square', 0.1); }
    else if (name === 'shield') T(200, 800, 0.4, 0.22*vol, 'sine');
    else if (name === 'boost') T(150, 1100, 0.5, 0.18*vol, 'sawtooth');
    else if (name === 'reload') { T(400, 500, 0.06, 0.12*vol); T(600, 800, 0.08, 0.12*vol, 'square', 1.35); }
    else if (name === 'step') this.hiss(520, 0.09, 0.3*vol);
    else if (name === 'count') T(520, 520, 0.15, 0.22, 'sine');
    else if (name === 'go') T(1040, 1040, 0.4, 0.25, 'sine');
    else if (name === 'zone') T(700, 1050, 0.25, 0.12*vol, 'sine');
    else if (name === 'click') T(800, 600, 0.04, 0.08, 'triangle');
    else if (name === 'win') [523,659,784,1047].forEach((f, i) => T(f, f, 0.3, 0.2, 'triangle', i*0.13));
    else if (name === 'lose') [392,330,262].forEach((f, i) => T(f, f*0.97, 0.4, 0.2, 'triangle', i*0.2));
  }
  ambience(kind) {
    this.stopAmbience(); if (!this.ctx) return;
    const bed = (freq, vol, type) => {
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), l = this.ctx.createOscillator(), lg = this.ctx.createGain();
      s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = vol;
      l.frequency.value = 0.13; lg.gain.value = vol*0.5; l.connect(lg); lg.connect(g.gain);
      s.connect(f); f.connect(g); g.connect(this.env); s.start(); l.start(); this.amb.push(s, l);
    };
    bed({ desert: 420, forest: 900, industrial: 160 }[kind], kind === 'industrial' ? 0.35 : 0.14, kind === 'forest' ? 'bandpass' : 'lowpass');
    if (kind === 'industrial') { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = 55; g.gain.value = 0.05; o.connect(g); g.connect(this.env); o.start(); this.amb.push(o); }
    if (kind === 'forest') this.birds = setInterval(() => {
      const f = 2200 + Math.random()*1800;
      for (let i = 0; i < 3; i++) this.tone(f, f*1.25, 0.09, 0.04, 'sine', i*0.14, this.env);
    }, 2600);
  }
  stopAmbience() { for (const n of this.amb) n.stop(); this.amb = []; clearInterval(this.birds); }
}
