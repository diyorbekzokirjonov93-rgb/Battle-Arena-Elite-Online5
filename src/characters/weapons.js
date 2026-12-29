// Procedural weapon models. Barrel points to -z, grip sits at the origin.
import { mat } from '../core/geometry.js';
import { M } from '../core/math.js';
export function buildWeapon(m, t) {
  const id = t.weapon || 'std', body = mat(t.gun ?? 0xdfe6ee, {r:0.3, m:0.5}), dark = mat(0x171b21, {r:0.5, m:0.4}), glow = mat(t.glow, {e:2.5});
  const box = (x, y, z, w, h, d, c, b = 0.012) => m.box(x, y, z, w, h, d, c, b);
  const pipe = (x, y, z, r, len, c) => m.tube(M.trs(x, y, z, 0, -Math.PI/2), r, r, len, c, 14);
  const grip = () => box(0, -0.085, 0.01, 0.045, 0.11, 0.06, dark, 0.016);
  if (id === 'nade') { m.ellipsoid(0, 0, 0, 0.085, 0.105, 0.085, body, 16, 12); box(0, 0.115, 0, 0.05, 0.04, 0.05, dark); box(0.04, 0.1, 0, 0.02, 0.1, 0.025, dark); m.tube(M.trs(0, -0.012, 0), 0.09, 0.09, 0.022, glow, 16, false); return; }
  if (id === 'melee') { pipe(0, 0, 0.14, 0.028, 0.15, dark); box(0, 0, -0.03, 0.13, 0.04, 0.03, body); box(0, 0, -0.3, 0.018, 0.05, 0.5, glow, 0.006); box(0, 0.028, -0.28, 0.024, 0.012, 0.44, body, 0.003); return; }
  grip();
  if (id === 'pistol') { box(0, 0, -0.06, 0.06, 0.07, 0.2, body, 0.02); pipe(0, 0.01, -0.155, 0.018, 0.05, dark); box(0, 0.045, -0.06, 0.012, 0.012, 0.15, glow, 0.002); return; }
  const long = id === 'sniper';
  box(0, 0, -0.08, 0.08, 0.095, 0.3, body, 0.025); box(0, -0.015, 0.14, 0.055, 0.085, 0.17, dark, 0.02);
  for (const s of [-1, 1]) box(s*0.043, 0.012, -0.08, 0.006, 0.018, 0.2, glow, 0.001);
  if (id === 'shotgun') { for (const s of [-1, 1]) pipe(s*0.022, 0.018, -0.22, 0.022, 0.3, dark); box(0, -0.035, -0.32, 0.075, 0.045, 0.13, body); return; }
  pipe(0, 0.01, -0.22, long ? 0.015 : 0.022, long ? 0.5 : 0.2, dark);
  pipe(0, 0.01, long ? -0.71 : -0.41, 0.028, 0.045, glow);
  if (long) { pipe(0, 0.095, 0.06, 0.032, 0.24, dark); pipe(0, 0.095, -0.18, 0.036, 0.015, glow); box(0, 0.06, -0.06, 0.02, 0.035, 0.08, dark); }
  else if (id === 'mg') { box(0, -0.1, -0.11, 0.13, 0.11, 0.12, body, 0.03); for (const s of [-1, 1]) { pipe(s*0.028, 0.01, -0.22, 0.012, 0.24, dark); box(s*0.05, -0.07, -0.34, 0.012, 0.15, 0.012, dark); } box(0, 0.085, -0.06, 0.02, 0.025, 0.16, dark); }
  else { box(0, -0.1, -0.12, 0.04, 0.13, 0.07, dark); box(0, 0.068, -0.05, 0.03, 0.035, 0.09, dark); }
}
