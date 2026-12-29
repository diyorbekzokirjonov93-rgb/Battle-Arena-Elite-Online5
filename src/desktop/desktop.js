// Keyboard and mouse controller.
export class DesktopControls {
  constructor(canvas, game) {
    this.canvas = canvas; this.game = game; this.keys = new Set(); this.buttons = new Set(); this.enabled = false;
    const on = (t, e, f) => t.addEventListener(e, f);
    on(window, 'keydown', e => {
      if (!this.enabled) return;
      if (['Space','Tab','ControlLeft'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) game.togglePause(); return; }
      if (e.code === 'Tab') game.hud.scoreboard(true);
      this.keys.add(e.code);
    });
    on(window, 'keyup', e => { this.keys.delete(e.code); if (e.code === 'Tab') game.hud.scoreboard(false); });
    on(canvas, 'mousedown', e => { if (!this.enabled || game.paused) return; this.lock(); this.buttons.add(e.button); });
    on(window, 'mouseup', e => this.buttons.delete(e.button));
    on(canvas, 'contextmenu', e => e.preventDefault());
    on(window, 'mousemove', e => {
      if (!this.enabled || game.paused || (document.pointerLockElement !== canvas && !this.buttons.size)) return;
      game.look(e.movementX, e.movementY, 0.0022);
    });
    on(window, 'blur', () => this.clear());
    on(document, 'pointerlockchange', () => {
      if (document.pointerLockElement === canvas) this.locked = true;
      else if (this.locked) { this.locked = false; this.clear(); if (this.enabled && !game.paused && game.match?.state !== 'matchEnd' && game.match?.state !== 'roundEnd') game.pause(); }
    });
  }
  lock() {
    if (document.pointerLockElement === this.canvas) return;
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* unsupported */ }
  }
  unlock() { this.locked = false; if (document.pointerLockElement) document.exitPointerLock(); }
  clear() { this.keys.clear(); this.buttons.clear(); }
  fill(i) {
    const k = c => this.keys.has(c) ? 1 : 0;
    i.mx = (k('KeyD') || k('ArrowRight')) - (k('KeyA') || k('ArrowLeft'));
    i.mz = (k('KeyW') || k('ArrowUp')) - (k('KeyS') || k('ArrowDown'));
    i.fire = this.buttons.has(0); i.aim = this.buttons.has(2);
    i.jump = !!k('Space'); i.crouch = !!(k('KeyC') || k('ControlLeft'));
    i.sprint = !!(k('ShiftLeft') || k('ShiftRight'));
    i.shield = !!k('KeyQ'); i.boost = !!k('KeyE'); i.reload = !!k('KeyR');
  }
}
