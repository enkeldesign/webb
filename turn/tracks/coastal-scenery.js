import { scenery } from './classic-scenery.js';
import { point, ring } from './scenery-batch.js';
import { ellipse } from './landscape.js';

function whitecaps({ b, p, random }, y, rx, rz, cx, cz) {
  for (let i = 0; i < 430; i++) {
    const angle = random() * Math.PI * 2, distance = 1 + random() ** 2 * 0.81;
    const pos = (a, r, h) => point(cx + Math.cos(a) * rx * r, y + h, cz + Math.sin(a) * rz * r);
    const width = 0.009 + random() * 0.079;
    const crest = pos(angle, distance, 0.69);
    const a = pos(angle - width, distance, 0.14), c = pos(angle + width, distance, 0.14);
    b.face(a, crest, c, pos(angle, distance - 0.014, 0.16), i % 4 ? p.surf : p.foam);
    b.face(c, crest, a, pos(angle, distance + 0.007, 0.24), p.surf);
  }
}

function sail({ b, p }, x, z, y, angle, scale, stripe, cloth, hull) {
  const co = Math.cos(angle), si = Math.sin(angle);
  const pos = (u, h, d = 0) => point(x + (co * u - si * d) * scale, y + h * scale, z + (si * u + co * d) * scale);
  const deck = [[-11, -2.2], [3, -2.8], [12, 0], [3, 2.8], [-11, 2.2]];
  const rim = (h, f) => deck.map(([u, d]) => pos(u * f, h, d * f));
  b.band(rim(-0.3, 0.77), rim(2, 1), hull);
  b.band(rim(2, 1), rim(2.42, 1.02), stripe);
  b.cap(rim(2.42, 1.02), pos(0, 2.42), cloth);
  b.beam(pos(0, 1), pos(0, 28), 0.38, 0.38, cloth);
  b.face(pos(-11, 4), pos(-1, 4), pos(-1, 28), null, cloth);
  b.face(pos(1, 5), pos(10, 5), pos(7, 11), pos(1, 11), stripe);
  b.face(pos(1, 11), pos(7, 11), pos(1, 23), null, cloth);
}

export function headlands(world, samples, seaLevel) {
  const coast = scenery(world, samples, 'cliffside', 'The headlands',
    'sea surf foam stone ledge grass vermilion tower glass lamp', [1815, 68, 28, 0.79]);
  const { b, p, drum } = coast;
  whitecaps(coast, seaLevel, 329, 210, -30, 0);
  function stack(x, z, r, h, flat = false) {
    const base = ellipse(x, seaLevel - 2, z, r, r * 0.83, 7);
    const ledge = ellipse(x + 2, h - 5, z, r * 0.76, r * 0.64, 7);
    const top = ellipse(x + 1, h, z, r * 0.68, r * 0.57, 7);
    for (let j = 0; j < top.length; j++) {
      const relief = Math.sin(j * 3.8 + z) * (flat ? 1 : Math.min(7, r * 0.17));
      top[j].y += relief;
      ledge[j].y += relief * 0.83;
      const foot = base[j];
      const outcrop = ring(foot.x, seaLevel - 2, foot.z, r * 0.22, 5);
      const lip = ring(foot.x, seaLevel + (h - seaLevel) * (0.32 + j * 0.067), foot.z, r * 0.17, 5);
      b.band(outcrop, lip, j % 3 ? p.stone : p.ledge);
      b.cap(lip, point(foot.x - 1, lip[0].y + 3, foot.z + 1), p.ledge);
    }
    b.band(base, ledge, p.stone);
    b.band(ledge, top, p.ledge);
    b.cap(top, point(x, h + (flat ? 1 : r * 0.27), z), p.grass);
  }
  stack(-194, 257, 50, 16, true);
  for (const [x, z, r, h] of [[-226, 242, 25, 4],
    [-235, 276, 19, 12], [367, 151, 68, 42], [321, 177, 42, 18],
    [-456, 58, 65, 36], [-415, 86, 34, 17], [-166, -313, 96, 47],
    [-81, -302, 67, 25], [-19, -282, 20, 7], [259, -172, 49, 37],
    [219, -158, 19, 12], [120, 294, 41, 15], [143, 314, 47, 43]]) stack(x, z, r, h);

  const x = -194, z = 257;
  drum(x, 16, z, 14, 14, 3, p.stone);
  for (let i = 0; i < 5; i++) {
    drum(x, 19 + 10 * i, z, 10 - 0.9 * i, 9.1 - 0.9 * i, 10, i % 2 ? p.vermilion : p.tower);
  }
  drum(x, 69, z, 6, 9, 2.5, p.glass);
  drum(x, 71.5, z, 5.2, 5.2, 8, p.lamp);
  drum(x, 79.5, z, 7.6, 0.5, 6.5, p.vermilion);
  b.box(x, 88, z, 0.7, 6, 0.7, p.glass);
  const rail = ring(x, 74.4, z, 8.5);
  rail.forEach((v, i) => {
    b.beam(v, rail[(i + 1) % rail.length], 0.44, 0.44, p.glass);
    b.beam(v, point(v.x, 71, v.z), 0.38, 0.38, p.glass);
    b.beam(point(x, 75.5, z).lerp(v, 0.63).setY(71), point(x, 75.5, z).lerp(v, 0.63).setY(80), 0.6, 0.6, p.glass);
  });
  for (const [sx, sz, a, size] of [[-53, 242, -0.3, 1.15], [64, -248, 1.4, 1.44],
    [289, 46, 0.7, 1.22], [-295, -215, -0.7, 1.05], [-313, -206, -1.2, 0.7]]) {
    sail(coast, sx, sz, seaLevel, a, size, p.vermilion, p.tower, p.glass);
  }
  b.finish();
  return p.sea;
}

function pierWheel({ b, p }) {
  // Diagonal boardwalk leading out from the northwest beach.
  const at = (u, h, d = 0) => point(-268 + 0.707 * (u + d), h, -266 + 0.707 * (d - u));
  // This bend runs right to the sand. Bring the walkway in from the
  // western cove, where the boardwalk can meet the beach clear of the road.
  const quay = at(-40, 1.65), turn = point(-325, 1.65, -126);
  b.beam(quay, turn, 12, 1.65, p.bark);
  b.beam(turn, point(-303, 0.25, -98), 12, 1.65, p.bark);
  for (let i = 1; i <= 7; i++) {
    const v = quay.clone().lerp(turn, i / 7);
    b.box(v.x, 0.2, v.z, 10, 2.8, 2.2, p.bark);
  }
  b.beam(at(-48, 2), at(48, 2), 25, 2, p.dune);
  for (let i = -44; i <= 44; i += 11) {
    for (const d of [-10, 10]) b.beam(at(i, -1, d), at(i, 2, d), 2, 2, p.bark);
  }
  for (const d of [-5, 5]) {
    for (const sign of [-1, 1]) b.beam(at(sign * 23, 3, 1.75 * d), at(0, 48, d), 3, 3, p.steel);
  }
  const rim = (i, r, d) => at(r * Math.cos(i * Math.PI / 10), 48 + r * Math.sin(i * Math.PI / 10), d);
  for (let i = 0; i < 20; i++) {
    const c = [p.lemon, p.coral, p.sea, p.coral][i % 4];
    for (const d of [-3, 3]) {
      b.beam(rim(i, 38, d), rim(i + 1, 38, d), 1.6, 1.6, p.cream);
      b.beam(rim(i, 34, d), rim(i + 1, 34, d), 0.9, 0.9, p.coral);
      b.beam(at(0, 48, d), rim(i, 38, d), 0.68, 0.68, p.cream);
    }
    const v = rim(i, 38, 0);
    b.box(v.x, v.y - 2.6, v.z, 6.2, 3.2, 5.3, c, -Math.PI / 4);
    b.box(v.x, v.y, v.z, 5.5, 2.2, 4.7, p.steel, -Math.PI / 4);
    b.box(v.x, v.y + 1.4, v.z, 6.5, 0.7, 5.6, c, -Math.PI / 4);
  }
  b.beam(at(0, 48, -7), at(0, 48, 7), 8, 8, p.lemon);
}

function palm(b, p, x, z, h, angle) {
  const top = point(x + Math.cos(angle) * 3, h, z + Math.sin(angle) * 3);
  b.beam(point(x, -0.5, z), top, 1.4, 1.4, p.bark);
  for (let i = 0; i < 8; i++) {
    const a = angle + i * Math.PI / 4;
    const leaf = (d, y, w) => point(top.x + d * Math.cos(a) + w * Math.sin(a),
      h + y, top.z + d * Math.sin(a) - w * Math.cos(a));
    const bend = leaf(5, 3, 0), end = leaf(9, i % 2 ? -3 : 1, 0);
    for (const side of [-1, 1]) {
      b.face(top, bend, end, leaf(5, 1.6, side * 2.1), i % 2 ? p.frond : p.leaf, side === 1 ? 0.83 : 1);
    }
  }
}

export function beachfrontPier(world, samples, waterLevel) {
  const coast = scenery(world, samples, 'beachfront', 'Boardwalk and lagoon',
    'sea surf foam jungle leaf frond bark dune coral lemon cream steel', [565, 78, 27, 0.87]);
  const { b, p, random, clear } = coast;
  whitecaps(coast, waterLevel, 377, 330, 20, -8);
  pierWheel(coast);
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    const x = 20 + 332 * Math.cos(a), z = -8 + 284 * Math.sin(a);
    if (!clear(x, z, 11) || (x > 306 && Math.abs(z - 84) < 27)) continue;
    if (i % 3 || (x < -180 && z < -150)) {
      palm(b, p, x, z, 14 + random() * 10, a);
    } else {
      b.box(x, 3, z, 0.45, 6, 0.45, p.cream);
      const rim = ring(x, 5, z, 6, 10);
      rim.forEach((v, j) => b.face(v, rim[(j + 1) % 10], point(x, 7.6, z), null,
        j % 2 ? p.cream : (i % 2 ? p.coral : p.lemon)));
      b.box(x, 0.5, z, 3, 0.58, 7, p.coral, a);
    }
  }
  for (const [x, z, h] of [[-511, 87, 107], [-448, 169, 65], [-231, 426, 97], [-159, 414, 46],
    [215, 403, 78], [280, 393, 119], [545, -93, 93], [494, -158, 41], [99, -462, 111], [29, -419, 58]]) {
    const sand = ellipse(x, 3, z, 91, 73, 8);
    const hill = ellipse(x, 14, z, 63, 52, 8);
    const crown = ellipse(x - 12, h * 0.82, z + 7, 32, 24, 8);
    b.band(ellipse(x, -1, z, 105, 78, 8), sand, p.dune);
    b.band(sand, hill, p.leaf);
    b.band(hill, crown, p.jungle);
    b.cap(crown, point(x - 19, h, z + 11), p.frond);
  }
  for (const [x, z, a] of [[-354, 36, 0.8], [-64, 334, 0.43], [413, 56, 1.54], [130, -340, -0.6]]) {
    sail(coast, x, z, waterLevel, a, 1.46, p.coral, p.cream, p.steel);
  }
  b.finish();
  return p.sea;
}
