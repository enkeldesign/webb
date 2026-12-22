import * as THREE from 'three';
import { computeRouteGeometry } from '../audio/route-geometry.js';
import { makeBatch, point, ring, icebreaker, telescope, lab, beacon } from './polaris-models.js';
import { installNightPlayerSpotlight } from './night-player-spotlight-r560.js';
import { makePolarSky } from './polaris-sky.js';

const ROAD_Y = 0.16;
const WATER_Y = -4;
const QUAY_Z = -410;

function readPalette() {
  const styles = window.getComputedStyle(document.documentElement);
  const names = [
    'aurora', 'frost', 'sky', 'twilight', 'horizon', 'violet', 'water', 'wake', 'shadow',
    'rock', 'ice', 'blue', 'snow', 'signal', 'shelter', 'lamp', 'deck', 'verge', 'line', 'board', 'ink'
  ];
  return Object.fromEntries(names.map((name) => [
    name, new THREE.Color(styles.getPropertyValue('--turn-polaris-' + name).trim())
  ]));
}

function offset(sample, distance, y) {
  return point(sample.point.x + sample.normal.x * distance, y, sample.point.z + sample.normal.z * distance);
}

function road(world, samples, half, p) {
  const { face, box, finish } = makeBatch(world, 'causeway');
  const asphalt = makeBatch(world, 'asphalt');
  const route = computeRouteGeometry(samples);
  const count = samples.length;
  const outer = 21;
  const kerbs = new Int8Array(count);

  for (const turn of route.segments) {
    for (let i = turn.startIndex; i <= turn.endIndex; i++) kerbs[i] = turn.direction;
    // Boards on the outside of every turn. Their silhouettes still read
    // without colour and the arrows face the approaching car.
    for (const fraction of [0.23, 0.49, 0.75]) {
      const index = Math.round(turn.startIndex + fraction * (turn.endIndex - turn.startIndex));
      const sample = samples[index];
      const at = offset(sample, -turn.direction * 25, 4.7);
      const toward = samples[index - 17].point;
      const heading = Math.atan2(at.z - toward.z, at.x - toward.x);
      const right = point(-Math.sin(heading), 0, Math.cos(heading));
      const front = point(-Math.cos(heading), 0, -Math.sin(heading));
      const corner = (x, y) => at.clone().addScaledVector(right, x * turn.direction)
        .addScaledVector(front, 0.36).setY(at.y + y);
      box(at.x, -1.2, at.z, 1, 6, 0.85, p.rock);
      box(at.x, at.y, at.z, 0.62, 6, 7.5, p.ink, heading);
      for (const sign of [-1, 1]) {
        face(corner(-2.8, sign * 2.45), corner(0.1, sign * 2.45),
          corner(3, 0), corner(0.1, 0), p.board);
      }
    }
  }

  // Adjacent strips share their exact boundaries. No intersecting asphalt,
  // paint or shoulder surfaces, even at the tightest inside radius.
  for (let i = 0; i < count; i += 3) {
    const a = samples[i], b = samples[(i + 3) % count];
    function strip(lo, hi, color, shade = 1, y1 = ROAD_Y, y2 = ROAD_Y) {
      const surface = color === p.deck ? asphalt.face : face;
      surface(offset(a, lo, y1), offset(b, lo, y1), offset(b, hi, y2), offset(a, hi, y2), color, shade);
    }
    const dash = i % 9 === 0 && i > 2 && i < count - 2;
    strip(-0.2, 0.2, dash ? p.snow : p.deck, dash ? 0.76 : 1);
    for (const side of [-1, 1]) {
      const curb = side === kerbs[i];
      strip(side * 0.2, side * 8.6, p.deck);
      strip(side * 8.6, side * (half - 0.63), p.deck, 1.12);
      strip(side * (half - 0.63), side * half, p.line);
      strip(side * half, side * (half + 1.6), curb ? (i % 6 ? p.signal : p.line) : p.shadow);
      strip(side * (half + 1.6), side * (outer - 0.7), p.verge, 0.93);
      strip(side * (outer - 0.7), side * outer, p.snow);
      strip(side * outer, side * outer, p.rock, 0.7, ROAD_Y, WATER_Y - 1);
      if (i % 12 === 0 && i !== 0) {
        const post = offset(a, side * 20.8, 0);
        const heading = Math.atan2(a.tangent.z, a.tangent.x);
        box(post.x, 1.14, post.z, 0.54, 2, 0.72, p.shadow, heading);
        box(post.x, 2.24, post.z, 0.66, 0.86, 0.88, curb ? p.board : p.aurora, heading);
      }
    }
  }
  finish();
  asphalt.finish({ lit: true });
}

function grid(world, samples, half, p) {
  const { box, face, beam, finish } = makeBatch(world, 'start gate');
  const x = samples[0].point.x;
  const cell = half / 9;
  for (let i = -9; i < 9; i++) {
    for (const j of [-1, 0]) {
      const corner = (a, b) => point(x + (j + a) * cell, ROAD_Y + 0.027, QUAY_Z + (i + b) * cell);
      face(corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1), (i + j) % 2 ? p.ink : p.line);
    }
  }
  for (const side of [-1, 1]) {
    const z = QUAY_Z + side * 23.5;
    box(x, 5.5, z, 3.2, 19, 2.6, p.shadow);
    box(x, 6.5, z, 3.3, 10, 1, p.aurora);
    beam(point(x, 7, z), point(x, 13, z - side * 7), 1.1, 1.1, p.snow);
    box(x, 17.5, z, 1.8, 1.5, 1.8, p.signal);
  }
  box(x, 14.5, QUAY_Z, 3, 5, 50, p.ink);
  box(x, 11.9, QUAY_Z, 3.2, 0.55, 50, p.aurora);
  finish();

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = p.board.getStyle();
  ctx.fillRect(0, 0, 1024, 112);
  ctx.fillStyle = p.ink.getStyle();
  // Cut lettering stays legible while the web fonts are still loading.
  const letters = [
    'M0 80V0H52L64 12V44L52 56H20V80ZM20 18V38H44V18Z',
    'M12 0H52L64 12V68L52 80H12L0 68V12ZM20 18V62H44V18Z',
    'M0 0H20V61H62V80H0Z',
    'M0 80L16 0H50L66 80H45L42 64H24L21 80ZM27 46H39L33 13Z',
    'M0 80V0H52L64 12V42L52 53L67 80H43L30 55H20V80ZM20 18V37H44V18Z',
    'M0 0H40V16H30V64H40V80H0V64H10V16H0Z',
    'M64 18H20V31H52L64 43V68L52 80H0V62H44V49H12L0 37V12L12 0H64Z'
  ];
  letters.forEach((path, i) => {
    ctx.setTransform(1, 0, 0, 1, 254 + 77 * i - (i === 6 ? 24 : 0), 16);
    ctx.fill(new Path2D(path), 'evenodd');
  });
  ctx.resetTransform();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const u = 512 + side * (304 + i * 41);
      ctx.beginPath();
      ctx.moveTo(u, 12);
      ctx.lineTo(u + 25, 12);
      ctx.lineTo(u + 25 - side * 36, 100);
      ctx.lineTo(u - side * 36, 100);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(46, 4.8),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  sign.name = 'Polaris · grid sign';
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(x - 1.55, 14.5, QUAY_Z);
  world.add(sign);
}

// A dark submerged base, a striated blue face and an irregular snow cap.
// The same outline makes small floes and the high wall of the western cut.
function ice(batch, p, random, x, z, radius, height, depth = radius) {
  const base = ring(x, WATER_Y - 1, z, 1, height < 0 ? 5 : 7);
  const lip = base.map((v) => {
    const r = 0.78 + 0.22 * random();
    v.set(x + (v.x - x) * radius * r, v.y, z + (v.z - z) * depth * r);
    return point(x + (v.x - x) * (0.55 + random() * 0.4), height * (0.55 + 0.45 * random()),
      z + (v.z - z) * (0.55 + random() * 0.4));
  });
  if (height < 0) {
    batch.band(base, lip, p.ice);
    batch.cap(lip, point(x, height + 0.5, z), p.snow);
    return;
  }
  const snow = lip.map((v) => v.clone().add(point(0, 0.65 + height * 0.102, 0)));
  const summit = point(x + radius * 0.12, height * 1.15 + 0.65, z - depth * 0.08);
  const edge = base.map((v, i) => v.clone().lerp(lip[i], 0.23 + 0.18 * random()));
  batch.band(base, edge, p.blue);
  for (let i = 0; i < lip.length; i++) {
    const j = (i + 1) % lip.length;
    const shade = 0.54 + 0.44 * random();
    batch.face(edge[i], edge[j], lip[i], null, p.ice, shade);
    batch.face(edge[j], lip[j], lip[i], null, p.ice, shade * 1.28);
    batch.face(lip[i], lip[j], snow[j], snow[i], p.snow, shade);
    batch.face(snow[i], snow[j], summit, null, p.snow, 0.8 + random() * 0.28);
  }
}

function sea(world, samples, p, random) {
  const batch = makeBatch(world, 'sound and pack ice');
  const { face, finish } = batch;
  const water = (x, z) => point(x, WATER_Y, z);
  face(water(-1600, -1500), water(1600, -1500), water(1600, 1500), water(-1600, 1500), p.water);
  // Bands of reflected light, below all road decks and islands.
  for (let i = 0; i < 970; i++) {
    const x = random() * 1600 - 800;
    const z = random() * 1200 - 600;
    const v = point(x, WATER_Y + 0.16, z);
    const length = 4 + 30 * random();
    face(v, point(x + length, v.y, z + 1), point(x + length / 3, v.y, z + 1.9), null,
      i % 5 ? p.wake : p.aurora, 0.32 + 0.45 * random());
  }
  // Sample every fourth station and leave an additional half-stride of
  // clearance. Even the widest part of a floe stays beyond the shoulder.
  function clear(x, z, radius) {
    const limit = (radius + 29) ** 2;
    for (let i = 0; i < samples.length; i += 4) {
      const v = samples[i].point;
      if ((v.x - x) ** 2 + (v.z - z) ** 2 < limit) return false;
    }
    return true;
  }
  for (let i = 0; i < 320; i++) {
    const x = 1720 * random() - 860, z = 1300 * random() - 650;
    const r = 4 + 28 * random();
    if (!clear(x, z, r) || (Math.abs(x + 12) < 140 && Math.abs(z + 496) < 70)) continue;
    ice(batch, p, random, x, z, r, -2.5 + 2 * random(), r * 0.76);
  }
  for (let i = 0; i < 76; i++) {
    const a = i * Math.PI / 38;
    let x = Math.cos(a) * (880 + 120 * random());
    let z = Math.sin(a) * (690 + 90 * random());
    const radius = 72 + 82 * random();
    const height = 32 + 140 * random();
    if (!clear(x, z, radius)) { x *= 1.25; z *= 1.25; }
    const shore = ring(x, WATER_Y - 1, z, radius, 6);
    const crest = ring(x + radius * 0.1, height * 0.66, z, radius * (0.25 + 0.45 * random()), 6);
    crest.forEach((v) => { v.y *= 0.55 + random() * 0.56; });
    batch.band(shore, crest, i % 3 ? p.rock : p.blue);
    batch.cap(crest, point(x - radius * 0.12, height, z + radius * 0.22), p.snow);
  }
  finish();
}

// The only roof on the lap. Sample the opening in the road's own frame,
// keeping 30 m clear on either side and framing the right–left beyond.
function glacierArch(batch, sample, p) {
  const section = (depth, rise) => [
    [-35, -5], [-32, 19], [-20, 32], [7, 37], [23, 30], [31, 14], [34, -5],
    [97, -5], [89, 46], [51, 91], [18, 83], [-26, 107], [-78, 70], [-96, -5]
  ].map(([width, height], i) => offset(sample, width, height + (height > 0 ? rise : 0))
    .addScaledVector(sample.tangent, depth + 5 * Math.sin(i * 3.7 + depth)));
  const entry = section(-19, 0), middle = section(0, 8), exit = section(20, -3);
  for (const rim of [entry, exit]) {
    for (let i = 0; i < 6; i++) {
      const j = rim.length - 1 - i;
      const seam = rim[i].clone().lerp(rim[j], 0.17);
      const next = rim[i + 1].clone().lerp(rim[j - 1], 0.17);
      batch.face(rim[i], rim[i + 1], next, seam, i % 2 ? p.frost : p.ice);
      batch.face(seam, next, rim[j], null, p.ice, 0.76 + 0.08 * i);
      batch.face(next, rim[j - 1], rim[j], null, i % 2 ? p.blue : p.ice, 0.66);
      batch.face(rim[i], rim[i + 1], middle[i + 1], middle[i], p.blue, 0.7);
      batch.face(rim[j], rim[j - 1], middle[j - 1], middle[j], p.snow);
    }
    for (const end of [0, 6]) {
      const opposite = rim.length - 1 - end;
      batch.face(rim[end], rim[opposite], middle[opposite], middle[end], p.blue);
    }
  }
}

function landmarks(world, samples, p, random) {
  const quay = makeBatch(world, 'icebreaker quay');
  icebreaker(quay, p);
  quay.box(-42, -2.9, -353, 326, 6, 74, p.snow);
  lab(quay, p, -142, -355, 1, p.signal);
  lab(quay, p, -86, -355, 2, p.shelter);
  lab(quay, p, -30, -355, 1, p.signal);
  lab(quay, p, 67, -355, 1, p.shelter);
  for (let i = 0; i < 6; i++) {
    const x = -186 + i * 56;
    quay.box(x, 8, -382, 0.7, 16, 0.7, p.rock);
    quay.box(x, 16, -384, 1, 0.85, 5, p.snow);
    quay.box(x, 15.4, -386, 1.2, 0.55, 2.6, p.lamp);
  }
  quay.finish();

  const east = makeBatch(world, 'headland');
  ice(east, p, random, 470, -213, 74, 3, 58);
  beacon(east, p, 470, -213, 57);
  for (const [x, z, radius, height] of [
    [270, -541, 89, 49], [360, -416, 62, 29], [585, -439, 80, 85],
    [708, -240, 78, 42], [635, -9, 69, 76], [395, -24, 66, 46],
    [326, -43, 42, 16], [113, -102, 67, 55], [87, -7, 75, 38],
    [41, -96, 59, 93], [-38, -66, 39, 51], [555, 310, 54, 47]
  ]) ice(east, p, random, x, z, radius, height);
  east.finish();

  const array = makeBatch(world, 'radio observatory');
  for (const [x, z, radius, heading] of [
    [363, 241, 26, 0.8], [239, 177, 22, 1.1], [110, 150, 30, 0.9],
    [-12, 114, 39, 1.13], [-123, 184, 27, 0.9], [-265, 266, 21, 1.15]
  ]) {
    ice(array, p, random, x, z, radius * 1.56, 1.6);
    telescope(array, p, x, z, radius, heading);
  }
  ice(array, p, random, -7, 408, 94, 2.4, 64);
  lab(array, p, -7, 415, 2, p.shelter);
  array.finish();

  const west = makeBatch(world, 'glacier and station');
  for (const [x, z, radius, height] of [
    [-330, 510, 74, 56], [-447, 534, 102, 123], [-567, 430, 79, 45],
    [-693, 342, 92, 81], [-699, 208, 68, 128], [-655, 35, 83, 90],
    [-530, -54, 63, 117], [-455, -42, 43, 43], [-316, -25, 68, 79],
    [-372, 206, 57, 78], [-442, 159, 61, 60], [-435, 264, 63, 117],
    [-246, -83, 45, 28], [-682, -252, 81, 92], [-456, -557, 103, 61]
  ]) ice(west, p, random, x, z, radius, height);
  glacierArch(west, samples[Math.round(samples.length * 0.668)], p);
  west.box(-375, -2.7, -293, 260, 5.6, 132, p.snow);
  lab(west, p, -451, -262, 1, p.shelter);
  lab(west, p, -395, -262, 2, p.signal);
  lab(west, p, -339, -262, 1, p.shelter);
  lab(west, p, -440, -319, 2, p.signal);
  beacon(west, p, -297, -311, 54);
  west.finish();
}

export function installPolarisWorld({ scene, samples, trackWidth = 27, runtime }) {
  const world = new THREE.Group();
  world.name = 'TURN Polaris';
  let seed = 919;
  const random = () => {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  };
  const p = readPalette();
  world.add(makePolarSky(p, random));
  sea(world, samples, p, random);
  road(world, samples, trackWidth / 2, p);
  grid(world, samples, trackWidth / 2, p);
  landmarks(world, samples, p, random);
  installNightPlayerSpotlight(runtime?.playerCar, runtime);
  scene.add(world);
  return world;
}
