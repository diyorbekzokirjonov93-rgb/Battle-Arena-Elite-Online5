import { MapBuilder } from './builder.js';
import { mat, rgb, PAT } from '../core/geometry.js';
import { M } from '../core/math.js';

export function forest() {
  const b = new MapBuilder(37, 38), r = b.rand;
  const grass = mat(0x46652f, {p:PAT.GRASS, r:1}), dirt = mat(0x6e553a, {p:PAT.GRASS, r:1}), log = mat(0x7a5432, {p:PAT.WOOD}),
    plank = mat(0x9a7548, {p:PAT.WOOD}), roof = mat(0x2f4a3a, {p:PAT.CORRUGATED, r:0.6, m:0.3}), bark = mat(0x4b3524, {p:PAT.WOOD, r:1}),
    stone = mat(0x777a72, {p:PAT.CONCRETE, r:1}), canvas = mat(0x55603a, {p:PAT.FABRIC}), black = mat(0x22201c),
    leaves = [0x2c5230, 0x3a6434, 0x245040, 0x4c702e].map(c => mat(c, {p:PAT.FOLIAGE, r:1}));
  b.ground(grass, 260);
  for (const [x,z,w,d] of [[0,0,6,70],[0,0,70,5],[-19,-19,14,14],[19,19,14,14]]) b.deco(x, 0, z, w, 0.02+r()*0.015, d, dirt, 0, 0);
  b.perimeter(1.4, log, bark);
  const cabin = (x, z, w, d, doors) => {
    b.building(x, z, w, d, { wall:log, trim:plank, floor:plank, doors, h:3.2 });
    for (const s of [-1,1]) b.mesh.box(x + s*w*0.24, 3.95, z, w*0.55, 0.14, d+0.8, roof, 0.03);
    b.deco(x, 3.42, z, w*0.5, 0.75, d, plank);
  };
  cabin(-19, -19, 10, 8, 'SE'); cabin(19, 19, 10, 8, 'NW'); cabin(-20, 17, 8, 8, 'NES'); cabin(20, -17, 8, 8, 'SWN');
  b.platform(-9, -6, 4.5, 4.5, 2.7, plank, log, -1);
  b.platform(9, 6, 4.5, 4.5, 2.7, plank, log, 1);
  for (const [x,z,ax] of [[-5,-14,true],[5,14,true],[-14,6,false],[14,-6,false],[0,-24,true],[0,24,true],[-28,-4,false],[28,4,false]]) {
    const w = ax ? 5 : 0.8, d = ax ? 0.8 : 5;
    for (let i = 0; i < 3; i++) b.mesh.tube(ax ? M.trs(x-2.5, 0.22+i*0.4, z, 0, 0, -Math.PI/2) : M.trs(x, 0.22+i*0.4, z-2.5, 0, Math.PI/2), 0.22, 0.22, 5, log, 10);
    b.solid(x, 0, z, w, 1.25, d);
  }
  for (const [x,z] of [[-12,26],[12,-26]]) {
    for (const s of [-1,1]) b.mesh.box(x+s*0.85, 0.95, z, 0.12, 2.4, 3.4, canvas, 0.02, 0);
    b.mesh.box(x, 2.0, z, 1.9, 0.14, 3.6, canvas, 0.05); b.solid(x, 0, z, 1.85, 2.1, 3.4);
  }
  for (const [x,z] of [[4,-3],[-4,3],[-24,-12],[24,12],[10,20],[-10,-20]]) b.crate(x, z, 1.15, plank, black);
  // campfire
  for (let i = 0; i < 10; i++) { const a = i*0.628; b.mesh.ellipsoid(2+Math.cos(a)*0.7, 0.1, 9+Math.sin(a)*0.7, 0.22, 0.17, 0.22, stone, 7, 5); }
  b.mesh.tube(M.trs(2, 0, 9), 0.35, 0, 0.8, { c: rgb(0xff7a1a), r:1, m:0, e:3, p:0 }, 8);
  b.lights.push({ p:[2,1.1,9], r:12, c:[2.2,0.9,0.25] });
  const pine = (x, z, s) => {
    b.mesh.tube(M.trs(x,0,z), 0.24*s, 0.14*s, 2.6*s, bark, 8, false); b.solid(x, 0, z, 0.45*s, 4*s, 0.45*s);
    const leaf = leaves[(r()*leaves.length)|0];
    for (let i = 0; i < 4; i++) b.mesh.tube(M.trs(x, (1.7+i*0.95)*s, z, r()*6), (1.9-i*0.38)*s, 0.02, 1.7*s, leaf, 9, false);
  };
  const clear = (x, z) => Math.abs(x) > 4 && Math.abs(z) > 3.5 &&
    !b.colliders.some(c => x > c.min[0]-1.8 && x < c.max[0]+1.8 && z > c.min[2]-1.8 && z < c.max[2]+1.8) &&
    !(Math.abs(x) > 28 && Math.abs(z) > 26);
  for (let n = 0, tries = 0; n < 125 && tries < 4000; tries++) {
    const x = (r()-0.5)*73, z = (r()-0.5)*73;
    if (clear(x, z)) { pine(x, z, 0.85+r()*0.65); n++; }
  }
  for (let i = 0; i < 170; i++) {
    const a = r()*Math.PI*2, d = 46+r()*38;
    pine(Math.cos(a)*d, Math.sin(a)*d, 1.2+r()*1.2); b.colliders.pop();
  }
  for (let i = 0; i < 90; i++) {
    const x = (r()-0.5)*74, z = (r()-0.5)*74;
    b.mesh.ellipsoid(x, 0.15, z, 0.45+r()*0.5, 0.3+r()*0.35, 0.45+r()*0.5, leaves[(r()*4)|0], 8, 5, 0.6, r);
  }
  for (let i = 0; i < 700; i++) {
    const x = (r()-0.5)*75, z = (r()-0.5)*75;
    b.mesh.tube(M.trs(x, 0, z, r()*6, (r()-0.5)*0.5), 0.07, 0, 0.25+r()*0.3, leaves[3], 3, false);
  }
  b.objectiveRing(0x9dff6a);
  return b.finish({
    name: 'O‘rmon lageri', ambience: 'forest',
    env: { sunDir:[0.35,0.55,-0.6], sunColor:[1.7,1.35,0.95], skyTop:rgb(0x426f9c), fog:rgb(0x93a891), fogDensity:0.016,
      ambSky:[0.25,0.33,0.34], ambGround:[0.11,0.12,0.07] },
    spawns: [[[-33,-31],[-34,-27],[-30,-33]], [[33,31],[34,27],[30,33]]],
    hotspots: [[0,0],[-19,-19],[19,19],[-20,17],[20,-17],[0,-18],[0,18],[-18,0],[18,0]],
  });
}
