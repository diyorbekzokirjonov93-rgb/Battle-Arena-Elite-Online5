import { MapBuilder } from './builder.js';
import { mat, rgb, PAT } from '../core/geometry.js';
export function base() {
  const H = 110, b = new MapBuilder(5, H), r = b.rand;
  const wall = mat(0x8a8d7c, {p:PAT.CONCRETE}), dark = mat(0x454b3d, {p:PAT.CONCRETE}), tin = mat(0x58684a, {m:0.4, r:0.6, p:PAT.CORRUGATED}), wood = mat(0x7d603c, {p:PAT.WOOD}), road = mat(0x34363a, {r:0.9}), leaf = mat(0x2f5530, {r:1});
  b.ground(mat(0x72764f, {p:PAT.CONCRETE, r:0.95}), 2*H+40); b.perimeter(4, dark, tin);
  for (const s of [0, -55, 55]) { b.deco(s, 0, 0, 7, 0.04, 2*H, road); b.deco(0, 0, s, 2*H, 0.05, 7, road); }
  for (const [x, z] of [[-28,-28],[28,-28],[-28,28],[28,28],[-80,0],[80,0],[0,-80],[0,80]]) b.building(x, z, 14, 10, { wall, trim:tin, floor:dark, doors:'NSEW' });
  for (const [x, z] of [[-45,-10],[45,10],[-10,45],[10,-45],[-90,-90],[90,90],[-90,90],[90,-90]]) b.platform(x, z, 6, 6, 3, wood, dark, x < 0 ? 1 : -1);
  for (let i = 0; i < 150; i++) {
    const x = (r()-0.5)*200, z = (r()-0.5)*200;
    if ([0, -55, 55].some(s => Math.abs(x-s) < 7 || Math.abs(z-s) < 7)) continue;
    if (i % 3 === 0) { b.block(x, 0, z, 0.6, 2.4, 0.6, wood); b.deco(x, 2.2, z, 3, 2.6, 3, leaf, r(), 0.9); }
    else if (i % 3 === 1) b.crate(x, z, 1.5, wood, dark);
    else b.barrier(x, z, 4 + r()*4, r() > 0.5, wall);
  }
  const earth = mat(0x6b6540, {r:1}), water = mat(0x2e6d8c, {r:0.2, m:0.3}), cloth = mat(0x6d7048, {r:1}), lootSpots = [];
  for (const [x, z, n] of [[-78,-28,7], [78,28,7], [28,80,5], [-30,82,4]]) { for (let i = 0; i < n; i++) b.block(x, 0, z, 2.4*(n-i)+2, 0.4*(i+1), 2.4*(n-i)+2, earth, 0.03); lootSpots.push([x, 0.4*n, z]); }
  b.deco(-82, 0.02, 72, 40, 0.05, 8, water);
  b.block(-82, 2.2, 72, 4, 0.2, 10, wood);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) b.block(-82, 0, 72 + s*(5.5 + (5-k)), 4, 0.4*(k+1), 1, wood, 0.02);
  for (const [cx, cz] of [[-28,55], [80,-28], [-80,28]]) for (const [dx, dz] of [[-5,-4], [5,-4], [0,5]]) {
    b.block(cx+dx-1.6, 0, cz+dz, 0.2, 1.8, 3, cloth); b.block(cx+dx+1.6, 0, cz+dz, 0.2, 1.8, 3, cloth); b.block(cx+dx, 1.9, cz+dz, 3.6, 0.2, 3.2, cloth); lootSpots.push([cx+dx, 0, cz+dz]);
  }
  for (const [x, z] of [[-28,-80], [80,80]]) { b.building(x, z, 9, 8, { wall:dark, trim:wood, floor:wall, doors:'NS' }); lootSpots.push([x, 0, z]); }
  const spot = () => [(r()-0.5)*200, (r()-0.5)*200];
  return b.finish({ name: 'Harbiy baza', ambience: 'desert',
    env: { sunDir:[0.4,0.7,0.35], sunColor:[1.45,1.35,1.15], skyTop:rgb(0x4a78a8), fog:rgb(0xa9b4ac), fogDensity:0.008, ambSky:[0.3,0.35,0.42], ambGround:[0.14,0.13,0.1] },
    spawns: [[[0,-100],[3,-100],[-3,-100]], [[0,100],[3,100],[-3,100]]], hotspots: [[0,0]], spot, lootSpots });
}
