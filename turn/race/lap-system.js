import { normalizeStoredVehiclePaint } from '../vehicle/catalog.js';
import { graduateSessionPolicy, sessionPolicy } from './session-policy.js';
import { beginReplayInputs, lapReplayInputs, lapReplaySetup } from './replay-inputs.js';

export const LAP_CHECKPOINTS = Object.freeze([
  0.08,
  0.16,
  0.24,
  0.32,
  0.40,
  0.48,
  0.56,
  0.64,
  0.72,
  0.80,
  0.88,
  0.94
]);

// Checkpoints are intentionally broader than the rendered road. TURN rewards
// adventurous racing lines, so grass and verge excursions should still count as
// a legitimate circuit. The ordered twelve-gate chain remains the anti-shortcut
// mechanism. Start/finish stays narrower to avoid accidental lap crossings.
const CHECKPOINT_GATE_HALF_WIDTH_FACTOR = 1.05;
const START_GATE_HALF_WIDTH_FACTOR = 0.82;
const GATE_EPSILON = 1e-6;

// The lap starts when the car crosses the line, when the player chooses: no GO!.
export function beginTimedLapState({ state, samples, now }) {
  if (state.rewardPreview?.completedLaps >= state.rewardPreview?.maxCompletedLaps) return;
  const start = samples[0];

  state.lapActive = true;
  state.lapCheckpointIndex = 0;
  state.lapInvalid = false;
  state.courseSafetyOffRoad = false;
  state.lapCourseViolation = false;
  state.lapStartedAt = now;
  state.lapElapsed = 0;
  state.lapPreviousPosition = snapshotPosition(state.position);
  state.recording = [{
    t: 0,
    x: start.point.x,
    z: start.point.z,
    h: Math.atan2(start.tangent.x, start.tangent.z),
    s: state.steering,
    d: state.driftAmount,
    p: 0
  }];
  beginReplayInputs(state);
}

export function updateLapProgressState({
  state,
  nearestAfter,
  samples,
  trackWidth,
  checkpoints = LAP_CHECKPOINTS,
  checkpointGateHalfWidthFactor = CHECKPOINT_GATE_HALF_WIDTH_FACTOR,
  checkpointGateCenterPoint = null,
  checkpointGateOuterHalfWidthFactor = checkpointGateHalfWidthFactor,
  now,
  beginTimedLap,
  completeLap,
  recordGhostFrame
}) {
  if (state.rewardPreview?.completedLaps >= state.rewardPreview?.maxCompletedLaps) return;
  const currentPosition = snapshotPosition(state.position);
  const previousPosition = state.lapPreviousPosition || currentPosition;
  const checkpointGateHalfWidth = trackWidth * checkpointGateHalfWidthFactor;
  const checkpointGateOuterHalfWidth = trackWidth * checkpointGateOuterHalfWidthFactor;
  const checkpointGatePolicy = checkpointGateCenterPoint
    ? { centerPoint: checkpointGateCenterPoint, outwardHalfWidth: checkpointGateOuterHalfWidth }
    : null;
  const startGateHalfWidth = trackWidth * START_GATE_HALF_WIDTH_FACTOR;
  const nextCheckpoint = checkpoints[state.lapCheckpointIndex];

  if (state.lapActive && !state.lapInvalid && nextCheckpoint != null) {
    const checkpointSample = checkpointSampleAt(samples, nextCheckpoint);
    const movingForwardThroughGate = state.velocity.dot(checkpointSample.tangent) > 2;
    const crossedCheckpointGate = crossedForwardGate(
      previousPosition,
      currentPosition,
      checkpointSample,
      checkpointGateHalfWidth,
      checkpointGatePolicy
    );

    const insideCheckpointGate = !state.lapPreviousPosition
      && distanceSquared(currentPosition, checkpointSample.point)
        <= checkpointGateHalfWidth * checkpointGateHalfWidth;

    if (movingForwardThroughGate && (crossedCheckpointGate || insideCheckpointGate)) {
      state.lapCheckpointIndex += 1;
    } else if (crossedLaterCheckpointGate({
      state,
      previousPosition,
      currentPosition,
      samples,
      checkpoints,
      checkpointGateHalfWidth,
      checkpointGatePolicy
    })) {
      // Crossing a later ordered gate proves that the required route was skipped.
      // Keep timing internally for rival playback, but the HUD can stop presenting
      // the attempt as a meaningful lap time from this point onward.
      state.lapInvalid = true;
    }
  }

  const startSample = samples[0];
  const movingForwardAtStart = state.velocity.dot(startSample.tangent) > 5;
  const crossedPhysicalStartGate = crossedForwardGate(
    previousPosition,
    currentPosition,
    startSample,
    startGateHalfWidth
  );

  // The swept physical gate is the single source of truth for start and finish.
  // Nearest-track progress can wrap before the car reaches the painted line, which
  // previously caused one real crossing to be counted twice: once by progress and
  // again by the physical gate.
  const crossedStartOnTrack = movingForwardAtStart && crossedPhysicalStartGate;

  if (crossedStartOnTrack) {
    if (!state.lapActive) {
      beginTimedLap(now);
    } else if (!state.lapInvalid && state.lapCheckpointIndex >= checkpoints.length) {
      completeLap(now);
    } else {
      publishLapInvalid({ reason: 'missed-checkpoint' });
      beginTimedLap(now);
    }
  }

  if (state.lapActive) {
    state.lapElapsed = (now - state.lapStartedAt) / 1000;
    recordGhostFrame();
  } else {
    state.lapElapsed = 0;
  }

  state.lapPreviousPosition = currentPosition;
}

export function completeLapState({
  state,
  samples,
  now,
  competitorLimit,
  saveGhost,
  onError,
  finalizeScores,
  onScoreError,
  ranked = true,
  ghost
}) {
  const finishedTime = (now - state.lapStartedAt) / 1000;
  const completedLap = finishedTime > 5;
  const validLap = completedLap && state.recording.length > 20;
  const rankedLap = ranked !== false;
  // 'saved' joins the stored rivals, 'session' races for this run only, 'none' neither.
  const ghostMode = ghost ?? (rankedLap ? 'saved' : 'none');
  const preview = state.rewardPreview;
  if (completedLap && preview) preview.completedLaps += 1;
  const previewEnded = Boolean(preview && preview.completedLaps >= preview.maxCompletedLaps);
  const onCourseThroughout = state.lapCourseViolation !== true;
  let finishingPosition = null;
  let finishingTotal = null;
  let savedLap = false;
  let newBestLap = false;
  let scoreResults = null;

  if (completedLap) {
    const raceRivals = state.competitorLaps
      .filter((lap) => Number.isFinite(lap?.time))
      .slice(0, competitorLimit);
    finishingPosition = 1 + raceRivals.filter((lap) => lap.time < finishedTime).length;
    finishingTotal = raceRivals.length + 1;
  }

  if (validLap && ghostMode !== 'none') {
    try {
      // Transfer the completed recording to its immutable rival snapshot. Copying
      // every frame here caused a visible finish-line spike on the two long tracks.
      const candidateFrames = state.recording;
      if (candidateFrames.length) {
        const start = samples[0];
        candidateFrames[0] = {
          ...candidateFrames[0],
          t: 0,
          x: start.point.x,
          z: start.point.z,
          h: Math.atan2(start.tangent.x, start.tangent.z),
          p: 0
        };
      }

      // The controls as they were held and the setup the lap began with, beside the
      // trajectory (#1217), moved like it.
      const inputs = lapReplayInputs(state);
      const setup = inputs ? lapReplaySetup(state) : null;
      const paint = normalizeStoredVehiclePaint({
        carId: state.vehicleId || 'sedan',
        color: state.vehicleColor,
        secondaryColor: state.vehicleSecondaryColor
      });
      const candidate = {
        time: finishedTime,
        hitAt: Date.now(),
        carId: paint.carId,
        carColor: paint.color,
        carSecondaryColor: paint.secondaryColor,
        factoryPaint: paint.factoryPaint,
        frames: candidateFrames,
        ...(inputs ? { inputs } : {}),
        ...(setup ? { setup } : {}),
        ...(ghostMode === 'session' ? { sessionOnly: true } : {})
      };

      // Teaching ghosts can set the finishing order but never a personal record.
      const previousBest = state.competitorLaps.find((lap) => Number.isFinite(lap?.time) && !lap.sessionOnly);
      state.competitorLaps = [...state.competitorLaps, candidate]
        .filter((lap) => Number.isFinite(lap?.time) && Array.isArray(lap?.frames) && lap.frames.length > 20)
        .sort((a, b) => a.time - b.time)
        .slice(0, competitorLimit);
      state.bestTime = state.competitorLaps[0]?.time ?? Infinity;
      state.ghostFrames = state.competitorLaps[0]?.frames ?? [];
      state.ghostVisible = state.competitorLaps.length > 0;
      savedLap = ghostMode === 'saved';
      if (savedLap) {
        saveGhost?.();
        newBestLap = rankedLap && Boolean(previousBest) && finishedTime < previousBest.time;
      }
    } catch (error) {
      onError?.(error);
    }
  }

  if (typeof finalizeScores === 'function') {
    try {
      scoreResults = finalizeScores({
        finishedTime,
        completedLap,
        validLap,
        rankedLap,
        onCourseThroughout
      }) || null;
    } catch (error) {
      onScoreError?.(error);
    }
  }

  if (completedLap) {
    publishLapResult({
      position: finishingPosition,
      total: finishingTotal,
      time: finishedTime,
      ...(newBestLap ? { newBestLap } : {}),
      valid: validLap,
      saved: savedLap,
      ranked: rankedLap,
      onCourseThroughout,
      ...(scoreResults || {})
    });
  }
  // A tutorial teaching lap ends at the line. Every lap-result listener above has seen
  // it under its own policy, so the next lap starts fully eligible.
  const graduated = completedLap ? graduateSessionPolicy(state) !== null : false;
  if (graduated) publishEvent('turn:session-graduated', { policy: sessionPolicy(state).id });

  state.lapCheckpointIndex = 0;
  state.lapInvalid = false;
  state.courseSafetyOffRoad = false;
  state.lapCourseViolation = false;
  state.lapActive = !previewEnded;
  if (previewEnded) state.running = false;
  else state.lap += 1;
  state.lapStartedAt = now;
  state.lapElapsed = 0;
  state.recording = [];
  beginReplayInputs(state);

  return {
    finishedTime,
    completedLap,
    previewEnded,
    graduated,
    validLap,
    savedLap,
    ranked: rankedLap,
    onCourseThroughout,
    position: finishingPosition,
    total: finishingTotal,
    ...(scoreResults || {})
  };
}

export function crossedForwardGate(previousPosition, currentPosition, gateSample, halfWidth, gatePolicy = null) {
  if (!previousPosition || !currentPosition || !gateSample?.point || !gateSample?.tangent) return false;

  const tangentX = Number(gateSample.tangent.x) || 0;
  const tangentZ = Number(gateSample.tangent.z) || 0;
  const tangentLength = Math.hypot(tangentX, tangentZ);
  if (tangentLength <= GATE_EPSILON) return false;

  const tx = tangentX / tangentLength;
  const tz = tangentZ / tangentLength;
  const nx = -tz;
  const nz = tx;
  const centerX = Number(gateSample.point.x) || 0;
  const centerZ = Number(gateSample.point.z) || 0;

  const previousLongitudinal = (previousPosition.x - centerX) * tx
    + (previousPosition.z - centerZ) * tz;
  const currentLongitudinal = (currentPosition.x - centerX) * tx
    + (currentPosition.z - centerZ) * tz;

  if (!(previousLongitudinal <= 0 && currentLongitudinal > 0)) return false;

  const longitudinalStep = currentLongitudinal - previousLongitudinal;
  if (longitudinalStep <= GATE_EPSILON) return false;

  const crossingT = Math.min(1, Math.max(0, -previousLongitudinal / longitudinalStep));
  const crossingX = previousPosition.x + (currentPosition.x - previousPosition.x) * crossingT;
  const crossingZ = previousPosition.z + (currentPosition.z - previousPosition.z) * crossingT;
  const lateralOffset = (crossingX - centerX) * nx + (crossingZ - centerZ) * nz;

  if (!gatePolicy?.centerPoint) return Math.abs(lateralOffset) <= halfWidth;

  const centerLateralOffset = ((Number(gatePolicy.centerPoint.x) || 0) - centerX) * nx
    + ((Number(gatePolicy.centerPoint.z) || 0) - centerZ) * nz;
  const inwardSign = centerLateralOffset < 0 ? -1 : 1;
  const inwardOffset = lateralOffset * inwardSign;
  const outwardHalfWidth = Number.isFinite(gatePolicy.outwardHalfWidth)
    ? Math.max(0, gatePolicy.outwardHalfWidth)
    : Infinity;

  return inwardOffset <= halfWidth && inwardOffset >= -outwardHalfWidth;
}

function crossedLaterCheckpointGate({
  state,
  previousPosition,
  currentPosition,
  samples,
  checkpoints,
  checkpointGateHalfWidth,
  checkpointGatePolicy
}) {
  for (let index = state.lapCheckpointIndex + 1; index < checkpoints.length; index += 1) {
    const sample = checkpointSampleAt(samples, checkpoints[index]);
    if (state.velocity.dot(sample.tangent) <= 2) continue;
    if (crossedForwardGate(
      previousPosition,
      currentPosition,
      sample,
      checkpointGateHalfWidth,
      checkpointGatePolicy
    )) return true;
  }
  return false;
}

function publishLapResult(detail) {
  publishEvent('turn:lap-result', detail);
}

function publishLapInvalid(detail) {
  publishEvent('turn:lap-invalid', detail);
}

function publishEvent(type, detail) {
  if (typeof globalThis.dispatchEvent !== 'function' || typeof globalThis.CustomEvent !== 'function') return;
  globalThis.dispatchEvent(new globalThis.CustomEvent(type, { detail }));
}

function checkpointSampleAt(samples, progress) {
  const index = Math.round(progress * samples.length) % samples.length;
  return samples[index];
}

function snapshotPosition(position) {
  return {
    x: Number(position?.x) || 0,
    z: Number(position?.z) || 0
  };
}

function distanceSquared(a, b) {
  const dx = (Number(a?.x) || 0) - (Number(b?.x) || 0);
  const dz = (Number(a?.z) || 0) - (Number(b?.z) || 0);
  return dx * dx + dz * dz;
}
