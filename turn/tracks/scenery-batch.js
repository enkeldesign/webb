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
    mesh.name = world.name.replace(/^TURN /, '') + ' · ' + name;
    mesh.userData.turnPaletteLocked = true;
    world.add(mesh);
    return mesh;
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
