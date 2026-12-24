import * as THREE from 'three';
import { BEACHFRONT_CONTROL_POINTS } from './beachfront-layout.js';
import { CLIFFSIDE_CONTROL_POINTS } from './cliffside-layout.js';
import { DEAD_CANYON_CONTROL_POINTS } from './dead-canyon-layout.js';
import { HARBOR_CONTROL_POINTS } from './harbor-layout.js';
import { MIDNIGHT_CITY_CONTROL_POINTS } from './midnight-city-layout.js';
import { MOUNTAIN_CONTROL_POINTS } from './mountain-layout.js';
import { LOWLANDS_CONTROL_POINTS } from './lowlands-layout.js';
import { SAVANNA_CONTROL_POINTS } from './savanna-layout.js';
import { CALDERA_CONTROL_POINTS } from './caldera-layout.js';
import { POLARIS_CONTROL_POINTS } from './polaris-layout.js';
import {
  DEFAULT_TRACK_ID,
  TRACK_DEFINITIONS,
  TRACK_PLACEHOLDERS,
  TRACK_SAMPLE_COUNT,
  TRACK_SELECTION_KEY,
  getTrackDefinitionData,
  inTrackPresentationOrder,
  normalizeTrackId as normalizeConfiguredTrackId
} from './definitions.js';

export {
  DEFAULT_TRACK_ID,
  TRACK_PLACEHOLDERS,
  TRACK_PRESENTATION_ORDER,
  TRACK_SAMPLE_COUNT,
  TRACK_SELECTION_KEY,
  trackNumber
} from './definitions.js';

const CONTROL_POINT_FACTORIES = Object.freeze({
  countryside() {
    return Array.from({ length: 18 }, (_, index) => {
      const angle = (index / 18) * Math.PI * 2;
      const radiusX = 208 + Math.sin(angle * 2 + 0.35) * 20 + Math.sin(angle * 3 - 0.8) * 9;
      const radiusZ = 146 + Math.cos(angle * 2 - 0.4) * 14 + Math.sin(angle * 3 + 0.6) * 8;
      return new THREE.Vector3(Math.cos(angle) * radiusX, 0, Math.sin(angle) * radiusZ);
    });
  },
  airport() {
    return [
      [-205, -126],
      [-120, -138],
      [-20, -142],
      [90, -140],
      [175, -128],
      [214, -100],
      [232, -58],
      [232, -12],
      [218, 34],
      [192, 70],
      [154, 98],
      [110, 118],
      [75, 120],
      [55, 108],
      [42, 88],
      [32, 65],
      [25, 43],
      [0, 22],
      [-25, 43],
      [-32, 65],
      [-42, 88],
      [-55, 108],
      [-85, 121],
      [-128, 126],
      [-168, 112],
      [-204, 84],
      [-228, 45],
      [-236, 2],
      [-229, -45],
      [-215, -88]
    ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  },
  cliffside() {
    return CLIFFSIDE_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  },
  beachfront() {
    return BEACHFRONT_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  },
  harbor() {
    return HARBOR_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  },
  'dead-canyon'() {
    return DEAD_CANYON_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  },
  'midnight-city'() {
    return MIDNIGHT_CITY_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  },
  lowlands() {
    return LOWLANDS_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  },
  savanna() {
    return SAVANNA_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  },
  caldera() {
    return CALDERA_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  },
  polaris() {
    return POLARIS_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  },
  mountain() {
    return MOUNTAIN_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  }
});

export const TRACK_CATALOG = Object.freeze(TRACK_DEFINITIONS.map((definition) => {
  const createControlPoints = CONTROL_POINT_FACTORIES[definition.id];
  if (typeof createControlPoints !== 'function') {
    throw new Error(`TURN: track ${definition.id} has no geometry factory.`);
  }
  return Object.freeze({ ...definition, createControlPoints });
}));

// The catalog in the order players see it (#1271).
export const TRACK_PRESENTATION_CATALOG = Object.freeze(inTrackPresentationOrder(TRACK_CATALOG));

export const TRACK_SELECTION_CATALOG = Object.freeze([
  ...TRACK_CATALOG,
  ...TRACK_PLACEHOLDERS
]);

export function getTrackDefinition(trackId = DEFAULT_TRACK_ID) {
  const normalized = getTrackDefinitionData(trackId).id;
  return TRACK_CATALOG.find((track) => track.id === normalized) || TRACK_CATALOG[0];
}

export function normalizeTrackId(trackId) {
  return normalizeConfiguredTrackId(trackId);
}

export function loadTrackSelection() {
  try {
    return normalizeTrackId(localStorage.getItem(TRACK_SELECTION_KEY));
  } catch (_) {
    return DEFAULT_TRACK_ID;
  }
}

export function saveTrackSelection(trackId) {
  const normalized = normalizeTrackId(trackId);
  try {
    localStorage.setItem(TRACK_SELECTION_KEY, normalized);
  } catch (_) {}
  return normalized;
}

const trackLengths = new Map();

/** A lap's length in metres, measured as the race samples the track. */
export function getTrackLengthMetres(trackId) {
  const definition = getTrackDefinition(trackId);
  if (!trackLengths.has(definition.id)) {
    trackLengths.set(definition.id, createTrackRuntime(definition.id, definition.sampleCount || TRACK_SAMPLE_COUNT).trackLength);
  }
  return trackLengths.get(definition.id);
}

export function createTrackRuntime(trackId, sampleCount = TRACK_SAMPLE_COUNT) {
  const definition = getTrackDefinition(trackId);
  const controlPoints = definition.createControlPoints();
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal');
  const samples = [];
  let trackLength = 0;

  for (let index = 0; index < sampleCount; index += 1) {
    const t = index / sampleCount;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    if (index > 0) trackLength += point.distanceTo(samples[index - 1].point);
    samples.push({ point, tangent, normal, distance: trackLength });
  }

  trackLength += samples[0].point.distanceTo(samples.at(-1).point);

  return {
    id: definition.id,
    definition,
    controlPoints,
    curve,
    samples,
    trackLength,
    sampleCount
  };
}

export function getTrackPreviewPoints(trackId, count = 96) {
  const runtime = createTrackRuntime(trackId, count);
  return runtime.samples.map((sample) => ({ x: sample.point.x, z: sample.point.z }));
}
