import { MapBuilder } from './builder.js';
import { mat, rgb, PAT } from '../core/geometry.js';
export function ruins() {
  const b = new MapBuilder(77, 40), r = b.rand;
  const wall = mat(0x6b6a62, {p:PAT.CONCRETE}), dark = mat(0x3a3d3a, {p:PAT.CONCRETE}), rust = mat(0x6e3f2c, {m:0.4, r:0.7, p:PAT.CORRUGATED}), wood = mat(0x6a5236, {p:PAT.WOOD}), road = mat(0x2b2c2e, {r:0.9});
  b.ground(mat(0x3d4133, {p:PAT.CONCRETE, r:0.95}), 170); b.perimeter(5, dark, rust);
  for (let i = -36; i < 40; i += 6) { b.deco(i, 0, r()-0.5, 4.6, 0.03, 4, road, r()*0.15); b.deco(r()-0.5, 0, i, 4, 0.035, 4.6, road, r()*0.15); }
  for (const [x, z, w, d] of [[-22,-20,13,10], [22,-20,10,13], [-22,22,10,10], [21,21,15,9]]) b.building(x, z, w, d, { wall, trim:rust, floor:dark, doors:'NSEW', h:3.6, roof: x < 0 });
  for (let i = 0; i < 22; i++) { const x = (r()-0.5)*66, z = (r()-0.5)*66; if (Math.hypot(x, z) < 8 || (Math.abs(x) > 12 && Math.abs(z) > 12)) continue; if (i % 2) b.crate(x, z, 1.4, wood, dark); else b.barrier(x, z, 3 + r()*3, r() > 0.5, wall); }
  b.lamp(0, 4, 0, rgb(0xff8844), 16, 1.6);
  return b.finish({ name: 'Tashlandiq hudud', ambience: 'forest',
    env: { sunDir:[0.3,0.35,0.5], sunColor:[0.55,0.55,0.7], skyTop:rgb(0x0c1224), fog:rgb(0x2a3040), fogDensity:0.022, ambSky:[0.16,0.19,0.27], ambGround:[0.08,0.07,0.06] },
    spawns: [[[0,6],[2,6],[-2,6]], [[0,-30],[2,-30],[-2,-30]]], hotspots: [[0,0]],
    zspawns: [[-35,-35],[35,-35],[-35,35],[35,35],[0,-36],[0,36],[-36,0],[36,0]] });
}
