import { graphicsProfile } from '../graphics-profile.js';
import { landscape, ground, point, ring, boulder, sky, startBar, road } from './landscape.js';

// Lava channels share the cone's vertices. The hot centre and progressively
// colder crust occupy separate faces, including along the lip of the crater.
function volcano(b, p, x, z, radius, height, phase) {
  const count = graphicsProfile.lowGraphics ? 24 : 36;
  const circle = (y, r, ripple) => Array.from({ length: count }, (_, i) => {
    const a = i * 2 * Math.PI / count + phase;
    const d = radius * r * (1 + 0.084 * Math.sin(7 * a) + 0.04 * Math.cos(11 * a));
    return point(x + d * Math.cos(a) + 0.12 * radius * y, height * (y + ripple * Math.sin(5 * a)),
      z + d * Math.sin(a) + radius * 0.06 * Math.sin(11 * a) * r);
  });
  let lower = circle(-0.15, 1, 0);
  for (const [level, scale, ripple] of [[0.26, 0.6, 0.09], [0.59, 0.37, 0.06], [0.91, 0.215, 0.045],
    [1, 0.2, 0.05], [0.91, 0.15, 0.03]]) {
    const rim = circle(level, scale, ripple);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const a = lower[i], b1 = lower[j], c = rim[j], d = rim[i];
      if (i % 7 === 0 || (i % 11 === 4 && level > 0.26)) {
        const lo = a.clone().lerp(b1, 0.32), hi = d.clone().lerp(c, 0.32);
        b.face(a, lo, hi, d, p.flame);
        b.face(lo, b1, c, hi, p.lava);
      } else {
        const shade = 0.79 + 0.18 * Math.sin(12 * i);
        const rock = level === 1 ? p.ember : i % 3 ? p.rock : p.cinder;
        b.face(a, b1, d, null, rock, shade);
        b.face(b1, c, d, null, rock, shade * 0.65);
      }
    }
    lower = rim;
  }
  b.cap(lower, point(x, height * 0.9, z), p.flame);
  for (let i = 0; i < 13; i++) {
    const a = i * 3.14 / 12;
    const h = height * (0.96 + 0.22 * Math.sin(a));
    const u = x + radius * (0.12 + Math.cos(a) * 0.22);
    boulder(b, u, h, z + Math.sin(i * 5.3) * radius * 0.14, 1.7, 3.7, 1.6, p.flame, 4);
  }
}

// Columnar basalt with a warm face toward the lava and cool broken tops.
function column(b, p, x, z, r, h) {
  const foot = ring(x, -6, z, r, 6);
  const lip = ring(x, h - 1.1, z, r, 6);
  const rim = ring(x, h, z, r * 0.91, 6);
  b.band(foot, lip, p.basalt);
  b.band(lip, rim, p.rock);
  b.cap(rim, point(x, h + 0.26, z), p.ash);
}

export function installCalderaWorld({ scene, samples, trackWidth }) {
  const land = landscape('caldera', scene, samples,
    'cloud sun rock ash basalt cinder lava ember flame crust', 708);
  const { p, random, clear, batch } = land;
  sky(land, 116, 95, 34, 0.55);
  road(land, samples, trackWidth, 24.7, -4);
  const crater = batch('summits');
  startBar(crater, samples[0], 25.8, p.basalt);
  volcano(crater, p, 292, -547, 211, 190, 0.83);
  volcano(crater, p, -31, -23, 143, 111, 1.25);
  volcano(crater, p, -734, 72, 152, 144, 0.38);
  volcano(crater, p, 38, 663, 222, 164, 1.61);
  for (let i = 0; i < 57; i++) {
    const a = i * 2 * Math.PI / 57;
    boulder(crater, 760 * Math.cos(a), -12, 743 * Math.sin(a), 136,
      40 + random() * 114, 134, i % 3 ? p.cinder : p.rock, 6);
  }
  crater.finish();

  const lake = batch('magma and cooling rock');
  ground(lake, -4, p.lava);
  for (let i = 0; i < (graphicsProfile.lowGraphics ? 180 : 780); i++) {
    const x = random() * 1400 - 700, z = random() * 1160 - 580;
    const r = 5 + random() * (graphicsProfile.lowGraphics ? 30 : 20);
    const base = ring(x, -4.5, z, r, 5);
    const top = base.map((v) => point(v.x, -3.72 + random() * 0.64, z + 0.74 * (v.z - z)));
    lake.band(base, top, p.ember);
    lake.cap(top, point(x, -2.96, z), i % 3 ? p.crust : p.cinder, 0.76 + 0.23 * random());
    lake.face(point(x, -3.9, z - r), point(x + r * 1.9, -3.9, z - r + 0.27),
      point(x - r * 0.7, -3.9, z - r + 1), null, p.flame);
  }
  lake.finish();

  const shelf = batch('basalt organ pipes');
  // Irregular step heights leave windows across the lake between the stacks.
  for (const [x, z, height] of [[-98, -389, 32], [97, -87, 42], [201, -368, 58],
    [537, -161, 67], [329, -109, 59], [369, 190, 45], [80, 196, 41],
    [-91, 337, 66], [-351, 84, 36], [-543, 143, 68], [-171, -111, 55], [-385, -271, 57]]) {
    const span = graphicsProfile.lowGraphics ? 2 : 3;
    for (let i = -span; i <= span; i++) {
      for (let j = -span; j <= span; j++) {
        const u = x + 12 * i, v = z + (j + (i % 2) * 0.5) * 13.86;
        const h = height * (1 - 0.18 * Math.hypot(i, j)) * (0.62 + 0.6 * random());
        if (h > 4 && clear(u, v, 8)) column(shelf, p, u, v, 7.93, h);
      }
    }
  }
  shelf.finish();
  return land.world;
}
