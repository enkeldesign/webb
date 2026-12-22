import * as THREE from 'three';

// Static, flat-shaded scenery. Bake each district into one indexed mesh so
// hardware can cull it as a unit without a draw call per window or reflector.
export function makeBatch(world, name) {
  const positions = [];
  const colors = [];
  const indices = [];

  function vertex(v, color, shade) {
    positions.push(v.x, v.y, v.z);
    colors.push(color.r * shade, color.g * shade, color.b * shade);
  }

  function face(a, b, c, d, color, shade = 1) {
    const i = positions.length / 3;
    vertex(a, color, shade);
    vertex(b, color, shade);
    vertex(c, color, shade);
    indices.push(i, i + 1, i + 2);
    if (d) {
      vertex(d, color, shade);
      indices.push(i, i + 2, i + 3);
    }
  }

  function band(lower, upper, color, light = 1) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      const shade = 0.72 + 0.28 * Math.cos(i * 2 * Math.PI / lower.length + 0.7);
      face(lower[i], lower[j], upper[j], upper[i], color, shade * light);
    }
  }

  function cap(rim, center, color, shade = 1) {
    rim.forEach((v, i) => face(center, v, rim[(i + 1) % rim.length], null, color, shade));
  }

  // A beam has a rectangular cross-section normal to its axis. The same
  // primitive makes flat roofs, inclined pylons and the braces on the dishes.
  function beam(a, b, width, depth, color) {
    const axis = b.clone().sub(a).normalize();
    const right = new THREE.Vector3(-axis.z, 0, axis.x);
    if (right.lengthSq() < 0.0001) right.set(0, 0, 1);
    right.normalize().multiplyScalar(width / 2);
    const up = new THREE.Vector3().crossVectors(right, axis).normalize().multiplyScalar(depth / 2);
    const corners = (v) => [
      v.clone().sub(right).add(up), v.clone().add(right).add(up),
      v.clone().add(right).sub(up), v.clone().sub(right).sub(up)
    ];
    const start = corners(a), end = corners(b);
    face(...start, color, 0.79);
    face(...end, color, 0.64);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(start[i], start[j], end[j], end[i], color, [1, 0.84, 0.45, 0.61][i]);
    }
  }

  function box(x, y, z, length, height, width, color, heading = 0) {
    const dx = Math.cos(heading) * length / 2;
    const dz = Math.sin(heading) * length / 2;
    beam(point(x - dx, y, z - dz), point(x + dx, y, z + dz), width, height, color);
  }

  function finish({ lit = false } = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (lit) geometry.computeVertexNormals();
    const Material = lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
    const mesh = new THREE.Mesh(geometry, new Material({
      vertexColors: true, side: THREE.DoubleSide, toneMapped: false
    }));
    mesh.name = 'Polaris · ' + name;
    mesh.userData.turnPaletteLocked = true;
    world.add(mesh);
  }

  return { face, band, cap, box, beam, finish };
}

export function point(x, y, z) {
  return new THREE.Vector3(x, y, z);
}

export function ring(x, y, z, radius, sides = 10) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = 2 * Math.PI * i / sides;
    return point(x + radius * Math.cos(angle), y, z + radius * Math.sin(angle));
  });
}

// The bow points into the long run from the grid. A flared hull, stepped
// wheelhouse, radar, winch and rescue boats give the ship its silhouette.
export function icebreaker(batch, p) {
  const { box, beam, band, cap } = batch;
  const x = -12, z = -496;
  const hull = (y, length, width) => [
    [-1, 0], [-0.84, 0.68], [-0.6, 1], [0.83, 1], [1, 0.76],
    [1, -0.76], [0.83, -1], [-0.6, -1], [-0.84, -0.68]
  ].map(([u, v]) => point(x + u * length, y + Math.max(0, -u - 0.5) * 9, z + v * width));
  const keel = hull(-12, 72, 16), boot = hull(0, 84, 19);
  const waist = hull(11, 92, 21), rim = hull(13, 93, 21.3);
  band(keel, boot, p.shadow);
  band(boot, waist, p.signal, 1.24);
  band(waist, rim, p.line);
  cap(rim, point(x, 13, z), p.rock);
  box(x - 15, 23, z, 46, 20, 32, p.snow);
  box(x - 15, 35, z, 48, 4, 38, p.shelter);
  box(x - 16, 40, z, 45, 6, 36, p.shadow);
  box(x - 16, 44, z, 48, 2, 40, p.line);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = x - 35 + 5.4 * i;
      box(u, 40, z + side * 18, 4.65, 3.9, 0.4, i % 4 ? p.lamp : p.aurora);
      for (const level of [21, 28]) box(u, level, z + side * 16, 3, 2.4, 0.4, p.shadow);
    }
    for (let i = 0; i < 13; i++) box(x - 46 + i * 9, 7, z + side * 21, 3.8, 1.7, 0.3, p.ink);
    box(x + 19, 18, z + side * 16, 17, 7, 6, p.shelter);
    box(x + 19, 22, z + side * 16, 14, 1.5, 5, p.line);
    beam(point(x - 9, 45, z + side * 9), point(x - 9, 63, z), 1.6, 1.6, p.snow);
  }
  for (let i = -3; i <= 3; i++) box(x - 38.5, 40, z + 5 * i, 0.6, 4, 4.1, p.lamp);
  // A four-pointed star on each side of the bow.
  for (const side of [-1, 1]) {
    const center = point(x - 72, 8, z + side * 16.65);
    const across = point(0.9, 0, side * 0.435);
    const corner = (dx, dy) => center.clone().addScaledVector(across, dx).setY(center.y + dy);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const v = (t, r) => corner(Math.cos(t) * r, Math.sin(t) * r);
      batch.face(center, v(a, 4), v(a + Math.PI / 4, 1.34), v(a + Math.PI / 2, 4), p.line);
    }
  }
  box(x - 9, 57, z, 2, 25, 2, p.line);
  for (const y of [55, 62, 69]) box(x - 9, y, z, 2.5, 1.5, 78 - y, p.line);
  box(x - 9, 71, z, 2.2, 2.2, 2.2, p.signal);
  batch.face(point(x - 9, 62, z), point(x - 9, 68, z), point(x + 7, 64, z), null, p.signal);
  box(x + 18, 27, z, 14, 28, 12, p.signal);
  box(x + 18, 41, z, 15, 5, 13, p.shadow);
  box(x + 18, 34, z, 14.5, 3, 12.5, p.line);
  box(x + 53, 22, z, 5, 18, 5, p.board);
  beam(point(x + 53, 30, z), point(x + 78, 42, z), 3, 3, p.board);
  beam(point(x + 78, 42, z), point(x + 78, 25, z), 0.7, 0.7, p.ink);
  box(x + 78, 24, z, 2, 2, 2, p.signal);
}

// Parabolic bowl with contrasting panels, exposed ribs and a tripod feed.
// Each telescope is tilted in its own local frame above the bearing.
export function telescope(batch, p, x, z, radius, azimuth) {
  const { band, beam, box, face } = batch;
  const base = point(x, radius * 1.28, z);
  const axis = point(Math.cos(azimuth), 0.82, Math.sin(azimuth)).normalize();
  const across = point(-Math.sin(azimuth), 0, Math.cos(azimuth));
  const up = new THREE.Vector3().crossVectors(across, axis);
  const focus = base.clone().addScaledVector(axis, radius * 0.87);
  const rim = (r) => Array.from({ length: 18 }, (_, i) => {
    const a = i * Math.PI / 9;
    return base.clone().addScaledVector(across, r * radius * Math.cos(a))
      .addScaledVector(up, r * radius * Math.sin(a))
      .addScaledVector(axis, r * r * radius * 0.37);
  });
  const footing = ring(x, 0, z, radius * 0.32);
  const bearing = ring(x, base.y * 0.76, z, radius * 0.18);
  band(footing, bearing, p.snow);
  band(bearing, ring(x, base.y, z, radius * 0.24), p.signal);
  box(x, base.y - 1, z, radius * 0.5, 3, radius * 0.5, p.rock);
  let inner = rim(0.06);
  batch.cap(inner, base, p.shadow);
  for (const r of [0.45, 0.77, 1]) {
    const outer = rim(r);
    outer.forEach((v, i) => {
      const j = (i + 1) % outer.length;
      const shade = 0.88 - Math.sin(i * Math.PI / 9) * r * 0.23;
      face(inner[i], inner[j], outer[j], v, i % 3 ? p.line : p.snow, shade);
      if (r === 1) {
        beam(v, outer[j], 1, 1, p.frost);
        if (i % 6 === 0) beam(v, focus, 0.77, 0.77, p.shadow);
        if (i % 2 === 0) beam(v, base.clone().addScaledVector(axis, -radius * 0.16), 1, 1, p.rock);
      }
    });
    inner = outer;
  }
  beam(focus, focus.clone().addScaledVector(axis, -radius * 0.2), 4, 4, p.signal);
}

export function beacon(batch, p, x, z, height) {
  const { band, cap, box } = batch;
  let previous = ring(x, -1, z, height * 0.18);
  for (let i = 1; i <= 5; i++) {
    const next = ring(x, i * height / 5, z, height * (0.18 - i * 0.017));
    band(previous, next, i % 2 ? p.signal : p.line);
    previous = next;
  }
  box(x, height, z, 18, 2, 18, p.shadow);
  band(ring(x, height + 1, z, 6), ring(x, height + 9, z, 6), p.lamp, 1.6);
  cap(ring(x, height + 9, z, 10), point(x, height + 15, z), p.signal);
  box(x, height + 16, z, 1, 5, 1, p.line);
}

export function lab(batch, p, x, z, levels, color) {
  const { box } = batch;
  for (const dx of [-16, 16]) {
    for (const dz of [-7, 7]) box(x + dx, 2, z + dz, 3, 6, 3, p.rock);
  }
  for (let level = 0; level < levels; level++) {
    const y = 8 + level * 10;
    box(x, y, z, 46, 10, 22, color);
    box(x, y - 4.5, z, 46.5, 1, 22.5, p.shadow);
    for (const side of [-1, 1]) {
      box(x + side * 23, y, z, 0.4, 4, 12, p.shadow);
      for (const dz of [-3.6, 0, 3.6]) box(x + side * 23.3, y, z + dz, 0.3, 3, 3, p.lamp);
      for (let i = -2; i <= 2; i++) {
        box(x + 8 * i, y + 1, z + side * 11, 6, 4.2, 0.6, p.shadow);
        box(x + 8 * i, y + 1, z + side * 11.4, 5, 3, 0.4, i === 1 ? p.ice : p.lamp);
      }
    }
  }
  box(x, levels * 10 + 4, z, 48, 2, 24, p.snow);
  box(x + 13, levels * 10 + 7, z, 6, 4, 6, p.rock);
}
