import { graphicsProfile } from '../graphics-profile.js';
import { landscape, ground, point, ring, ellipse, boulder, sky, startBar, road } from './landscape.js';

function acacia(b, p, x, z, h, baobab) {
  const size = h * (baobab ? 0.19 : 0.059);
  b.band(ring(x, -1, z, size * 1.3, 7), ring(x, h * 0.54, z, size, 7), p.bark);
  for (let i = 0; i < (graphicsProfile.lowGraphics ? 2 : 3); i++) {
    const a = i * 2.1 + h;
    const spread = h * (baobab ? 0.27 : 0.48);
    const dx = Math.cos(a) * spread, dz = Math.sin(a) * spread;
    const fork = point(x + dx * 0.6, h * 0.62, z + dz * 0.6);
    const y = h * (0.77 + 0.16 * Math.sin(i * 2));
    b.beam(point(x, h * 0.46, z), fork, h * 0.085, h * 0.075, p.bark);
    b.beam(fork, point(x + dx, y, z + dz), h * 0.06, h * 0.05, p.bark);
    boulder(b, x + dx, y, z + dz, spread * 1.05, h * (baobab ? 0.33 : 0.19),
      spread * 0.85, i % 2 ? p.leaf : p.canopy, 5);
  }
  b.cap(ellipse(x + h * 0.18, 0.038, z, h * 0.81, h * 0.32), point(x, 0.038, z), p.shadow);
}

// Each animal is built in a local side-on frame so a herd can face the water.
function animal(batch, p, x, z, size, heading) {
  const v = (u, y, w) => point(x + size * (u * Math.cos(heading) - w * Math.sin(heading)), size * y,
    z + size * (w * Math.cos(heading) + u * Math.sin(heading)));
  const beam = (a, b, d, color) => batch.beam(v(...a), v(...b), d * size, d * size, color);
  const box = (u, y, w, l, h, d, color) => {
    const at = v(u, y, w);
    batch.box(at.x, at.y, at.z, l * size, h * size, d * size, color, heading);
  };
  batch.cap(ellipse(x, 0.046, z, 7 * size, 3.7 * size), v(0, 0.046 / size, 0), p.shadow);
  return { v, beam, box };
}

function elephant(b, p, x, z, s, heading) {
  const { v, beam, box } = animal(b, p, x, z, s, heading);
  box(-0.5, 6, 0, 10, 5.6, 6, p.hide);
  box(-0.5, 8.6, 0, 7, 1.2, 5, p.hide);
  box(4.5, 6.6, 0, 5.6, 5.5, 5.1, p.hide);
  beam([-5.4, 7, 0], [-6.4, 2.2, 0], 0.38, p.ear);
  for (const sign of [-1, 1]) {
    for (const dx of [-3.6, 2.6]) {
      const stride = dx > 0 ? 1 : -1;
      beam([dx, 4.6, sign * 1.76], [dx + stride * sign * 0.62, 0, sign * 1.76], 2.15, p.hide);
    }
    const a = v(5.4, 9.2, 2.48 * sign), d = v(4.6, 4.4, 2.67 * sign);
    b.face(a, v(1.7, 9.9, 3.8 * sign), v(0.9, 6.3, 4.6 * sign), d, p.ear);
    box(6.31, 7.3, 2.57 * sign, 0.45, 0.45, 0.25, p.ink);
    beam([6.7, 5.8, sign * 1.45], [8, 3.54, sign * 1.6], 0.55, p.white);
    beam([8, 3.54, sign * 1.6], [9.6, 3.83, sign * 1.8], 0.4, p.white);
  }
  beam([6.4, 7, 0], [7.6, 2.3, 0], 1.72, p.hide);
  beam([7.6, 2.3, 0], [9.4, 1.2, 0], 1.1, p.hide);
  beam([9.4, 1.2, 0], [10, 2.3, 0], 0.91, p.hide);
}

function giraffe(b, p, x, z, s, heading) {
  const { beam, box } = animal(b, p, x, z, s, heading);
  box(0, 8, 0, 7, 3.35, 3, p.coat);
  for (const side of [-1, 1]) {
    for (const dx of [-2.7, 2.6]) {
      beam([dx, 7.8, side], [dx + side * 0.87, 0, side], 0.79, p.coat);
      box(dx + side * 0.87, 0.46, side, 0.93, 1, 0.94, p.bark);
    }
    for (let i = 0; i < 4; i++) box(i * 1.6 - 2.4, 8.7 - (i % 2), 1.5 * side, 1.1, 1.28, 0.05, p.spot);
    beam([4.3, 17.4, 0.51 * side], [4.1, 18.9, 0.61 * side], 0.34, p.spot);
    box(5.22, 17.3, 0.91 * side, 0.4, 0.41, 0.16, p.ink);
  }
  beam([2.35, 8.7, 0], [4.5, 17, 0], 1.85, p.coat);
  for (let i = 0; i < 4; i++) box(2.7 + i * 0.5, 10.1 + i * 1.83, 0, 1.6, 0.91, 1.92, p.spot);
  box(5.1, 17, 0, 3.25, 1.9, 1.76, p.coat);
  box(6.63, 16.6, 0, 1.14, 1.24, 1.51, p.spot);
  beam([-3.3, 9, 0], [-4.6, 5, 0], 0.27, p.spot);
}

export function installSavannaWorld({ scene, samples, trackWidth }) {
  const land = landscape('savanna', scene, samples,
    'cloud sun grass gold earth bluff rock bark leaf canopy shadow water ripple hide ear coat spot', 533);
  const { random, p, clear, batch } = land;
  sky(land, 1994, 57, 48, 0.45);
  road(land, samples, trackWidth, 26.5, 0);
  const hills = batch('escarpment');
  startBar(hills, samples[0], 27.5, p.bark);
  ground(hills, 0, p.grass);
  for (let i = 0; i < 54; i++) {
    const a = i * Math.PI / 27;
    const x = Math.sin(a) * 653, z = Math.cos(a) * 582;
    const h = 47 + 48 * Math.cos(5 * a) + 32 * random();
    const rim = ring(x, h, z, 46 + 18 * random(), 7);
    hills.band(ring(x, -2, z, 161, 7), ring(x, h * 0.5, z, 82, 7), p.earth);
    hills.band(ring(x, h * 0.5, z, 82, 7), rim, p.bluff);
    hills.cap(rim, point(x + 6, h + 13, z), p.rock);
  }
  for (const [x, z] of [[47, -412], [-153, -356], [440, 41], [-419, -213], [-122, 336]]) {
    for (let i = 0; i < 10; i++) {
      const r = 30 + random() * 42;
      const u = x + random() * 92 - 46, v = z + random() * 72 - 36;
      if (Math.hypot(u + 85, v - 384) > r + 37 && clear(u, v, r)) boulder(hills, u, -6, v, r, 26 + 51 * random(), r * 0.72, i % 2 ? p.bluff : p.rock);
    }
  }
  hills.finish();

  const lake = batch('watering hole');
  const shore = ellipse(0, 0.032, 2, 129, 112, 23);
  lake.cap(shore, point(0, 0.032, 2), p.earth);
  lake.cap(ellipse(0, 0.056, 2, 121, 104, 23), point(0, 0.056, 2), p.water);
  for (let i = 0; i < (graphicsProfile.lowGraphics ? 12 : 32); i++) {
    const x = 170 * random() - 85, z = 135 * random() - 64;
    lake.box(x, 0.072, z, 5 + random() * 25, 0.018, 0.92, i % 6 ? p.ripple : p.sun);
  }
  // Herds in the open between the ridges. Keep the whole group well
  // beyond the road, facing across the driver’s sightline.
  for (const spec of [[-114, 385, 1.27, 0.18], [-91, 379, 0.76, 0.21], [-59, 388, 1.38, 0.1]]) {
    elephant(lake, p, ...spec);
  }
  for (const spec of [[362, -251, 1.32, 2.67], [379, -234, 0.9, 2.84], [394, -220, 1.22, 3.05]]) {
    giraffe(lake, p, ...spec);
  }
  lake.finish();

  const plains = batch('grass and thorn trees');
  for (const spec of [[-76, 134, 43], [120, 281, 52], [259, 11, 33], [-96, -192, 44],
    [-416, -26, 47], [-266, 151, 34]]) acacia(plains, p, ...spec, false);
  for (let i = 0; i < (graphicsProfile.lowGraphics ? 42 : 86); i++) {
    const x = random() * 1060 - 530, z = random() * 840 - 472, h = random() * 30 + 18;
    if (Math.hypot(x + 85, z - 384) < 57 || Math.hypot(x - 379, z + 234) < 54) continue;
    if (Math.hypot(x, z) < 225 || !clear(x, z, h * 0.6)) continue;
    acacia(plains, p, x, z, h, i % 5 === 0);
  }
  for (let i = 0; i < (graphicsProfile.lowGraphics ? 280 : 1150); i++) {
    const x = random() * 920 - 460, z = random() * 766 - 410;
    if (Math.hypot(x, z) < 131 || !clear(x, z, 1)) continue;
    const h = 1.9 + random() * 3.6;
    for (const side of [-1, 1]) {
      const tip = point(x + side * 2, h, z - side * 0.9);
      plains.face(point(x - 2, 0, z - 1), tip, point(x + 2, 0, z + 1), null, p.gold);
      plains.face(point(x - 1, 0, z + 2), tip, point(x + 1, 0, z - 2), null, p.verge);
    }
  }
  plains.finish();
  return land.world;
}
