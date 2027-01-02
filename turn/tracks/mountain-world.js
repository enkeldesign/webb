import { mountainLifts } from './night-scenery.js';
import { installMountainWorld as installBaseMountainWorld } from './mountain-world-base.js';
import { installMountainLongExtension, installMountainVillageExtension } from './mountain-long-extension.js';

const BASE_WORLD_SAMPLE_COUNT = 1080;

function baseWorldSamples(samples) {
  if (samples.length === BASE_WORLD_SAMPLE_COUNT) return samples;
  return Array.from({ length: BASE_WORLD_SAMPLE_COUNT }, (_, index) => (
    samples[Math.floor(index * samples.length / BASE_WORLD_SAMPLE_COUNT) % samples.length]
  ));
}

export function installMountainWorld(options = {}) {
  const fullSamples = options.samples;
  const worldSamples = baseWorldSamples(fullSamples);
  const world = installBaseMountainWorld({ ...options, samples: worldSamples });
  // Terrain, peaks and forest are already in place. Start the bridge and
  // tunnel without waiting for the optional suburban texture or house models.
  const baseReady = world.ready;
  world.raceReady = installMountainLongExtension(world, fullSamples, options.trackWidth)
    .then(() => {
      mountainLifts(world, fullSamples);
      world.userData.turnMountainSampling = Object.freeze({
        runtimeSamples: fullSamples.length,
        baseWorldSamples: worldSamples.length
      });
      return world;
    });
  world.ready = Promise.all([world.raceReady, baseReady]).then(() => {
    installMountainVillageExtension(world, fullSamples, options.trackWidth);
    return world;
  });
  // Activation handles an essential failure. Keep the optional completion
  // promise observable even when no caller is waiting on the village.
  world.ready.catch((error) => console.warn('TURN: Mountain scenery did not finish.', error));
  return world;
}
