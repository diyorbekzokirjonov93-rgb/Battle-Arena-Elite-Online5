// Automated gameplay test in headless Chrome: every mode on every map, menus, desktop input, touch input.
const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../dist/index.html');
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (opts) => {
    const ctx = await b.newContext(opts); await ctx.addInitScript(() => localStorage.getItem('bae-profile') || localStorage.setItem('bae-profile', JSON.stringify({ nick: 'Tester', coins: 0, wins: 0, elims: 0, matches: 0, owned: ['std'], weapon: 'std', skins: {} }))); const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await pg.goto(url); await pg.waitForFunction(() => window.__arena);
    return pg;
  };
  const pg = await open({ viewport: { width: 1280, height: 720 } });
  const ev = (f, a) => pg.evaluate(f, a);
  // full menu flow by real clicks
  await pg.click('[data-val=desktop]'); await pg.click('[data-go=mode]'); await pg.click('[data-set=size][data-val="3"]');
  await pg.click('[data-go=mapsel]'); await pg.click('[data-val=desert]'); await pg.click('[data-go=teamsel]'); await pg.click('[data-set=team][data-val="1"]');
  await pg.click('[data-go=setup]'); await pg.click('[data-val="10"]'); await pg.click('[data-val=hard]'); await pg.click('[data-act=start]');
  check('menu flow starts chosen match', await ev(() => { const g = window.__arena; return g.match.actors.length === 6 && g.map.id === 'desert' && g.match.player.team === 1 && g.match.time === 600; }));

  // every mode x map: simulate 10 minutes of AI-only play quickly (rendering paused)
  for (const size of [1, 2, 3]) for (const map of ['industrial', 'desert', 'forest']) {
    const r = await ev(({ size, map }) => {
      const g = window.__arena; g.start({ size, map, team: 0, minutes: 3, rounds: 1, difficulty: 'normal' }); g.paused = true; g.enableControls(false);
      const m = g.match; m.bots.push(new m.bots[0].constructor(m.player, m, m.bots[0].skill, 0)); let travelled = 0, bad = 0, steps = 0, prev = m.actors.map(a => [...a.pos]);
      while (m.state !== 'matchEnd' && steps < 30*200) {
        m.update(1/30); steps++;
        m.actors.forEach((a, i) => { if (a.alive) travelled += Math.min(1, Math.hypot(a.pos[0]-prev[i][0], a.pos[2]-prev[i][2])); prev[i] = [...a.pos];
          if (!a.pos.every(Number.isFinite) || Math.abs(a.pos[0]) > m.map.half || Math.abs(a.pos[2]) > m.map.half) bad++; });
      }
      const sum = k => m.actors.reduce((s, a) => s + a.stats[k], 0);
      return { state: m.state, score: m.score.join(':'), shots: sum('shots'), hits: sum('hits'), elims: sum('elims'), travelled: Math.round(travelled), bad, secs: Math.round(steps/30) };
    }, { size, map });
    check(`${size}v${size} ${map}`, r.state === 'matchEnd' && r.shots > 0 && r.elims > 0 && r.travelled > 50 && !r.bad, JSON.stringify(r));
  }
  check('result screen shown', await pg.isVisible('#menu.result table'));
  await pg.click('[data-act=restart]');
  check('restart resets score', await ev(() => window.__arena.match.state === 'countdown' && window.__arena.match.score.join() === '0,0'));

  // best of three
  check('rounds', await ev(() => { const g = window.__arena; g.start({ size: 1, map: 'forest', team: 0, minutes: 3, rounds: 3, difficulty: 'easy' }); const m = g.match;
    m.state = 'live'; m.score = [3, 0]; m.time = 0; m.update(0.01); const a = m.state === 'roundEnd';
    g.nextRound(); m.state = 'live'; m.score = [2, 0]; m.time = 0; m.update(0.01); return a && m.state === 'matchEnd' && m.wins[0] === 2; }));

  // desktop input
  await ev(() => { const g = window.__arena; g.start({ size: 1, map: 'desert', team: 0, minutes: 3, rounds: 1, difficulty: 'easy' }); g.match.count = 0.01; g.match.bots.forEach(b => b.update = () => {}); });
  await pg.waitForTimeout(500);
  const P = () => ev(() => { const p = window.__arena.match.player; return { pos: [...p.pos], ammo: p.ammo, crouch: p.crouching, shield: p.shield, boost: p.boost, aim: p.aiming, y: p.pos[1] }; });
  const hold = async (key, ms = 700) => { await pg.keyboard.down(key); await pg.waitForTimeout(ms); const s = await P(); await pg.keyboard.up(key); return s; };
  let a = await P(); let s = await hold('KeyW'); check('W moves', Math.hypot(s.pos[0]-a.pos[0], s.pos[2]-a.pos[2]) > 0.3);
  s = await hold('KeyC'); check('C crouches', s.crouch);
  s = await hold('Space', 250); check('Space jumps', s.y > 0.05, s.y.toFixed(2));
  s = await hold('KeyQ'); check('Q shield', s.shield > 0);
  s = await hold('KeyE'); check('E boost', s.boost > 0);
  await pg.mouse.move(640, 360); await pg.mouse.down(); await pg.waitForTimeout(700); await pg.mouse.up(); check('LMB fires', (await P()).ammo < 20);
  await pg.mouse.down({ button: 'right' }); await pg.waitForTimeout(300); check('RMB aims', (await P()).aim); await pg.mouse.up({ button: 'right' });
  await pg.keyboard.down('KeyR'); check('R reloads', await pg.waitForFunction(() => window.__arena.match.player.ammo === 20, null, { timeout: 20000 }).then(() => true, () => false)); await pg.keyboard.up('KeyR');
  await pg.keyboard.press('Escape'); check('Esc pauses', await pg.isVisible('#menu.pause'));
  await pg.click('[data-go=settings]'); for (const t of ['audio', 'desktop', 'mobile', 'graphics']) await pg.click(`[data-set=tab][data-val=${t}]`);
  for (const q of ['low', 'high', 'medium']) await pg.click(`[data-set=quality][data-val=${q}]`);
  await pg.click('[data-act=back]'); await pg.click('[data-act=resume]'); check('resume', await ev(() => !window.__arena.paused));
  await pg.keyboard.down('Tab'); check('Tab scoreboard', await pg.isVisible('#score table')); await pg.keyboard.up('Tab');
  await pg.keyboard.press('KeyP'); await pg.click('[data-act=quit]'); check('quit to main', await pg.isVisible('#menu.main'));

  // mobile: real multi-touch via the DevTools protocol
  for (const [w, h] of [[844, 390], [640, 360], [1180, 820]]) {
    const m = await open({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await m.tap('[data-val=mobile]'); await m.tap('[data-go=mode]'); await m.tap('[data-go=mapsel]'); await m.tap('[data-go=teamsel]'); await m.tap('[data-go=setup]'); await m.tap('[data-act=start]');
    await m.evaluate(() => { const g = window.__arena; g.match.count = 0.01; g.match.bots.forEach(b => b.update = () => {}); });
    await m.waitForTimeout(500);
    const boxes = await m.$$eval('.tb, #stick', els => els.map(e => { const r = e.getBoundingClientRect(); return { id: e.id, x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const off = boxes.filter(r => r.x < 0 || r.y < 0 || r.x+r.w > w+1 || r.y+r.h > h+1).map(r => r.id);
    const hit = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i+1; j < boxes.length; j++) { const p = boxes[i], q = boxes[j];
      if (Math.hypot(p.x+p.w/2-q.x-q.w/2, p.y+p.h/2-q.y-q.h/2) < (p.w+q.w)/2 - 1) hit.push(p.id + '/' + q.id); }
    check(`${w}x${h} buttons on screen, no overlap`, !off.length && !hit.length, [...off, ...hit].join(' '));
    const cdp = await m.context().newCDPSession(m);
    const mid = id => { const r = boxes.find(x => x.id === id); return { x: r.x+r.w/2, y: r.y+r.h/2 }; };
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const st = () => m.evaluate(() => { const p = window.__arena.match.player; return { x: p.pos[0], z: p.pos[2], y: p.pos[1], yaw: p.yaw, ammo: p.ammo, shield: p.shield, boost: p.boost, crouch: p.crouching, aim: p.aiming }; });
    const s0 = await st(), j = mid('stick'), f = mid('t-fire'), look = { x: w*0.6, y: h*0.3 };
    // joystick + fire + camera drag at the same time
    const J = { ...j, id: 1 }, F = { ...f, id: 2 }, L = { ...look, id: 3 };
    await touch('touchStart', [J]); await touch('touchMove', [{ ...J, y: J.y-60 }]); await touch('touchStart', [{ ...J, y: J.y-60 }, F]);
    await touch('touchStart', [{ ...J, y: J.y-60 }, F, L]); await touch('touchMove', [{ ...J, y: J.y-60 }, F, { ...L, x: L.x+80 }]);
    await m.waitForTimeout(900); const s1 = await st(); await touch('touchEnd', []);
    check(`${w}x${h} three simultaneous touches`, Math.hypot(s1.x-s0.x, s1.z-s0.z) > 0.3 && s1.ammo < 20 && Math.abs(s1.yaw-s0.yaw) > 0.1);
    const tapHold = async (id, ms = 300) => { await touch('touchStart', [{ ...mid(id), id: 5 }]); await m.waitForTimeout(ms); const s = await st(); await touch('touchEnd', []); await m.waitForTimeout(150); return s; };
    const r = { jump: (await tapHold('t-jump', 250)).y > 0.05 };
    await m.waitForTimeout(800);
    r.crouch = (await tapHold('t-crouch')).crouch; await tapHold('t-crouch');
    r.aim = (await tapHold('t-aim')).aim; await tapHold('t-aim');
    r.shield = (await tapHold('t-shield')).shield > 0; r.boost = (await tapHold('t-boost')).boost > 0;
    await tapHold('t-reload'); r.reload = await m.waitForFunction(() => window.__arena.match.player.ammo === 20, null, { timeout: 20000 }).then(() => true, () => false);
    await tapHold('t-sprint'); r.sprint = await m.$eval('#t-sprint', e => e.classList.contains('on'));
    await tapHold('t-score'); r.score = await m.isVisible('#score table'); { const c = await m.locator('#score').boundingBox(); await m.touchscreen.tap(c.x + 20, c.y + c.height/2); r.scoreClose = await m.isHidden('#score'); }
    await tapHold('t-pause'); r.pause = await m.isVisible('#menu.pause');
    check(`${w}x${h} all buttons`, Object.values(r).every(Boolean), JSON.stringify(r));
    if (w === 844) { await m.tap('[data-act=resume]'); await m.waitForTimeout(600); await m.screenshot({ path: '/tmp/shots/mobile.png' });
      await m.setViewportSize({ width: 390, height: 844 }); check('portrait shows rotate hint', await m.isVisible('#rotate')); }
    await m.context().close();
  }
  check('no runtime errors', !errs.length, errs.slice(0, 5).join(' | '));
  console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
