import { graphicsProfile } from '../graphics-profile.js';
import { scenery } from './classic-scenery.js';
import { makeBatch, point, ring } from './scenery-batch.js';
import { ellipse } from './landscape.js';

// Fuselage sections are measured from the wing root. Keep the nose glazing,
// nacelles and tail legible at the scale of the long runway approach.
function airliner({ b, p }, x, y, z, heading, livery) {
  const co = Math.cos(heading), si = Math.sin(heading);
  const pos = (u, h, v) => point(x + u * co - v * si, y + h, z + u * si + v * co);
  function circle(u, h, v, r) {
    return ring(0, 0, 0, r, 12).map(a => pos(u, a.z + h, a.x + v));
  }
  let last = circle(-36, 10.5, 0, 0.45);
  for (const [u, h, r] of [[-25, 9.5, 2.8], [-15, 8.5, 4.2], [23, 8.5, 4.2],
    [28, 8.3, 3.8], [32, 7.6, 2.7], [35, 7.5, 1]]) {
    const next = circle(u, h, 0, r);
    for (let i = 0; i < next.length; i++) {
      const j = (i + 1) % next.length;
      const paint = u === 32 && i >= 1 && i <= 4 ? p.glass
        : u < -15 || i === 0 || i === 5 ? livery : i >= 7 && i < 11 ? p.hull : p.shell;
      b.face(last[i], last[j], next[j], next[i], paint, i < 6 ? 1 : 0.78);
    }
    last = next;
  }
  b.cap(last, pos(35.6, 7.4, 0), p.shell);
  for (const d of [-1, 1]) {
    const wing = (u, h, v) => pos(u, h, v * d);
    const root = wing(11, 7, 3), tip = wing(-9, 10, 36);
    b.face(root, tip, wing(-13, 10, 36), wing(-9, 7, 3), p.hull);
    b.beam(root, tip, 0.85, 0.8, p.shell);
    b.face(tip, wing(-13, 10, 36), wing(-14, 14, 36.5), wing(-12, 14, 36.5), livery);
    b.face(wing(-23, 10, 0), wing(-32, 12, 14), wing(-36, 12, 14), wing(-31, 10, 0), p.shell);
    for (const v of [12, 22]) {
      const u = 17 - v * 0.54;
      const inlet = circle(u, 5, v * d, 2.58);
      b.band(circle(u - 8, 5, v * d, 1.94), inlet, livery);
      b.band(inlet, circle(u + 0.4, 5, v * d, 2.12), p.shell);
      b.cap(circle(u + 0.4, 5, v * d, 2.12), wing(u, 5, v), p.glass);
      b.beam(wing(u - 4, 6, v), wing(u - 6, 9, v), 1.2, 1, p.steel);
    }
    for (let u = -13; u <= 22; u += graphicsProfile.lowGraphics ? 7 : 3.5) {
      b.beam(wing(u, 9.4, 4.1), wing(u + 1.14, 9.4, 4.1), 0.29, 1.02, p.glass);
    }
    b.beam(wing(-4, 1, 5), wing(-4, 7, 5), 1.2, 1.2, p.steel);
    b.beam(wing(-6, 1.3, 5), wing(-2, 1.3, 5), 2.4, 2.6, p.glass);
  }
  b.face(pos(-32, 10, 0), pos(-37, 26, 0), pos(-31, 26, 0), pos(-15, 10, 0), livery);
  b.face(pos(-37, 26, 0), pos(-37.6, 28, 0), pos(-33, 28, 0), pos(-31, 26, 0), p.shell);
  b.beam(pos(24, 1, 0), pos(24, 6, 0), 0.92, 0.92, p.steel);
  b.beam(pos(24, 1, -0.91), pos(24, 1, 0.91), 2.1, 2.1, p.glass);
}

// A small twinjet at the original southeast bearing. Keep it inside the far
// clip plane and scale its wingspan with distance. No texture or update loop.
function distantPlane(world, p) {
  const b = makeBatch(world, 'Distant aircraft');
  const section = (z, r) => ring(0, 0, 0, r, 6).map(v => point(v.x, v.z, z));
  const front = section(-6, 1.18), rear = section(6, 1.08);
  b.cap(front, point(0, 0, -11), p.hull);
  b.band(front, rear, p.steel);
  b.cap(rear, point(0, 0.5, 11), p.steel);
  b.face(point(0, 0, 5), point(0, 4, 9), point(0, 4, 10.5), point(0, 0, 10.5), p.jet);
  for (const d of [-1, 1]) {
    const at = (x, y, z) => point(d * x, y, z);
    b.face(at(0, 0, -3), at(10.5, 1.1, 2), at(10.5, 1.1, 3.2), at(0, 0, 1.5), p.glass);
    b.face(at(0, 0.5, 6), at(4, 1, 9), at(4, 1, 10), at(0, 0.5, 9), p.steel);
    b.beam(at(4, -0.5, -2.5), at(4, -0.5, 0.5), 1.8, 1.8, p.glass);
  }
  const plane = b.finish();
  plane.material.fog = false;
  plane.position.set(420, 129, 380);
  plane.rotation.set(0, 0.7, -0.08);
  plane.scale.setScalar(0.68);
  return plane;
}

export function departureHall(world, samples) {
  const airport = scenery(world, samples, 'airport', 'Departure hall',
    'hill ridge shell hull steel glass jet blue amber', [70, 53, 32, 0.68]);
  const { b, p, random } = airport;
  for (let i = 0; i < 19; i++) {
    const a = i * 2 * Math.PI / 19;
    const x = Math.cos(a) * 584, z = Math.sin(a) * 500;
    const h = 26 + 56 * random(), stone = i % 2 ? p.hill : p.ridge;
    const shoulder = ellipse(x, h * 0.63, z, 90, 72, 7);
    b.band(ellipse(x, -6, z, 148, 129, 7), shoulder, stone);
    b.cap(shoulder, point(x - 24, h, z + 18), stone);
  }
  // Opposite the existing terminal, beyond both the apron and MAYDAY.
  b.box(0, -0.63, 250, 560, 1.5, 143, p.hull);
  for (let i = -4; i <= 4; i++) {
    const x = i * 56, y = 31 - Math.abs(i * 2);
    b.box(x, y / 2, 303, 55.8, y, 34, p.glass);
    b.box(x, 6, 285, 56, 12, 4, p.steel);
    for (const d of [-1, 1]) {
      b.beam(point(x, y + 7, 297), point(x + d * 28, y, 297), 54, 2, p.shell);
      b.beam(point(x, y + 6, 276), point(x + d * 27, y - 2, 276), 1, 1, p.amber);
    }
    for (let j = -26; j <= 26; j += 13) {
      b.box(x + j, y * 0.5, 285, 1.42, y, 2, p.hull);
    }
    b.box(x, y - 3, 283, 56, 1.5, 1.5, p.blue);
  }
  airliner(airport, 179, 0.12, 227, -1.88, p.jet);
  if (!graphicsProfile.lowGraphics) airliner(airport, 48, 0.12, 225, -1.32, p.blue);
  airliner(airport, -127, 0.12, 229, -2.05, p.jet);

  for (const [x, z] of [[-267, -169], [308, -177], [301, 72], [-151, 185], [-305, 83]]) {
    b.box(x, 9, z, 0.74, 18, 0.74, p.steel);
    const hoop = (i) => ring(0, 0, 0, 2.1 - i * 0.23, 8)
      .map(v => point(x - i * 2.7, 18 + v.x - i * i * 0.085, z + v.z));
    for (let i = 0; i < 5; i++) b.band(hoop(i), hoop(i + 1), i % 2 ? p.shell : p.jet);
  }
  // Approach lighting towers outside the playable margins of the runway.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * 345, z = -162 + i * 77;
      b.box(x, 11, z, 0.75, 22, 0.75, p.steel);
      b.box(x, 22, z, 1.4, 1, 15, p.steel);
      for (let j = -1; j <= 1; j++) b.box(x, 23.3, z + j * 5, 1.9, 2, 3.5, p.shell);
    }
  }
  b.finish();
  return distantPlane(world, p);
}

function suspensionBridge({ b, p }) {
  // Eastern shipping channel. Both main cables follow the same parabola.
  const x = 373, z = -135;
  b.box(x, 43, z, 29, 5, 1070, p.steel);
  b.box(x, 46, z, 30, 1.6, 1070, p.iron);
  for (const offset of [-170, 170]) {
    const u = z + offset;
    b.box(x, 4, u, 61, 13, 34, p.pipe);
    for (const dx of [-20, 20]) {
      b.box(x + dx, 79, u, 10, 148, 14, p.iron);
      b.box(x + dx, 154, u, 10, 2, 14, p.glow);
    }
    for (let h = 70; h < 151; h += 25) b.box(x, h, u, 39, 5, 11, p.iron);
  }
  for (const dx of [-17, 17]) {
    const cable = (i) => point(x + dx, 57 + 94 * (i / 10) ** 2, z + i * 17);
    for (let i = -10; i < 10; i++) {
      b.beam(cable(i), cable(i + 1), 2.2, 2.2, p.iron);
      b.beam(cable(i), cable(i).setY(46), 0.93, 0.93, p.iron);
    }
    for (const sign of [-1, 1]) {
      const end = point(x + dx, 46, z + 425 * sign);
      b.beam(cable(10 * sign), end, 2.5, 2.5, p.iron);
      for (let i = 1; i < 13; i++) {
        const v = cable(10 * sign).lerp(end, i / 13);
        b.beam(v, v.clone().setY(46), 1, 1, p.iron);
      }
    }
  }
  for (let i = -5; i <= 5; i++) {
    if (i !== 0) b.box(x, 18, z + i * 97, 16, 48, 9, p.steel);
    b.box(x, 50, z + i * 81, 5, 7, 17, i % 2 ? p.tank : p.glow);
  }
}

export function docklands(world, samples) {
  const docks = scenery(world, samples, 'harbor', 'Channel bridge and refinery',
    'steel shade siding glow iron tank pipe foam water', [1950, 66, 34, 0.59]);
  const { b, p, drum, random } = docks;
  suspensionBridge(docks);
  // Continue the channel around the quay below the existing apron. Short
  // tiles avoid loss of depth precision along the edge of the road.
  for (let x = -690; x < 690; x += 60) {
    for (let z = -160; z < 560; z += 60) {
      b.face(point(x, -2, z), point(x + 60, -2, z), point(x + 60, -2, z + 60), point(x, -2, z + 60), p.water);
    }
  }
  b.box(-401, -1.6, 35, 101, 3.18, 497, p.steel);
  b.box(0, -2, 410, 1080, 4, 243, p.steel);
  // A low western refinery, with warm windows between the storage tanks.
  for (let i = 0; i < 12; i++) {
    const x = -318 - (i % 3) * 17, z = -158 + i * 37, h = 24 + random() * 20;
    drum(x, -1, z, 16, 16, h, p.tank, 8);
    drum(x, h - 9, z, 16.3, 16.3, 4, p.iron, 8);
    drum(x, h - 1, z, 16.3, 5, 4, p.pipe, 8);
    if (i % 3) continue;
    for (let j = 0; j < 6; j++) {
      drum(-396, j * 17 - 1, z, 8 - 0.6 * j, 7.4 - 0.6 * j, 17, j % 2 ? p.iron : p.tank);
    }
    b.box(-390, 14, z, 60, 33, 58, p.steel);
    b.box(-359, 24, z, 3, 3, 54, p.glow);
    b.beam(point(-376, 20, z), point(x, 20, z), 6, 6, p.pipe);
  }
  for (let i = 0; i < 68; i += graphicsProfile.lowGraphics ? 2 : 1) {
    const x = -495 + (i % 34) * 31, z = i < 34 ? -488 : 315;
    const h = 19 + 79 * random(), d = z + random() * 110;
    b.box(x, h / 2 - 3, d, 29, h + 4, 41, i % 2 ? p.siding : p.shade);
    b.box(x, h - 2, d, 22, 9, 33, p.steel);
    for (let j = 0; j < (graphicsProfile.lowGraphics ? 1 : 2); j++) {
      const v = d + (i < 34 ? 20.8 : -20.8);
      b.box(x, h - 9 - j * 4, v, 24, 1.45, 1.3, j === i % 3 ? p.glow : p.pipe);
    }
  }
  for (let i = 0; i < 95; i++) {
    const x = random() * 637 - 340, z = -380 + random() * 145;
    b.face(point(x, 0, z), point(x + 10, 0.04, z + 1), point(x + 26, 0, z), null, p.foam);
  }
  b.finish();
}
