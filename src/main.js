import { Game } from './core/game.js';
import { setupExtras } from './gameplay/extras.js';
import { setupOnline } from './net/online.js';

const root = document.getElementById('app');
try { window.__arena = new Game(root); setupOnline(window.__arena); setupExtras(window.__arena); }
catch (err) {
  console.error(err);
  root.innerHTML = `<p style="padding:30px">O‘yin ishga tushmadi: ${err.message}. Brauzeringizda WebGL2 va apparat tezlashtirish yoqilganini tekshiring.</p>`;
}
