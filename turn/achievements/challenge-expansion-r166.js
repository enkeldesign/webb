import {
  ONBOARDING_ACHIEVEMENT_IDS,
  TRACK_IDS
} from './catalog.js';
import { assertTrackConfigCoverage } from '../tracks/definitions.js';
import { sessionPolicy } from '../race/session-policy.js';

export const CHALLENGE_PROGRESS_STORAGE_KEY = 'turn-achievement-challenges-v1';
export const CLEAN_LAP_TARGETS = Object.freeze({
  countryside: 15,
  cliffside: 20,
  airport: 20,
  beachfront: 35,
  harbor: 30,
  'dead-canyon': 45,
  'midnight-city': 70,
  mountain: 70,
  lowlands: 22,
  savanna: 34,
  caldera: 51,
  polaris: 80
});
assertTrackConfigCoverage(CLEAN_LAP_TARGETS, 'clean-lap targets');
export const CATCH_GAS_MIN_OVERCHARGE = 0.001;

const GOT_STARTED_ID = 'got-started';
const CATCH_THE_CHARGE_ID = 'catch-the-charge';
const HEAD_START_ID = 'head-start';
const OVERCHARGE_CATCH_EVENT = 'turn:overcharge-catch';
const BOOST_OUTCOME_EVENT = 'turn:boost-outcome';

function normalizedTracks(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((trackId) => TRACK_IDS.includes(trackId)))];
}

export function normalizeChallengeProgress(value) {
  return {
    armyTracks: normalizedTracks(value?.armyTracks),
    cleanTracks: normalizedTracks(value?.cleanTracks)
  };
}

export function qualifiesForArmyLap(attempt, detail) {
  return Number(attempt?.rivalCountAtStart) >= 4
    && Number(detail?.position) === 1
    && Number(detail?.total) >= 5;
}

export function qualifiesForCleanLap(attempt, detail) {
  const target = CLEAN_LAP_TARGETS[attempt?.trackId];
  const seconds = Number(detail?.time);
  const onCourseThroughout = typeof detail?.onCourseThroughout === 'boolean'
    ? detail.onCourseThroughout
    : attempt?.onCourseThroughout;
  return onCourseThroughout === true
    && Number.isFinite(target)
    && Number.isFinite(seconds)
    && seconds > 5
    && seconds < target;
}

export function qualifiesForCatchGas({
  running = false,
  caught = false,
  overcharge = 0,
  visible = true
} = {}) {
  return running === true
    && caught === true
    && Number(overcharge) >= CATCH_GAS_MIN_OVERCHARGE
    && visible === true;
}

export function qualifiesForHeadStart({
  setupTime = null,
  currentTime = null,
  setupOvercharge = 0,
  carriedOverchargeAtStart = 0,
  carriedOverchargeSpent = 0,
  valid = false
} = {}) {
  const setup = Number(setupTime);
  const current = Number(currentTime);
  return valid === true
    && Number.isFinite(setup)
    && setup > 5
    && Number.isFinite(current)
    && current > 5
    && current < setup
    && Number(setupOvercharge) > 0
    && Number(carriedOverchargeAtStart) > 0
    && Number(carriedOverchargeSpent) > 0;
}

function winnerAchievementId(trackId) {
  return `${trackId}-winner`;
}

function safetyAchievementId(trackId) {
  return `${trackId}-safety`;
}

function achievementContext(trackId, vehicleId = '', time = null) {
  return {
    trackId,
    vehicleId,
    time: Number.isFinite(Number(time)) ? Number(time) : null
  };
}

function loadProgress(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(CHALLENGE_PROGRESS_STORAGE_KEY);
    return normalizeChallengeProgress(raw ? JSON.parse(raw) : null);
  } catch (_) {
    return normalizeChallengeProgress(null);
  }
}

function saveProgress(progress, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(CHALLENGE_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch (_) {
    return false;
  }
}

function addTrack(progress, key, trackId) {
  if (!TRACK_IDS.includes(trackId) || progress[key].includes(trackId)) return false;
  progress[key].push(trackId);
  return true;
}

function allTracksComplete(trackIds) {
  return TRACK_IDS.every((trackId) => trackIds.includes(trackId));
}

export function installAchievementChallengeExpansion({
  runtime = globalThis.__turnRuntime,
  achievements = globalThis.__turnAchievements,
  storage = globalThis.localStorage
} = {}) {
  if (globalThis.__turnAchievementChallengeExpansion) {
    return globalThis.__turnAchievementChallengeExpansion;
  }
  if (!runtime?.state || !achievements?.unlock) return null;

  const progress = loadProgress(storage);
  let currentLap = null;
  let headStartSetup = null;
  let catchGasUnlocked = Boolean(
    achievements.getState?.().unlocked?.[CATCH_THE_CHARGE_ID]
  );
  let catchGasListening = false;

  function syncGotStarted() {
    const state = achievements.getState?.();
    const unlocked = state?.unlocked;
    if (!unlocked || Object.prototype.hasOwnProperty.call(unlocked, GOT_STARTED_ID)) return null;
    const complete = ONBOARDING_ACHIEVEMENT_IDS.every(
      (id) => Object.prototype.hasOwnProperty.call(unlocked, id)
    );
    if (!complete) return null;
    return achievements.unlock(
      GOT_STARTED_ID,
      achievementContext(
        runtime.state.trackId || globalThis.__turnGetTrackId?.() || '',
        runtime.state.vehicleId || ''
      )
    );
  }

  function unlockStoredTrackAchievements() {
    for (const trackId of progress.armyTracks) {
      achievements.unlock(winnerAchievementId(trackId), achievementContext(trackId));
    }
    for (const trackId of progress.cleanTracks) {
      achievements.unlock(safetyAchievementId(trackId), achievementContext(trackId));
    }
    if (allTracksComplete(progress.armyTracks)) {
      achievements.unlock('an-army-of-me', achievementContext(''));
    }
    if (allTracksComplete(progress.cleanTracks)) {
      achievements.unlock('on-course-of-course', achievementContext(''));
    }
  }

  function beginLap() {
    const state = runtime.state;
    const trackId = state.trackId || globalThis.__turnGetTrackId?.() || '';
    if (headStartSetup?.trackId && headStartSetup.trackId !== trackId) headStartSetup = null;
    currentLap = {
      trackId,
      vehicleId: state.vehicleId || '',
      rivalCountAtStart: Array.isArray(state.competitorLaps) ? state.competitorLaps.length : 0,
      headStartSetup: headStartSetup ? { ...headStartSetup } : null,
      overchargeAtStart: Math.max(0, Number(globalThis.__turnBoostOvercharge) || 0),
      carriedOverchargeSpent: 0
    };
  }

  function stopCatchGasMonitoring() {
    if (!catchGasListening) return;
    globalThis.removeEventListener?.(OVERCHARGE_CATCH_EVENT, handleOverchargeCatch);
    catchGasListening = false;
  }

  function startCatchGasMonitoring() {
    if (catchGasUnlocked || catchGasListening) return;
    globalThis.addEventListener?.(OVERCHARGE_CATCH_EVENT, handleOverchargeCatch);
    catchGasListening = true;
  }

  function sampleCatchGas({
    caught = globalThis.__turnBoostOverchargeCaught === true,
    overcharge = globalThis.__turnBoostOvercharge
  } = {}) {
    if (catchGasUnlocked) return null;
    const qualifies = qualifiesForCatchGas({
      running: runtime.state.running === true,
      caught,
      overcharge,
      visible: document.visibilityState !== 'hidden'
    });
    if (!qualifies) return null;

    const unlocked = achievements.unlock(
      CATCH_THE_CHARGE_ID,
      achievementContext(
        runtime.state.trackId || globalThis.__turnGetTrackId?.() || '',
        runtime.state.vehicleId || ''
      )
    );
    if (unlocked?.length) {
      catchGasUnlocked = true;
      stopCatchGasMonitoring();
    }
    return unlocked;
  }

  function sampleBoostOutcome(detail = {}) {
    if (!currentLap?.headStartSetup) return 0;
    const overchargeSpent = Math.max(0, Number(detail?.overchargeSpent) || 0);
    if (overchargeSpent <= 0) return currentLap.carriedOverchargeSpent;
    const currentOvercharge = Math.max(0, Number(globalThis.__turnBoostOvercharge) || 0);
    currentLap.carriedOverchargeSpent = Math.max(
      currentLap.carriedOverchargeSpent,
      Math.max(0, currentLap.overchargeAtStart - currentOvercharge)
    );
    return currentLap.carriedOverchargeSpent;
  }

  function resetLap() {
    currentLap = null;
  }

  function completeLap(detail) {
    const attempt = currentLap;
    resetLap();
    // A trial lap (reward preview, tutorial teaching lap) adds no progress here, which
    // unlockStoredTrackAchievements() would otherwise replay on the next launch.
    if (!sessionPolicy(runtime?.state).progress) {
      headStartSetup = null;
      return;
    }
    if (!attempt || !TRACK_IDS.includes(attempt.trackId)) return;

    const context = achievementContext(attempt.trackId, attempt.vehicleId, detail?.time);
    const currentTime = Number(detail?.time);
    const validLap = detail?.valid !== false && Number.isFinite(currentTime) && currentTime > 5;
    const finishOvercharge = Math.max(0, Number(globalThis.__turnBoostOvercharge) || 0);
    const activeBoostSpent = globalThis.__turnBoostActive === true
      ? Math.max(0, attempt.overchargeAtStart - finishOvercharge)
      : 0;
    const carriedOverchargeSpent = Math.max(
      Math.max(0, Number(attempt.carriedOverchargeSpent) || 0),
      activeBoostSpent
    );
    if (qualifiesForHeadStart({
      setupTime: attempt.headStartSetup?.time,
      currentTime,
      setupOvercharge: attempt.headStartSetup?.overcharge,
      carriedOverchargeAtStart: attempt.overchargeAtStart,
      carriedOverchargeSpent,
      valid: validLap
    })) {
      achievements.unlock(HEAD_START_ID, context);
    }
    headStartSetup = validLap && finishOvercharge > 0
      ? { trackId: attempt.trackId, time: currentTime, overcharge: finishOvercharge }
      : null;

    let changed = false;
    if (qualifiesForArmyLap(attempt, detail)) {
      achievements.unlock(winnerAchievementId(attempt.trackId), context);
      changed = addTrack(progress, 'armyTracks', attempt.trackId) || changed;
      if (allTracksComplete(progress.armyTracks)) {
        achievements.unlock('an-army-of-me', context);
      }
    }

    if (qualifiesForCleanLap(attempt, detail)) {
      achievements.unlock(safetyAchievementId(attempt.trackId), context);
      changed = addTrack(progress, 'cleanTracks', attempt.trackId) || changed;
      if (allTracksComplete(progress.cleanTracks)) {
        achievements.unlock('on-course-of-course', context);
      }
    }

    if (changed) saveProgress(progress, storage);
  }

  const handleUiState = (event) => {
    const reason = event.detail?.reason;
    // TURN immediately starts the next timed lap after a finish. `lap-completed`
    // is published after that reset and after the just-finished lap has joined the
    // rival list, so it is the correct boundary for the next achievement attempt.
    if (reason === 'lap-started' || reason === 'lap-completed') beginLap();
    if (reason === 'race-reset') {
      resetLap();
      headStartSetup = null;
    }
    if (Object.prototype.hasOwnProperty.call(event.detail || {}, 'running')
        && event.detail.running === false) {
      resetLap();
      headStartSetup = null;
    }
  };
  const handleLapResult = (event) => completeLap(event.detail || {});
  const handleLapInvalid = () => {
    resetLap();
    headStartSetup = null;
  };
  const handleBoostOutcome = (event) => sampleBoostOutcome(event.detail || {});
  const handleOverchargeCatch = (event) => sampleCatchGas({
    caught: true,
    overcharge: event.detail?.amount
  });
  const handleAchievementsUpdated = (event) => {
    if (event.detail?.unlocked?.includes(CATCH_THE_CHARGE_ID)) {
      catchGasUnlocked = true;
      stopCatchGasMonitoring();
    }
    queueMicrotask(syncGotStarted);
  };

  unlockStoredTrackAchievements();
  syncGotStarted();
  globalThis.addEventListener?.('turn:ui-state-change', handleUiState);
  globalThis.addEventListener?.('turn:lap-result', handleLapResult);
  globalThis.addEventListener?.('turn:lap-invalid', handleLapInvalid);
  globalThis.addEventListener?.(BOOST_OUTCOME_EVENT, handleBoostOutcome);
  globalThis.addEventListener?.('turn:achievements-updated', handleAchievementsUpdated);
  startCatchGasMonitoring();

  const api = Object.freeze({
    progress,
    beginLap,
    sampleCatchGas,
    completeLap,
    syncGotStarted,
    disconnect() {
      globalThis.removeEventListener?.('turn:ui-state-change', handleUiState);
      globalThis.removeEventListener?.('turn:lap-result', handleLapResult);
      globalThis.removeEventListener?.('turn:lap-invalid', handleLapInvalid);
      globalThis.removeEventListener?.(BOOST_OUTCOME_EVENT, handleBoostOutcome);
      globalThis.removeEventListener?.('turn:achievements-updated', handleAchievementsUpdated);
      stopCatchGasMonitoring();
      delete globalThis.__turnAchievementChallengeExpansion;
    }
  });
  globalThis.__turnAchievementChallengeExpansion = api;
  return api;
}
