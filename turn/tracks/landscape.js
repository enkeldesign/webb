import { graphicsProfile } from '../graphics-profile.js';
import * as THREE from 'three';
import { makeBatch, point, ring } from './scenery-batch.js';

export { point, ring };

// Geometry and textures are built once when a world is first installed.
// Each landmark group is an indexed mesh. No per-prop update or render loop.
export function landscape(id, scene, samples, palette, seed) {
  const world = new THREE.Group();
  world.name = 'TURN ' + id[0].toUpperCase() + id.slice(1);
  scene.add(world);
  const css = window.getComputedStyle(document.documentElement);
  const read = (token) => new THREE.Color(css.getPropertyValue('--turn-' + token).trim());
  const colors = { white: read('white'), ink: read('ink') };
  for (const key of ('sky horizon haze pavement bank verge ' + palette).split(' ')) {
    colors[key] = read(id + '-' + key);
  }
  function random() {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  // Sample every four stations, allowing for half a stride between stations.
  function clear(x, z, radius) {
    const limit = (radius + 32) ** 2;
    for (let i = 0; i < samples.length; i += 4) {
      const v = samples[i].point;
      if ((v.x - x) ** 2 + (v.z - z) ** 2 < limit) return false;
    }
    return true;
  }
  const batch = (name) => makeBatch(world, name);
  return { world, p: colors, random, clear, batch };
}

// Very large triangles clipped near the camera can lose depth precision and
// draw over the road. Keep tiles local and bake them into the scenery mesh.
export function ground(batch, y, color) {
  const size = graphicsProfile.lowGraphics ? 128 : 80;
  const extent = 1280;
  for (let x = -extent; x < extent; x += size) {
    for (let z = -extent; z < extent; z += size) {
      batch.face(point(x, y, z), point(x, y, z + size),
        point(x + size, y, z + size), point(x + size, y, z), color);
    }
  }
}

export function ellipse(x, y, z, rx, rz, count = 10) {
  return ring(x, y, z, rx, count).map((v) => v.setZ(z + (v.z - z) * rz / rx));
}

export function boulder(b, x, y, z, w, h, d, color, sides = 7) {
  const base = ellipse(x, y, z, w, d, sides);
  const lip = ellipse(x + w * 0.13, y + h * 0.69, z, w * 0.8, d * 0.86, sides);
  b.band(base, lip, color, 0.8);
  b.cap(lip, point(x - 0.2 * w, y + h, z + d * 0.11), color);
  b.cap(base, point(x, y - 0.13 * h, z), color, 0.53);
}

export function sky({ world, p, random }, sun, altitude, radius, cloudOpacity) {
  const canvas = document.createElement('canvas');
  const w = 2048, h = 1024;
  // Keep the band containing clouds and sun. The top and bottom clamp to
  // solid colours. Low graphics uses a 512 × 128 panorama on every circuit.
  const scale = graphicsProfile.lowGraphics ? 0.25 : 0.5;
  canvas.width = w * scale;
  canvas.height = 512 * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(0, -96);
  const g = ctx.createLinearGradient(0, 115, 0, h * 0.51);
  g.addColorStop(0, p.sky.getStyle());
  g.addColorStop(0.82, p.horizon.getStyle());
  g.addColorStop(1, p.haze.getStyle());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const y = h / 2 - altitude;
  for (const x of [sun, sun - w, sun + w]) {
    const glow = ctx.createRadialGradient(x, y, radius, x, y, radius * 3.7);
    glow.addColorStop(0, p.sun.getStyle());
    glow.addColorStop(1, '#' + p.sun.getHexString() + '00');
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x - 4 * radius, y - 4 * radius, 8 * radius, 8 * radius);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.sun.getStyle();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
  // Flat cloud bases with stepped, wind-sheared tops. Wrap both edges.
  for (let i = 0; i < 32; i++) {
    const u = random() * w;
    const top = 306 + random() * 180;
    const size = 21 + 105 * random();
    const depth = size * (0.06 + 0.18 * random());
    ctx.globalAlpha = cloudOpacity * (0.42 + 0.58 * random());
    ctx.fillStyle = p.cloud.getStyle();
    for (const x of [u, u - w]) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      for (const [a, b] of [[0.08, 0.3], [0.26, 0.34], [0.39, 1], [0.59, 0.94],
        [0.7, 0.45], [0.84, 0.48], [1, 0]]) ctx.lineTo(x + size * a, top - b * depth);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.y = 2;
  map.offset.y = -416 / 512;
  const segments = graphicsProfile.lowGraphics ? 20 : 32;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(640, segments, segments / 2).scale(-1, 1, 1),
    new THREE.MeshBasicMaterial({ map, fog: false, depthWrite: false, toneMapped: false }));
  dome.name = world.name + ' sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.onBeforeRender = (_renderer, _scene, camera) => dome.matrixWorld.copyPosition(camera.matrixWorld);
  world.add(dome);
}

// The unpainted edge follows the SAFETY boundary. The outer shoulder is
// continuous out to the collision boundary, including through the S-bends.
export function road(land, samples, width, outer, baseY) {
  const { p, batch } = land;
  const { face, finish } = batch('road');
  const half = width / 2;
  const section = (i, sign) => {
    const s = samples[i];
    const theta = 2 * Math.PI * i / samples.length;
    const wave = Math.sin(theta * 41 + sign) + 0.65 * Math.cos(theta * 87);
    const v = (d, y) => point(s.point.x + sign * s.normal.x * d, y, s.point.z + sign * s.normal.z * d);
    return [v(half, 0.16), v(half + 2.8 + wave, 0.14), v(outer + wave, 0.085),
      v(outer + wave + 1.2, baseY - 0.5)];
  };
  let left = section(0, -1), right = section(0, 1);
  for (let i = 2; i <= samples.length; i += 2) {
    const a = section(i % samples.length, -1), b = section(i % samples.length, 1);
    face(left[0], a[0], b[0], right[0], p.pavement);
    for (const [s, t] of [[left, a], [right, b]]) {
      face(s[0], t[0], t[1], s[1], p.bank);
      face(s[1], t[1], t[2], s[2], p.verge, 0.94 + Math.sin(i * 1.7) * 0.06);
      face(s[2], t[2], t[3], s[3], p.verge, 0.55);
    }
    left = a;
    right = b;
  }
  finish();
}

// Match the slim Harbor crossbar. Project onto the local road normal so the
// posts clear both verges even where the start is on a gradient.
export function startBar(b, first, reach, color) {
  const yellow = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--turn-start-bar').trim());
  const foot = first.point;
  const at = (side, h) => foot.clone().addScaledVector(first.normal, side).setY(foot.y + h);
  for (const sign of [-1, 1]) b.beam(at(sign * reach, -4), at(sign * reach, 9.5), 1.35, 1.35, color);
  b.beam(at(-reach - 1, 9.5), at(reach + 1, 9.5), 1.35, 1.4, yellow);
}
