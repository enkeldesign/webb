import {
  HOW_TO_PLAY_DISCLOSURE_IDS,
  HOW_TO_PLAY_DISCLOSURE_OPENED_EVENT,
  LEARN_TO_PLAY_ACHIEVEMENT_ID
} from './learning-progress.js?revision=r1-learning-achievements';
import { TRACK_IDS, TRACK_NAMES, VEHICLE_NAMES } from './catalog.js';
import {
  isTrackUnlocked,
  isVehicleUnlocked,
  rewardForTrack,
  rewardForVehicle
} from '../progression/trophy-road.js';
import { completeTrackOrder, getTrackStorageRevision } from '../tracks/definitions.js';
import { storedReplayFrameCount } from '../race/replay-codec.js';
import { PATROL_CHALLENGE, EXCURSION_CHALLENGE, getRewardPreviewChallenge } from '../race/reward-preview.js';
import { sessionPolicy } from '../race/session-policy.js';

export const SUPPORT_CHALLENGE_STORAGE_KEY = 'turn-support-challenges-v1';
export const SUPPORT_CHALLENGE_CONFIG_CACHE_KEY = 'turn-support-challenge-config-cache-v1';
export const SUPPORT_CHALLENGE_CONFIG_URL = '/turn/support-challenges.json';

const STATE_VERSION = 1;
const EXPERT_TRACKS_REWARD_ID = 'expert-tracks';
const RIVAL_STORAGE_KEY = 'turn-personal-rivals-v1';
const RIVAL_LIMIT = 4;
const STYLE_ID = 'turn-support-challenge-styles';
const SCORE_FORMATTER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function safeStorage(storage = globalThis.localStorage) {
  return storage?.getItem && storage?.setItem ? storage : null;
}

function stringArray(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === 'string' && item))]
    : [];
}

function positiveInteger(value, fallback) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function positiveNumber(value, fallback = null) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function normalizeCars(value) {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value).map(([trackId, cars]) => [trackId, stringArray(cars)])
  );
}

function normalizeTargets(value) {
  if (!value || typeof value !== 'object') return {};
  const entries = Object.entries(value)
    .map(([trackId, target]) => [trackId, positiveNumber(target)])
    .filter(([, target]) => target != null);
  return Object.fromEntries(entries);
}

export function normalizeSupportChallengeConfig(value) {
  const raw = value && typeof value === 'object' ? value : {};
  return Object.freeze({
    version: positiveInteger(raw.version, 1),
    enabled: raw.enabled === true,
    offerAfterValidLapsWithoutTrophy: positiveInteger(raw.offerAfterValidLapsWithoutTrophy, 6),
    rerollAfterAdditionalValidLaps: positiveInteger(raw.rerollAfterAdditionalValidLaps, 10),
    stopAtTrophies: positiveInteger(raw.stopAtTrophies, 2300),
    priority: stringArray(raw.priority).length
      ? stringArray(raw.priority)
      : ['winner', 'safety', 'drift'],
    trackOrder: stringArray(raw.trackOrder),
    winner: Object.freeze({
      enabled: raw.winner?.enabled === true,
      reward: positiveInteger(raw.winner?.reward, 25),
      cars: normalizeCars(raw.winner?.cars)
    }),
    learning: Object.freeze({
      enabled: raw.learning?.enabled === true,
      title: typeof raw.learning?.title === 'string' && raw.learning.title.trim()
        ? raw.learning.title.trim()
        : 'DID YOU READ ALL OF IT?',
      rewardPerPart: positiveInteger(raw.learning?.rewardPerPart, 5),
      description: typeof raw.learning?.description === 'string' && raw.learning.description.trim()
        ? raw.learning.description.trim()
        : 'Open every part of HOW TO PLAY.'
    }),
    patrol: Object.freeze({
      // Older cached rules still receive the new fixed challenge offline.
      enabled: raw.patrol?.enabled !== false,
      reward: positiveInteger(raw.patrol?.reward, 25)
    }),
    excursion: Object.freeze({
      enabled: raw.excursion?.enabled !== false,
      reward: positiveInteger(raw.excursion?.reward, 25)
    }),
    safety: Object.freeze({
      enabled: raw.safety?.enabled === true,
      reward: positiveInteger(raw.safety?.reward, 25),
      cleanLapExplanation: typeof raw.safety?.cleanLapExplanation === 'string' && raw.safety.cleanLapExplanation.trim()
        ? raw.safety.cleanLapExplanation.trim()
        : 'A clean lap means staying on the road from start to finish. Going off-road breaks the clean lap.',
      targets: normalizeTargets(raw.safety?.targets),
      cars: normalizeCars(raw.safety?.cars)
    }),
    drift: Object.freeze({
      enabled: raw.drift?.enabled === true,
      requiredReward: typeof raw.drift?.requiredReward === 'string' && raw.drift.requiredReward
        ? raw.drift.requiredReward
        : 'drift-attack',
      reward: positiveInteger(raw.drift?.reward, 25),
      targets: normalizeTargets(raw.drift?.targets),
      cars: normalizeCars(raw.drift?.cars)
    })
  });
}

export async function loadSupportChallengeConfig({
  fetchImpl = globalThis.fetch,
  storage = globalThis.localStorage,
  now = Date.now
} = {}) {
  const persistent = safeStorage(storage);
  if (typeof fetchImpl === 'function') {
    try {
      const base = globalThis.location?.href || 'https://enkel.design/turn/';
      const url = new URL(SUPPORT_CHALLENGE_CONFIG_URL, base);
      url.searchParams.set('fresh', String(now()));
      const response = await fetchImpl(url, { cache: 'no-store' });
      if (!response?.ok) throw new Error(`TURN support challenge rules returned ${response?.status || 'an error'}.`);
      const raw = await response.json();
      const config = normalizeSupportChallengeConfig(raw);
      try {
        persistent?.setItem(SUPPORT_CHALLENGE_CONFIG_CACHE_KEY, JSON.stringify(raw));
      } catch (_) { /* Live rules still work when offline caching is unavailable. */ }
      return config;
    } catch (_) {}
  }

  if (persistent) {
    try {
      const raw = persistent.getItem(SUPPORT_CHALLENGE_CONFIG_CACHE_KEY);
      if (raw) return normalizeSupportChallengeConfig(JSON.parse(raw));
    } catch (_) {}
  }
  return normalizeSupportChallengeConfig({ enabled: false });
}

function defaultSupportState() {
  return {
    version: STATE_VERSION,
    dryValidLaps: 0,
    lapsSinceChallengeProgress: 0,
    active: null,
    seenActiveKey: '',
    completed: [],
    skipped: []
  };
}

export function normalizeSupportChallengeState(value) {
  if (!value || typeof value !== 'object') return defaultSupportState();
  const active = value.active && typeof value.active === 'object'
    && typeof value.active.key === 'string'
    && typeof value.active.type === 'string'
    ? {
        key: value.active.key,
        type: value.active.type,
        trackId: typeof value.active.trackId === 'string' ? value.active.trackId : '',
        vehicleId: typeof value.active.vehicleId === 'string' ? value.active.vehicleId : '',
        sourceAchievementId: typeof value.active.sourceAchievementId === 'string'
          ? value.active.sourceAchievementId
          : '',
        baselineParts: stringArray(value.active.baselineParts)
      }
    : null;
  return {
    version: STATE_VERSION,
    dryValidLaps: Math.max(0, Math.floor(Number(value.dryValidLaps) || 0)),
    lapsSinceChallengeProgress: Math.max(0, Math.floor(Number(value.lapsSinceChallengeProgress) || 0)),
    active,
    seenActiveKey: typeof value.seenActiveKey === 'string' ? value.seenActiveKey : '',
    completed: stringArray(value.completed),
    skipped: stringArray(value.skipped)
  };
}

function loadSupportState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(SUPPORT_CHALLENGE_STORAGE_KEY);
    return normalizeSupportChallengeState(raw ? JSON.parse(raw) : null);
  } catch (_) {
    return defaultSupportState();
  }
}

function saveSupportState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(SUPPORT_CHALLENGE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (_) {
    return false;
  }
}

// A race lap or a stored one (its frames may be stored compactly, race/replay-codec.js).
function validStoredRival(lap) {
  // A session-only ghost (a tutorial teaching lap) is never a stored rival.
  return lap?.sessionOnly !== true
    && Number.isFinite(Number(lap?.time))
    && storedReplayFrameCount(lap?.frames) > 20;
}

function rivalStorageKey(trackId) {
  const revision = getTrackStorageRevision(trackId);
  return revision === 'countryside' ? RIVAL_STORAGE_KEY : `${RIVAL_STORAGE_KEY}:${revision}`;
}

export function storedRivalCount(trackId, {
  runtime = globalThis.__turnRuntime,
  storage = globalThis.localStorage
} = {}) {
  if (runtime?.state?.trackId === trackId && Array.isArray(runtime.state.competitorLaps)) {
    return Math.min(RIVAL_LIMIT, runtime.state.competitorLaps.filter(validStoredRival).length);
  }
  try {
    const payload = JSON.parse(storage?.getItem?.(rivalStorageKey(trackId)) || 'null');
    return Math.min(
      RIVAL_LIMIT,
      Array.isArray(payload?.laps) ? payload.laps.filter(validStoredRival).length : 0
    );
  } catch (_) {
    return 0;
  }
}

function firstOwnedVehicle(vehicleIds, trackId, storage = globalThis.localStorage) {
  const candidates = stringArray(vehicleIds);
  // The EASY recommendations (also cached offline) assumed some cars were
  // always open. Keep their priority, then offer a starter for the same goal.
  if (!rewardForTrack(trackId) && candidates.some((id) => rewardForVehicle(id)?.trackIds)) {
    candidates.push('compact', 'classic');
  }
  return candidates.find((vehicleId) => isVehicleUnlocked(vehicleId, storage)) || '';
}

function sourceAchievementId(type, trackId) {
  if (type === 'winner') return `${trackId}-winner`;
  if (type === 'safety') return `${trackId}-safety`;
  if (type === 'drift') return `${trackId}-drift-score`;
  if (type === 'learning') return LEARN_TO_PLAY_ACHIEVEMENT_ID;
  return '';
}

function trackCandidate(type, trackId, config, achievements, storage, runtime) {
  const section = config[type];
  if (!section?.enabled || !isTrackUnlocked(trackId, storage)) return null;
  const sourceId = sourceAchievementId(type, trackId);
  if (!sourceId || achievements.store.isUnlocked(sourceId)) return null;
  if (type === 'winner' && storedRivalCount(trackId, { runtime, storage }) < RIVAL_LIMIT) return null;
  if (type === 'drift' && !achievements.store.isRewardUnlocked(config.drift.requiredReward)) return null;
  const vehicleId = firstOwnedVehicle(section.cars?.[trackId], trackId, storage);
  if (!vehicleId) return null;
  const target = type === 'safety' || type === 'drift'
    ? positiveNumber(section.targets?.[trackId])
    : null;
  if ((type === 'safety' || type === 'drift') && target == null) return null;
  return Object.freeze({
    key: `${type}:${trackId}`,
    type,
    trackId,
    vehicleId,
    sourceAchievementId: sourceId,
    target,
    reward: positiveInteger(section.reward, 25)
  });
}

function learningCandidate(config, achievements) {
  if (!config.learning.enabled || achievements.store.isUnlocked(LEARN_TO_PLAY_ACHIEVEMENT_ID)) return null;
  const opened = achievements.store.state.progress?.howToPlayDisclosures || [];
  if (HOW_TO_PLAY_DISCLOSURE_IDS.every((id) => opened.includes(id))) return null;
  return Object.freeze({
    key: 'learning:how-to-play',
    type: 'learning',
    trackId: '',
    vehicleId: '',
    sourceAchievementId: LEARN_TO_PLAY_ACHIEVEMENT_ID,
    target: HOW_TO_PLAY_DISCLOSURE_IDS.length,
    reward: config.learning.rewardPerPart
  });
}

export function selectSupportChallenge({
  config,
  achievements,
  runtime = globalThis.__turnRuntime,
  storage = globalThis.localStorage,
  excluded = [],
  completed = [],
  includeFixed = true
}) {
  if (!config?.enabled || !achievements?.store) return null;
  const blocked = new Set(stringArray(excluded));
  const learning = learningCandidate(config, achievements);
  // An existing procedural challenge survives an upgrade, but its reroll must
  // not select another procedural challenge ahead of the pending fixed sequence.
  if (learning && !blocked.has(learning.key)) return includeFixed ? learning : null;
  const previewOffered = !rewardPreviewRetired(achievements);
  if (previewOffered && config.patrol.enabled && !blocked.has(PATROL_CHALLENGE.key)) {
    return includeFixed ? { ...PATROL_CHALLENGE, reward: config.patrol.reward } : null;
  }
  // The first procedural challenge occupies slot three. Rerolls replace that
  // challenge; they do not complete the slot or put EXCURSION in the reroll pool.
  const proceduralCompleted = stringArray(completed).some((key) => /^(winner|safety|drift):/.test(key));
  if (previewOffered && config.excursion.enabled && proceduralCompleted && !blocked.has(EXCURSION_CHALLENGE.key)) {
    return includeFixed ? { ...EXCURSION_CHALLENGE, reward: config.excursion.reward } : null;
  }
  if (achievements.store.trophyTotal() >= config.stopAtTrophies) return null;
  const tracks = completeTrackOrder(config.trackOrder, TRACK_IDS);

  for (const type of config.priority) {
    if (!['winner', 'safety', 'drift'].includes(type)) continue;
    for (const trackId of tracks) {
      const candidate = trackCandidate(type, trackId, config, achievements, storage, runtime);
      if (candidate && !blocked.has(candidate.key)) return candidate;
    }
  }
  return null;
}

// One cadence for every challenge, fixed (DID YOU READ ALL OF IT?, PATROL, EXCURSION) or
// procedural (#1218): fixed ones keep their place in the order, but none is offered
// until the player has driven enough valid laps without earning a trophy. Finishing a
// challenge starts that count again, so no challenge follows another straight away.
export function supportChallengeOfferDue(state, config) {
  return !state?.active
    && Math.floor(Number(state?.dryValidLaps) || 0) >= config.offerAfterValidLapsWithoutTrophy;
}

// PATROL and EXCURSION preview the EXPERT TRACKS reward. Once it is unlocked there is
// nothing left to preview, so neither is offered and an active one is withdrawn.
function rewardPreviewRetired(achievements) {
  return achievements.store.isRewardUnlocked(EXPERT_TRACKS_REWARD_ID);
}

function trackName(trackId) {
  return TRACK_NAMES[trackId] || trackId.replaceAll('-', ' ').toUpperCase();
}

function vehicleName(vehicleId) {
  return VEHICLE_NAMES[vehicleId] || vehicleId.replaceAll('-', ' ');
}

function formatTime(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value)) return '';
  if (value < 60) return `${value.toFixed(2)} seconds`;
  const minutes = Math.floor(value / 60);
  const remainder = (value % 60).toFixed(2).padStart(5, '0');
  return `${minutes}:${remainder}`;
}

function activeChallengeIsConfigured(active, config) {
  if (!active) return false;
  if (active.type === 'learning') return config.learning.enabled;
  if (getRewardPreviewChallenge(active)) return config[active.type].enabled;
  const section = config[active.type];
  if (!section?.enabled) return false;
  if (active.type === 'safety' || active.type === 'drift') {
    return positiveNumber(section.targets?.[active.trackId]) != null;
  }
  return active.type === 'winner';
}

function challengePresentation(active, config, achievements) {
  if (!active) return null;
  if (getRewardPreviewChallenge(active)) {
    const title = active.type.toUpperCase();
    const track = trackName(active.trackId).toUpperCase();
    const car = vehicleName(active.vehicleId).toUpperCase();
    return {
      title,
      eyebrow: 'REWARD PREVIEW',
      reward: `+${config[active.type].reward} TROPHIES`,
      objective: `Complete one valid lap of ${track} using the ${car}.`,
      explanation: `Try ${track} and the ${car} before you unlock them for normal play. This temporary preview ends after two completed laps and earns no records or achievements. Leave whenever you like; if you haven’t completed a valid lap, you can try again.`,
      startLabel: `START ${title}`
    };
  }
  if (active.type === 'learning') {
    const opened = achievements.store.state.progress?.howToPlayDisclosures || [];
    const count = HOW_TO_PLAY_DISCLOSURE_IDS.filter((id) => opened.includes(id)).length;
    return {
      title: config.learning.title,
      eyebrow: 'HOW TO PLAY',
      reward: `+${config.learning.rewardPerPart} EACH`,
      objective: `${config.learning.description} Each new part you open while this challenge is active earns ${config.learning.rewardPerPart} trophies.`,
      explanation: `${count} of ${HOW_TO_PLAY_DISCLOSURE_IDS.length} parts opened.`,
      startLabel: 'OPEN HOW TO PLAY'
    };
  }

  const name = trackName(active.trackId).toUpperCase();
  const car = vehicleName(active.vehicleId).toUpperCase();
  const reward = `+${positiveInteger(config[active.type]?.reward, 25)} TROPHIES`;
  if (active.type === 'winner') {
    return {
      title: `${name} · WINNER`,
      eyebrow: `${name} · ${car}`,
      reward,
      objective: `Finish first against all four saved rivals using ${vehicleName(active.vehicleId)}.`,
      explanation: 'You already have four rivals on this track. Beat all of them in one race.',
      startLabel: 'START CHALLENGE'
    };
  }
  if (active.type === 'safety') {
    const target = positiveNumber(config.safety.targets?.[active.trackId]);
    return {
      title: `${name} · CLEAN RUN`,
      eyebrow: `${name} · ${car}`,
      reward,
      objective: `Finish a clean lap under ${formatTime(target)} using ${vehicleName(active.vehicleId)}.`,
      explanation: config.safety.cleanLapExplanation,
      startLabel: 'START CHALLENGE'
    };
  }
  if (active.type === 'drift') {
    const target = positiveNumber(config.drift.targets?.[active.trackId]);
    return {
      title: `${name} · DRIFT RUN`,
      eyebrow: `${name} · ${car}`,
      reward,
      objective: `Score ${SCORE_FORMATTER.format(Math.round(target))} DRIFT points using ${vehicleName(active.vehicleId)}.`,
      explanation: 'Bank the target score in one valid lap.',
      startLabel: 'START CHALLENGE'
    };
  }
  return null;
}

function installStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .m8-home-fixed-layout .m8-home-pitch {
      display: flex;
      align-items: center;
      gap: clamp(7.5px, 1.5vw, 13.5px);
    }
    .turn-support-challenge-trigger {
      position: relative;
      flex: 0 0 auto;
      width: clamp(31.5px, 5vw, 40.5px);
      height: clamp(31.5px, 5vw, 40.5px);
      padding: 6px;
      border: 4px solid var(--turn-outline);
      border-radius: 50%;
      background: var(--turn-yellow-500, #ffd43b);
      color: var(--turn-ink);
      box-shadow: 3px 3px 0 var(--turn-shadow-color);
      cursor: pointer;
    }
    .turn-support-challenge-trigger svg {
      display: block;
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .turn-support-challenge-trigger:hover { transform: translateY(-1.5px); }
    .turn-support-challenge-trigger:active {
      transform: translate(2.25px, 2.25px);
      box-shadow: 0.75px 0.75px 0 var(--turn-shadow-color);
    }
    .turn-support-challenge-trigger:focus-visible,
    .turn-support-challenge-dialog button:focus-visible {
      outline: 5px solid var(--turn-blue-500, #38d9ff);
      outline-offset: 3px;
    }
    .turn-support-challenge-mark {
      position: absolute;
      top: -6.75px;
      right: -6.75px;
      display: grid;
      place-items: center;
      min-width: 16.5px;
      height: 16.5px;
      padding: 0 3px;
      border: 3px solid var(--turn-outline);
      border-radius: 749.25px;
      background: var(--turn-pink-500, #ff4fa3);
      color: var(--turn-ink);
      font-size: max(var(--turn-text-floor, 11px), 9px);
      font-weight: 950;
      line-height: 1;
    }
    .turn-support-challenge-dialog {
      width: min(390px, calc(100vw - 21px));
      max-height: calc(100dvh - 21px);
      padding: 0;
      border: 5px solid var(--turn-outline);
      border-radius: 12px;
      background: var(--turn-surface-page);
      color: var(--turn-text);
      box-shadow: 7.5px 7.5px 0 var(--turn-shadow-color);
    }
    .turn-support-challenge-dialog::backdrop { background: rgb(8 9 10 / .65); }
    .turn-support-challenge-card { padding: clamp(15px, 4vw, 24px); }
    .turn-support-challenge-topline {
      display: flex;
      justify-content: space-between;
      gap: 10.5px;
      align-items: start;
      margin-bottom: 10.5px;
      font-size: max(var(--turn-text-floor, 11px), 0.57rem);
      font-weight: 950;
      letter-spacing: .08em;
    }
    .turn-support-challenge-topline b {
      --turn-pill: var(--turn-yellow-500, #ffd43b);
      padding: 3.75px 6px;
      border: 2.25px solid var(--turn-outline);
      border-radius: 749.25px;
      background: var(--turn-pill);
      color: var(--turn-ink);
      white-space: nowrap;
    }
    .turn-support-challenge-dialog h2 {
      margin: 0 0 4.5px;
      font-size: max(var(--turn-text-floor, 11px), clamp(1.2375rem, 5vw, 1.875rem));
      line-height: .95;
    }
    .turn-support-challenge-objective {
      margin: 12px 0 6px;
      font-size: max(var(--turn-text-floor, 11px), 0.81rem);
      font-weight: 850;
    }
    .turn-support-challenge-explanation { margin: 0; }
    .turn-support-challenge-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 7.5px;
      margin-top: 18px;
    }
    .turn-support-challenge-actions button {
      min-height: 36px;
      padding: 6px 12px;
      border: 4px solid var(--turn-outline);
      border-radius: 749.25px;
      background: var(--turn-green-500, #8ce99a);
      color: var(--turn-ink);
      box-shadow: 3px 3px 0 var(--turn-shadow-color);
      font: inherit;
      font-weight: 950;
      cursor: pointer;
    }
    .turn-support-challenge-actions [data-support-reroll] { background: var(--turn-blue-200, #bdefff); }
    /* CLOSE is the way back: navigation orange with Ink, in either theme. */
    .turn-support-challenge-actions [data-support-close] {
      background: var(--turn-action-navigation, var(--turn-orange-500, #ff7b54));
      color: var(--turn-ink);
    }
    .turn-support-bonus-toast {
      position: fixed;
      z-index: 12000;
      left: 50%;
      bottom: max(16.5px, env(safe-area-inset-bottom));
      transform: translate(-50%, 13.5px);
      display: grid;
      gap: 1.5px;
      min-width: min(270px, calc(100vw - 21px));
      max-width: calc(100vw - 21px);
      padding: 9px 12px;
      border: 4px solid var(--turn-outline);
      border-radius: 9px;
      background: var(--turn-yellow-500, #ffd43b);
      color: var(--turn-ink);
      box-shadow: 5.25px 5.25px 0 var(--turn-shadow-color);
      opacity: 0;
      pointer-events: none;
      transition: opacity .18s ease, transform .18s ease;
    }
    .turn-support-bonus-toast.is-visible {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .turn-support-bonus-toast span {
      font-size: max(var(--turn-text-floor, 11px), 0.51rem);
      font-weight: 950;
      letter-spacing: .09em;
    }
    .turn-support-bonus-toast strong { font-size: max(var(--turn-text-floor, 11px), 0.7875rem); }
    @media (prefers-reduced-motion: reduce) {
      .turn-support-challenge-trigger,
      .turn-support-bonus-toast { transition: none; }
    }
  `;
  document.head.appendChild(style);
}

function makeTrigger() {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'turn-support-challenge-trigger';
  trigger.hidden = true;
  trigger.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 4h10v4c0 4-2 7-5 8-3-1-5-4-5-8V4Z"></path>
      <path d="M7 6H4v2c0 2 1 3 4 4M17 6h3v2c0 2-1 3-4 4M9 20h6M12 16v4"></path>
    </svg>
    <span class="turn-support-challenge-mark" aria-hidden="true"></span>`;
  return trigger;
}

function makeDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'turn-support-challenge-dialog';
  dialog.setAttribute('aria-labelledby', 'turnSupportChallengeTitle');
  dialog.innerHTML = `
    <article class="turn-support-challenge-card">
      <div class="turn-support-challenge-topline">
        <span data-support-eyebrow>CHALLENGE</span>
        <b data-support-reward></b>
      </div>
      <h2 id="turnSupportChallengeTitle"></h2>
      <p class="turn-support-challenge-objective" data-support-objective></p>
      <p class="turn-support-challenge-explanation" data-support-explanation></p>
      <div class="turn-support-challenge-actions">
        <button type="button" data-support-start>START CHALLENGE</button>
        <button type="button" data-support-reroll hidden>REROLL CHALLENGE</button>
        <button type="button" data-support-close>CLOSE</button>
      </div>
    </article>`;
  document.body.appendChild(dialog);
  return dialog;
}

function makeBonusToast() {
  const toast = document.createElement('div');
  toast.className = 'turn-support-bonus-toast';
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.setAttribute('aria-atomic', 'true');
  toast.innerHTML = '<span></span><strong></strong>';
  document.body.appendChild(toast);
  return toast;
}

export async function installSupportChallenges({
  achievements = globalThis.__turnAchievements,
  runtime = globalThis.__turnRuntime,
  storage = globalThis.localStorage,
  fetchImpl = globalThis.fetch
} = {}) {
  if (globalThis.__turnSupportChallenges) return globalThis.__turnSupportChallenges;
  if (!achievements?.store || !runtime) return null;

  const config = await loadSupportChallengeConfig({ fetchImpl, storage });
  if (!config.enabled) return null;

  installStyles();
  const state = loadSupportState(storage);
  const home = document.querySelector('.m8-home');
  const pitch = home?.querySelector('.m8-home-pitch');
  const howButton = home?.querySelector('.m8-how-button');
  const raceButton = home?.querySelector('.m8-track-continue');
  if (!home || !pitch || !howButton || !raceButton) return null;

  const trigger = makeTrigger();
  pitch.appendChild(trigger);
  const dialog = makeDialog();
  const bonusToast = makeBonusToast();
  const startButton = dialog.querySelector('[data-support-start]');
  const rerollButton = dialog.querySelector('[data-support-reroll]');
  const closeButton = dialog.querySelector('[data-support-close]');
  let achievementUnlockedThisTask = false;
  let offerScheduled = false;
  let toastTimer = 0;
  let toastConcealTimer = 0;
  let toastShowFrame = 0;
  let restoreTriggerFocus = true;
  // While Home shows the last challenge's completion (support-challenge-feedback.js),
  // the next challenge's button waits for it, so two never show at once (#1218).
  let completionShowing = false;

  function save() {
    saveSupportState(state, storage);
  }

  function excludedKeys(extra = []) {
    return [...new Set([...state.completed, ...state.skipped, ...extra])];
  }

  function currentChallenge() {
    const active = state.active;
    if (!active || !activeChallengeIsConfigured(active, config)) return null;
    if (active.sourceAchievementId && achievements.store.isUnlocked(active.sourceAchievementId)) return null;
    if (getRewardPreviewChallenge(active) && rewardPreviewRetired(achievements)) return null;
    if (active.type !== 'learning' && !getRewardPreviewChallenge(active)
      && achievements.store.trophyTotal() >= config.stopAtTrophies) return null;
    return active;
  }

  function alternateChallenge() {
    if (!state.active) return null;
    return selectSupportChallenge({
      config,
      achievements,
      runtime,
      storage,
      excluded: excludedKeys([state.active.key]),
      completed: state.completed,
      includeFixed: false
    });
  }

  function rerollAvailable() {
    return Boolean(
      state.active
      && state.active.type !== 'learning' && !getRewardPreviewChallenge(state.active)
      && state.lapsSinceChallengeProgress >= config.rerollAfterAdditionalValidLaps
      && alternateChallenge()
    );
  }

  function render() {
    const active = currentChallenge();
    if (!active && state.active) {
      if (state.active.sourceAchievementId && achievements.store.isUnlocked(state.active.sourceAchievementId)
        && !state.completed.includes(state.active.key)) {
        state.completed.push(state.active.key);
      }
      state.active = null;
      state.seenActiveKey = '';
      state.lapsSinceChallengeProgress = 0;
      save();
    }
    const challenge = state.active;
    trigger.hidden = !challenge || completionShowing;
    if (!challenge) {
      if (dialog.open) dialog.close();
      return;
    }

    const presentation = challengePresentation(challenge, config, achievements);
    if (!presentation) return;
    const reroll = rerollAvailable();
    const isNew = state.seenActiveKey !== challenge.key;
    const mark = trigger.querySelector('.turn-support-challenge-mark');
    mark.textContent = reroll ? '↻' : isNew ? '!' : '';
    mark.hidden = !reroll && !isNew;
    trigger.setAttribute(
      'aria-label',
      `${isNew ? 'New ' : ''}challenge available: ${presentation.title}.${reroll ? ' Reroll available.' : ''}`
    );

    dialog.querySelector('[data-support-eyebrow]').textContent = presentation.eyebrow;
    dialog.querySelector('[data-support-reward]').textContent = presentation.reward;
    dialog.querySelector('#turnSupportChallengeTitle').textContent = presentation.title;
    dialog.querySelector('[data-support-objective]').textContent = presentation.objective;
    dialog.querySelector('[data-support-explanation]').textContent = presentation.explanation;
    startButton.textContent = presentation.startLabel;
    rerollButton.hidden = !reroll;
  }

  function hideBonusToast() {
    clearTimeout(toastTimer);
    clearTimeout(toastConcealTimer);
    cancelAnimationFrame(toastShowFrame);
    bonusToast.classList.remove('is-visible');
    bonusToast.hidden = true;
  }

  function showBonusToast(label, text) {
    hideBonusToast();
    bonusToast.querySelector('span').textContent = label;
    bonusToast.querySelector('strong').textContent = text;
    bonusToast.hidden = false;
    toastShowFrame = requestAnimationFrame(() => bonusToast.classList.add('is-visible'));
    toastTimer = window.setTimeout(() => {
      bonusToast.classList.remove('is-visible');
      toastConcealTimer = window.setTimeout(() => { bonusToast.hidden = true; }, 220);
    }, 3200);
  }

  function grantBonus(id, trophies, context, { label = 'CHALLENGE COMPLETE', title = '' } = {}) {
    const bonus = achievements.grantBonus?.(id, trophies, context, { rewardDelay: 3900 });
    if (!bonus) return null;
    state.dryValidLaps = 0;
    state.lapsSinceChallengeProgress = 0;
    save();
    // Wait for every listener on this lap/learning event to finish awarding.
    // The runtime then pairs this cue with any achievement from the same event.
    queueMicrotask(() => achievements.queueSupportFeedback(() => {
      if (label === 'CHALLENGE COMPLETE' && document.body.classList.contains('turn-home-open')) return;
      showBonusToast(label, title || `+${bonus.trophies} 🏆`);
    }));
    return bonus;
  }

  // A challenge is done: it joins the history and the cadence starts again (#1218).
  function finishActiveChallenge() {
    const active = state.active;
    if (active && !state.completed.includes(active.key)) state.completed.push(active.key);
    state.active = null;
    state.seenActiveKey = '';
    state.dryValidLaps = 0;
    state.lapsSinceChallengeProgress = 0;
  }

  function activate(candidate) {
    if (!candidate) return false;
    state.active = {
      key: candidate.key,
      type: candidate.type,
      trackId: candidate.trackId,
      vehicleId: candidate.vehicleId,
      sourceAchievementId: candidate.sourceAchievementId,
      baselineParts: candidate.type === 'learning'
        ? [...(achievements.store.state.progress?.howToPlayDisclosures || [])]
        : []
    };
    state.lapsSinceChallengeProgress = 0;
    state.seenActiveKey = '';
    save();
    render();
    return true;
  }

  function chooseChallenge({ force = false } = {}) {
    if (!config.enabled || state.active) return false;
    if (!force && !supportChallengeOfferDue(state, config)) return false;
    return activate(selectSupportChallenge({
      config,
      achievements,
      runtime,
      storage,
      excluded: excludedKeys(),
      completed: state.completed
    }));
  }

  function scheduleChallengeSelection() {
    if (offerScheduled || state.active) return;
    offerScheduled = true;
    const run = () => {
      offerScheduled = false;
      chooseChallenge();
    };
    if (typeof globalThis.requestIdleCallback === 'function') {
      globalThis.requestIdleCallback(run, { timeout: 900 });
    } else {
      window.setTimeout(run, 80);
    }
  }

  function completeActiveRaceChallenge(detail) {
    const active = state.active;
    if (!active || (!getRewardPreviewChallenge(active) && !['winner', 'safety', 'drift'].includes(active.type))) return false;
    const trackId = runtime.state?.trackId || globalThis.__turnGetTrackId?.() || '';
    const vehicleId = runtime.state?.vehicleId || '';
    if (trackId !== active.trackId || vehicleId !== active.vehicleId) return false;

    let complete = false;
    if (getRewardPreviewChallenge(active)) {
      complete = detail?.valid === true && runtime.state?.rewardPreview?.key === active.key;
    } else if (active.type === 'winner') {
      complete = Number(detail?.position) === 1 && Number(detail?.total) >= 5;
    } else if (active.type === 'safety') {
      const target = positiveNumber(config.safety.targets?.[active.trackId]);
      const time = Number(detail?.time);
      complete = detail?.onCourseThroughout === true
        && Number.isFinite(time)
        && time > 5
        && target != null
        && time < target;
    } else if (active.type === 'drift') {
      const target = positiveNumber(config.drift.targets?.[active.trackId]);
      const score = Number(detail?.drift?.score);
      complete = detail?.drift?.eligible === true
        && Number.isFinite(score)
        && target != null
        && score >= target;
    }
    if (!complete) return false;

    const reward = positiveInteger(config[active.type]?.reward, 25);
    const context = {
      trackId: active.trackId,
      vehicleId: active.vehicleId,
      reason: `support-${active.type}`
    };
    const granted = grantBonus(`support:${active.key}`, reward, context, {
      title: `+${reward} 🏆`
    });
    if (!granted && !achievements.store.hasBonus?.(`support:${active.key}`)) return false;
    finishActiveChallenge();
    save();
    render();
    scheduleChallengeSelection();
    return true;
  }

  function openChallenge() {
    if (!state.active) return;
    state.seenActiveKey = state.active.key;
    restoreTriggerFocus = true;
    save();
    render();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    startButton.focus();
  }

  function closeChallenge({ restoreFocus = true } = {}) {
    restoreTriggerFocus = restoreFocus;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      if (restoreFocus) trigger.focus({ preventScroll: true });
    }
  }

  async function startChallenge() {
    const active = state.active;
    if (!active) return;
    if (getRewardPreviewChallenge(active)) {
      if (startButton.disabled) return;
      startButton.disabled = true;
      startButton.setAttribute('aria-busy', 'true');
      try {
        // Keep the dialog available on permission or loading failure, for retry.
        const starting = globalThis.__turnHome.startRewardPreview(active);
        closeChallenge({ restoreFocus: false });
        if (!await starting) openChallenge();
      } catch (error) {
        openChallenge();
        dialog.querySelector('[data-support-explanation]').textContent =
          `${error instanceof Error ? error.message : `${active.type.toUpperCase()} could not start.`} Try again, or choose on-screen steering in Settings.`;
      } finally {
        startButton.disabled = false;
        startButton.removeAttribute('aria-busy');
        if (dialog.open) startButton.focus();
      }
      return;
    }
    closeChallenge({ restoreFocus: false });
    if (active.type === 'learning') {
      howButton.click();
      return;
    }
    const card = home.querySelector(`.roadbook-card[data-track-id="${active.trackId}"]`);
    if (!card) return;
    card.click();
    raceButton.click();
  }

  function rerollChallenge() {
    const active = state.active;
    if (!active || !rerollAvailable()) return false;
    const replacement = alternateChallenge();
    if (!replacement) return false;
    if (!state.skipped.includes(active.key)) state.skipped.push(active.key);
    closeChallenge({ restoreFocus: false });
    state.active = null;
    state.lapsSinceChallengeProgress = 0;
    save();
    activate(replacement);
    openChallenge();
    return true;
  }

  trigger.addEventListener('click', openChallenge);
  closeButton.addEventListener('click', () => closeChallenge());
  startButton.addEventListener('click', startChallenge);
  rerollButton.addEventListener('click', rerollChallenge);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeChallenge();
  });
  dialog.addEventListener('close', () => {
    if (restoreTriggerFocus && !home.hidden) trigger.focus({ preventScroll: true });
    restoreTriggerFocus = true;
  });

  window.addEventListener('turn:achievements-updated', () => {
    achievementUnlockedThisTask = true;
    state.dryValidLaps = 0;
    state.lapsSinceChallengeProgress = 0;
    save();
    queueMicrotask(() => {
      achievementUnlockedThisTask = false;
      render();
      if (!state.active) scheduleChallengeSelection();
    });
  });

  window.addEventListener('turn:lap-result', (event) => {
    const time = Number(event.detail?.time);
    if (!Number.isFinite(time) || time <= 5 || event.detail?.valid === false) return;
    // A tutorial teaching lap is not ordinary race completion.
    if (!sessionPolicy(runtime?.state).challenges) return;

    if (completeActiveRaceChallenge(event.detail)) return;
    if (!achievementUnlockedThisTask) {
      state.dryValidLaps += 1;
      if (state.active) state.lapsSinceChallengeProgress += 1;
    }
    save();
    render();
    if (!state.active) scheduleChallengeSelection();
  });

  window.addEventListener(HOW_TO_PLAY_DISCLOSURE_OPENED_EVENT, (event) => {
    const active = state.active;
    const partId = event.detail?.disclosureId;
    if (active?.type !== 'learning' || !HOW_TO_PLAY_DISCLOSURE_IDS.includes(partId)) return;

    if (!active.baselineParts?.includes(partId)) {
      const reward = config.learning.rewardPerPart;
      const bonusId = `support:how-to-play:${partId}`;
      const granted = grantBonus(bonusId, reward, {
        reason: 'support-how-to-play'
      }, {
        label: 'HOW TO PLAY',
        title: `+${reward} 🏆`
      });
      if (granted) state.lapsSinceChallengeProgress = 0;
    }

    const opened = achievements.store.state.progress?.howToPlayDisclosures || [];
    if (
      achievements.store.isUnlocked(LEARN_TO_PLAY_ACHIEVEMENT_ID)
      || HOW_TO_PLAY_DISCLOSURE_IDS.every((id) => opened.includes(id))
    ) {
      finishActiveChallenge();
    }
    save();
    render();
    if (!state.active) scheduleChallengeSelection();
  });

  window.addEventListener('turn:support-home-feedback-started', () => {
    completionShowing = true;
    render();
  });
  window.addEventListener('turn:support-home-feedback-ended', () => {
    completionShowing = false;
    render();
  });

  // Reward unlocks can be nested inside the normal achievement lap handler.
  // Retire the challenge only after its own listener can award the same lap.
  window.addEventListener('turn:trophy-road-updated', () => queueMicrotask(render));
  window.addEventListener('turn:home-shown', hideBonusToast);

  render();
  if (!state.active) scheduleChallengeSelection();

  const api = Object.freeze({
    config,
    state,
    trigger,
    dialog,
    chooseChallenge: () => chooseChallenge({ force: true }),
    reroll: rerollChallenge,
    render
  });
  globalThis.__turnSupportChallenges = api;
  window.dispatchEvent(new CustomEvent('turn:support-challenges-ready'));
  return api;
}

function installWhenAchievementsReady(event) {
  const achievements = event?.detail || globalThis.__turnAchievements;
  void installSupportChallenges({ achievements });
}

if (typeof window !== 'undefined') {
  window.addEventListener('turn:achievements-ready', installWhenAchievementsReady, { once: true });
  if (globalThis.__turnAchievements) queueMicrotask(() => installWhenAchievementsReady());
}
