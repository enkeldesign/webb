import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { setImmediate as settle } from 'node:timers/promises';
// Reuse the repository's vendored copy of the exact production Three version.
// CI watches these vendor files; no network download or WebGL driver is needed.
import * as THREE from '../postal/vendor/three.module.min.js';
import * as catalog from '../turn/vehicle/catalog.js';
import * as wheelRig from '../turn/vehicle/wheel-animation-rig.js';
import { assertTrackConfigCoverage } from '../turn/tracks/definitions.js';
import {
  createCarVisualResourceOwner,
  disposeCarVisual,
  retainCarVisualResources
} from '../turn/vehicle/car-visual-resources.js';

await import('./car-source-retry-production.mjs');

const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const entry = await read('turn/index.html');
const lowGraphics = process.argv.includes('--low-graphics');
const graphicsProfile = Object.freeze({
  lowGraphics,
  outlines: true,
  pointLights: !lowGraphics
});
assert.ok(entry.includes(`/turn/vendor/three-0.${THREE.REVISION}.0/build/three.module.js`),
  'Resource tests must use the same Three version as production');

async function moduleUnderTest(path, bindings, exports, suffix = '') {
  const source = (await read(path))
    .replace(/^import[\s\S]*?;\n/gm, '')
    .replace(/^export\s*\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?;\n/gm, '')
    .replace(/^export (?=(?:async )?function|const|class)/gm, '')
    .replaceAll('import.meta.url', JSON.stringify(new URL(`../${path}`, import.meta.url).href));
  return vm.runInNewContext(`${source}\n${suffix}\n({ ${exports.join(', ')} })`, {
    console, URL, performance, ...bindings
  }, { filename: path });
}


// Exercise the actual projected geometry with production Three, including slope,
// banking, five cars, sample replacement, and idempotent GPU-resource disposal.
const { createCarShadows } = await moduleUnderTest(
  'turn/render/car-shadows.js',
  { THREE, assertTrackConfigCoverage },
  ['createCarShadows']
);
const shadowScene = new THREE.Scene();
const shadowSun = new THREE.DirectionalLight();
shadowSun.position.set(-90, 150, 70);
const shadowSamples = [];
const shadowCar = new THREE.Group();
const projected = createCarShadows({ scene: shadowScene, sun: shadowSun, samples: shadowSamples, trackWidth: 27 });
const shadowMatrix = new THREE.Matrix4();
const shadowVertex = new THREE.Vector3();
for (const [slope, bank] of [[0, 0], [0.7, 0], [-0.7, 0.25]]) {
  shadowSamples.splice(0, shadowSamples.length, ...Array.from({ length: 64 }, (_, i) => ({
    point: new THREE.Vector3(0, slope * i * 2, i * 2),
    tangent: new THREE.Vector3(0, slope, 1).normalize(),
    normal: new THREE.Vector3(-1, -bank, 0)
  })));
  shadowCar.position.set(2, 999, 40.4); // Deliberately ignore body/suspension Y.
  shadowCar.rotation.set(0.4, 1.2, 0.5);
  projected.beginFrame('countryside');
  projected.addCar(shadowCar, shadowSamples[20]);
  projected.endFrame();
  assert.ok(projected.mesh.count > 0);
  const singleCount = projected.mesh.count;
  for (let i = 0; i < singleCount; i += 1) {
    projected.mesh.getMatrixAt(i, shadowMatrix);
    for (const [x, y] of [[0, 0], [1, 0], [0, 1]]) {
      shadowVertex.set(x, y, 0).applyMatrix4(shadowMatrix);
      const clearance = (shadowVertex.y - slope * shadowVertex.z - bank * shadowVertex.x - 0.13)
        / Math.hypot(1, slope, bank);
      assert.ok(Math.abs(clearance - 0.018) < 0.00001, 'Every shadow vertex must follow the road plane at a tiny normal offset');
    }
  }
  projected.beginFrame('countryside');
  for (let i = 0; i < 5; i += 1) projected.addCar(shadowCar, shadowSamples[20]);
  projected.endFrame();
  assert.equal(projected.mesh.count, singleCount * 5);
  assert.equal(shadowScene.children.length, 1, 'Player and four rivals share one render batch');
  const mesh = projected.mesh;
  const geometry = mesh.geometry;
  const instanceData = mesh.instanceMatrix.array;
  for (let frame = 0; frame < 100; frame += 1) {
    shadowCar.rotation.y = frame * 0.1;
    projected.beginFrame('countryside');
    projected.addCar(shadowCar, shadowSamples[20]);
    projected.endFrame();
  }
  assert.equal(projected.mesh, mesh);
  assert.equal(projected.mesh.geometry, geometry);
  assert.equal(projected.mesh.instanceMatrix.array, instanceData, 'Drifting/restarts reuse the instance buffer');
  projected.beginFrame('countryside');
  projected.endFrame();
  assert.equal(mesh.count, 0, 'Returning Home/hiding cars cannot leave stale instances');
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.depthTest, true);
  assert.equal(mesh.frustumCulled, false, 'Moving instances cannot be culled using stale bounds');
}
// Closed-loop high-speed traversal crosses the lap seam repeatedly on a curved,
// rising and banked ribbon. Replacing samples also exercises track restart setup.
shadowSamples.splice(0, shadowSamples.length, ...Array.from({ length: 64 }, (_, i) => {
  const angle = i / 64 * Math.PI * 2;
  return {
    point: new THREE.Vector3(Math.cos(angle) * 50, Math.sin(angle * 2) * 8, Math.sin(angle) * 50),
    tangent: new THREE.Vector3(-Math.sin(angle), Math.cos(angle * 2) * 0.32, Math.cos(angle)).normalize(),
    normal: new THREE.Vector3(-Math.cos(angle), Math.sin(angle) * 0.2, -Math.sin(angle))
  };
}));
for (let frame = 0; frame < 100; frame++) {
  const sample = shadowSamples[(frame * 7) % shadowSamples.length];
  shadowCar.position.copy(sample.point).addScaledVector(sample.normal, 2);
  shadowCar.rotation.set(0.4, frame * 0.3, 0.5);
  projected.beginFrame('countryside');
  projected.addCar(shadowCar, sample);
  projected.endFrame();
  assert.ok(projected.mesh.count > 0, 'Curves, drift and lap transitions retain the contact footprint');
  assert.ok(projected.mesh.instanceMatrix.array.every(Number.isFinite), 'Surface transforms remain finite');
}
// A banked crest must be a continuous surface, with matching vertices on both
// sides of every triangle edge; per-face lifts would leave visible pinholes.
const liftedRoadEdges = shadowSamples.flatMap((sample) => {
  const up = new THREE.Vector3().crossVectors(sample.tangent, sample.normal).normalize();
  if (up.y < 0) up.negate();
  return [-1, 1].map((side) => sample.point.clone().addScaledVector(sample.normal, side * 13.5)
    .add(new THREE.Vector3(0, 0.13, 0)).addScaledVector(up, 0.018));
});
for (let i = 0; i < projected.mesh.count; i++) {
  projected.mesh.getMatrixAt(i, shadowMatrix);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1]]) {
    shadowVertex.set(x, y, 0).applyMatrix4(shadowMatrix);
    assert.ok(liftedRoadEdges.some((edge) => edge.distanceTo(shadowVertex) < 0.00001),
      'Neighboring shadow triangles must use shared road vertices across banks and crests');
  }
}
const shadowDisposals = { mesh: 0, geometry: 0, material: 0 };
projected.mesh.addEventListener('dispose', () => shadowDisposals.mesh++);
projected.mesh.geometry.addEventListener('dispose', () => shadowDisposals.geometry++);
projected.mesh.material.addEventListener('dispose', () => shadowDisposals.material++);
projected.dispose();
projected.dispose();
assert.deepEqual(shadowDisposals, { mesh: 1, geometry: 1, material: 1 });
assert.equal(shadowScene.children.length, 0);

async function checkNoLegacyShadows(directory) {
  for (const entry of await fs.readdir(new URL(`../${directory}`, import.meta.url), { withFileTypes: true })) {
    const pathname = `${directory}/${entry.name}`;
    // TURN's own code; the vendored three.js library defines these names.
    if (pathname === 'turn/vendor') continue;
    if (entry.isDirectory()) await checkNoLegacyShadows(pathname);
    else if (entry.name.endsWith('.js')) assert.doesNotMatch(await read(pathname), /\b(?:shadowMap|castShadow|receiveShadow|PCFSoftShadowMap)\b/,
      `${pathname} must not configure real-time shadow maps`);
  }
}
await checkNoLegacyShadows('turn');
console.log('Projected car shadows: surface alignment, shared instances, restart reuse and disposal passed.');
if (process.argv.includes('--shadows-only')) process.exit(0);

function section(source, start, end) {
  const from = source.indexOf(start);
  const to = end ? source.indexOf(end, from + start.length) : source.length;
  assert.ok(from >= 0 && to > from, `Missing production function ${start}`);
  return source.slice(from, to);
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const disposalCounts = new Map();
const owned = new Set();
const visualResources = new Map();
function observeResource(resource) {
  if (disposalCounts.has(resource)) return resource;
  const dispose = resource.dispose;
  assert.equal(typeof dispose, 'function', 'Registered resources must expose disposal');
  disposalCounts.set(resource, 0);
  resource.dispose = function () {
    disposalCounts.set(resource, disposalCounts.get(resource) + 1);
    return dispose.call(this);
  };
  return resource;
}
function trackedOwner(root) {
  const owner = createCarVisualResourceOwner(root);
  const resources = new Set();
  visualResources.set(root, resources);
  return {
    has: owner.has,
    own(resource) {
      observeResource(resource);
      resources.add(resource);
      owned.add(resource);
      return owner.own(resource);
    }
  };
}
function assertReleased(resources, count = 1) {
  for (const resource of resources) assert.equal(disposalCounts.get(resource), count,
    `${resource.type || resource.constructor.name} must be disposed exactly ${count} times`);
}
const liveOwnedCount = () => [...owned].filter((resource) => !disposalCounts.get(resource)).length;

// Real Three objects, with a deterministic source loader in place of GLB I/O.
// The factory, paint/livery, wheel installation and resource ownership run intact.
const source = new THREE.Group();
const sourceTexture = observeResource(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1));
const sourceMaterial = observeResource(new THREE.MeshStandardMaterial({ map: sourceTexture }));
sourceMaterial.name = 'body';
const bodyGeometry = observeResource(new THREE.BoxGeometry(2, 1, 4));
const body = new THREE.Mesh(bodyGeometry, sourceMaterial);
body.name = 'body';
source.add(body);
const wheelGeometry = observeResource(new THREE.BufferGeometry());
wheelGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
  0, -0.5, -0.5, 0.4, 0.5, -0.5, 0, 0.5, 0.5,
  0, -0.5, -0.5, 0.4, 0.5, -0.5, 0, 0.5, 0.5
], 3));
wheelGeometry.setAttribute('uv', new THREE.Float32BufferAttribute([
  11 / 32, 0.5, 11 / 32, 0.5, 11 / 32, 0.5,
  15 / 32, 0.5, 15 / 32, 0.5, 15 / 32, 0.5
], 2));
wheelGeometry.setIndex([0, 1, 2, 3, 4, 5]);
for (const role of ['front-left', 'front-right', 'back-left', 'back-right']) {
  const wheel = new THREE.Mesh(wheelGeometry, sourceMaterial);
  wheel.name = `wheel-${role}`;
  source.add(wheel);
}
const borrowed = [sourceTexture, sourceMaterial, bodyGeometry, wheelGeometry];
const gamut = await moduleUnderTest('turn/vehicle/wide-gamut.js', { THREE }, ['makeWideGamutSpec', 'setThreeColor']);
const learner = await moduleUnderTest('turn/vehicle/learner-car-livery.js', { THREE },
  ['installLearnerCarLivery', 'getLearnerSignFaceTexture']);
borrowed.push(observeResource(learner.getLearnerSignFaceTexture()));
const supercar = await moduleUnderTest('turn/vehicle/supercar-kenney-wheels.js', { THREE }, ['installSupercarKenneyWheels']);
const semantic = await moduleUnderTest('turn/vehicle/semantic-car-finish.js', { THREE, ...gamut },
  ['getKenneyPaletteAsset', 'installSemanticCarFinish', 'recolorSemanticCarFinish']);
let sourceReads = 0;
let failPaint = false;
const models = await moduleUnderTest('turn/vehicle/car-models.js', {
  THREE, graphicsProfile, ...catalog, ...gamut, ...wheelRig, ...learner, ...supercar, ...semantic,
  createCarVisualResourceOwner: trackedOwner, disposeCarVisual, retainCarVisualResources,
  readCarSource: async () => { sourceReads += 1; return source; },
  installSemanticCarFinish(options) {
    if (failPaint) throw new Error('injected paint failure');
    return semantic.installSemanticCarFinish(options);
  }
}, ['createCarVisual', 'recolorCarVisual', 'competitorGhostTemplateCache', 'CAR_OUTLINE_MATERIAL'],
'loadCarSource = readCarSource;');
borrowed.push(observeResource(models.CAR_OUTLINE_MATERIAL));

for (const carId of ['sedan', 'classic', 'supercar', 'police', 'ambulance', 'firetruck']) {
  const first = await models.createCarVisual({ carId, color: '#123456', secondaryColor: '#abcdef' });
  const second = await models.createCarVisual({ carId, color: '#654321', secondaryColor: '#fedcba' });
  const resources = visualResources.get(first);
  let outlineCount = 0;
  first.traverse((node) => {
    if (node.userData?.turnOutline) outlineCount += 1;
  });
  assert.ok(outlineCount > 0,
    `${carId}: explicit preview contours remain authored in ${lowGraphics ? 'LOW' : 'default'} graphics`);
  assert.ok(resources.size >= 5, `${carId} owns its prepared materials`);
  if (carId === 'classic') {
    const sign = first.getObjectByName('kenney-taxi-roof-sign-learner-livery');
    assert.ok(resources.has(sign.geometry));
    assert.ok(sign.material.every((material) => resources.has(material)));
    assert.equal(resources.has(sign.material[1].map), false, 'Learner sign texture is shared');
  }
  if (carId === 'supercar') {
    assert.ok([...resources].filter((resource) => resource.isBufferGeometry).length >= 12,
      'Split tyres/rims and empty original wheel geometry are owned');
  }
  if (first.userData.turnEmergencyLightRig) {
    assert.equal([...resources].filter((resource) => resource.isPointLight).length, lowGraphics ? 0 : 2,
      lowGraphics
        ? 'LOW GRAPHICS does not construct emergency PointLights'
        : 'Non-mesh light resources participate in ownership');
    assert.equal([...resources].filter((resource) => resource.isBufferGeometry).length, 6);
  }
  disposeCarVisual(first);
  disposeCarVisual(first);
  assertReleased(resources);
  assertReleased(visualResources.get(second), 0);
  assertReleased(borrowed, 0);
  models.recolorCarVisual(second, '#112233', '#445566');
  assert.equal(second.userData.turnCarColor, '#112233');
  assert.equal(second.userData.turnCarSecondaryColor, '#445566');
  assert.ok(second.userData.wheelSpinners.length, 'Authored wheel references survive another visual disposal');
  disposeCarVisual(second);
}
assert.equal(liveOwnedCount(), 0);

failPaint = true;
await assert.rejects(models.createCarVisual({ carId: 'sedan' }), /injected paint failure/);
failPaint = false;
assert.equal(liveOwnedCount(), 0, 'Factory failure releases partially prepared resources');

const ghostOptions = { carId: 'classic', color: '#123456', secondaryColor: '#abcdef', ghost: true, targetLength: 5.5 };
const originalGhost = await models.createCarVisual(ghostOptions);
assert.equal([...models.competitorGhostTemplateCache.values()][0].visual, originalGhost,
  'The cache retains the prepared graph directly without an extra first-rival clone');
const ghostResources = visualResources.get(originalGhost);
const readsBeforeCloning = sourceReads;
const ghostClone = await models.createCarVisual(ghostOptions);
assert.equal(sourceReads, readsBeforeCloning, 'Fast rival cloning never reloads or rebuilds a source');
disposeCarVisual(originalGhost);
assertReleased(ghostResources, 0);
const laterClone = await models.createCarVisual(ghostOptions);
assert.ok(laterClone.children.length, 'Disposing the first live car cannot empty its cached template');
assert.ok(laterClone.userData.wheelSpinners.length);
for (let i = 0; i < 40; i += 1) {
  const visual = await models.createCarVisual({ ...ghostOptions, carId: 'sedan', color: `#${(i + 100).toString(16).padStart(6, '0')}` });
  disposeCarVisual(visual);
  assert.ok(models.competitorGhostTemplateCache.size <= 16);
  assert.ok(liveOwnedCount() <= 16 * 5 + ghostResources.size,
    'Evicted templates release resources while the bounded cache and live clones retain theirs');
}
assertReleased(ghostResources, 0, 'Live rivals outlive template eviction');
disposeCarVisual(ghostClone);
assertReleased(ghostResources, 0);
disposeCarVisual(laterClone);
assertReleased(ghostResources);
for (const template of models.competitorGhostTemplateCache.values()) disposeCarVisual(template.lease);
models.competitorGhostTemplateCache.clear();
assert.equal(liveOwnedCount(), 0);
assertReleased(borrowed, 0);

const [concurrentFirst, concurrentSecond] = await Promise.all([
  models.createCarVisual(ghostOptions), models.createCarVisual(ghostOptions)
]);
disposeCarVisual(concurrentFirst);
assertReleased(visualResources.get(concurrentFirst));
assertReleased(visualResources.get(concurrentSecond), 0);
for (const template of models.competitorGhostTemplateCache.values()) disposeCarVisual(template.lease);
models.competitorGhostTemplateCache.clear();
assertReleased(visualResources.get(concurrentSecond), 0, 'Eviction cannot release a still-installed concurrent result');
disposeCarVisual(concurrentSecond);
assert.equal(liveOwnedCount(), 0);

function ownedVisual() {
  const root = new THREE.Group();
  const resources = trackedOwner(root);
  root.add(new THREE.Mesh(resources.own(new THREE.BoxGeometry()), resources.own(new THREE.MeshBasicMaterial())));
  return root;
}

const main = await read('turn/main.js');
const requests = [];
const installCarVisual = vm.runInNewContext(
  `${section(main, 'async function installCarVisual(', '\nasync function applyVehicleSelection')}\ninstallCarVisual`,
  { disposeCarVisual, carShadows: { setCarSize() {} }, createCarVisual: (options) => { const request = { ...deferred(), options }; requests.push(request); return request.promise; } }
);
const host = new THREE.Group();
const fallback = new THREE.Mesh(bodyGeometry, sourceMaterial);
host.add(fallback);
host.userData.turnProceduralParts = [fallback];
const selection = (color) => ({ carId: 'sedan', color, secondaryColor: '#abcdef' });
const firstRequest = installCarVisual(host, selection('#111111'));
await installCarVisual(host, selection('#111111'));
assert.equal(requests.length, 1, 'Duplicate pending identities share one creation');
const newerRequest = installCarVisual(host, selection('#222222'));
const newest = ownedVisual();
requests[1].resolve(newest);
await newerRequest;
const stale = ownedVisual();
requests[0].resolve(stale);
await firstRequest;
assertReleased(visualResources.get(stale));
assert.equal(newest.parent, host);
assert.equal(fallback.visible, false);
const pendingOther = installCarVisual(host, selection('#333333'));
await installCarVisual(host, selection('#222222'));
const abandoned = ownedVisual();
requests[2].resolve(abandoned);
await pendingOther;
assertReleased(visualResources.get(abandoned));
assert.equal(newest.parent, host, 'Reselecting the installed identity invalidates a different pending result');
const replacementRequest = installCarVisual(host, selection('#444444'));
const replacement = ownedVisual();
requests[3].resolve(replacement);
await replacementRequest;
assertReleased(visualResources.get(newest));
assert.equal(host.children.filter((child) => child.userData.turnAssetVisual).length, 1);
const staleFailure = installCarVisual(host, selection('#555555'));
const currentFailure = installCarVisual(host, selection('#666666'));
requests[4].reject(new Error('old load failure'));
await staleFailure;
assert.equal(host.userData.turnVisualPendingKey, 'sedan|#666666|#abcdef|0');
requests[5].reject(new Error('current load failure'));
await assert.rejects(currentFailure, /current load failure/);
assert.equal(host.userData.turnVisualPendingKey, null);
assert.equal(replacement.parent, host, 'A failed replacement preserves the installed visual');
disposeCarVisual(host);
assertReleased(visualResources.get(replacement));
assertReleased(borrowed, 0);

class Element {
  constructor() {
    this.children = [];
    this.listeners = new Map();
    this.dataset = {};
    this.classList = { add() {}, remove() {} };
    this.isConnected = true;
    this.width = 240;
    this.height = 140;
  }
  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
  setAttribute() {}
  appendChild(child) { child.remove?.(); this.children.push(child); child.parentElement = this; }
  replaceChildren(...children) {
    for (const child of [...this.children]) child.remove();
    for (const child of children) this.appendChild(child);
  }
  remove() {
    const siblings = this.parentElement?.children;
    if (siblings) siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }
  getBoundingClientRect() { return { width: 240, height: 140 }; }
  setAttribute() {}
  getContext() { return { clearRect() {}, drawImage() {} }; }
}

function browserHarness({ idle = true, reducedMotion = false } = {}) {
  const frames = new Map();
  const idles = new Map();
  const timers = new Map();
  const renderers = [];
  const observers = [];
  const warnings = [];
  let serial = 0;
  const schedule = (queue, callback) => { const id = ++serial; queue.set(id, callback); return id; };
  class Renderer {
    constructor() {
      this.domElement = new Element();
      this.disposals = 0;
      this.contextLosses = 0;
      this.renders = 0;
      this.loop = null;
      renderers.push(this);
    }
    setSize() {}
    setPixelRatio() {}
    setClearColor() {}
    getRenderTarget() { return this.target || null; }
    setRenderTarget(target) { this.target = target; }
    setAnimationLoop(callback) { this.loop = callback; }
    compile() { if (this.failCompile) throw new Error('compile failed'); }
    compileAsync() { return this.compilation?.promise || Promise.resolve(); }
    render() {
      assert.equal(this.disposals, 0, 'No render after renderer teardown');
      assert.equal(this.contextLosses, 0);
      if (this.failRender) throw new Error('render failed');
      this.renders += 1;
    }
    dispose() { this.disposals += 1; this.loop = null; }
    forceContextLoss() { this.contextLosses += 1; }
  }
  class Observer {
    constructor(callback) { this.callback = callback; this.active = false; observers.push(this); }
    observe() { this.active = true; }
    disconnect() { this.active = false; }
  }
  const bindings = {
    THREE: { ...THREE, WebGLRenderer: Renderer, Clock: class { getElapsedTime() { return 0; } } },
    document: { hidden: false }, devicePixelRatio: 2,
    console: { warn: (...args) => warnings.push(args), log() {} },
    matchMedia: () => ({ matches: reducedMotion }),
    ResizeObserver: Observer, IntersectionObserver: Observer,
    requestAnimationFrame: (callback) => schedule(frames, callback),
    cancelAnimationFrame: (id) => frames.delete(id),
    setTimeout: (callback) => schedule(timers, callback),
    clearTimeout: (id) => timers.delete(id)
  };
  if (idle) {
    bindings.requestIdleCallback = (callback) => schedule(idles, callback);
    bindings.cancelIdleCallback = (id) => idles.delete(id);
  }
  bindings.window = bindings;
  function run(queue) {
    const entries = [...queue];
    queue.clear();
    for (const [, callback] of entries) callback(100);
  }
  function assertStopped() {
    assert.equal(frames.size + idles.size + timers.size, 0, 'Teardown leaves no frame, idle or timer callbacks');
    assert.ok(observers.every((observer) => !observer.active), 'Teardown disconnects every observer');
    for (const renderer of renderers) {
      assert.equal(renderer.disposals, 1);
      assert.equal(renderer.contextLosses, 1, 'Each short-lived context is explicitly released once');
      assert.equal(renderer.loop, null);
    }
  }
  return { bindings, frames, idles, timers, renderers, observers, warnings, run, assertStopped };
}

for (const idle of [true, false]) {
  const env = browserHarness({ idle });
  const pending = [];
  const onboarding = await moduleUnderTest('turn/ui/rival-onboarding.js', {
    ...catalog, ...env.bindings, disposeCarVisual,
    createCarVisual: () => { const request = deferred(); pending.push(request); return request.promise; }
  }, ['createGhostPreview']);
  for (let i = 0; i < 24; i += 1) {
    const preview = onboarding.createGhostPreview({ modelHost: new Element(), carId: 'classic' });
    const next = ownedVisual();
    const resources = visualResources.get(next);
    if (i % 3 === 0) {
      preview.start();
      preview.dispose();
      pending.at(-1).resolve(next);
      await settle();
    } else {
      pending.at(-1).resolve(next);
      await settle();
      assert.equal(env.idles.size + env.timers.size, 1);
      if (i % 3 === 1) {
        env.run(idle ? env.idles : env.timers);
        preview.start();
        env.run(env.frames);
      }
      preview.dispose();
    }
    preview.dispose();
    assertReleased(resources);
    env.assertStopped();
  }
  const compiling = onboarding.createGhostPreview({ modelHost: new Element() });
  compiling.renderer.compilation = deferred();
  const visual = ownedVisual();
  pending.at(-1).resolve(visual);
  await settle();
  compiling.dispose();
  assert.equal(compiling.renderer.disposals, 0, 'The native compiler must finish before renderer state is destroyed');
  assertReleased(visualResources.get(visual), 0, 'In-flight compilation still owns its materials');
  assert.equal(env.frames.size + env.idles.size + env.timers.size, 0);
  assert.equal(compiling.renderer.domElement.parentElement, null, 'Closing never waits to detach the preview');
  compiling.renderer.compilation.resolve();
  await settle();
  assertReleased(visualResources.get(visual));
  env.assertStopped();

  let failures = 0;
  const failed = onboarding.createGhostPreview({ modelHost: new Element(), onError: () => { failures += 1; } });
  pending.at(-1).reject(new Error('model unavailable'));
  await settle();
  failed.dispose();
  assert.equal(failures, 1);
  env.assertStopped();

  const failedCompile = onboarding.createGhostPreview({ modelHost: new Element(), onError: () => { failures += 1; } });
  failedCompile.renderer.compilation = deferred();
  failedCompile.renderer.failCompile = true;
  const compileVisual = ownedVisual();
  pending.at(-1).resolve(compileVisual);
  await settle();
  failedCompile.renderer.compilation.reject(new Error('async compile unavailable'));
  await settle();
  env.run(idle ? env.idles : env.timers);
  assert.equal(failures, 2);
  assertReleased(visualResources.get(compileVisual));
  env.assertStopped();
}

const onboardingSource = await read('turn/ui/rival-onboarding.js');
for (const cancelWarmup of [true, false]) {
  const env = browserHarness();
  const renderer = new env.bindings.THREE.WebGLRenderer();
  renderer.compilation = deferred();
  const rival = ownedVisual();
  rival.userData.turnAssetVisual = true;
  const car = new THREE.Group();
  car.userData.turnVisualKey = 'prepared-rival';
  car.add(rival);
  const runtime = { renderer, scene: new THREE.Scene(), competitorCars: [car], state: { trackId: 'airport', competitorLaps: [{}] } };
  const warmup = vm.runInNewContext(`
    let raceWarmGeneration = 1, raceWarmIdleHandle = 0, raceWarmTimer = 0, warmedRaceIdentity = '';
    ${section(onboardingSource, '  function raceRivalVisuals(', '  function scheduleRaceRivalWarmup(')}
    ({ warm: () => warmRaceRivalRenderer(1), cancel: () => { raceWarmGeneration += 1; } })
  `, {
    ...env.bindings, __turnRuntime: runtime, disposeCarVisual, retainCarVisualResources,
    RACE_RIVAL_WARM_TARGET_SIZE: 64, RACE_RIVAL_WARM_MAX_RETRIES: 6, RACE_RIVAL_WARM_RETRY_MS: 80
  });
  const pending = warmup.warm();
  if (cancelWarmup) {
    disposeCarVisual(rival);
    warmup.cancel();
  }
  assertReleased(visualResources.get(rival), 0, 'Race GPU preparation retains resources across replacement/reset');
  renderer.compilation.resolve();
  await pending;
  assert.equal(renderer.renders, cancelWarmup ? 0 : 1);
  assert.equal(renderer.getRenderTarget(), null, 'Rival warm-up restores the gameplay render target');
  if (!cancelWarmup) {
    assertReleased(visualResources.get(rival), 0, 'Completed prewarming releases its lease, not the live rival');
    disposeCarVisual(rival);
  }
  assertReleased(visualResources.get(rival));
  assert.equal(renderer.disposals + renderer.contextLosses, 0, 'Preview cleanup never destroys the race renderer');
}

// GARAGE's showroom: only the latest requested car stays; late loads after dispose
// are released, and dispose drops its drag listeners and its WebGL context once.
const garageEnv = browserHarness();
const garageRequests = [];
const { CAR_VIEW } = await import('../turn/garage/car-view.js');
const garage = await moduleUnderTest('turn/garage/showroom-viewer.js', {
  ...catalog, ...garageEnv.bindings, CAR_VIEW, disposeCarVisual, recolorCarVisual: models.recolorCarVisual,
  recordPerformanceFrame() {},
  createCarVisual: () => { const request = deferred(); garageRequests.push(request); return request.promise; }
}, ['createShowroomViewer']);
const viewerHost = new Element();
const viewer = garage.createShowroomViewer(viewerHost);
const oldShow = viewer.show('sedan', '#111111', '#abcdef');
const newShow = viewer.show('sedan', '#222222', '#fedcba');
const displayed = ownedVisual();
garageRequests[1].resolve(displayed);
assert.equal(await newShow, true);
const oldShowVisual = ownedVisual();
garageRequests[0].resolve(oldShowVisual);
assert.equal(await oldShow, false, 'A superseded car never reaches the platform');
assertReleased(visualResources.get(oldShowVisual));
assert.equal(displayed.userData.turnCarColor, '#222222');
const lateShow = viewer.show('classic', '#333333', '#fedcba');
viewer.stop();
viewer.dispose();
viewer.dispose();
const lateShowVisual = ownedVisual();
garageRequests[2].resolve(lateShowVisual);
assert.equal(await lateShow, false);
assertReleased(visualResources.get(lateShowVisual));
assertReleased(visualResources.get(displayed));
assert.equal([...viewerHost.listeners.values()].reduce((total, listeners) => total + listeners.size, 0), 0,
  'A disposed GARAGE viewer releases its drag listeners');
garageEnv.assertStopped();

const trophyEnv = browserHarness();
const trophyRequests = [];
const trophy = await moduleUnderTest('turn/achievements/trophy-road-showcase.js', {
  ...catalog, ...trophyEnv.bindings, disposeCarVisual, configureRendererWideGamut() {},
  createCarVisual: () => { const request = deferred(); trophyRequests.push(request); return request.promise; }
}, ['createTrophyRoadShowcase']);
const showcase = trophy.createTrophyRoadShowcase();
const pack = showcase.show({ id: 'emergency-pack' }, new Element());
const completedPackVisual = ownedVisual();
trophyRequests[0].resolve(completedPackVisual);
await settle();
trophyRequests[1].reject(new Error('one pack model failed'));
assert.equal(await pack, false);
assertReleased(visualResources.get(completedPackVisual));
const latePackVisual = ownedVisual();
trophyRequests[2].resolve(latePackVisual);
await settle();
assertReleased(visualResources.get(latePackVisual));
const raceReward = showcase.show({ id: 'race-car' }, new Element());
const raceVisual = ownedVisual();
trophyRequests[3].resolve(raceVisual);
assert.equal(await raceReward, true);
showcase.clear();
assertReleased(visualResources.get(raceVisual), 0, 'Cached reward groups survive a normal hide');
const pendingReward = showcase.show({ id: 'supercar' }, new Element());
showcase.dispose();
showcase.dispose();
const lateReward = ownedVisual();
trophyRequests[4].resolve(lateReward);
assert.equal(await pendingReward, false);
assertReleased(visualResources.get(lateReward));
assertReleased(visualResources.get(raceVisual));
trophyEnv.assertStopped();

const homeEnv = browserHarness();
const homeRequest = deferred();
const home = await moduleUnderTest('turn/ui/track-best-car.js', {
  ...catalog, ...homeEnv.bindings, disposeCarVisual, createCarVisual: () => homeRequest.promise
}, ['renderThumbnail'], 'waitForHomeThumbnailSlot = async () => {};');
const homeTask = home.renderThumbnail({ carId: 'classic' });
await settle();
homeEnv.renderers[0].failRender = true;
const homeVisual = ownedVisual();
homeRequest.resolve(homeVisual);
await assert.rejects(homeTask, /render failed/);
assertReleased(visualResources.get(homeVisual));
homeEnv.assertStopped();

// Keep a render in flight while more distinct paints than the cache can hold
// queue behind it. The renderer is stubbed here, its teardown is checked above.
const firstRender = deferred();
const thumbnails = await moduleUnderTest('turn/ui/track-best-car.js', {
  ...catalog, THREE, render: ({ color, ghost }) => {
    if (color === '#000000') return firstRender.promise;
    if (color === '#ffffff') throw new Error('thumbnail failed');
    return ghost ? `ghost-${color}` : color;
  }
}, ['renderBestCarThumbnail', 'thumbnailCache', 'pendingThumbnails'], 'renderThumbnail = render;');
const thumbnail = (i, ghost = false) => thumbnails.renderBestCarThumbnail({
  carId: 'classic', carColor: `#${i.toString(16).padStart(6, '0')}`
}, { ghost });
const paints = Array.from({ length: 100 }, (_, i) => thumbnail(i));
await settle();
assert.equal(thumbnail(0), paints[0], 'The first request is still shared during a backlog');
assert.equal(thumbnail(99), paints[99], 'Queued requests are shared too');
assert.equal(thumbnails.thumbnailCache.size, 0, 'No later render overtakes the first');
firstRender.resolve('first');
await Promise.all(paints);
assert.equal(thumbnails.pendingThumbnails.size, 0);
assert.equal(thumbnails.thumbnailCache.size, 32);
assert.equal(thumbnail(68), paints[68], 'A cache hit refreshes the oldest retained paint');
assert.equal(await thumbnail(68, true), 'ghost-#000044', 'The rival has its own image');
assert.equal(thumbnail(68), paints[68]);
assert.notEqual(thumbnail(69), paints[69], 'The least recently used paint was evicted');
const failedPaint = thumbnail(0xffffff);
await assert.rejects(failedPaint, /thumbnail failed/);
const retry = thumbnail(0xffffff);
assert.notEqual(retry, failedPaint);
await assert.rejects(retry, /thumbnail failed/);
assert.equal(thumbnails.pendingThumbnails.size, 0);
assert.equal(await thumbnail(1), '#000001', 'A failure does not stall the queue');

assert.equal(liveOwnedCount(), 0, 'All test-created visual resources have been released');
assertReleased(borrowed, 0, 'No viewer disposes borrowed geometry, materials or textures');

console.log('TURN car ownership, bounded rival templates, stale selections, preview teardown and late/failed loads passed.');
