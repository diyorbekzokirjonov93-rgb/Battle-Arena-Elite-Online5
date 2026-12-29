import { MapBuilder } from './builder.js';
import { mat, rgb, PAT } from '../core/geometry.js';
import { M } from '../core/math.js';

export function industrial() {
  const b = new MapBuilder(11, 36), r = b.rand;
  const concrete = mat(0x8b8f92, {p:PAT.CONCRETE}), dark = mat(0x4a5058, {p:PAT.CONCRETE}),
    steel = mat(0x6d7680, {m:0.85, r:0.42, p:PAT.METAL}), rust = mat(0x8a4a2f, {m:0.4, r:0.6, p:PAT.CORRUGATED}),
    blue = mat(0x29567f, {m:0.4, r:0.55, p:PAT.CORRUGATED}), green = mat(0x3c6650, {m:0.4, r:0.55, p:PAT.CORRUGATED}),
    yellow = mat(0xd9a21f, {r:0.5}), black = mat(0x1b1e22, {r:0.6}), wood = mat(0x8c6a42, {p:PAT.WOOD});
  b.ground(mat(0x5c6064, {p:PAT.CONCRETE, r:0.7}), 160);
  b.perimeter(5, concrete, dark);
  // warehouses and an indoor corridor block
  b.building(-20, -18, 16, 11, { wall:concrete, trim:steel, floor:dark, doors:'SEW', h:4.4 });
  b.building(20, 18, 16, 11, { wall:concrete, trim:steel, floor:dark, doors:'NEW', h:4.4 });
  b.building(-21, 14, 9, 20, { wall:dark, trim:yellow, floor:concrete, doors:'NSE', h:3.3 });
  for (const z of [9, 19]) b.block(-23, 0, z, 4.4, 3.2, 0.3, concrete);
  b.building(21, -14, 9, 20, { wall:dark, trim:yellow, floor:concrete, doors:'NSW', h:3.3 });
  for (const z of [-19, -9]) b.block(23, 0, z, 4.4, 3.2, 0.3, concrete);
  // central metal platforms
  b.platform(-8, 0, 5, 6, 2.4, steel, yellow, -1);
  b.platform(8, 0, 5, 6, 2.4, steel, yellow, 1);
  // shipping containers
  for (const [x, z, w, d, m] of [[0,-11,7,2.6,rust],[0,11,7,2.6,blue],[-4,-26,2.6,7,green],[4,26,2.6,7,rust],[11,-27,7,2.6,blue],[-11,27,7,2.6,green],[30,2,2.6,7,green],[-30,-2,2.6,7,blue]]) {
    b.block(x, 0, z, w, 2.7, d, m, 0.08);
    b.deco(x, 2.7, z, w+0.08, 0.08, d+0.08, steel);
  }
  for (const [x,z] of [[-4,-5],[4,5],[13,8],[-13,-8],[-2,18],[2,-18],[31,-30],[-31,30]]) {
    b.crate(x, z, 1.25, wood, black); if (r() > 0.4) b.crate(x+1.35, z+0.2, 0.9, wood, black);
  }
  for (const [x,z] of [[-9,-13],[-10,-13.6],[9,13],[10,13.6],[15,-2],[-15,2],[5,-30],[-5,30]]) b.barrel(x, z, r() > 0.5 ? rust : yellow, black);
  for (const [x,z,ax] of [[0,-4,true],[0,4,true],[-14,-27,false],[14,27,false],[-14,7,false],[14,-7,false]]) b.barrier(x, z, 3.4, ax, concrete, yellow);
  // pipes, gantry, chimneys and floodlights
  for (const z of [-33.5, 33.5]) {
    for (const y of [2.4, 3.1]) b.mesh.tube(M.trs(-34, y, z, 0, 0, -Math.PI/2), 0.24, 0.24, 68, y > 3 ? rust : steel, 10);
  }
  for (const x of [-15, 15]) for (const z of [-33, 33]) b.block(x, 0, z, 0.5, 8, 0.5, steel);
  for (const x of [-15, 15]) b.deco(x, 7.6, 0, 0.45, 0.5, 66, yellow);
  for (const x of [-15, 15]) for (const z of [-22, 0, 22]) b.lamp(x, 7.4, z, rgb(0xbfd8ff), 16, 1.5);
  for (let i = 0; i < 14; i++) {
    const a = i/14*Math.PI*2, x = Math.cos(a)*(52+r()*12), z = Math.sin(a)*(52+r()*12);
    if (i % 3 === 0) { b.mesh.tube(M.trs(x,0,z), 2, 1.4, 22+r()*8, rust, 14); b.deco(x, 20, z, 3.4, 0.7, 3.4, yellow); }
    else b.deco(x, 0, z, 9+r()*7, 7+r()*9, 9+r()*7, i%2 ? dark : blue, a);
  }
  b.objectiveRing(0x2fa8ff);
  return b.finish({
    name: 'Sanoat bazasi', ambience: 'industrial',
    env: { sunDir:[0.45,0.62,0.3], sunColor:[1.45,1.3,1.12], skyTop:rgb(0x385779), fog:rgb(0x97a7b5), fogDensity:0.0095,
      ambSky:[0.26,0.31,0.4], ambGround:[0.13,0.115,0.1] },
    spawns: [[[-31,-29],[-32,-9],[-28,-30]], [[31,29],[32,9],[28,30]]],
    hotspots: [[0,0],[-20,-18],[20,18],[-21,14],[21,-14],[0,-20],[0,20],[-12,4],[12,-4]],
  });
}
