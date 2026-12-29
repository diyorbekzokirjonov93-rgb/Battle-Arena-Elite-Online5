const KEY = 'battle-arena-elite';
export const settings = { quality: 'medium', master: 0.8, sfx: 0.8, ambient: 0.5, sens: 1, invertY: false, fov: 75, aimAssist: true, fps: false, music: 0.4, aimSens: 1 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage unavailable */ }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ } };
