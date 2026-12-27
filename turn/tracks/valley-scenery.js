import { graphicsProfile } from '../graphics-profile.js';
import { scenery } from './classic-scenery.js';
import { point, ring } from './scenery-batch.js';
import { boulder, ellipse, startBar } from './landscape.js';

// A brick smock mill. All four sails lie in the same inclined rotor plane.
function mill(b, p, x, z, s, yaw, rotation) {
  const pos = (u, y, v) => point(x + s * (u * Math.cos(yaw) - v * Math.sin(yaw)),
    y * s, z + s * (u * Math.sin(yaw) + v * Math.cos(yaw)));
  const base = (h, r) => ring(x, s * h, z, s * r, 8);
  b.band(base(-1, 12), base(14, 11), p.honey);
  b.band(base(14, 11), base(35, 7.3), p.wood);
  b.band(base(34, 8.5), base(36, 8.5), p.cream);
  b.cap(base(36, 10.1), pos(0, 47, 0), p.slate);
  b.band(base(13, 14), base(14.5, 14), p.cream);
  b.cap(base(14.5, 14), pos(0, 14.5, 0), p.wood);
  const top = base(18, 13.5);
  for (let i = 0; i < 8 && !graphicsProfile.lowGraphics; i++) {
    const a = i * Math.PI / 4;
    const radial = (h, r) => point(x + Math.cos(a) * r * s, h * s, z + Math.sin(a) * r * s);
    b.beam(radial(7, 11), radial(13, 14), s, s, p.wood);
    b.beam(radial(14, 13.5), radial(18, 13.5), 0.6 * s, 0.6 * s, p.cream);
    b.beam(top[i], top[(i + 1) % 8], 0.7 * s, 0.7 * s, p.cream);
    b.beam(radial(23, 9.5), radial(27, 8.9), 2.2 * s, 1.3 * s, p.wheat);
  }
  b.beam(pos(0, 34, 0), pos(0, 34, 14), 3.2 * s, 3.2 * s, p.slate);
  for (let i = 0; i < 4; i++) {
    const angle = rotation + Math.PI * i / 2;
    const xy = (r, t) => pos(Math.cos(angle) * r - Math.sin(angle) * t,
      34 + Math.sin(angle) * r + Math.cos(angle) * t, 13);
    b.beam(xy(0, 0), xy(30, 0), s, 1.4 * s, p.slate);
    b.face(xy(7, 0), xy(26, 0), xy(26, 4.65), xy(7, 3), p.cream);
    b.face(xy(26, 0), xy(30, 0), xy(30, 5), xy(26, 4.65), p.red);
    if (!graphicsProfile.lowGraphics) b.beam(xy(7, 3), xy(30, 5), 0.55 * s, 0.55 * s, p.wood);
  }
}

export function countryOrchards(world, samples, width = 27) {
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
      for (let j = -20; j <= 20; j += graphicsProfile.lowGraphics ? 20 : 8) {
        b.box(x - Math.sin(a) * j, 0.75, z + Math.cos(a) * j, 66, 0.75, 2.4, i % 3 ? p.wheat : p.honey, a);
      }
    }
    for (let j = 0; j < (graphicsProfile.lowGraphics ? 2 : 4); j++) {
      const dx = x * 1.04 + random() * 90 - 45, dz = z * 1.05 + random() * 84 - 42;
      const h = random() * 19 + 10;
      if (clear(dx, dz, 26)) boulder(b, dx, -1, dz, h * 0.53, h, h * 0.52, j % 3 ? p.grove : p.leaf, 5);
    }
  }
  // Keep the hexagonal bales grounded and stack the upper roll between the lower two.
  if (!graphicsProfile.lowGraphics) {
    const radius = 1.4, halfLength = 1.6;
    const halfHeight = radius * Math.sqrt(3) / 2;
    const rolls = [[0, 0], [2 * radius, 0], [radius, 2 * halfHeight], [8, 0]];
    for (const [x, z] of [[-60, 170], [166, 152], [-195, -164], [256, -46], [0, -202]]) {
      for (const [offset, lift] of rolls) {
        const y = lift + halfHeight;
        const rim = (d, r) => ring(0, 0, 0, r, 6).map(v => point(x + offset + v.x, y + v.z, z + d));
        const ends = [rim(-halfLength, radius), rim(halfLength, radius)];
        b.band(...ends, p.wheat);
        for (const [i, d] of [-halfLength, halfLength].entries()) {
          const face = rim(d, radius * 0.8);
          b.band(ends[i], face, p.honey);
          b.cap(face, point(x + offset, y, z + d), p.cream);
        }
      }
    }
  }
  // Sails stand above the field belts on both approaches to the farm.
  for (const spec of [[217, 153, 1.08, -2.04, 0.44], [136, 204, 0.78, -2.15, 0.87],
    [-123, -208, 1.06, 0.88, 0.32], [68, -224, 0.92, 1.54, 0.93]]) mill(b, p, ...spec);
  startBar(b, samples[0], width / 2 + 5, p.wood);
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
  for (let i = 15; i < samples.length; i += graphicsProfile.lowGraphics ? 87 : 36) {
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
