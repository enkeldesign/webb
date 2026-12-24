import * as THREE from 'three';
import { makeBatch, ring, point } from './scenery-batch.js';
import { sky } from './landscape.js';

// One static detail mesh per world. Sites that follow the road also have to
// clear the OTHER stretches of the lap (switchbacks, parallel streets, etc.).
export function scenery(world, samples, id, label, colors, daylight) {
  const css = window.getComputedStyle(document.documentElement);
  const p = {};
  const keys = daylight ? 'sky horizon haze sun cloud ' + colors : colors;
  for (const key of keys.split(' ')) {
    p[key] = new THREE.Color(css.getPropertyValue('--turn-' + id + '-' + key).trim());
  }
  let seed = samples.length + id.charCodeAt(0);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  if (daylight) sky({ world, p, random }, ...daylight, true);
  function clear(x, z, radius) {
    // At most 4.5 m per sample. Include a whole extra interval at stride 2.
    const limit = (radius + 23) ** 2;
    for (let i = 0; i < samples.length; i += 2) {
      const v = samples[i].point;
      if ((v.x - x) ** 2 + (v.z - z) ** 2 < limit) return false;
    }
    return true;
  }
  const b = makeBatch(world, label);
  function drum(x, y, z, base, top, height, color, sides = 10) {
    const rim = ring(x, y + height, z, top, sides);
    b.band(ring(x, y, z, base, sides), rim, color);
    b.cap(rim, point(x, y + height, z), color);
  }
  return { b, p, random, clear, drum };
}
