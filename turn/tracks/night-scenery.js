import { scenery } from './classic-scenery.js';
import { point, ring } from './scenery-batch.js';

function elevatedLine(b, p) {
  // The viaduct crosses the eastern switchback. Piers and both stations sit
  // in the gaps between streets, well away from the hidden western facade.
  const z = -80;
  b.box(-56, 27, z, 620, 4, 12, p.steel);
  for (const side of [-1, 1]) b.box(-56, 27, z + side * 6.1, 620, 1.4, 0.6, p.cyan);
  for (const x of [-354, -280, -206, -132, -58, 16, 77, 208, 247]) {
    b.box(x, 12, z, 4, 26, 4, p.tower);
    for (const s of [-1, 1]) {
      b.beam(point(x, 14, z), point(x + s * 12, 26, z), 3, 3, p.steel);
    }
  }
  for (const x of [-355, 246]) {
    b.box(x, 14, z, 60, 29, 34, p.tower);
    b.box(x, 34, z, 56, 10, 31, p.glass);
    b.box(x, 39, z, 61, 2, 35, p.pink);
    for (let j = -2; j <= 2; j++) b.box(x + j * 12, 17, z, 1, 17, 35, p.violet);
  }
  for (let i = 0; i < 6; i++) {
    const x = 25 + i * 31;
    b.box(x, 33, z, 30, 7.6, 8, p.light);
    b.box(x, 34, z, 30.1, 3.8, 8.2, p.shade);
    b.box(x, 30.6, z, 30.2, 1, 8.3, p.pink);
    for (let j = -2; j <= 2; j++) b.box(x + j * 5.7, 34, z, 4.1, 2.8, 8.3, p.cyan);
  }
}

function observatory({ b, p, drum }, x, z) {
  drum(x, -1, z, 31, 12, 35, p.tower, 8);
  drum(x, 34, z, 12, 8, 92, p.steel, 8);
  for (const v of ring(x, 0, z, 12, 8)) {
    b.beam(v.clone().setY(30), v.clone().lerp(point(x, 0, z), 0.32).setY(120), 1.45, 1.45, p.cyan);
  }
  drum(x, 117, z, 8, 32, 12, p.tower, 16);
  drum(x, 129, z, 32, 32, 3, p.pink, 16);
  drum(x, 132, z, 30, 34, 11, p.glass, 16);
  drum(x, 143, z, 35, 34, 3, p.cyan, 16);
  drum(x, 146, z, 34, 13, 9, p.tower, 16);
  drum(x, 155, z, 12, 9, 5, p.pink, 16);
  drum(x, 160, z, 4.5, 0.76, 52, p.violet, 8);
  drum(x, 212, z, 2, 1, 5, p.light, 8);
}

export function midnightExpress(world, samples) {
  const city = scenery(world, samples, 'midnight-city', 'Night express',
    'tower shade glass steel cyan pink violet gold light');
  const { b, p, random, clear } = city;
  elevatedLine(b, p);
  observatory(city, 590, -50);
  // Lit promenades frame the long home straight without adding lights.
  for (let i = 0; i < 10; i++) {
    for (const side of [-1, 1]) {
      const x = -76 + i * 44, z = -417 + side * 33;
      if (!clear(x, z, 5)) continue;
      const color = side === 1 ? p.pink : p.cyan;
      b.box(x, 0.6, z, 14, 1.4, 5, p.steel);
      b.box(x, 1.4, z, 14, 0.43, 5.2, color);
      b.box(x, 5.6, z, 1.1, 9, 1.1, p.tower);
      const crown = ring(x, 11, z, 6.2, 6);
      b.cap(crown, point(x + 2, 16, z), p.violet, 0.38);
      b.cap(crown, point(x, 7, z), color, 0.45);
    }
  }
  // Individually stepped silhouettes, with alternating occupied floors.
  function spire(x, z, width, height, hue) {
    for (let i = 0; i < 3; i++) {
      const w = width * (1 - 0.24 * i), h = height * (1 - 0.14 * (2 - i));
      const base = i === 0 ? -1 : h - 0.14 * height;
      b.box(x, (base + h) / 2, z, w, h - base, w, i % 2 ? p.glass : p.tower);
      b.box(x, h - 1, z, w + 0.8, 2, w + 0.8, hue);
    }
    for (const d of [-1, 1]) {
      b.box(x + d * width * 0.42, height * 0.4, z, 1.58, height * 0.59, width + 0.84, hue);
      b.box(x, height * 0.4, z + d * width * 0.42, width + 0.84, height * 0.59, 1.58, hue);
      for (let j = 0; j < 8; j++) {
        const y = height * (0.18 + j * 0.064);
        const light = random() > 0.48 ? p.light : p.steel;
        const w = width * 0.5;
        b.face(point(x - w, y, z + d * (w + 0.2)), point(x + w, y, z + d * (w + 0.2)),
          point(x + w, y + 1.3, z + d * (w + 0.2)), point(x - w, y + 1.3, z + d * (w + 0.2)), light);
      }
    }
  }
  for (const [x, z, w, h, color] of [[-430, -310, 54, 154, p.pink], [-352, -307, 37, 97, p.cyan],
    [260, 350, 60, 175, p.gold], [328, 350, 41, 126, p.pink], [-90, 140, 50, 122, p.violet],
    [650, -490, 65, 159, p.violet], [-590, 120, 35, 115, p.gold], [486, 300, 58, 141, p.cyan]]) {
    if (clear(x, z, w * 0.72)) spire(x, z, w, h, color);
  }
  // Fill the view between the original neon high-rises and skyline cards.
  for (let i = 0; i < 84; i++) {
    const a = i * Math.PI / 42, x = Math.cos(a) * 802, z = Math.sin(a) * 648;
    const h = random() * 139 + 20;
    b.box(x, h / 2 - 3, z, 46, h + 4, 40, i % 3 ? p.shade : p.tower);
    for (let j = 0; j < 4; j++) {
      b.box(x, h - 5 - 4 * j, z, 46.5, 1.23, 40.5, j === i % 5 ? p.violet : p.glass);
    }
  }
  b.finish();
}

function alpineRidge({ b, p, random }) {
  // A continuous broken snow line. The farther peaks have broad lit facets
  // on one side and narrower, shaded gullies on the other.
  for (let i = 0; i < 34; i++) {
    const a = i * Math.PI / 17, x = 682 * Math.cos(a), z = 666 * Math.sin(a) - 74;
    const r = 104 + random() * 51, h = 98 + random() * 189;
    const peak = point(x + 54 * Math.cos(a + 1), h, z + 28);
    const base = ring(x, -9, z, r, 9);
    const ice = base.map((v, j) => v.clone().lerp(peak, 0.53 + 0.23 * random() + 0.1 * (j % 2)));
    for (let j = 0; j < base.length; j++) {
      const k = (j + 1) % base.length;
      const lit = j > 1 && j < 6;
      b.face(base[j], base[k], ice[k], ice[j], lit ? p.ridge : p.rock, 0.58 + 0.4 * random());
      b.face(ice[j], ice[k], peak, null, lit ? p.ice : p.snow, 0.56 + 0.42 * random());
    }
  }
}

function lodge(b, p, x, y, z) {
  b.box(x, y - 2, z, 24, 26, 17, p.cabin);
  b.box(x, y + 6, z, 25, 1, 18, p.bark);
  b.box(x - 7, y + 14, z, 3, 13, 3, p.bark);
  for (const d of [-1, 1]) {
    b.face(point(x - 12, y + 11, z + d * 8.5), point(x + 12, y + 11, z + d * 8.5),
      point(x, y + 19, z + d * 8.5), null, p.bark);
    b.beam(point(x + d * 15, y + 9.5, z), point(x, y + 19.5, z), 23, 2.1, p.snow);
    for (const h of [3.4, 8.5]) {
      b.box(x + d * 7, y + h, z, 4.5, 3, 17.4, p.light);
      b.box(x, y + h, z + d * 4, 24.5, 3, 3.6, p.ember);
    }
  }
}

function cableway(b, p) {
  // Two fixed lines, with the cabins following the sag between pylons.
  const poles = [point(-164, 47, -491), point(-147, 53, -224), point(-133, 87, 30), point(-204, 79, 212)];
  poles.forEach(v => {
    b.box(v.x, (v.y - 7) / 2, v.z, 3, v.y + 7, 3, p.steel);
    b.box(v.x, v.y, v.z, 22, 2, 3, p.steel);
    b.box(v.x, v.y + 1.6, v.z, 21, 1, 2, p.ember);
  });
  for (let j = 1; j < poles.length; j++) {
    for (const d of [-1, 1]) {
      const at = (t) => poles[j - 1].clone().lerp(poles[j], t).add(point(9 * d, -36 * t * (1 - t), 0));
      for (let i = 0; i < 12; i++) b.beam(at(i / 12), at((i + 1) / 12), 0.83, 0.83, p.ridge);
      for (const u of [0.26, 0.72]) {
        const v = at(u + d * 0.08);
        b.box(v.x, v.y - 2, v.z, 0.8, 5, 0.8, p.steel);
        b.box(v.x, v.y - 4.3, v.z, 6, 1.7, 7, p.steel);
        b.box(v.x, v.y - 5, v.z, 9, 1.8, 11, p.gondola);
        b.box(v.x, v.y - 8, v.z, 8, 5, 10, p.glass);
        b.box(v.x, v.y - 8, v.z, 8.2, 3.9, 7.8, p.light);
        b.box(v.x, v.y - 8, v.z, 8.4, 4.8, 0.85, p.steel);
        b.box(v.x, v.y - 13.8, v.z, 6.8, 1.3, 8.7, p.steel);
        b.box(v.x, v.y - 12, v.z, 9, 3.5, 11, p.gondola);
      }
    }
  }
}

export function mountainLifts(world, samples) {
  const alpine = scenery(world, samples, 'mountain', 'Alpine lift',
    'rock ridge snow ice fir bark cabin ember light gondola glass steel');
  const { b, p, random, clear } = alpine;
  const terrain = world.userData.turnMountainTerrainHeightAt;
  alpineRidge(alpine);
  cableway(b, p);
  for (const [x, z] of [[-145, -4], [-168, 50], [-97, 82], [187, -53],
    [-67, -455], [-16, -470], [52, -454], [113, -474], [165, -459], [309, -451]]) {
    if (clear(x, z, 18)) lodge(b, p, x, z < -430 ? -2 : terrain(x, z), z);
  }
  for (let i = 0; i < 92; i++) {
    const x = random() * 768 - 366, z = i < 55 ? -467 - random() * 49 : 240 + random() * 49;
    const h = random() * 21 + 12;
    const bottom = ring(x, -4, z, 0.33 * h, 5), cap = ring(x, h * 0.33, z, 0.26 * h, 5);
    b.cap(bottom, point(x, h * 0.87, z), p.fir);
    b.cap(cap, point(x, h, z), p.snow, 0.8);
  }
  b.finish();
}
