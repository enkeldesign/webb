import { landscape, point, ring, boulder, sky, gate, road } from './landscape.js';

// A brick smock mill. All four sails lie in the same inclined rotor plane.
function mill(b, p, x, z, s, yaw, rotation) {
  const pos = (u, y, v) => point(x + s * (u * Math.cos(yaw) - v * Math.sin(yaw)),
    y * s, z + s * (u * Math.sin(yaw) + v * Math.cos(yaw)));
  const base = (h, r) => ring(x, s * h, z, s * r, 8);
  b.band(base(-1, 12), base(14, 11), p.brick);
  b.band(base(14, 11), base(35, 7.3), p.wood);
  b.band(base(34, 8.5), base(36, 8.5), p.white);
  b.cap(base(36, 10.1), pos(0, 47, 0), p.roof);
  b.band(base(13, 14), base(14.5, 14), p.white);
  b.cap(base(14.5, 14), pos(0, 14.5, 0), p.wood);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const radial = (h, r) => point(x + Math.cos(a) * r * s, h * s, z + Math.sin(a) * r * s);
    b.beam(radial(7, 11), radial(13, 14), s, s, p.wood);
    b.beam(radial(14, 13.5), radial(18, 13.5), 0.6 * s, 0.6 * s, p.white);
    const top = base(18, 13.5);
    b.beam(top[i], top[(i + 1) % 8], 0.7 * s, 0.7 * s, p.white);
    b.beam(radial(23, 9.5), radial(27, 8.9), 2.2 * s, 1.3 * s, p.gold);
  }
  b.beam(pos(0, 34, 0), pos(0, 34, 14), 3.2 * s, 3.2 * s, p.ink);
  for (let i = 0; i < 4; i++) {
    const angle = rotation + Math.PI * i / 2;
    const xy = (r, t) => pos(Math.cos(angle) * r - Math.sin(angle) * t,
      34 + Math.sin(angle) * r + Math.cos(angle) * t, 13);
    b.beam(xy(0, 0), xy(30, 0), s, 1.4 * s, p.ink);
    b.face(xy(7, 0), xy(26, 0), xy(26, 4.65), xy(7, 3), p.white);
    b.face(xy(26, 0), xy(30, 0), xy(30, 5), xy(26, 4.65), p.red);
    b.beam(xy(7, 3), xy(30, 5), 0.55 * s, 0.55 * s, p.wood);
  }
}

function balloon(b, p, x, y, z, s, color) {
  const profile = [[10, 4], [17, 9], [29, 15], [40, 15], [47, 11], [50, 5]];
  let base = ring(x, y + 7 * s, z, s * 3, 12);
  for (const [h, r] of profile) {
    const rim = ring(x, y + h * s, z, s * r, 12);
    base.forEach((v, i) => {
      const j = (i + 1) % base.length;
      b.face(v, base[j], rim[j], rim[i], i % 2 ? color : p.white, 0.8 + 0.18 * Math.sin(i / 2));
    });
    base = rim;
  }
  b.cap(base, point(x, y + 51 * s, z), color);
  b.box(x, y, z, 5 * s, 4.2 * s, 5 * s, p.wood);
  for (const dx of [-2, 2]) b.box(x + s * dx, y + s * 5, z, s * 0.45, 7 * s, s * 0.45, p.ink);
}

function farmhouse(b, p, x, z, color) {
  b.box(x, 6, z, 29, 13, 16, color);
  for (const side of [-1, 1]) {
    const end = x + side * 14.5;
    b.face(point(end, 12, z - 8), point(end, 12, z + 8), point(end, 20, z), null, color);
    b.face(point(x - 16, 20.5, z), point(x + 16, 20.5, z),
      point(x + 16, 11.6, z + side * 9.6), point(x - 16, 11.6, z + side * 9.6), p.roof, side > 0 ? 1 : 0.67);
    for (const dx of [-9, 0, 9]) {
      b.box(x + dx, dx ? 7 : 4, z + side * 8, 5, dx ? 5 : 8, 0.6, p.white);
      b.box(x + dx, dx ? 7 : 4, z + side * 8.3, 4, dx ? 4 : 7, 0.4, p.wood);
    }
  }
  b.box(x + 9, 18, z + 2, 3.3, 10, 3.7, p.brick);
}

function canal(b, p, x, z, length) {
  b.box(x, -0.46, z, length, 1, 22, p.water);
  for (const sign of [-1, 1]) b.box(x, 0.26, z + sign * 11, length + 1, 0.7, 1.4, p.wood);
  for (let i = 0; i < 26; i++) {
    const u = x + length * 0.44 * Math.sin(i * 5.3);
    b.box(u, 0.06, z + Math.sin(i * 4.2) * 9.4, 9, 0.025, 0.4, p.spray);
  }
  // Mooring and a white drawbridge beside the mill.
  const at = x - length * 0.21;
  b.box(at, 2.2, z, 9, 1, 25, p.wood);
  for (const dx of [-4, 4]) {
    b.box(at + dx, 6, z - 11, 1.3, 14, 1.3, p.white);
    b.beam(point(at + dx, 9, z - 19), point(at + dx, 14, z - 3), 1.6, 1.5, p.white);
    b.beam(point(at + dx, 14, z - 3), point(at + dx, 2, z + 11), 0.5, 0.5, p.wood);
    b.box(at + dx, 4, z, 0.6, 0.6, 23, p.white);
    for (const dz of [-9, 0, 9]) b.box(at + dx, 2, z + dz, 0.7, 4.5, 0.7, p.white);
  }
  b.box(x + 27, 1, z, 26, 2.4, 7.5, p.wood);
  b.box(x + 29, 3, z, 16, 3.5, 6.7, p.white);
  b.box(x + 29, 5, z, 17, 0.8, 7, p.red);
  for (let i = 0; i < 3; i++) b.box(x + 24 + i * 5, 3, z, 3.4, 1.8, 6.9, p.water);
}

export function installLowlandsWorld({ scene, samples, trackWidth }) {
  const land = landscape('lowlands', scene, samples,
    'cloud sun grass leaf hedge gold red rose lilac brick roof wood water spray', 101);
  const { p, random, clear, batch } = land;
  sky(land, 1900, 141, 27, 0.88);
  road(land, samples, trackWidth, 28, 0);
  gate(land, samples[0], 'LOWLANDS', 29, p.wood);
  const meadow = batch('meadows');
  meadow.box(0, -2, 0, 2000, 4, 2000, p.grass);
  for (let i = 0; i < 44; i++) {
    const a = i * Math.PI / 22;
    boulder(meadow, 590 * Math.sin(a), -4, 485 * Math.cos(a), 128, 18 + random() * 44, 99, p.hedge);
  }
  // Raised furrows stop short of the road, inlet and village.
  const flowers = [p.red, p.rose, p.lilac, p.gold, p.white];
  for (let row = -52; row < 52; row++) {
    const z = row * 6;
    if ((z > -227 && z < -194) || (z > 188 && z < 226)) continue;
    const color = flowers[Math.floor((row + 53) / 4) % flowers.length];
    const y = 0.55 + random() * 0.55;
    for (let x = -408; x <= 408; x += 24) {
      if (!clear(x, z, 7)) continue;
      const a = point(x - 12, y, z), b = point(x + 12, y, z);
      for (const side of [-1, 1]) {
        meadow.face(point(x - 12, 0, z + side * 2.75), point(x + 12, 0, z + side * 2.75),
          b, a, color, side > 0 ? 1 : 0.78);
      }
    }
  }
  meadow.finish();

  const village = batch('canals and mills');
  canal(village, p, 22, -210, 334);
  canal(village, p, -31, 205, 303);
  for (const spec of [[19, -249, 1.3, 0.76, 0.61], [143, -266, 1, 0.9, 0.28],
    [-196, 243, 1.08, -2.6, 1], [70, 264, 1.21, -2, 0.4], [372, 33, 1.42, 1.7, 0.92]]) {
    mill(village, p, ...spec);
  }
  for (const [x, z] of [[-98, -252], [-53, -254], [85, -277], [24, 5], [-28, 8],
    [-320, -142], [-347, -107], [-351, -68], [-360, -34], [-63, 253]]) {
    farmhouse(village, p, x, z, x < 0 ? p.brick : p.white);
  }
  village.finish();
  const trees = batch('poplar groves');
  for (let i = 0; i < 155; i++) {
    const x = random() * 860 - 430, z = random() * 680 - 340;
    if (!clear(x, z, 9) || Math.abs(z + 224) < 52 || Math.abs(z - 223) < 57 || Math.abs(z) < 21) continue;
    const h = random() * 16 + 13;
    trees.box(x, 4, z, 2, 9, 2, p.wood);
    boulder(trees, x, 5, z, h * 0.21, h - 4, h * 0.21, i % 3 ? p.leaf : p.hedge, 6);
  }
  for (const spec of [[329, 73, -236, 1.6, p.red], [275, 49, -93, 1.05, p.lilac],
    [-395, 61, 69, 1.6, p.gold], [-213, 87, 336, 1.1, p.rose]]) balloon(trees, p, ...spec);
  trees.finish();
  return land.world;
}
