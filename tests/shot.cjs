const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../dist/index.html');
const out = process.argv[2] || '/tmp/shots';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1000, height: 600 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.goto(url); await pg.waitForTimeout(2500);
  await pg.screenshot({ path: out + '/platform.png' });
  await pg.click('[data-val=desktop]'); await pg.click('[data-go=mode]');
  for (const map of ['industrial', 'desert', 'forest']) {
    await pg.evaluate(map => { const g = window.__arena; g.start({ size: 3, map, team: 0, minutes: 3, rounds: 1, difficulty: 'normal' }); g.match.count = 0.01; }, map);
    await pg.waitForTimeout(3000);
    await pg.evaluate(map => { const g = window.__arena, m = g.match, p = m.player;
      // put an ally and an opponent in front of the camera for a visual check
      const z = map === 'industrial' ? 8 : 14; p.pos = [0, 0, z]; p.yaw = 0; p.pitch = -0.05;
      const o = m.actors.filter(a => a !== p);
      o[0].pos = [-1.3, 0, z-3.2]; o[0].yaw = Math.PI; o[2].pos = [1.4, 0, z-4]; o[2].yaw = 2.6;
      g.paused = true; }, map);
    await pg.waitForTimeout(1500);
    await pg.screenshot({ path: `${out}/${map}.png` });
    await pg.evaluate(() => window.__arena.quit());
  }
  console.log('errors:', errs);
  await b.close();
})();
