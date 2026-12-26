import { graphicsProfile } from '../graphics-profile.js';
import { landscape, ground, point, ring, ellipse, sky, startBar, road } from './landscape.js';

function balloon(b, p, x, y, z, size, fabric) {
  // Seams run continuously from the skirt to the crown, with a bright belt.
  const sides = graphicsProfile.lowGraphics ? 8 : 12;
  let lower = ring(x, y, z, size * 0.16, sides);
  for (const [rise, radius, belt] of [[0.7, 0.81], [1.01, 0.97, true],
    [1.36, 1], [1.87, 0.82], [2.16, 0.43], [2.23, 0]]) {
    const upper = ring(x, y + rise * size, z, radius * size, sides);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const color = belt ? p.gold : i % 4 < 2 ? fabric : p.white;
      b.face(lower[i], lower[j], upper[j], upper[i], color, 0.74 + 0.26 * Math.cos(i * 2 * Math.PI / sides));
    }
    lower = upper;
  }
  for (const d of [-1, 1]) {
    b.beam(point(x + d * size * 0.14, y, z), point(x + d * size * 0.09, y - size * 0.28, z), 0.35, 0.35, p.wood);
  }
  b.box(x, y - size * 0.31, z, size * 0.25, size * 0.18, size * 0.21, p.wood);
}

// The wheel faces the first avenue. One rim with spokes in the plane of
// the cabins keeps it readable from both sides of the lake.
function wheel(b, p) {
  const at = (u, h, d = 0) => point(302 + 0.28 * u + 0.96 * d, h, -162 + 0.96 * u - 0.28 * d);
  const count = graphicsProfile.lowGraphics ? 12 : 20;
  const rim = (i, r) => at(r * Math.cos(i * 2 * Math.PI / count), 49 + r * Math.sin(i * 2 * Math.PI / count));
  b.beam(at(-48, 0.45), at(48, 0.45), 36, 1, p.stone);
  for (const side of [-1, 1]) {
    for (const d of [-1, 1]) b.beam(at(side * 22, 1, 12 * d), at(0, 49, 5 * d), 3, 3, p.tower);
  }
  for (let i = 0; i < count; i++) {
    const v = rim(i, 39);
    const color = [p.gold, p.red, p.water, p.rose][i % 4];
    b.beam(v, rim(i + 1, 39), 1.9, 1.9, p.white);
    if (!graphicsProfile.lowGraphics) b.beam(rim(i, 34), rim(i + 1, 34), 1, 1, p.red);
    b.beam(at(0, 49), v, 0.78, 0.78, p.white);
    b.box(v.x, v.y - 2.8, v.z, 6.4, 3.6, 6.4, color);
    b.box(v.x, v.y, v.z, 5.7, 2.2, 5.7, p.tower);
  }
  b.beam(at(0, 49, -7), at(0, 49, 7), 8, 8, p.gold);
}

function avenueTree(b, p, x, z, h, color) {
  // Faceted crowns share one shadow polygon. No light, alpha or shadow map.
  const r = h * 0.36;
  const sides = graphicsProfile.lowGraphics ? 4 : 6;
  b.cap(ellipse(x + r * 0.32, 0.035, z, r, r * 0.66, sides), point(x, 0.035, z), p.shade);
  b.band(ring(x, 0, z, 1.25, 4), ring(x, h * 0.54, z, 0.8, 4), p.wood);
  const waist = ring(x, h * 0.61, z, r, sides);
  b.cap(waist, point(x, h * 0.25, z), color, 0.58);
  const crown = ring(x, h * 0.87, z, r * 0.81, sides);
  b.band(waist, crown, color);
  b.cap(crown, point(x, h, z), color, 1.28);
}

function skyline(b, p, random) {
  const count = graphicsProfile.lowGraphics ? 30 : 56;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    const x = 432 * Math.cos(a), z = 321 * Math.sin(a);
    const w = 27 + random() * 21, h = 47 + 95 * random();
    b.box(x, h / 2 - 1, z, w, h + 2, w, i % 3 ? p.tower : p.stone);
    if (i % 3) b.box(x, h + 7, z, w * 0.68, 15, w * 0.71, p.glass);
    // Only the two elevations facing into the park have windows.
    const dx = Math.sign(-x) * (w / 2 + 0.1), dz = Math.sign(-z) * (w / 2 + 0.1);
    for (let y = h - 6; y > 24; y -= graphicsProfile.lowGraphics ? 19 : 10) {
      const color = i % 3 ? p.glass : p.tower;
      const edge = w * 0.41;
      b.face(point(x + dx, y, z - edge), point(x + dx, y, z + edge),
        point(x + dx, y + 3, z + edge), point(x + dx, y + 3, z - edge), color);
      b.face(point(x - edge, y, z + dz), point(x + edge, y, z + dz),
        point(x + edge, y + 3, z + dz), point(x - edge, y + 3, z + dz), color);
    }
  }
}

export function installLowlandsWorld({ scene, samples, trackWidth }) {
  // The stored Lowlands key owns the original times, ghosts and race geometry.
  const land = landscape('lowlands', scene, samples,
    'cloud sun grass leaf hedge gold red rose lilac stone tower glass shade wood water spray', 101);
  land.world.name = 'TURN Park';
  const low = graphicsProfile.lowGraphics;
  const { p, random, clear, batch } = land;
  sky(land, 1900, 141, 27, 0.88);
  road(land, samples, trackWidth, 28, 0);
  const b = batch('park and skyline');
  ground(b, 0, p.grass);
  startBar(b, samples[0], 29, p.tower);
  skyline(b, p, random);
  wheel(b, p);
  balloon(b, p, 237, 58, -89, 21, p.red);
  balloon(b, p, -341, 53, 56, 20, p.rose);
  if (!low) {
    balloon(b, p, 196, 74, -56, 13, p.lilac);
    balloon(b, p, -202, 64, 248, 17, p.red);
  }
  // Formal reflecting pool with a stone walk and two fountains.
  for (const [y, rx, rz, color] of [[0.08, 151, 66, p.stone], [0.14, 142, 57, p.water]]) {
    b.cap(ellipse(0, y, -16, rx, rz, 24), point(0, y, -16), color);
  }
  for (const x of [-76, 76]) {
    b.band(ring(x, 0, -16, 3), ring(x, 22, -16, 0.65), p.spray);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      const jet = (r, y) => point(x + Math.sin(a) * r, y, -16 + Math.cos(a) * r);
      b.face(jet(0, 12), jet(7, 14), jet(15, 0), jet(7, 12), p.white);
    }
  }
  // Double rows open up for views across the water and onto the wheel.
  for (let i = 0; i < samples.length; i += low ? 18 : 12) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const v = s.point.clone().addScaledVector(s.normal, side * 37);
      if ((v.x > 205 && v.z < -92) || (side === 1 && Math.abs(v.x) < 70)) continue;
      avenueTree(b, p, v.x, v.z, 19 + 6 * random(), (i + side) % 5 ? p.leaf : p.hedge);
    }
  }
  for (let i = 0; i < (low ? 42 : 115); i++) {
    const x = random() * 710 - 355, z = random() * 500 - 250;
    if (!clear(x, z, 25) || (x / 171) ** 2 + ((z + 16) / 85) ** 2 < 1 || (x > 239 && z < -82)) continue;
    avenueTree(b, p, x, z, 20 + random() * 15, i % 4 ? p.hedge : p.leaf);
  }
  b.finish();
  return land.world;
}
