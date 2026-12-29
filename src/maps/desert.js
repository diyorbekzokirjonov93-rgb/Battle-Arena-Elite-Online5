import { MapBuilder } from './builder.js';
import { mat, rgb, PAT } from '../core/geometry.js';
import { M } from '../core/math.js';

export function desert() {
  const b = new MapBuilder(23, 40), r = b.rand;
  const sand = mat(0xc9a56b, {p:PAT.SAND, r:0.95}), plaster = mat(0xd8c4a0, {p:PAT.CONCRETE}), white = mat(0xe4e2da, {p:PAT.CONCRETE, r:0.6}),
    concrete = mat(0xa49d90, {p:PAT.CONCRETE}), steel = mat(0x9098a0, {m:0.8, r:0.4, p:PAT.METAL}), teal = mat(0x1f7d83, {r:0.5}),
    rock = mat(0xa8774f, {p:PAT.CONCRETE, r:1}), cactus = mat(0x4f7a3c, {p:PAT.FOLIAGE}), tarp = mat(0x8d7b52, {p:PAT.FABRIC}),
    glass = mat(0x14334a, {m:0.9, r:0.15}), black = mat(0x1f2124);
  b.ground(sand, 300);
  b.perimeter(2.2, plaster, concrete);
  // research facility in the centre-north
  b.building(0, -22, 18, 10, { wall:white, trim:teal, floor:concrete, doors:'SEW', h:4 });
  b.mesh.ellipsoid(-5, 4.2, -22, 3, 2.6, 3, white, 18, 12);
  b.mesh.tube(M.trs(6, 4.2, -22), 0.12, 0.08, 3.5, steel, 8);
  b.mesh.tube(M.trs(6, 7.4, -22, 0, 0.8), 0.15, 1.5, 0.5, white, 18);
  b.building(-24, 4, 9, 9, { wall:plaster, trim:concrete, floor:concrete, doors:'ESN' });
  b.building(24, -4, 9, 9, { wall:plaster, trim:concrete, floor:concrete, doors:'WNS' });
  b.building(6, 24, 12, 8, { wall:plaster, trim:teal, floor:concrete, doors:'NEW', h:3.3 });
  b.platform(-14, 22, 5, 5, 2.7, concrete, steel, 1);
  b.platform(15, -10, 4, 4, 2.1, concrete, steel, -1);
  for (const [x,z,ax] of [[-8,-6,true],[8,6,true],[-6,8,false],[6,-8,false],[-18,-14,true],[18,14,true],[-2,14,true],[2,-12,true],[-30,-8,false],[30,8,false],[-14,0,false],[14,2,false]])
    b.barrier(x, z, 4, ax, concrete, teal);
  // solar field
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = 22 + i*3.6, z = 22 + j*5;
    b.block(x, 0, z, 0.2, 1.1, 0.2, steel); b.mesh.box(x, 1.3, z, 3, 0.1, 2, glass, 0.02); b.solid(x, 1.15, z, 3, 0.3, 2);
  }
  // market tents
  for (const [x,z] of [[-27,-26],[-20,-29],[-4,32]]) {
    for (const sx of [-1.8,1.8]) for (const sz of [-1.4,1.4]) b.block(x+sx, 0, z+sz, 0.14, 2.5, 0.14, black);
    b.deco(x, 2.5, z, 4.2, 0.12, 3.4, tarp);
    b.crate(x+0.8, z, 1, tarp, black);
  }
  for (const [x,z] of [[11,-18],[-11,-18],[-20,14],[20,-16],[3,3],[-3,-3],[33,-30],[-33,30]]) { b.crate(x, z, 1.3, tarp, black); }
  for (const [x,z] of [[9,18],[10,18.5],[-19,-2],[19,2],[28,-22]]) b.barrel(x, z, teal, black);
  const boulder = (x, z, s, solid) => {
    b.mesh.ellipsoid(x, s*0.4, z, s, s*0.8, s*0.9, rock, 9, 6, 0.45, r);
    if (solid) b.solid(x, 0, z, s*1.4, s*1.1, s*1.3);
  };
  for (const [x,z,s] of [[-32,16,2.2],[-28,20,1.4],[32,-16,2.4],[13,31,1.6],[-9,-33,1.8],[25,-28,2.6],[-10,3,1.3],[10,-2,1.3]]) boulder(x, z, s, true);
  for (let i = 0; i < 26; i++) {
    const a = i/26*Math.PI*2, d = 60+r()*35;
    b.mesh.ellipsoid(Math.cos(a)*d, -2, Math.sin(a)*d, 10+r()*14, 6+r()*14, 10+r()*14, i%3 ? sand : rock, 12, 8, 0.3, r);
  }
  for (const [x,z] of [[-36,-18],[-35,-2],[36,18],[35,-36],[18,34],[-24,34],[36,0],[-16,-36]]) {
    b.mesh.tube(M.trs(x,0,z), 0.3, 0.26, 2.8, cactus, 10); b.solid(x, 0, z, 0.6, 2.8, 0.6);
    for (const s of [-1,1]) {
      const y = 1 + r();
      b.mesh.tube(M.trs(x, y, z, 0, 0, -s*Math.PI/2), 0.17, 0.17, 0.7, cactus, 8);
      b.mesh.tube(M.trs(x+s*0.7, y, z), 0.18, 0.15, 0.9, cactus, 8);
    }
  }
  for (let i = 0; i < 260; i++) b.mesh.ellipsoid((r()-0.5)*78, 0, (r()-0.5)*78, 0.08+r()*0.2, 0.05+r()*0.1, 0.08+r()*0.2, rock, 5, 3);
  b.objectiveRing(0x35e0d0);
  return b.finish({
    name: 'Cho‘l forposti', ambience: 'desert',
    env: { sunDir:[-0.5,0.75,0.35], sunColor:[1.9,1.6,1.2], skyTop:rgb(0x2f6fc4), fog:rgb(0xdcc9a6), fogDensity:0.0065,
      ambSky:[0.33,0.36,0.45], ambGround:[0.25,0.18,0.1] },
    spawns: [[[-35,-33],[-36,-12],[-32,-35]], [[35,33],[36,9],[32,36]]],
    hotspots: [[0,0],[0,-22],[-24,4],[24,-4],[6,24],[-14,14],[14,-14],[20,20],[-20,-20]],
  });
}
