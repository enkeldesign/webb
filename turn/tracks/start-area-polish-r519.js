import * as THREE from 'three';

const REVISION = 'r519-midnight-full-width-accents';
const TURN_YELLOW = 0xffbd12;

function currentTrackId(runtime, fallback = '') {
  return globalThis.__turnGetTrackId?.() || runtime?.trackId || fallback;
}

function activeWorld(runtime, trackId) {
  return runtime?.activeWorld || (trackId === 'countryside' ? runtime?.world : null);
}

function flatYellowMaterial() {
  return new THREE.MeshBasicMaterial({
    color: TURN_YELLOW,
    toneMapped: false
  });
}


function materialEntries(material) {
  return Array.isArray(material) ? material : [material];
}


function replaceSurfaceWithSignatureYellow(mesh) {
  if (!mesh?.isMesh) return false;
  const oldMaterials = materialEntries(mesh.material);
  mesh.material = flatYellowMaterial();
  mesh.material.needsUpdate = true;
  for (const material of oldMaterials) material?.dispose?.();
  mesh.userData.turnSignatureYellow = true;
  return true;
}

function boxParameters(mesh) {
  const parameters = mesh?.geometry?.parameters;
  if (!mesh?.isMesh || mesh.geometry?.type !== 'BoxGeometry' || !parameters) return null;
  return {
    width: Number(parameters.width) || 0,
    height: Number(parameters.height) || 0,
    depth: Number(parameters.depth) || 0
  };
}

function directBoxSurface(root, predicate) {
  for (const child of root?.children || []) {
    if (child?.isMesh) {
      const parameters = boxParameters(child);
      if (parameters && predicate(parameters, child)) return child;
      continue;
    }
    for (const mesh of child?.children || []) {
      const parameters = boxParameters(mesh);
      if (parameters && predicate(parameters, mesh)) return mesh;
    }
  }
  return null;
}


function polishCliffside(world, trackWidth) {
  const arch = world?.getObjectByName?.('Cliffside Start Arch');
  if (!arch) return false;

  const banner = directBoxSurface(arch, ({ width, height, depth }) =>
    width >= trackWidth - 4
    && height >= 2.4 && height <= 3.1
    && depth >= 1.4 && depth <= 2.1
  );
  if (!banner) return false;

  replaceSurfaceWithSignatureYellow(banner);
  banner.scale.y = 1.4 / 2.7;
  banner.name = 'Cliffside signature yellow start banner';
  arch.userData.turnStartAreaPolish = REVISION;
  return true;
}

function polishHarbor(world, trackWidth) {
  const gate = world?.getObjectByName?.('Harbor start gate r81');
  if (!gate) return false;

  const beam = directBoxSurface(gate, ({ width, height, depth }) =>
    width > trackWidth
    && height >= 1.1 && height <= 1.7
    && depth >= 1.0 && depth <= 1.7
  );
  if (!beam) return false;

  replaceSurfaceWithSignatureYellow(beam);
  beam.name = 'Harbor signature yellow start banner';
  gate.userData.turnStartAreaPolish = REVISION;
  return true;
}

function makeMidnightStartTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 148;
  const context = canvas.getContext('2d');
  const yellow = '#ffbd12';
  const cyan = '#5de4ff';
  const pink = '#ff4fa3';

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(5, 7, 15, 0.72)';
  context.fillRect(5, 5, canvas.width - 10, canvas.height - 10);

  context.shadowColor = yellow;
  context.shadowBlur = 24;
  context.strokeStyle = yellow;
  context.lineWidth = 8;
  context.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);

  context.shadowBlur = 18;
  context.fillStyle = yellow;
  context.font = '900 82px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('MIDNIGHT CITY', canvas.width / 2, canvas.height / 2 + 2);

  context.shadowBlur = 13;
  context.lineWidth = 7;
  context.strokeStyle = cyan;
  context.beginPath();
  context.moveTo(20, 25);
  context.lineTo(canvas.width - 20, 25);
  context.stroke();
  context.strokeStyle = pink;
  context.beginPath();
  context.moveTo(20, canvas.height - 25);
  context.lineTo(canvas.width - 20, canvas.height - 25);
  context.stroke();
  context.shadowBlur = 0;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function disposeMeshMaterial(mesh) {
  for (const material of materialEntries(mesh?.material)) {
    material?.map?.dispose?.();
    material?.dispose?.();
  }
}

function polishMidnightCity(world, trackWidth) {
  const gate = world?.getObjectByName?.('Midnight City neon start gate');
  if (!gate) return false;

  const beam = directBoxSurface(gate, ({ width, height, depth }) =>
    width > trackWidth
    && height >= 1.0 && height <= 1.4
    && depth >= 0.9 && depth <= 1.3
  );
  if (beam) {
    beam.visible = false;
    beam.userData.turnStartPinkBeamRemoved = true;
  }

  const sign = gate.children.find((child) =>
    child?.isMesh
    && child.geometry?.type === 'PlaneGeometry'
    && materialEntries(child.material).some((material) => material?.map)
  );
  if (!sign) return false;

  sign.geometry?.dispose?.();
  disposeMeshMaterial(sign);
  sign.geometry = new THREE.PlaneGeometry(Math.max(trackWidth + 12, 39), 4.8);
  sign.material = new THREE.MeshBasicMaterial({
    map: makeMidnightStartTexture(),
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
    toneMapped: false
  });
  sign.name = 'Midnight City forward-facing yellow neon start sign';
  sign.position.set(0, 9.7, -0.16);
  sign.rotation.y = Math.PI;
  sign.renderOrder = 4;
  sign.userData.turnStartAreaPolish = REVISION;
  gate.userData.turnStartAreaPolish = REVISION;
  return true;
}

export function applyStartAreaPolish(world, trackId, {
  trackWidth = 27
} = {}) {
  if (!world) return false;
  if (trackId === 'cliffside') return polishCliffside(world, trackWidth);
  if (trackId === 'harbor') return polishHarbor(world, trackWidth);
  if (trackId === 'midnight-city') return polishMidnightCity(world, trackWidth);
  return false;
}

function polishRuntime(runtime, fallbackTrackId = '') {
  if (!runtime) return;
  const trackId = currentTrackId(runtime, fallbackTrackId);
  const world = activeWorld(runtime, trackId);
  applyStartAreaPolish(world, trackId, {
    trackWidth: runtime.trackWidth || 27
  });
}

function bootstrap() {
  if (globalThis.__turnRuntime) polishRuntime(globalThis.__turnRuntime, 'countryside');
  else {
    window.addEventListener('turn:runtime-ready', (event) => {
      polishRuntime(event.detail || globalThis.__turnRuntime, 'countryside');
    }, { once: true });
  }

  window.addEventListener('turn:track-changed', (event) => {
    polishRuntime(globalThis.__turnRuntime, event?.detail?.trackId || '');
  });
}

if (typeof window !== 'undefined') bootstrap();
