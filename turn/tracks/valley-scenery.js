import { scenery } from './classic-scenery.js';
import { point, ring } from './scenery-batch.js';
import { boulder, ellipse } from './landscape.js';

function balloon(b, p, x, y, z, size, fabric) {
  // Seams run continuously from the skirt to the crown, with a bright belt.
  let lower = ring(x, y, z, size * 0.16, 16);
  for (const [rise, radius, belt] of [[0.7, 0.81], [1.01, 0.97, true],
    [1.36, 1], [1.87, 0.82], [2.16, 0.43], [2.23, 0]]) {
    const upper = ring(x, y + rise * size, z, radius * size, 16);
    for (let i = 0; i < 16; i++) {
      const j = (i + 1) % 16;
      const color = belt ? p.wheat : i % 4 < 2 ? fabric : p.cream;
      b.face(lower[i], lower[j], upper[j], upper[i], color, 0.74 + 0.26 * Math.cos(i * 0.393));
    }
    lower = upper;
  }
  for (const d of [-1, 1]) {
    b.beam(point(x + d * size * 0.14, y, z), point(x + d * size * 0.09, y - size * 0.28, z), 0.35, 0.35, p.wood);
  }
  b.box(x, y - size * 0.31, z, size * 0.25, size * 0.18, size * 0.21, p.wood);
}

export function countryOrchards(world, samples) {
  const { b, p, random, clear } = scenery(world, samples, 'countryside', 'Harvest valley',
    'meadow hill ridge grove leaf wheat honey cream red slate wood', [983, 82, 26, 0.88]);
  // Rounded overlapping hills replace the old ring of pointed cones.
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    const far = i % 2, x = Math.cos(a) * (436 + far * 113), z = Math.sin(a) * (359 + far * 139);
    const w = 102 + random() * 65, h = 25 + far * 38 + random() * 40, d = 87 + random() * 38;
    const color = far ? p.ridge : p.hill;
    const slope = ellipse(x, h * 0.6, z, w * 0.57, d * 0.59, 9);
    const crest = ellipse(x - w * 0.1, h * 0.9, z, w * 0.28, d * 0.27, 9);
    b.band(ellipse(x, -6, z, w, d, 9), slope, color);
    b.band(slope, crest, color, 1.09);
    b.cap(crest, point(x - w * 0.1, h, z), color, 1.21);
  }
  // Patchwork cereal plots and shelterbelts, outside the farm and lakeshore.
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const x = Math.cos(a) * 315, z = Math.sin(a) * 246;
    if (i !== 12 && i !== 14 && clear(x, z, 47)) {
      const c = [p.wheat, p.meadow, p.honey][i % 3];
      b.box(x, 0.22, z, 68, 0.6, 48, c, a);
      for (let j = -20; j <= 20; j += 5) {
        b.box(x - Math.sin(a) * j, 0.75, z + Math.cos(a) * j, 66, 0.75, 2.4, i % 3 ? p.wheat : p.honey, a);
      }
    }
    for (let j = 0; j < 6; j++) {
      const dx = x * 1.04 + random() * 90 - 45, dz = z * 1.05 + random() * 84 - 42;
      const h = random() * 19 + 10;
      if (clear(dx, dz, 26)) boulder(b, dx, -1, dz, h * 0.53, h, h * 0.52, j % 3 ? p.grove : p.leaf, 5);
    }
  }
  // Golden round bales with a smaller, pale cut face on each end.
  for (const [x, z] of [[-60, 170], [166, 152], [-195, -164], [256, -46], [0, -202]]) {
    for (const [ox, oy] of [[0, 0], [8, 0], [4, 6.4], [22, 0]]) {
      const rim = (d, r) => ring(0, 0, 0, r, 9).map(v => point(x + ox + v.x, oy + 3.8 + v.z, z + d));
      b.band(rim(-4.5, 3.9), rim(4.5, 3.9), p.wheat);
      for (const d of [-4.5, 4.5]) {
        b.band(rim(d, 3.9), rim(d, 3.1), p.honey);
        b.cap(rim(d, 3.1), point(x + ox, oy + 3.8, z + d), p.cream);
      }
    }
  }
  balloon(b, p, 60, 37, 241, 17, p.red);
  balloon(b, p, 11, 68, 298, 13, p.slate);
  balloon(b, p, -324, 58, 60, 19, p.red);
  balloon(b, p, 201, 49, -208, 22, p.slate);
  balloon(b, p, 258, 69, -252, 13, p.red);
  b.finish();
  return p.meadow;
}

function sandstoneBridge(b, p, sample) {
  // Carve one continuous vaulted underside between two layered buttresses.
  // Local coordinates are across the road, vertical, then along the road.
  const at = (u, h, d) => sample.point.clone().addScaledVector(sample.normal, u)
    .addScaledVector(sample.tangent, d).setY(sample.point.y + h);
  const cuts = [[-84, -16, 22], [-66, -16, 73], [-48, -16, 82], [-39, 18, 79],
    [-30, 37, 72], [-14, 47, 70], [5, 49, 64], [23, 44, 68], [34, 30, 81],
    [40, -16, 82], [61, -16, 66], [78, -16, 26]];
  const layers = [p.wall, p.layer, p.wall, p.rim];
  const ribs = cuts.map(([u, base, top], i) => {
    const d = 13 + Math.cos(i * 2.3) * 3;
    return [-1, 1].map(sign => [0, 0.52, 0.76, 0.92, 1].map((t, j) =>
      at(u, base + (top - base) * t, sign * (d + [7, 2, 4, 5, 1][j]))));
  });
  for (let i = 1; i < ribs.length; i++) {
    const a = ribs[i - 1], c = ribs[i];
    for (const side of [0, 1]) {
      layers.forEach((color, j) => b.face(a[side][j], c[side][j], c[side][j + 1], a[side][j + 1],
        color, 0.8 + 0.2 * Math.sin(i * 2)));
    }
    for (const j of [0, 4]) b.face(a[0][j], a[1][j], c[1][j], c[0][j], j ? p.rim : p.shadow);
  }
  for (const rib of [ribs[0], ribs.at(-1)]) {
    layers.forEach((color, j) => b.face(rib[0][j], rib[1][j], rib[1][j + 1], rib[0][j + 1], color, 0.64));
  }
}

export function canyonStrata(world, samples) {
  const { b, p, random, clear, drum } = scenery(world, samples, 'dead-canyon', 'Sandstone windows',
    'wall layer rim shadow dust cactus tip', [1270, 52, 38, 0.58]);
  sandstoneBridge(b, p, samples[Math.round(samples.length * 0.424)]);
  for (const [x, z, height, width] of [[-566, 125, 152, 72], [-530, 265, 95, 49],
    [189, -515, 136, 74], [60, -543, 89, 39], [326, 115, 145, 55],
    [283, 77, 104, 35], [-261, 564, 168, 72], [-105, 545, 91, 47], [-385, -488, 126, 53]]) {
    let rim = ellipse(x, -2, z, width * 1.55, width * 1.34, 8);
    for (const [h, r, tint] of [[0.34, 0.9, p.dust], [0.39, 0.78, p.rim], [0.44, 0.62, p.layer],
      [0.78, 0.49, p.wall], [0.84, 0.57, p.shadow], [0.97, 0.53, p.layer], [1, 0.44, p.rim]]) {
      const next = ellipse(x + h * 8, h * height, z, width * r, width * r * 0.81, 8);
      b.band(rim, next, tint);
      rim = next;
    }
    b.cap(rim, point(x, height + 1, z), p.rim);
  }
  for (let i = 15; i < samples.length; i += 29) {
    const s = samples[i], side = random() < 0.5 ? -1 : 1;
    const { x, y, z } = s.point.clone().addScaledVector(s.normal, side * (29 + random() * 27));
    if (!clear(x, z, 6)) continue;
    const h = 6 + random() * 11;
    drum(x, y - 6, z, 1.3, 0.94, h + 6, p.cactus, 6);
    for (const d of [-1, 1]) {
      const fork = y + h * (0.25 + 0.14 * d);
      b.beam(point(x, fork, z), point(x + d * 3.2, fork + 1, z), 1.4, 1.45, p.cactus);
      drum(x + d * 3.2, fork + 0.5, z, 0.81, 0.68, h * 0.39, p.cactus, 5);
    }
    boulder(b, x, y + h, z, 0.93, 0.64, 0.93, p.tip, 5);
  }
  b.finish();
}
