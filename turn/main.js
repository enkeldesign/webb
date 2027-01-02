import { resetBrakingTechnique } from './input/braking-technique.js';
// Generated from turn/main.js for TURN 2026.07.29-r118. Do not edit by hand.
// TURN game core.

import * as THREE from 'three';
import { createCarShadows } from '/turn/render/car-shadows.js';
import { createDriveEffects } from '/turn/render/drive-effects.js';
import { graphicsProfile } from '/turn/graphics-profile.js';
import { installKenneyWorld } from '/turn/world-assets.js';
import { updateRaceCameraState } from '/turn/render/camera.js?build=20260720-r19&revision=r270-camera-hotpath';
import { updateHudState } from '/turn/ui/hud.js?build=20261002-r363';
import { motionPoseFromGravity as motionPoseFromGravityState, updateMotionInputState } from '/turn/input/motion.js';
import { announceSteeringCentred, centreTiltSteering } from '/turn/input/tilt-centring.js';
import { createKeyboardDrivingController } from '/turn/input/keyboard-driving-controls.js';
import { updateVehiclePhysicsState } from '/turn/vehicle/physics.js?build=20260720-r19';
import { GAME_MODE, installGameModeState, prepareRaceStartState, resetRaceToStage, setGameModeState } from '/turn/race/game-state.js';
import { createRaceSessionOrchestrator } from '/turn/race/session-orchestrator.js?source=20260729-r118-m8';
import { beginTimedLapState, completeLapState, updateLapProgressState } from '/turn/race/lap-system.js?build=20260720-r19';
import { recordReplayFrame, replayFrameAt, tutorialRivalPlaybackTime } from '/turn/race/replay-system.js';
import { REPLAY_CONTROL, recordReplayInputs, replaySetup } from '/turn/race/replay-inputs.js';
import { raceClockFrozen, raceNow } from '/turn/race/race-clock.js';
import { RIVAL_LIMIT, loadRivalsState, scheduleRivalsStateSave } from '/turn/race/rival-storage.js?build=20260720-r19';
import { createTrackSpatialIndex } from '/turn/race/track-spatial-index.js?build=20260720-r19';
import { trackPitch, trackSampleAtProgress, trackSurfaceY } from '/turn/tracks/elevation.js?build=20260725-r67';
import {
  DEFAULT_VEHICLE_SECONDARY_COLOR,
  getCarDefinition,
  loadVehicleSelection,
  normalizeVehicleSelection,
  saveVehicleSelection
} from '/turn/vehicle/catalog.js?build=20260720-r19';
import { createCarVisual, disposeCarVisual } from '/turn/vehicle/car-models.js?build=20260720-r19';
import { animateWheelRig } from '/turn/vehicle/wheel-animation-rig.js?revision=r257-authored-wheel-spin';
import {
  FRONT_WHEEL_STEER_ANGLE,
  resolveFrontWheelSteeringAngle
} from '/turn/vehicle/front-wheel-steering.js?revision=r221-trajectory-wheel-steering-30';
import { installPerformanceMonitor, recordPerformanceFrame } from '/turn/performance-monitor.js?build=20260720-r19';
import {
  isFeatureUnlocked,
  isVehicleUnlocked,
  isVehiclePerkUnlocked
} from '/turn/progression/trophy-road.js';
import {
  resetVehiclePerkRuntimeState,
  resolveGraduatedStageFeedback
} from '/turn/vehicle/perk-runtime.js?revision=r233-graduated';
import { resolveVehiclePerkStatusFeedback } from '/turn/vehicle/perk-presentation.js';
import { PERKULATOR_CHANGE_EVENT, installedPerkFor } from '/turn/vehicle/perkulator.js';
import { showCompactRacePill } from '/turn/achievements/support-challenge-feedback.js';
import { createScoreFeedback } from '/turn/scoring/score-feedback.js';
import { startFlowPulses } from '/turn/ui/flow-pulses.js';
import {
  DRIFT_ATTACK_FEATURE_ID,
  createDriftAttackRuntime
} from '/turn/scoring/drift-attack-runtime.js?revision=r240-trophy-road-2';
import {
  FLOW_FEATURE_ID,
  createFlowRuntime
} from '/turn/scoring/flow-runtime.js?revision=r240-trophy-road-2';

const intro = document.querySelector('#intro');
const hud = document.querySelector('#hud');
const controls = document.querySelector('#controls');
const motionButton = document.querySelector('#motionButton');
const manualButton = document.querySelector('#manualButton');
const calibrateButton = document.querySelector('#calibrateButton');
const resetButton = document.querySelector('#resetButton');
const gasButton = document.querySelector('#gasButton');
const brakeButton = document.querySelector('#brakeButton');
const manualSteer = document.querySelector('#manualSteer');
const status = document.querySelector('#status');
const speedEl = document.querySelector('#speed');
const lapEl = document.querySelector('#lap');
const lapTimeEl = document.querySelector('#lapTime');
const bestTimeEl = document.querySelector('#bestTime');
const messageEl = document.querySelector('#message');
const mapCanvas = document.querySelector('#map');
const mapCtx = mapCanvas.getContext('2d');
const tiltNeedle = document.querySelector('#tiltNeedle');
const tiltValue = document.querySelector('#tiltValue');
const installGate = document.querySelector('#installGate');
const scoreFeedbackRoot = document.querySelector('#scoreFeedback');

const TAU = Math.PI * 2;
const TRACK_WIDTH = 27;
const TRACK_SAMPLES = 720;
const MAX_STEER_ROLL = THREE.MathUtils.degToRad(14);
const FULL_DRIVE_TILT = THREE.MathUtils.degToRad(6.5);
const DRIVE_TILT_DEADZONE = THREE.MathUtils.degToRad(0.8);
const MAX_SPEED = 88;
const GHOST_KEY = 'turn-three-ghost-v4';
const COMPETITOR_KEY = 'turn-personal-rivals-v1';
const COMPETITOR_LIMIT = 4;
const COMPETITOR_MIGRATION_KEY = 'turn-rival-timestamp-migration-v1';
const TRACK_SECTION_COLORS = ['#ff8fbd', '#2f855a', '#f6ad55', '#5c7cfa'];
const savedVehicleSelection = loadVehicleSelection();
const initialVehicleSelection = isVehicleUnlocked(savedVehicleSelection.carId)
  ? savedVehicleSelection : normalizeVehicleSelection(null);
const initialVehicleDefinition = getCarDefinition(initialVehicleSelection.carId);

const state = {
  running: false,
  sensorMode: false,
  motionSeen: false,
  targetRoll: 0,
  roll: 0,
  neutralRoll: 0,
  horizonRollReference: 0,
  targetPitch: 0,
  pitch: 0,
  neutralPitch: 0,
  steering: 0,
  manualSteering: 0,
  touchGas: false,
  touchBrake: false,
  touchReverse: false,
  tiltDrive: 0,
  throttle: 0,
  brake: 0,
  reverse: 0,
  speed: 0,
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  heading: 0,
  driftAmount: 0,
  driftSlipAngle: 0,
  driftLockAmount: 0,
  collided: false,
  offRoad: false,
  courseSafetyOffRoad: false,
  lapCourseViolation: false,
  trackDistance: 0,
  progress: 0,
  lastProgress: 0,
  nearestTrackIndex: 0,
  lap: 1,
  lapStartedAt: 0,
  lapElapsed: 0,
  bestTime: Infinity,
  ghostFrames: [],
  recording: [],
  inputRecording: [],
  lapSetup: null,
  ghostVisible: false,
  competitorLaps: [],
  vehicleId: initialVehicleSelection.carId,
  vehicleColor: initialVehicleSelection.color,
  vehicleSecondaryColor: initialVehicleSelection.secondaryColor,
  vehicleStats: initialVehicleDefinition.stats,
  vehicleTuning: initialVehicleDefinition.tuning,
  vehicleEffectiveTuning: initialVehicleDefinition.tuning,
  vehiclePerkUnlocked: isVehiclePerkUnlocked(initialVehicleSelection.carId),
  vehicleInstalledPerkId: installedPerkFor(initialVehicleSelection.carId),
  vehiclePerkProgress: 0,
  vehicleInstalledPerkProgress: 0,
  vehiclePerkStage: 0,
  lastFrame: performance.now(),
  messageTimer: 0
};

globalThis.__turnVehicleTuning = state.vehicleTuning;
resetVehiclePerkRuntimeState(state);

installGameModeState(state);

const scoreFeedback = createScoreFeedback({
  root: scoreFeedbackRoot,
  onSound(type, channel, detail) {
    window.dispatchEvent(new CustomEvent('turn:score-feedback-sound', {
      detail: { type, channel, cue: detail?.sound || type }
    }));
  }
});
const driftAttack = createDriftAttackRuntime({
  state,
  scoreFeedback,
  eventTarget: window,
  isUnlocked: () => isFeatureUnlocked(DRIFT_ATTACK_FEATURE_ID)
});
globalThis.__turnDriftAttack = driftAttack;
const flowAttack = createFlowRuntime({
  state,
  scoreFeedback,
  eventTarget: window,
  isUnlocked: () => isFeatureUnlocked(FLOW_FEATURE_ID)
});
globalThis.__turnFlow = flowAttack;
// The control that earned FLOW pulses in every race (#1171, #1189), while FLOW's
// scorekeeper is shown.
startFlowPulses({ events: window, isVisible: () => flowAttack.isHudVisible() });

function publishUiState(reason) {
  window.dispatchEvent(new CustomEvent('turn:ui-state-change', {
    detail: { reason, mode: state.mode, running: state.running }
  }));
}

function setGameMode(mode) {
  const result = setGameModeState(state, mode);
  publishUiState('game-mode');
  return result;
}

globalThis.__turnGameModes = GAME_MODE;
globalThis.__turnGetGameMode = () => state.mode;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x38d9ff);
scene.fog = new THREE.Fog(0x74c0fc, 180, 700);

function getViewportSize() {
  // The game occupies the usable layout viewport, including desktop PWA windows.
  // Physical screen dimensions and a pinched visual viewport are not its size.
  const rect = document.querySelector('#game')?.getBoundingClientRect();
  const root = document.documentElement;
  return {
    width: Math.max(1, Math.round(rect?.width || root.clientWidth || window.innerWidth)),
    height: Math.max(1, Math.round(rect?.height || root.clientHeight || window.innerHeight))
  };
}

const initialViewport = getViewportSize();
const camera = new THREE.PerspectiveCamera(68, initialViewport.width / initialViewport.height, 0.1, 900);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(initialViewport.width, initialViewport.height);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.querySelector('#game').appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xffffff, 0x5b3a29, 2.7);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff1c1, 4.3);
sun.position.set(-90, 150, 70);
scene.add(sun);

const world = new THREE.Group();
scene.add(world);

const trackPoints = Array.from({ length: 18 }, (_, index) => {
  const angle = (index / 18) * TAU;
  const radiusX = 208 + Math.sin(angle * 2 + 0.35) * 20 + Math.sin(angle * 3 - 0.8) * 9;
  const radiusZ = 146 + Math.cos(angle * 2 - 0.4) * 14 + Math.sin(angle * 3 + 0.6) * 8;
  return new THREE.Vector3(Math.cos(angle) * radiusX, 0, Math.sin(angle) * radiusZ);
});

const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true, 'centripetal');
const samples = [];
let trackLength = 0;

for (let i = 0; i < TRACK_SAMPLES; i += 1) {
  const t = i / TRACK_SAMPLES;
  const point = trackCurve.getPointAt(t);
  const tangent = trackCurve.getTangentAt(t).normalize();
  const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  if (i > 0) trackLength += point.distanceTo(samples[i - 1].point);
  samples.push({ point, tangent, normal, distance: trackLength });
}
trackLength += samples[0].point.distanceTo(samples.at(-1).point);

const trackSpatialIndex = createTrackSpatialIndex(samples, { cellSize: 32 });
installPerformanceMonitor({
  getMode: () => state.mode,
  getTrackId: () => state.trackId,
  getTrackStats: () => trackSpatialIndex.getStats()
});


function meshGroup(geometry, material) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material));
  return group;
}

function makeRoad() {
  const roadPositions = [];
  const roadColors = [];
  const roadIndices = [];
  const asphaltDark = new THREE.Color(0x34383d);
  const asphaltLight = new THREE.Color(0x4a4f55);

  for (let i = 0; i <= TRACK_SAMPLES; i += 1) {
    const sample = samples[i % TRACK_SAMPLES];
    const left = sample.point.clone().addScaledVector(sample.normal, TRACK_WIDTH / 2);
    const right = sample.point.clone().addScaledVector(sample.normal, -TRACK_WIDTH / 2);
    left.y = 0.13;
    right.y = 0.13;
    roadPositions.push(left.x, left.y, left.z, right.x, right.y, right.z);

    const variation = THREE.MathUtils.clamp(
      0.42 + Math.sin(i * 0.19) * 0.12 + Math.sin(i * 0.73 + 1.4) * 0.07,
      0,
      1
    );
    const color = asphaltDark.clone().lerp(asphaltLight, variation);
    roadColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  for (let i = 0; i < TRACK_SAMPLES; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Reverse the old winding so the road faces upward toward the camera.
    roadIndices.push(a, c, b, b, c, d);
  }

  const roadGeometry = new THREE.BufferGeometry();
  roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeometry.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
  roadGeometry.setIndex(roadIndices);
  roadGeometry.computeVertexNormals();

  const road = new THREE.Mesh(
    roadGeometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.98,
      metalness: 0,
      side: THREE.DoubleSide
    })
  );
  world.add(road);

  const curbWidth = 1.75;
  const curbSegmentLength = 12;
  const curbColors = [new THREE.Color(0xe63946), new THREE.Color(0xfff8e8)];

  for (const side of [-1, 1]) {
    const positions = [];
    const colors = [];

    for (let i = 0; i < TRACK_SAMPLES; i += 1) {
      const current = samples[i];
      const next = samples[(i + 1) % TRACK_SAMPLES];
      const innerOffset = side * (TRACK_WIDTH / 2 - 0.05);
      const outerOffset = side * (TRACK_WIDTH / 2 + curbWidth);

      const a = current.point.clone().addScaledVector(current.normal, innerOffset).setY(0.165);
      const b = current.point.clone().addScaledVector(current.normal, outerOffset).setY(0.165);
      const c = next.point.clone().addScaledVector(next.normal, innerOffset).setY(0.165);
      const d = next.point.clone().addScaledVector(next.normal, outerOffset).setY(0.165);

      positions.push(
        a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
        b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z
      );

      const color = curbColors[Math.floor(i / curbSegmentLength) % 2];
      for (let vertex = 0; vertex < 6; vertex += 1) {
        colors.push(color.r, color.g, color.b);
      }
    }

    const curbGeometry = new THREE.BufferGeometry();
    curbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    curbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    curbGeometry.computeVertexNormals();

    const curb = new THREE.Mesh(
      curbGeometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        metalness: 0,
        side: THREE.DoubleSide
      })
    );
    world.add(curb);
  }

  const dashStep = 8;
  const dashCount = Math.ceil(TRACK_SAMPLES / dashStep);
  const dashGeometry = new THREE.BoxGeometry(0.34, 0.045, 5.2);
  const dashMaterial = new THREE.MeshStandardMaterial({
    color: 0xfaf8ee,
    roughness: 0.92,
    metalness: 0
  });
  const centreLine = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashCount);
  const marker = new THREE.Object3D();
  let dashIndex = 0;

  for (let i = 0; i < TRACK_SAMPLES; i += dashStep) {
    const sample = samples[i];
    marker.position.copy(sample.point);
    marker.position.y = 0.19;
    marker.rotation.set(0, Math.atan2(sample.tangent.x, sample.tangent.z), 0);
    marker.updateMatrix();
    centreLine.setMatrixAt(dashIndex, marker.matrix);
    dashIndex += 1;
  }

  centreLine.instanceMatrix.needsUpdate = true;
  world.add(centreLine);
}

function makeScenery() {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(520, 96),
    new THREE.MeshStandardMaterial({ color: 0x8ce99a, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  world.add(ground);

  installKenneyWorld({ world, samples, trackWidth: TRACK_WIDTH }).catch((error) => {
    console.warn('TURN: world assets failed to install.', error);
  });
}

function makeStartArch() {
  const start = samples[0];
  const yaw = Math.atan2(start.tangent.x, start.tangent.z);
  const arch = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(1.4, 9, 1.4);
  const beamGeo = new THREE.BoxGeometry(TRACK_WIDTH + 5, 2.2, 1.6);
  const pink = new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const post = meshGroup(postGeo, pink);
    post.position.set(side * (TRACK_WIDTH / 2 + 1.2), 4.5, 0);
    arch.add(post);
  }
  const beam = meshGroup(
    beamGeo,
    new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.7 }));
  beam.position.y = 9;
  arch.add(beam);
  arch.position.copy(start.point);
  arch.rotation.y = yaw;
  world.add(arch);
}

function makeBillboards() {
  const geometry = new THREE.BoxGeometry(8, 4.5, 0.45);
  const palette = [0xffd43b, 0xff4fa3, 0x38d9ff, 0x9775fa];
  for (let i = 0; i < 18; i += 1) {
    const sample = samples[(44 + i * 43) % TRACK_SAMPLES];
    const side = i % 2 ? 1 : -1;
    const sign = meshGroup(
      geometry,
      new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.75 }));
    sign.position.copy(sample.point).addScaledVector(sample.normal, side * (TRACK_WIDTH / 2 + 9));
    sign.position.y = 4.2;
    sign.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z) + (side > 0 ? 0 : Math.PI);
    world.add(sign);
  }
}

function makeCar(color = 0xffd43b, opacity = 1) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, transparent: opacity < 1, opacity });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38d9ff, roughness: 0.2, metalness: 0.15, transparent: opacity < 1, opacity: Math.min(opacity, 0.82) });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.95, transparent: opacity < 1, opacity });

  const body = meshGroup(new THREE.BoxGeometry(3.3, 1.05, 6.2), bodyMat);
  body.position.y = 1.15;
  car.add(body);

  const nose = meshGroup(new THREE.BoxGeometry(3.0, 0.65, 1.9), bodyMat);
  nose.position.set(0, 1.15, -3.55);
  nose.rotation.x = -0.1;
  car.add(nose);

  const cabin = meshGroup(new THREE.BoxGeometry(2.45, 1.25, 2.8), glassMat);
  cabin.position.set(0, 2.1, -0.15);
  cabin.scale.x = 0.92;
  car.add(cabin);

  const spoiler = meshGroup(new THREE.BoxGeometry(3.6, 0.22, 0.7), bodyMat);
  spoiler.position.set(0, 2.05, 2.85);
  car.add(spoiler);

  const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.58, 12);
  const wheelPositions = [
    { x: -1.78, z: -2.0, front: true },
    { x: 1.78, z: -2.0, front: true },
    { x: -1.78, z: 2.0, front: false },
    { x: 1.78, z: 2.0, front: false }
  ];
  const frontWheelPivots = [];
  const wheelSpinners = [];

  for (const wheelPosition of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wheelPosition.x, 0.82, wheelPosition.z);
    const spinPivot = new THREE.Group();
    const wheel = meshGroup(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    spinPivot.add(wheel);
    steerPivot.add(spinPivot);
    car.add(steerPivot);
    wheelSpinners.push(spinPivot);
    if (wheelPosition.front) frontWheelPivots.push(steerPivot);
  }

  car.userData.frontWheelPivots = frontWheelPivots;
  car.userData.wheelSpinners = wheelSpinners;
  return car;
}

makeRoad();
makeScenery();

const playerCar = makeCar(0xffd43b, 1);
world.add(playerCar);
const carShadows = createCarShadows({ scene, sun, samples, trackWidth: TRACK_WIDTH, capacity: COMPETITOR_LIMIT + 1 });

const ghostCar = makeCar(0x38d9ff, 1);
ghostCar.visible = false;
world.add(ghostCar);

const proceduralPlayerParts = [...playerCar.children];
const proceduralGhostParts = [...ghostCar.children];
playerCar.userData.turnProceduralParts = proceduralPlayerParts;
ghostCar.userData.turnProceduralParts = proceduralGhostParts;

async function installCarVisual(root, { carId, color, secondaryColor, ghost = false }) {
  const key = `${carId}|${color}|${secondaryColor}|${ghost ? 1 : 0}`;
  if (root.userData.turnVisualKey === key) {
    // Re-selecting the installed car also cancels a different pending selection.
    if (root.userData.turnVisualPendingKey && root.userData.turnVisualPendingKey !== key) {
      root.userData.turnVisualGeneration += 1;
      root.userData.turnVisualPendingKey = null;
    }
    return;
  }
  if (root.userData.turnVisualPendingKey === key) return;

  const generation = (root.userData.turnVisualGeneration || 0) + 1;
  root.userData.turnVisualGeneration = generation;
  root.userData.turnVisualPendingKey = key;

  try {
    const visual = await createCarVisual({
      carId,
      color,
      secondaryColor,
      ghost,
      targetLength: 5.5,
      outline: false
    });
    if (root.userData.turnVisualGeneration !== generation) {
      disposeCarVisual(visual);
      return;
    }

    for (const child of [...root.children]) {
      if (child.userData?.turnAssetVisual) disposeCarVisual(child);
    }
    for (const part of root.userData.turnProceduralParts || []) part.visible = false;

    carShadows.setCarSize(root, visual);
    visual.userData.turnAssetVisual = true;
    root.add(visual);
    root.userData.turnVisualKey = key;
  } catch (error) {
    if (root.userData.turnVisualGeneration === generation) throw error;
  } finally {
    if (root.userData.turnVisualGeneration === generation) root.userData.turnVisualPendingKey = null;
  }
}

async function applyVehicleSelection(selection, { persist = true } = {}) {
  // Tutorials and reward trials can borrow a car without changing the saved choice.
  if (persist && !isVehicleUnlocked(normalizeVehicleSelection(selection).carId)) {
    throw new Error('This car is locked. Choose an unlocked car in GARAGE.');
  }
  const saved = persist ? saveVehicleSelection(selection) : normalizeVehicleSelection(selection);
  const definition = getCarDefinition(saved.carId);
  state.vehicleId = saved.carId;
  state.vehicleColor = saved.color;
  state.vehicleSecondaryColor = saved.secondaryColor;
  state.vehicleStats = definition.stats;
  state.vehicleTuning = definition.tuning;
  state.vehiclePerkUnlocked = isVehiclePerkUnlocked(saved.carId);
  state.vehicleInstalledPerkId = installedPerkFor(saved.carId);
  resetVehiclePerkRuntimeState(state);
  globalThis.__turnVehicleTuning = definition.tuning;

  try {
    await installCarVisual(playerCar, {
      carId: state.vehicleId,
      color: state.vehicleColor,
      secondaryColor: state.vehicleSecondaryColor,
      ghost: false
    });
  } catch (error) {
    console.warn('TURN: selected car model failed to load, using procedural fallback.', error);
    for (const part of playerCar.userData.turnProceduralParts || []) part.visible = true;
  }

  // A first saved lap uses the player's exact car identity. Install that hidden
  // rival model during the pre-race handoff so the finish-line frame only reveals
  // an existing object instead of cloning/preparing it on demand.
  if (!state.competitorLaps.length) {
    try {
      await installCarVisual(ghostCar, {
        carId: state.vehicleId,
        color: state.vehicleColor,
        secondaryColor: state.vehicleSecondaryColor,
        ghost: true
      });
    } catch (error) {
      console.warn('TURN: first rival model failed to prepare, using procedural fallback.', error);
    }
  }
}

void installCarVisual(playerCar, {
  carId: state.vehicleId,
  color: state.vehicleColor,
  secondaryColor: state.vehicleSecondaryColor,
  ghost: false
}).catch((error) => console.warn('TURN: initial selected car failed to load.', error));

const COMPETITOR_MAP_COLORS = ['#38d9ff', '#ff4fa3', '#9775fa', '#ff922b'];
const competitorCars = [ghostCar];

function refreshCompetitorLabels() {
  // Ghost identity is owned by the standalone spectator HUD.
}

function createCompetitorCar() {
  const car = makeCar(0x38d9ff, 1);
  car.userData.turnProceduralParts = [...car.children];
  car.visible = false;
  world.add(car);
  return car;
}

function ensureCompetitorCars() {
  while (competitorCars.length < COMPETITOR_LIMIT) {
    competitorCars.push(createCompetitorCar());
  }
}

function syncCompetitorVisuals() {
  ensureCompetitorCars();
  for (let i = 0; i < competitorCars.length; i += 1) {
    const car = competitorCars[i];
    const lap = state.competitorLaps[i];
    if (!lap) continue;
    void syncCompetitorVisual(car, lap);
  }
}

async function syncCompetitorVisual(car, lap) {
  const carId = lap.carId || 'sedan';
  const color = lap.carColor || COMPETITOR_MAP_COLORS[competitorCars.indexOf(car)] || '#38d9ff';
  const secondaryColor = lap.carSecondaryColor || DEFAULT_VEHICLE_SECONDARY_COLOR;
  try {
    await installCarVisual(car, { carId, color, secondaryColor, ghost: true });
  } catch (error) {
    const key = `${carId}|${color}|${secondaryColor}|1`;
    if (car.userData.turnVisualFailedKey !== key) {
      car.userData.turnVisualFailedKey = key;
      console.warn('TURN: rival car model failed to load, using procedural fallback.', error);
    }
  }
}

const SKID_HISTORY_CAPACITY = 90;
const SKID_WHEEL_COUNT = 2;
const SKID_COMPONENT_COUNT = 3;
const SKID_SAMPLE_STRIDE = SKID_WHEEL_COUNT * SKID_COMPONENT_COUNT;
const SKID_MAX_DRAW_VERTICES = 120;
const skidGeometry = new THREE.BufferGeometry();
const skidPositions = new Float32Array(360 * 3);
skidGeometry.setAttribute('position', new THREE.BufferAttribute(skidPositions, 3));
const skidLine = new THREE.LineSegments(
  skidGeometry,
  new THREE.LineBasicMaterial({ color: 0x08090a, transparent: true, opacity: 0.52 })
);
skidLine.frustumCulled = false;
world.add(skidLine);
const skidHistory = new Float32Array(SKID_HISTORY_CAPACITY * SKID_SAMPLE_STRIDE);
let skidHistoryStart = 0;
let skidHistoryCount = 0;
const skidLateral = new THREE.Vector3();
const skidRearCenter = new THREE.Vector3();
const skidLeftWheel = new THREE.Vector3();
const skidRightWheel = new THREE.Vector3();

// DRIFT smoke, BOOST wakes and OVERCHARGE (#1209): render/drive-effects.js, two draw
// calls in all, compiled now so the first slide or burst does not stall a frame.
const driveEffects = createDriveEffects({ THREE, parent: world, lowGraphics: graphicsProfile.lowGraphics, surfaceY: surfaceYNear });
driveEffects.warm(renderer, camera, scene);

// One input object, refilled each frame.
const driveEffectsInput = { dt: 0, state, forward: null, right: null, boostActive: false, overcharge: 0, driftHeld: false, slip: 0 };
function updateDriveEffects(dt) {
  driveEffectsInput.dt = dt;
  driveEffectsInput.forward = getForward();
  driveEffectsInput.right = getRight();
  driveEffectsInput.boostActive = globalThis.__turnBoostActive === true;
  driveEffectsInput.overcharge = globalThis.__turnBoostBurningOvercharge === true ? 1 : 0;
  driveEffectsInput.driftHeld = globalThis.__turnDriftHeld === true && Math.abs(state.steering) > 0.08;
  driveEffectsInput.slip = state.driftSlipAngle;
  driveEffects.update(driveEffectsInput);
}

// The car's resting height on the road at a point near it: along the track between
// the two samples nearest the point, searched around the car's own. A few samples a
// call, no scene queries.
function surfaceYNear(x, z) {
  const count = samples.length;
  if (!count) return NaN;
  const center = Number.isFinite(state.nearestTrackIndex) ? state.nearestTrackIndex : 0;
  let nearest = -1;
  let nearestDistance = Infinity;
  for (let step = -8; step <= 4; step += 1) {
    const index = (center + step + count) % count;
    const point = samples[index].point;
    const distance = (point.x - x) ** 2 + (point.z - z) ** 2;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = index;
    }
  }
  const here = samples[nearest];
  const before = samples[(nearest - 1 + count) % count];
  const after = samples[(nearest + 1) % count];
  // Between this sample and the neighbour on the point's side of it.
  const towardAfter = (after.point.x - here.point.x) * (x - here.point.x) + (after.point.z - here.point.z) * (z - here.point.z);
  const other = towardAfter >= 0 ? after : before;
  const dx = other.point.x - here.point.x;
  const dz = other.point.z - here.point.z;
  const length = dx * dx + dz * dz;
  const t = length > 0 ? Math.min(1, Math.max(0, ((x - here.point.x) * dx + (z - here.point.z) * dz) / length)) : 0;
  return trackSurfaceY(here) + (trackSurfaceY(other) - trackSurfaceY(here)) * t;
}

// A new race, a restart, GARAGE, Home or a spectated replay: no smoke, wake or camera
// kick carries over.
window.addEventListener('turn:ui-state-change', (event) => {
  if (['race-paused', 'race-started', 'race-reset', 'lot-open', 'home-open', 'spectate-started'].includes(event.detail?.reason)) resetBrakingTechnique(state);
  if (['race-started', 'race-reset', 'lot-open', 'home-open', 'spectate-started'].includes(event.detail?.reason)) {
    driveEffects.clear(state);
  }
});

const forwardVector = new THREE.Vector3();
const rightVector = new THREE.Vector3();
const cameraPosition = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();

function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= TAU;
  while (angle < -Math.PI) angle += TAU;
  return angle;
}

function getForward(angle = state.heading) {
  return forwardVector.set(Math.sin(angle), 0, Math.cos(angle));
}

function getRight(angle = state.heading) {
  return rightVector.set(Math.cos(angle), 0, -Math.sin(angle));
}

function findNearestTrack(position) {
  return trackSpatialIndex.find(position);
}

function resetCar(showFeedback = true) {
  resetRaceToStage({
    state,
    samples,
    showFeedback,
    showMessage,
    setRacePosition: globalThis.__turnSetRacePosition
  });
  resetVehiclePerkRuntimeState(state);
  publishUiState('race-reset');
}

function getScreenOrientationAngle() {
  const degrees = Number.isFinite(screen.orientation?.angle)
    ? screen.orientation.angle
    : Number(window.orientation || 0);
  return THREE.MathUtils.degToRad(degrees);
}

function getScreenSpaceRoll(gravity) {
  const angle = getScreenOrientationAngle();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const screenX = gravity.x * cos + gravity.y * sin;
  const screenY = -gravity.x * sin + gravity.y * cos;
  let roll = normalizeAngle(Math.atan2(screenX, -screenY));

  if (roll > Math.PI / 2) roll -= Math.PI;
  if (roll < -Math.PI / 2) roll += Math.PI;

  return roll;
}

function motionPoseFromGravity(event) {
  return motionPoseFromGravityState(event);
}

let lastMotionOrientation = null;
function handleMotion(event) {
  const pose = motionPoseFromGravity(event);
  if (!pose) return;
  state.targetRoll = pose.roll;
  state.targetPitch = pose.pitch;
  const orientation = getScreenOrientationAngle();
  // The first sample after ROADBOOK sets the baseline. Start centring owns its cue.
  if (state.motionSeen && orientation !== lastMotionOrientation) {
    centreTiltSteering(state, { horizon: true });
    // Mid-lap a rotation pauses the race, and its resume recalibrates out loud.
    if (state.running && state.sensorMode && !state.lapActive) announceSteeringCentred({ showMessage });
  }
  state.motionSeen = true;
  lastMotionOrientation = orientation;
}

// The race session's own setup routes (the intro's motion/manual buttons, and changing
// car during a race) open GARAGE, as Home does, on the current track. Back returns to
// where the player came from.
async function showGarageSetup(options = {}) {
  const [{ prepareGarage, showGarage }, { TRACK_CATALOG }, { trackIconMarkup }] = await Promise.all([
    import('/turn/garage/garage.js'),
    import('/turn/tracks/catalog.js?source=20260729-r118-m8'),
    import('/turn/ui/track-icons.js')
  ]);
  await prepareGarage();
  if (options.trackName) return showGarage(options);
  const track = TRACK_CATALOG.find((entry) => entry.id === state.trackId) || TRACK_CATALOG[0];
  return showGarage({
    ...options,
    trackId: track.id,
    trackName: track.name,
    trackDifficulty: track.difficulty,
    trackIcon: trackIconMarkup(track.id),
    backLabel: options.entry === 'race' ? 'RACE' : 'BACK'
  });
}

const raceSession = createRaceSessionOrchestrator({
  state,
  elements: { intro, hud, controls, manualSteer, status },
  environment: globalThis,
  showRaceSetup: showGarageSetup,
  applyVehicleSelection,
  prepareRaceStartState,
  publishUiState,
  handleMotion,
  resize,
  showMessage,
  now: () => raceNow()
});
globalThis.__turnNextRaceSession = raceSession;

function calibrate() {
  if (state.sensorMode) {
    centreTiltSteering(state);
    state.tiltDrive = 0;
    announceSteeringCentred({ showMessage });
  } else {
    state.manualSteering = 0;
  }
}

function bindHold(button, key) {
  const down = (event) => {
    event.preventDefault();
    state[key] = true;
    button.classList.add('is-down');
    button.setPointerCapture?.(event.pointerId);
  };
  const up = (event) => {
    event?.preventDefault?.();
    state[key] = false;
    button.classList.remove('is-down');
  };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

// Gas is analog and handled by motion-adapter.js.
bindHold(brakeButton, 'touchBrake');

let pointerSteering = false;
function setManualSteering(event) {
  const rect = manualSteer.getBoundingClientRect();
  const x = THREE.MathUtils.clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  state.manualSteering = x * 2 - 1;
}

manualSteer.addEventListener('pointerdown', (event) => {
  pointerSteering = true;
  manualSteer.setPointerCapture?.(event.pointerId);
  setManualSteering(event);
});
manualSteer.addEventListener('pointermove', (event) => {
  if (pointerSteering) setManualSteering(event);
});
manualSteer.addEventListener('pointerup', () => {
  pointerSteering = false;
  state.manualSteering = 0;
});
manualSteer.addEventListener('pointercancel', () => {
  pointerSteering = false;
  state.manualSteering = 0;
});

const keyboardDrivingControls = createKeyboardDrivingController({
  state,
  resetCar,
  controls
});
globalThis.__turnKeyboardDrivingControls = keyboardDrivingControls;

motionButton.addEventListener('click', raceSession.requestMotion);
manualButton.addEventListener('click', raceSession.useManualMode);
calibrateButton.addEventListener('click', calibrate);
resetButton.addEventListener('click', () => resetCar());

// A pause lets go of every held control: after RESUME the player presses again.
window.addEventListener('turn:ui-state-change', (event) => {
  if (event.detail?.reason !== 'race-paused') return;
  pointerSteering = false;
  keyboardDrivingControls.clear();
  state.touchGas = false;
  state.touchBrake = false;
  state.touchReverse = false;
  state.manualSteering = 0;
});

document.addEventListener('selectstart', (event) => event.preventDefault());
document.addEventListener('contextmenu', (event) => {
  if (event.target.closest('button')) event.preventDefault();
});

function updateMotionInput(dt) {
  updateMotionInputState({
    state,
    dt,
    maxSteerRoll: MAX_STEER_ROLL
  });
}

function beginTimedLap(now) {
  beginTimedLapState({ state, samples, now, showMessage });
  driftAttack.beginLap(now);
  flowAttack.beginLap(now);
  publishUiState('lap-started');
}

function updatePhysics(dt, now) {
  const previousVehiclePerkStage = state.vehiclePerkStage;
  const previousVehiclePerkProgress = state.vehiclePerkProgress;
  const previousInstalledPerkProgress = state.vehicleInstalledPerkProgress;
  const nearestAfter = updateVehiclePhysicsState({
    state,
    dt,
    updateMotionInput,
    findNearestTrack,
    getForward,
    getRight,
    trackWidth: TRACK_WIDTH,
    trackSampleCount: TRACK_SAMPLES,
    maxSpeed: MAX_SPEED * state.vehicleTuning.topSpeedMultiplier,
    analogGas: globalThis.__turnAnalogGas || 0,
    boostActive: Boolean(globalThis.__turnBoostActive),
    boostOvercharge: globalThis.__turnBoostBurningOvercharge === true
      ? Math.max(0.000001, globalThis.__turnBoostOvercharge || 0)
      : globalThis.__turnBoostOvercharge || 0,
    driftHeld: Boolean(globalThis.__turnDriftHeld),
    driftLock: globalThis.__turnDriftLockAmount || 0,
    vehicleTuning: state.vehicleTuning
  });
  // The car's own perk and its installed perk each fill their own slot (perk-runtime.js).
  const originalPerkFeedback = resolveVehiclePerkStatusFeedback({
    perkId: state.vehiclePerkRuntimeOriginalId,
    previousProgress: previousVehiclePerkProgress,
    nextProgress: state.vehiclePerkProgress
  });
  const installedPerkFeedback = !originalPerkFeedback && resolveVehiclePerkStatusFeedback({
    perkId: state.vehiclePerkRuntimeInstalledId,
    previousProgress: previousInstalledPerkProgress,
    nextProgress: state.vehicleInstalledPerkProgress
  });
  if (originalPerkFeedback) showCompactRacePill(originalPerkFeedback, { perkId: state.vehiclePerkRuntimeOriginalId });
  else if (installedPerkFeedback) showCompactRacePill(installedPerkFeedback, { perkId: state.vehiclePerkRuntimeInstalledId });

  const graduatedFeedback = resolveGraduatedStageFeedback(
    previousVehiclePerkStage,
    state.vehiclePerkStage
  );
  if (graduatedFeedback) showMessage(graduatedFeedback, 1800);

  driftAttack.advance(dt, now);

  updateLapProgressState({
    state,
    nearestAfter,
    samples,
    trackWidth: TRACK_WIDTH,
    now,
    beginTimedLap,
    completeLap,
    recordGhostFrame
  });
}

function recordGhostFrame() {
  recordReplayFrame(state);
  recordReplayInputs(state, replayControls(), lapSetupNow);
}

// The controls as a replay keeps them (#1217): the drive pad publishes its own; keys are
// read here.
function replayControls() {
  return (globalThis.__turnDriveControlMask | 0)
    | (state.touchGas ? REPLAY_CONTROL.GAS : 0)
    | (state.touchBrake ? REPLAY_CONTROL.BRAKE : 0)
    | (state.touchReverse ? REPLAY_CONTROL.REVERSE : 0);
}

// How the lap is set up as it begins: steering here, the drive pad's side and the car's
// SHIFT profile from the drive pad, and the perks running (#1219).
function lapSetupNow() {
  return replaySetup({
    ...globalThis.__turnDriveSetup?.(),
    steering: state.sensorMode ? 'tilt' : 'screen',
    perks: { original: state.vehiclePerkRuntimeOriginalId, installed: state.vehiclePerkRuntimeInstalledId }
  });
}

function completeLap(now) {
  const result = completeLapState({
    state,
    samples,
    now,
    competitorLimit: RIVAL_LIMIT,
    saveGhost,
    showMessage,
    finalizeScores({ finishedTime, validLap, rankedLap }) {
      const drift = driftAttack.completeLap({
        now,
        time: finishedTime,
        valid: validLap,
        ranked: rankedLap,
        trackId: state.trackId,
        carId: state.vehicleId
      });
      return {
        drift,
        flow: flowAttack.completeLap({
          now,
          time: finishedTime,
          valid: validLap,
          ranked: rankedLap,
          trackId: state.trackId,
          carId: state.vehicleId
        })
      };
    },
    onScoreError(error) {
      console.error('TURN: scoring could not finalize this lap.', error);
      globalThis.__turnLastScoreError = error;
    },
    onError(error) {
      console.error('TURN: completed lap could not be added to rivals, continuing race.', error);
      globalThis.__turnLastLapError = error;
    }
  });
  syncCompetitorVisuals();
  publishUiState('lap-completed');
  if (result.previewEnded) void turnRuntime.openHome();
}

function saveGhost() {
  scheduleRivalsStateSave(state);
}

function loadGhost() {
  loadRivalsState({ state, samples, findNearestTrack });
  syncCompetitorVisuals();
  publishUiState('rivals-loaded');
}

globalThis.__turnHasGhosts = () => state.competitorLaps.length > 0;

function resetRivals() {
  state.competitorLaps = [];
  state.bestTime = Infinity;
  state.ghostFrames = [];
  state.ghostVisible = false;
  try {
    localStorage.removeItem(COMPETITOR_KEY);
    localStorage.removeItem(GHOST_KEY);
  } catch (_) {}
  for (const car of competitorCars) car.visible = false;
  refreshCompetitorLabels();
  updateHud();
  showMessage('RIVALS RESET', 1800);
  window.dispatchEvent(new CustomEvent('turn:rivals-reset'));
  publishUiState('rivals-reset');
}

globalThis.__turnResetRivals = resetRivals;
globalThis.__turnNukeGhosts = resetRivals;

function lapFrameAt(lap, time) {
  return replayFrameAt(lap, time);
}

function ghostFrameAt(time) {
  const bestLap = state.competitorLaps[0];
  return bestLap ? lapFrameAt(bestLap, time) : null;
}

function animateWheels(
  car,
  steering,
  speed,
  dt,
  steerAngle = steering * FRONT_WHEEL_STEER_ANGLE
) {
  animateWheelRig(car, { steerAngle, speed, dt });
}

function placePlayerCar(dt) {
  const surfaceSample = samples[state.nearestTrackIndex] || findNearestTrack(state.position).sample;
  const frontWheelSteeringAngle = resolveFrontWheelSteeringAngle({
    steering: state.steering,
    heading: state.heading,
    velocityX: state.velocity.x,
    velocityZ: state.velocity.z,
    driftHeld: Boolean(globalThis.__turnDriftHeld),
    driftLockAmount: state.driftLockAmount
  });
  playerCar.position.copy(state.position);
  playerCar.rotation.x = trackPitch(surfaceSample);
  playerCar.rotation.y = state.heading + Math.PI;
  playerCar.rotation.z = -state.steering * 0.035 - state.velocity.dot(getRight()) * 0.0025;
  animateWheels(playerCar, state.steering, state.speed, dt, frontWheelSteeringAngle);
  carShadows.addCar(playerCar, surfaceSample);
}

function placeCompetitorCars(dt) {
  for (let i = 0; i < competitorCars.length; i += 1) {
    const car = competitorCars[i];
    const lap = state.competitorLaps[i];
    if (!lap || !state.lapActive) {
      car.visible = false;
      continue;
    }

    const frame = lapFrameAt(lap, tutorialRivalPlaybackTime(lap, state.lapElapsed, state));
    if (!frame) {
      car.visible = false;
      continue;
    }

    const surfaceSample = trackSampleAtProgress(samples, frame.p) || findNearestTrack(frame).sample;
    car.visible = true;
    car.position.set(frame.x, trackSurfaceY(surfaceSample), frame.z);
    car.rotation.x = trackPitch(surfaceSample);
    car.rotation.y = frame.h + Math.PI;
    car.rotation.z = -frame.s * 0.03;
    carShadows.addCar(car, surfaceSample);
    if (car === ghostCar) animateWheels(car, frame.s, 45, dt);
  }
}

function updateScene(dt) {
  if (globalThis.__turnRuntime?.runSceneOverride?.(dt)) return;

  placePlayerCar(dt);
  placeCompetitorCars(dt);
  updateDriveEffects(dt);
  updateRaceCameraState({
    state,
    camera,
    cameraPosition,
    cameraTarget,
    getForward,
    getRight,
    samples,
    maxSpeed: MAX_SPEED,
    dt
  });
  updateSkids();
}

function pushSkidSample(leftWheel, rightWheel) {
  skidHistoryStart = (skidHistoryStart - 1 + SKID_HISTORY_CAPACITY) % SKID_HISTORY_CAPACITY;
  writeSkidPoint(skidHistoryStart, 0, leftWheel);
  writeSkidPoint(skidHistoryStart, 1, rightWheel);
  skidHistoryCount = Math.min(SKID_HISTORY_CAPACITY, skidHistoryCount + 1);
}

function repeatLatestSkidSample() {
  if (!skidHistoryCount) return;
  const previousStart = skidHistoryStart;
  skidHistoryStart = (skidHistoryStart - 1 + SKID_HISTORY_CAPACITY) % SKID_HISTORY_CAPACITY;
  const previousOffset = previousStart * SKID_SAMPLE_STRIDE;
  const nextOffset = skidHistoryStart * SKID_SAMPLE_STRIDE;
  for (let component = 0; component < SKID_SAMPLE_STRIDE; component += 1) {
    skidHistory[nextOffset + component] = skidHistory[previousOffset + component];
  }
  skidHistoryCount = Math.min(SKID_HISTORY_CAPACITY, skidHistoryCount + 1);
}

function writeSkidPoint(sampleIndex, wheel, point) {
  const offset = (sampleIndex * SKID_WHEEL_COUNT + wheel) * SKID_COMPONENT_COUNT;
  skidHistory[offset] = point.x;
  skidHistory[offset + 1] = point.y;
  skidHistory[offset + 2] = point.z;
}

function copySkidVertex(sampleOffset, wheel, vertexIndex) {
  const sampleIndex = (skidHistoryStart + sampleOffset) % SKID_HISTORY_CAPACITY;
  const sourceOffset = (sampleIndex * SKID_WHEEL_COUNT + wheel) * SKID_COMPONENT_COUNT;
  const targetOffset = vertexIndex * SKID_COMPONENT_COUNT;
  skidPositions[targetOffset] = skidHistory[sourceOffset];
  skidPositions[targetOffset + 1] = skidHistory[sourceOffset + 1];
  skidPositions[targetOffset + 2] = skidHistory[sourceOffset + 2];
}

function updateSkids() {
  if (state.driftAmount > 0.34 && state.speed > 21) {
    skidLateral.copy(getRight());
    skidRearCenter.copy(state.position).addScaledVector(getForward(), -2.0);
    skidLeftWheel.copy(skidRearCenter).addScaledVector(skidLateral, -1.25);
    skidRightWheel.copy(skidRearCenter).addScaledVector(skidLateral, 1.25);
    skidLeftWheel.y = state.position.y + 0.05;
    skidRightWheel.y = state.position.y + 0.05;
    pushSkidSample(skidLeftWheel, skidRightWheel);
  } else {
    repeatLatestSkidSample();
  }

  let cursor = 0;
  for (let sample = 0; sample < skidHistoryCount - 1 && cursor < SKID_MAX_DRAW_VERTICES; sample += 1) {
    for (let wheel = 0; wheel < SKID_WHEEL_COUNT; wheel += 1) {
      copySkidVertex(sample, wheel, cursor);
      cursor += 1;
      copySkidVertex(sample + 1, wheel, cursor);
      cursor += 1;
    }
  }
  skidGeometry.attributes.position.needsUpdate = true;
  skidGeometry.setDrawRange(0, cursor);
}


function updateHud(now = raceNow()) {
  const recordPhase = globalThis.__turnPerfRecordPhase;
  const startedAt = recordPhase ? performance.now() : 0;
  updateHudState({
    state,
    speedEl,
    lapEl,
    lapTimeEl,
    bestTimeEl,
    tiltNeedle,
    tiltValue,
    mapCanvas,
    mapCtx,
    samples,
    trackSampleCount: TRACK_SAMPLES,
    replayFrameAt: lapFrameAt,
    findNearestTrack,
    setRacePosition: globalThis.__turnSetRacePosition
  });
  // Score feedback records its own share of the same HUD phase.
  if (recordPhase) recordPhase('hud', performance.now() - startedAt);
  scoreFeedback.commit(now);
}

function showMessage(text, duration = 1600) {
  messageEl.textContent = text;
  messageEl.classList.add('show');
  clearTimeout(state.messageTimer);
  state.messageTimer = window.setTimeout(() => messageEl.classList.remove('show'), duration);
}

let resizeFrame = 0;
let appliedViewport = '';
// Paused, the loop draws nothing. A viewport change (a rotation) clears the canvas and
// the viewport modules keep resizing it for a couple of seconds, so for a while after
// one the paused frame is drawn again.
const PAUSED_REDRAW_MS = 3000;
let pausedRedrawUntil = 0;
function resize() {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    const { width, height } = getViewportSize();
    const pixelRatio = Math.min(devicePixelRatio, 2);
    // Sizing the canvas clears it, and this runs after the frame was drawn. A browser
    // can send a stream of these events without a size change (the Claude in-app
    // browser re-tinting its bars, #1317): each cleared the picture, a flicker. Only a
    // real change resizes, and it is drawn again at once.
    const viewport = `${width}x${height}@${pixelRatio}`;
    if (viewport === appliedViewport) return;
    appliedViewport = viewport;
    document.documentElement.style.setProperty('--app-width', `${width}px`);
    document.documentElement.style.setProperty('--app-height', `${height}px`);
    camera.aspect = width / height;
    camera.zoom = height > width ? .8 : 1;
    if (height > width) camera.setViewOffset(width, height, 0, height * .16, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.render(scene, camera);
  });
  pausedRedrawUntil = performance.now() + PAUSED_REDRAW_MS;
}

window.addEventListener('resize', resize, { passive: true });
window.addEventListener('orientationchange', () => window.setTimeout(resize, 180), { passive: true });
window.addEventListener('pageshow', resize, { passive: true });
window.visualViewport?.addEventListener('resize', resize, { passive: true });
window.visualViewport?.addEventListener('scroll', resize, { passive: true });
document.addEventListener('fullscreenchange', resize, { passive: true });
document.addEventListener('webkitfullscreenchange', resize, { passive: true });

resetCar(false);
cameraPosition.copy(state.position).add(new THREE.Vector3(0, 9, 20));
cameraTarget.copy(state.position);
resize();
loadGhost();
updateHud();

let turnSceneOverride = null;
const turnRuntime = {
  state,
  samples,
  scene,
  world,
  renderer,
  sun,
  hemi,
  trackWidth: TRACK_WIDTH,
  maxSpeed: MAX_SPEED,
  trackSampleCount: TRACK_SAMPLES,
  trackSpatialIndex,
  findNearestTrack,
  getForward,
  getRight,
  camera,
  cameraPosition,
  cameraTarget,
  playerCar,
  ghostCar,
  competitorCars,
  ensureCompetitorCars,
  syncCompetitorVisuals,
  carShadows,
  animateWheels,
  lapFrameAt,
  GAME_MODE,
  setGameMode,
  openGarage: raceSession.openGarageFromRace,
  setRacePosition(position, total) {
    globalThis.__turnSetRacePosition?.(position, total);
  },
  setSceneOverride(override) {
    turnSceneOverride = typeof override === 'function' ? override : null;
  },
  runSceneOverride(dt) {
    return turnSceneOverride ? turnSceneOverride(dt) === true : false;
  },
  scoreFeedback,
  driftAttack,
  flowAttack
};
globalThis.__turnRuntime = turnRuntime;
function syncSelectedVehiclePerkEntitlement() {
  const unlocked = isVehiclePerkUnlocked(state.vehicleId);
  const installed = installedPerkFor(state.vehicleId);
  if (unlocked === state.vehiclePerkUnlocked && installed === state.vehicleInstalledPerkId) return;
  state.vehiclePerkUnlocked = unlocked;
  state.vehicleInstalledPerkId = installed;
  resetVehiclePerkRuntimeState(state);
}

window.addEventListener('turn:trophy-road-updated', syncSelectedVehiclePerkEntitlement);
window.addEventListener('turn:achievements-ready', syncSelectedVehiclePerkEntitlement);
// Installing, replacing or removing a perk in GARAGE (PERKULATOR, #1219).
window.addEventListener(PERKULATOR_CHANGE_EVENT, syncSelectedVehiclePerkEntitlement);
// Leaving TURN (another app, the lock screen, another window) pauses an active lap
// (race-pause.js), which then resumes exactly where it stood. Outside a lap there is
// nothing to pause, and the perk resets as before.
function pauseOrResetPerk() {
  if (globalThis.__turnRacePause?.pause('background') !== true) resetVehiclePerkRuntimeState(state);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseOrResetPerk();
});
window.addEventListener('pagehide', (event) => {
  pauseOrResetPerk();
  if (!event.persisted) carShadows.dispose();
});
window.addEventListener('blur', pauseOrResetPerk);
window.dispatchEvent(new CustomEvent('turn:runtime-ready', { detail: turnRuntime }));
publishUiState('runtime-ready');

const MAX_PHYSICS_STEP = 1 / 60;
const MAX_FRAME_CATCHUP = 0.12;
const HUD_UPDATE_INTERVAL_MS = 1000 / 30;
let nextHudUpdateAt = 0;

function mainSceneOcclusion() {
  if (document.body.classList.contains('turn-garage-open')) return 'lot';
  if (installGate && !installGate.hidden) return 'install gate';
  return null;
}

// The loop runs on the race clock. While a pause (race-pause.js) holds it, nothing
// steps and no race time passes; the screen keeps the paused frame (redrawn only after
// a viewport change).
renderer.setAnimationLoop((frameTime) => {
  if (raceClockFrozen()) {
    if (frameTime < pausedRedrawUntil) renderer.render(scene, camera);
    return;
  }
  const now = raceNow(frameTime);
  globalThis.__turnUpdateGameplayControls?.(now);

  const occlusion = mainSceneOcclusion();
  if (occlusion) {
    state.lastFrame = now;
    if (occlusion !== 'lot') {
      recordPerformanceFrame(`${occlusion} · paused`, [], now, { rendered: false });
    }
    return;
  }

  const frameDt = Math.min(MAX_FRAME_CATCHUP, Math.max(0.001, (now - state.lastFrame) / 1000));
  const frameStart = now - frameDt * 1000;
  state.lastFrame = now;

  carShadows.beginFrame(state.trackId);
  if (state.running) {
    const physicsSteps = Math.max(1, Math.ceil(frameDt / MAX_PHYSICS_STEP));
    const physicsDt = frameDt / physicsSteps;

    for (let step = 1; step <= physicsSteps; step += 1) {
      updatePhysics(physicsDt, frameStart + physicsDt * step * 1000);
    }

    updateScene(frameDt);
    if (now >= nextHudUpdateAt) {
      updateHud(now);
      nextHudUpdateAt = now + HUD_UPDATE_INTERVAL_MS;
    }
  } else {
    const preview = samples[Math.floor((now * 0.012) % TRACK_SAMPLES)];
    playerCar.position.copy(preview.point);
    playerCar.position.y = trackSurfaceY(preview);
    playerCar.rotation.x = trackPitch(preview);
    playerCar.rotation.y = Math.atan2(preview.tangent.x, preview.tangent.z) + Math.PI;
    animateWheels(playerCar, Math.sin(now * 0.001) * 0.3, 28, frameDt);
    carShadows.addCar(playerCar, preview);
    camera.position.set(0, 110, 215);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
  }

  carShadows.endFrame();
  renderer.render(scene, camera);
  recordPerformanceFrame(state.running ? state.mode : 'preview', renderer, now);
});
