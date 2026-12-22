import * as THREE from 'three';

// Bake the entire panorama once. One unlit draw follows camera translation,
// so the curtains stay on the horizon as the player turns or rolls the phone.
export function makePolarSky(palette, random) {
  const canvas = document.createElement('canvas');
  const width = canvas.width = 2048;
  const height = canvas.height = width / 4;
  const horizon = height / 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const color = (key) => palette[key].getStyle();
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 16);
  sky.addColorStop(0, color('sky'));
  sky.addColorStop(0.66, color('twilight'));
  sky.addColorStop(0.97, color('horizon'));
  sky.addColorStop(1, color('rock'));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  function glow(x, y, radius, tint, opacity) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color(tint));
    light.addColorStop(1, 'transparent');
    ctx.fillStyle = light;
    ctx.globalAlpha = opacity;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (let i = 0; i < 980; i++) {
    const x = random() * width;
    const y = 8 + random() * 210;
    const size = i % 23 ? 0.9 : 1.8;
    if (size > 1) glow(x, y, 5, 'frost', 0.48);
    ctx.globalAlpha = 0.32 + random() * 0.66;
    ctx.fillStyle = color('line');
    ctx.fillRect(x, y, size, size);
  }

  // Three folds with different periods. All frequencies wrap at the seam.
  ctx.globalCompositeOperation = 'lighter';
  for (let layer = 0; layer < 3; layer++) {
    if (layer === 2) ctx.globalCompositeOperation = 'source-over';
    const tint = ['violet', 'ice', 'aurora'][layer];
    const curtain = ctx.createLinearGradient(0, -1, 0, 0.14);
    curtain.addColorStop(0, 'transparent');
    curtain.addColorStop(0.72, color(tint));
    curtain.addColorStop(0.85, color(tint));
    curtain.addColorStop(1, 'transparent');
    ctx.fillStyle = curtain;
    for (let x = 0; x < width; x++) {
      const t = x * 2 * Math.PI / width;
      const wave = t * 5 + 0.88 * Math.sin(9 * t + layer) + 0.9 * layer;
      const hem = 134 + 24 * layer + 24 * Math.sin(wave) + 6 * Math.sin(21 * t);
      const reach = 120 + 32 * Math.sin(wave + 2) + random() * 28;
      const strength = 0.55 + 0.36 * Math.sin(wave - 1.2) + 0.09 * Math.cos(53 * t);
      ctx.setTransform(1, 0, 0, reach, x, hem);
      ctx.globalAlpha = (0.21 + layer * 0.17) * strength * (0.91 + random() * 0.16);
      ctx.fillRect(0, -1, 1, 1.14);
    }
    ctx.resetTransform();
  }

  // A low moon above the icebreaker, with a second, much wider halo.
  const x = width - 63;
  const y = 167;
  for (const centre of [x, x - width]) {
    ctx.globalCompositeOperation = 'lighter';
    glow(centre, y, 96, 'lamp', 0.24);
    glow(centre, y, 39, 'line', 0.58);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = color('line');
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, 2 * Math.PI);
  ctx.fill();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const dome = new THREE.SphereGeometry(640, 64, 32).scale(-1, 1, 1);
  const uv = dome.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 2 * uv.getY(i) - 0.5);
  const mesh = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({
    map, fog: false, depthWrite: false, toneMapped: false
  }));
  mesh.name = 'Polaris · northern lights';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.onBeforeRender = (_renderer, _scene, camera) => mesh.matrixWorld.copyPosition(camera.matrixWorld);
  return mesh;
}
