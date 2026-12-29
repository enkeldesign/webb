import {
  AUTHORED_DRIFT_ICON,
  AUTHORED_PAINT_ICON,
  FLOW_ICON,
  SIREN_ICON
} from '../ui/authored-icons.js?revision=r247-paintjob-icon';
import { TRACK_ICON_MARKUP } from '../ui/track-icons.js?revision=r1-track-reward-icons';
import { AUTHORED_PERK_ICON } from '../ui/perk-icon.js';
import { originalVehiclePerk } from '../vehicle/perks.js';

export const TROPHY_ROAD_STORAGE_KEY = 'turn-achievements-v1';
export const TROPHY_ROAD_STORAGE_VERSION = 11;
export const TROPHY_ROAD_MAX_THRESHOLD = 2300;

export const TROPHY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke="none" fill="currentColor" fill-rule="evenodd" d="M5 2h14v2h4v3q0 6-7 7l-2.5 2v3H18l1 3H5l1-3h4.5v-3L8 14Q1 13 1 7V4h4zm0 4H3q0 4 3 5zm14 0-1 5q3-1 3-5zm-7-2 1.2 2.5L16 7l-2 2 .5 2.7L12 10.4l-2.5 1.3L10 9 8 7l2.8-.5z"/></svg>';
export const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M6 9V7a6 6 0 0 1 12 0v2h1q2 0 2 2v9q0 2-2 2H5q-2 0-2-2v-9q0-2 2-2zm3 0h6V7a3 3 0 0 0-6 0zm2 7v3h2v-3a2.25 2.25 0 1 0-2 0z"/></svg>';

function authoredRewardIcon(name) {
  return `<span class="turn-trophy-road-authored-icon is-${name}" aria-hidden="true"></span>`;
}

function trackTierIcon(...trackIds) {
  const icon = (trackId) => `<span style="display:block;flex:1 1 0;min-width:0;height:100%">${TRACK_ICON_MARKUP[trackId]}</span>`;
  return `<span class="turn-track-pair" aria-hidden="true" style="display:flex;align-items:center;gap:6%;width:100%;height:100%">${trackIds.map(icon).join('')}</span>`;
}

export const TROPHY_ROAD_REWARD_ICONS = Object.freeze({
  'medium-tracks': trackTierIcon('beachfront', 'airport', 'savanna'),
  'advanced-tracks': trackTierIcon('harbor', 'dead-canyon', 'caldera'),
  'expert-tracks': trackTierIcon('midnight-city', 'mountain', 'polaris'),
  race: authoredRewardIcon('race-car'),
  future: authoredRewardIcon('future-racer'),
  paint: AUTHORED_PAINT_ICON,
  emergency: SIREN_ICON,
  monster: authoredRewardIcon('monster-truck'),
  compact: authoredRewardIcon('compact'),
  vintage: authoredRewardIcon('vintage-racer'),
  rally: authoredRewardIcon('rally-racer'),
  supercar: authoredRewardIcon('supercar'),
  shift: authoredRewardIcon('shift'),
  drift: AUTHORED_DRIFT_ICON,
  flow: FLOW_ICON,
  perkulator: authoredRewardIcon('perkulator'),
  perk: AUTHORED_PERK_ICON
});

const TROPHY_ROAD_REWARD_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: 'compact',
    title: 'COMPACT',
    shortTitle: 'Compact',
    type: 'vehicle',
    vehicleIds: Object.freeze(['compact']),
    icon: 'compact',
    perkTitle: 'CLEAN EXIT',
    perkDescription: 'A clean DRIFT, one that ends without hitting a wall or spinning out, adds 1 CONTROL for a few seconds, up to 5/5.',
    description: 'Unlock the Compact: a nimble city hatch that is happy to drift.<br><strong>CLEAN EXIT:</strong> A clean DRIFT, one that ends without hitting a wall or spinning out, adds 1 CONTROL for a few seconds, up to 5/5.'
  }),
  Object.freeze({
    id: 'vintage-racer',
    title: 'VINTAGE RACER',
    shortTitle: 'Vintage Racer',
    type: 'vehicle',
    vehicleIds: Object.freeze(['vintage-racer']),
    icon: 'vintage',
    perkTitle: 'DRIFTAGE',
    perkDescription: 'DRIFT drains less speed, steering becomes more aggressive and the car can hold larger slip angles.',
    description: 'Unlock the Vintage Racer: the car for linking corners beautifully.<br><strong>DRIFTAGE:</strong> DRIFT drains less speed, steering becomes more aggressive and it can hold larger slip angles.'
  }),
  Object.freeze({
    id: 'medium-tracks',
    title: 'MEDIUM TRACKS + CARS',
    shortTitle: 'Medium Tracks + Cars',
    type: 'track',
    trackIds: Object.freeze(['beachfront', 'airport', 'savanna']),
    vehicleIds: Object.freeze(['truck', 'sedan', 'convertible']),
    icon: 'medium-tracks',
    description: 'Explore BEACHFRONT, AIRPORT and SAVANNA. Drive TRUCK, SEDAN and AWD.'
  }),
  Object.freeze({
    id: 'advanced-tracks',
    title: 'ADVANCED TRACKS + CARS',
    shortTitle: 'Advanced Tracks + Cars',
    type: 'track',
    trackIds: Object.freeze(['harbor', 'dead-canyon', 'caldera']),
    vehicleIds: Object.freeze(['van', 'suv', 'sedan-sports']),
    icon: 'advanced-tracks',
    description: 'Explore HARBOR, DEAD CANYON and CALDERA. Drive VAN, SUV and SPORTS CAR.'
  }),
  Object.freeze({
    id: 'race-car',
    title: 'RACE CAR',
    shortTitle: 'Race Car',
    type: 'vehicle',
    vehicleIds: Object.freeze(['race']),
    icon: 'race',
    perkTitle: 'APEX GRIP',
    perkDescription: 'OVERCHARGE increases CONTROL and ACCELERATION beyond their ordinary limits.',
    description: 'Unlock the Race Car: high-speed handling built for precise lines.<br><strong>APEX GRIP:</strong> OVERCHARGE increases CONTROL and ACCELERATION beyond their ordinary limits.'
  }),
  Object.freeze({
    id: 'emergency-pack',
    title: 'EMERGENCY!',
    shortTitle: 'Emergency Pack',
    type: 'vehicle-pack',
    vehicleIds: Object.freeze(['firetruck', 'ambulance', 'police']),
    icon: 'emergency',
    perkTitle: 'SIRENS',
    perkDescription: 'Boost activates flashing emergency lights and sirens.',
    description: 'Unlock the Fire Truck, Ambulance and Police Car. All three have maximum Boost tanks.<br><strong>SIRENS:</strong> Boost activates flashing emergency lights and sirens.'
  }),
  Object.freeze({
    id: 'expert-tracks',
    title: 'EXPERT TRACKS',
    shortTitle: 'Expert Tracks',
    type: 'track',
    trackIds: Object.freeze(['midnight-city', 'mountain', 'polaris']),
    icon: 'expert-tracks',
    description: 'Unlock the EXPERT tracks: MIDNIGHT CITY’s ≈4.7 km of neon avenues, MOUNTAIN’s ≈3.8 km alpine route and POLARIS’s ≈5 km Arctic circuit under the northern lights.'
  }),
  Object.freeze({
    id: 'monster',
    title: 'MONSTER',
    shortTitle: 'Monster Truck',
    type: 'vehicle',
    vehicleIds: Object.freeze(['monster-truck']),
    icon: 'monster',
    perkTitle: 'OVERSIZED',
    perkDescription: 'Going off-road doesn’t slow it down.',
    description: 'Unlock the Monster Truck: a military-green heavyweight.<br><strong>OVERSIZED:</strong> Going off-road doesn’t slow it down.'
  }),
  Object.freeze({
    id: 'paintjob',
    title: 'PAINTJOB',
    shortTitle: 'Paintjob',
    type: 'feature',
    featureId: 'vehicle-paint',
    icon: 'paint',
    description: 'Unlock body and secondary paint controls in GARAGE. Every vehicle keeps its own distinctive factory colour until then.'
  }),
  Object.freeze({
    id: 'future-racer',
    title: 'FUTURE RACER',
    shortTitle: 'Future Racer',
    type: 'vehicle',
    vehicleIds: Object.freeze(['race-future']),
    icon: 'future',
    perkTitle: 'OVERDRIVE',
    perkDescription: 'The longer you drive fast and clean, the higher the speed cap becomes. Leaving the track or colliding resets it.',
    description: 'Unlock the Future Racer: built for advanced time trials.<br><strong>OVERDRIVE:</strong> The longer you drive fast and clean, the higher the speed cap becomes. Leaving the track or colliding resets it.'
  }),
  Object.freeze({
    id: 'rally-racer',
    title: 'RALLY RACER',
    shortTitle: 'Rally Racer',
    type: 'vehicle',
    vehicleIds: Object.freeze(['toy-racer']),
    icon: 'rally',
    perkTitle: 'TWITCHY TURNY',
    perkDescription: 'DRIFT fills BOOST even faster than normal.',
    description: 'Unlock the Rally Racer: twitchy and perfect for curvy tracks.<br><strong>TWITCHY TURNY:</strong> DRIFT fills BOOST even faster than normal.'
  }),
  Object.freeze({
    id: 'supercar',
    title: 'SUPERCAR',
    shortTitle: 'Supercar',
    type: 'vehicle',
    vehicleIds: Object.freeze(['supercar']),
    icon: 'supercar',
    perkTitle: 'FLOW SHIFT',
    perkDescription: 'At FLOW ×3 or higher, SHIFT adds three attribute points without reductions. SHIFT again moves the boost to the other three attributes.',
    description: 'Unlock the Supercar: a low, wide road-going machine with a powerful boost package.<br><strong>FLOW SHIFT:</strong> At FLOW ×3 or higher, SHIFT adds three attribute points without reductions. SHIFT again moves the boost to the other three attributes. Lose FLOW ×3 and the current SHIFT returns to its normal 18-point balance.'
  }),
  Object.freeze({
    id: 'awd-traction',
    title: 'AWD · TRACTION',
    shortTitle: 'AWD Traction',
    type: 'vehicle-perk',
    vehicleId: 'convertible',
    icon: 'perk',
    perkTitle: 'TRACTION',
    perkDescription: 'Shallow off-road driving causes much less slowdown, while deep off-road remains punishing.',
    description: 'Unlock <strong>TRACTION</strong> for AWD. Shallow off-road driving causes much less slowdown, while deep off-road remains punishing.'
  }),
  Object.freeze({
    id: 'van-carry-on',
    title: 'VAN · CARRY ON',
    shortTitle: 'Van Carry On',
    type: 'vehicle-perk',
    vehicleId: 'van',
    icon: 'perk',
    perkTitle: 'CARRY ON',
    perkDescription: 'LOCK loses much less speed.',
    description: 'Unlock <strong>CARRY ON</strong> for Van. LOCK loses much less speed.'
  }),
  Object.freeze({
    id: 'shift',
    title: 'SHIFT',
    shortTitle: 'Shift',
    type: 'scoring-system',
    featureId: 'vehicle-shift',
    icon: 'shift',
    description: 'Unlock SHIFT for every car. Move one point away from three attributes and into the other three, then toggle between STANDARD and SHIFT while racing.'
  }),
  Object.freeze({
    id: 'drift-attack',
    title: 'DRIFT ATTACK',
    shortTitle: 'Drift Attack',
    type: 'scoring-system',
    featureId: 'drift-attack',
    icon: 'drift',
    description: 'Unlock DRIFT scoring on every normal lap. Build and bank slides, set a best score for each track, and keep racing against the clock. OVERCHARGE comes with it: with BOOST full, keep drifting to build a stronger burst.'
  }),
  Object.freeze({
    id: 'flow',
    title: 'FLOW',
    shortTitle: 'Flow',
    type: 'scoring-system',
    featureId: 'flow',
    icon: 'flow',
    description: 'Unlock FLOW scoring on every normal lap. Link varied driving techniques and clever SHIFT outcomes while DRIFT and lap timing continue alongside it.'
  }),
  Object.freeze({
    id: 'perkulator',
    title: 'PERKULATOR',
    shortTitle: 'Perkulator',
    type: 'scoring-system',
    featureId: 'perkulator',
    icon: 'perkulator',
    description: 'Unlock PERKULATOR in GARAGE. Install any perk you have unlocked on another car, where it runs beside that car’s own perk. LEGENDARY perks stay with their car.'
  }),
  Object.freeze({
    id: 'suv-full-tank',
    title: 'SUV · FULL TANK',
    shortTitle: 'SUV Full Tank',
    type: 'vehicle-perk',
    vehicleId: 'suv',
    icon: 'perk',
    perkTitle: 'FULL TANK',
    perkDescription: 'Clean driving builds BOOST TANK up to 5/5 and fills it as you go.',
    description: 'Unlock <strong>FULL TANK</strong> for SUV. Clean driving builds BOOST TANK up to 5/5 and fills it as you go.'
  }),
  Object.freeze({
    id: 'sedan-double-shift',
    title: 'SEDAN · DOUBLE SHIFT',
    shortTitle: 'Sedan Double Shift',
    type: 'vehicle-perk',
    vehicleId: 'sedan',
    icon: 'perk',
    perkTitle: 'DOUBLE SHIFT',
    perkDescription: 'SHIFT moves 2 points between attributes instead of 1.',
    description: 'Unlock <strong>DOUBLE SHIFT</strong> for Sedan. SHIFT moves 2 points between attributes instead of 1.'
  }),
  Object.freeze({
    id: 'learner-graduated',
    title: 'LEARNER CAR · GRADUATED',
    shortTitle: 'Learner Car Graduated',
    type: 'vehicle-perk',
    vehicleId: 'classic',
    icon: 'perk',
    perkTitle: 'GRADUATED',
    perkDescription: 'Clean driving improves CONTROL, then ACCELERATION, then TOP SPEED.',
    description: 'Unlock <strong>GRADUATED</strong> for Learner Car. Clean driving improves CONTROL, then ACCELERATION, then TOP SPEED.'
  })
]);

// EASY tracks are open from the start; each harder difficulty tier is one reward.
const REWARD_ORDER = Object.freeze([
  Object.freeze(['compact', 300]),
  Object.freeze(['medium-tracks', 400]),
  Object.freeze(['awd-traction', 500]),
  Object.freeze(['drift-attack', 600]),
  Object.freeze(['advanced-tracks', 700]),
  Object.freeze(['paintjob', 800]),
  Object.freeze(['vintage-racer', 900]),
  Object.freeze(['shift', 1000]),
  Object.freeze(['race-car', 1100]),
  Object.freeze(['emergency-pack', 1200]),
  Object.freeze(['expert-tracks', 1300]),
  Object.freeze(['van-carry-on', 1400]),
  Object.freeze(['flow', 1500]),
  Object.freeze(['future-racer', 1600]),
  Object.freeze(['suv-full-tank', 1700]),
  Object.freeze(['monster', 1800]),
  Object.freeze(['sedan-double-shift', 1900]),
  Object.freeze(['perkulator', 2000]),
  Object.freeze(['rally-racer', 2100]),
  Object.freeze(['learner-graduated', 2200]),
  Object.freeze(['supercar', 2300])
]);
const MAJOR_REWARD_IDS = new Set([
  'medium-tracks',
  'drift-attack',
  'advanced-tracks',
  'shift',
  'expert-tracks',
  'flow',
  'perkulator'
]);
const REWARD_DEFINITION_BY_ID = new Map(
  TROPHY_ROAD_REWARD_DEFINITIONS.map((reward) => [reward.id, reward])
);

export const TROPHY_ROAD_REWARDS = Object.freeze(REWARD_ORDER.map(([id, threshold]) => {
  const reward = REWARD_DEFINITION_BY_ID.get(id);
  if (!reward) throw new Error(`TURN Trophy Road is missing reward ${id}.`);
  return Object.freeze({
    ...reward,
    threshold,
    major: MAJOR_REWARD_IDS.has(id)
  });
}));

const REWARD_BY_ID = new Map(TROPHY_ROAD_REWARDS.map((reward) => [reward.id, reward]));
const REWARD_BY_TRACK = new Map(
  TROPHY_ROAD_REWARDS.flatMap((reward) => (reward.trackIds || []).map((trackId) => [trackId, reward]))
);
const REWARD_BY_VEHICLE = new Map(
  TROPHY_ROAD_REWARDS.flatMap((reward) => (reward.vehicleIds || []).map((vehicleId) => [vehicleId, reward]))
);
const REWARD_BY_FEATURE = new Map(
  TROPHY_ROAD_REWARDS.filter((reward) => reward.featureId).map((reward) => [reward.featureId, reward])
);
const REWARD_BY_VEHICLE_PERK = new Map(
  TROPHY_ROAD_REWARDS
    .filter((reward) => reward.type === 'vehicle-perk' && reward.vehicleId)
    .map((reward) => [reward.vehicleId, reward])
);
const PREPARED_STORAGE = new WeakSet();
const LEGACY_VEHICLE_SELECTION_KEY = 'turn-vehicle-selection-v1';
const RIVAL_STORAGE_PREFIX = 'turn-personal-rivals-v1';
const LEGACY_GHOST_STORAGE_PREFIX = 'turn-three-ghost-v4';
const VERSION_THREE_GRANDFATHERED_REWARDS = Object.freeze([
  'paintjob',
  'monster',
  'vintage-racer',
  'rally-racer'
]);
// Before difficulty tiers (storage version 10), AIRPORT and HARBOR were open to
// everyone, while MIDNIGHT CITY and MOUNTAIN were individual rewards. Existing
// profiles keep exactly those tracks as per-track entitlements: a legacy track
// never grants its whole tier, and nothing else is derived from it.
const TRACK_TIER_STORAGE_VERSION = 10;
const CAR_TIER_STORAGE_VERSION = 11;
const PRE_TIER_OPEN_CAR_IDS = Object.freeze(['truck', 'sedan', 'convertible', 'van', 'suv', 'sedan-sports']);
const PRE_TIER_OPEN_TRACK_IDS = Object.freeze(['airport', 'harbor']);
const PRE_TIER_TRACK_REWARDS = Object.freeze([
  Object.freeze({ rewardId: 'midnight-city', trackId: 'midnight-city', threshold: 700 }),
  Object.freeze({ rewardId: 'mountain', trackId: 'mountain', threshold: 1300 })
]);
const VERSION_FOUR_GRANDFATHERED_REWARDS = Object.freeze(['vintage-racer', 'rally-racer']);
// Rewards that moved further up the road without a new storage version. A profile that
// had one before its trophies reach the new threshold keeps it, as a kept reward, the
// way a storage migration keeps one: RALLY RACER moved from 2000 to 2100 when
// PERKULATOR took its place (#1219).
const MOVED_UP_REWARD_IDS = Object.freeze(['rally-racer']);
const PRE_SHIFT_GRANDFATHERED_REWARDS = Object.freeze([
  'vintage-racer',
  'midnight-city',
  'race-car',
  'emergency-pack',
  'mountain',
  'monster',
  'paintjob',
  'future-racer',
  'rally-racer'
]);

let unlockNotice = null;
let unlockNoticeTimer = 0;

export function getTrophyRoadReward(id) {
  return REWARD_BY_ID.get(id) || null;
}

export function rewardForTrack(trackId) {
  return REWARD_BY_TRACK.get(trackId) || null;
}

export function rewardForVehicle(vehicleId) {
  return REWARD_BY_VEHICLE.get(vehicleId) || null;
}

export function rewardForFeature(featureId) {
  return REWARD_BY_FEATURE.get(featureId) || null;
}

// A car's perk unlocks with its own Trophy Road reward, or with the one its perk names:
// TORQUE works through OVERCHARGE, so it unlocks with DRIFT ATTACK (#1232).
export function rewardForVehiclePerk(vehicleId) {
  return REWARD_BY_VEHICLE_PERK.get(vehicleId)
    || REWARD_BY_ID.get(originalVehiclePerk(vehicleId)?.rewardId)
    || null;
}

// Historical reward ids, including rewards that no longer exist (the individual
// MIDNIGHT CITY and MOUNTAIN track rewards and TRUCK · TORQUE).
function historicalGrandfatheredRewardIds(version) {
  const numericVersion = Number(version) || 0;
  if (numericVersion < 3) return [...PRE_SHIFT_GRANDFATHERED_REWARDS];
  if (numericVersion === 3) return [...VERSION_THREE_GRANDFATHERED_REWARDS];
  if (numericVersion === 4) return [...VERSION_FOUR_GRANDFATHERED_REWARDS];
  return [];
}

function historicalStoredRewardIds(ids, version) {
  const storedIds = Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string'))] : [];
  const numericVersion = Number(version);
  if (numericVersion === 5) {
    return storedIds.filter((id) => id !== 'future-racer' && id !== 'rally-racer');
  }
  if (numericVersion === 8 && storedIds.includes('van-carry-on') && !storedIds.includes('mountain')) {
    storedIds.push('mountain');
  }
  return storedIds;
}

export function grandfatheredRewardIdsForVersion(version) {
  return historicalGrandfatheredRewardIds(version).filter((id) => REWARD_BY_ID.has(id));
}

export function migrateStoredRewardIdsForVersion(ids, version) {
  return historicalStoredRewardIds(ids, version).filter((id) => REWARD_BY_ID.has(id));
}

// The stored rewards a profile keeps although its trophies no longer reach them.
export function keptMovedRewardIds(storedIds, earnedIds) {
  const stored = new Set(storedIds || []);
  const earned = new Set(earnedIds || []);
  return MOVED_UP_REWARD_IDS.filter((id) => stored.has(id) && !earned.has(id));
}

// Tracks this profile may use regardless of its difficulty-tier rewards. A profile
// from before the tiers keeps every track it could already use; `legacyTrophies`
// (when known) also honours a pre-tier track reward that was earned but not stored.
export function legacyTrackIdsForState(state, legacyTrophies = null) {
  if (!state || typeof state !== 'object') return [];
  const gated = (trackId) => REWARD_BY_TRACK.has(trackId);
  const kept = Array.isArray(state.rewards?.tracks)
    ? state.rewards.tracks.filter((trackId) => typeof trackId === 'string' && gated(trackId))
    : [];
  const version = Number(state.version || 0);
  if (version >= TRACK_TIER_STORAGE_VERSION) return [...new Set(kept)];

  const historical = new Set([
    ...historicalStoredRewardIds([
      ...(Array.isArray(state.rewards?.unlocked) ? state.rewards.unlocked : []),
      ...(Array.isArray(state.rewards?.grandfathered) ? state.rewards.grandfathered : [])
    ], version),
    ...historicalGrandfatheredRewardIds(version)
  ]);
  const trophies = Number(legacyTrophies);
  const legacyTracks = PRE_TIER_TRACK_REWARDS
    .filter(({ rewardId, threshold }) => historical.has(rewardId)
      || (Number.isFinite(trophies) && trophies >= threshold))
    .map(({ trackId }) => trackId);
  return [...new Set([...kept, ...PRE_TIER_OPEN_TRACK_IDS, ...legacyTracks])].filter(gated);
}

export function rewardIdsForTrophies(trophies) {
  const total = Math.max(0, Number(trophies) || 0);
  return TROPHY_ROAD_REWARDS
    .filter((reward) => total >= reward.threshold)
    .map((reward) => reward.id);
}

export function trophyRoadOverview({
  trophies = 0,
  unlockedRewardIds = [],
  unseenRewardIds = []
} = {}) {
  const total = Math.max(0, Number(trophies) || 0);
  const unlocked = new Set(Array.isArray(unlockedRewardIds) ? unlockedRewardIds : []);
  const unseen = Array.isArray(unseenRewardIds) ? unseenRewardIds : [];
  const next = TROPHY_ROAD_REWARDS.find((reward) => !unlocked.has(reward.id)) || null;
  const newRewards = unseen
    .map((id) => getTrophyRoadReward(id))
    .filter((reward) => reward && unlocked.has(reward.id));
  const newEarned = newRewards.at(-1) || null;
  const earned = newEarned || [...TROPHY_ROAD_REWARDS]
    .reverse()
    .find((reward) => unlocked.has(reward.id)) || null;
  const horizon = TROPHY_ROAD_REWARDS.find((reward) => (
    reward.major
    && !unlocked.has(reward.id)
    && reward.id !== next?.id
    && reward.threshold > (next?.threshold || total)
  )) || null;

  return Object.freeze({
    total,
    progress: Math.min(1, total / TROPHY_ROAD_MAX_THRESHOLD),
    earned,
    earnedIsNew: Boolean(newEarned),
    newRewards: Object.freeze(newRewards),
    next,
    remaining: next ? Math.max(0, next.threshold - total) : 0,
    horizon
  });
}

function ensureUnlockNotice() {
  if (unlockNotice?.isConnected) return unlockNotice;
  const documentRef = globalThis.document;
  if (!documentRef?.body) return null;

  unlockNotice = documentRef.createElement('div');
  unlockNotice.className = 'turn-unlock-notice';
  unlockNotice.hidden = true;
  unlockNotice.setAttribute('role', 'status');
  unlockNotice.setAttribute('aria-live', 'polite');
  unlockNotice.setAttribute('aria-atomic', 'true');
  unlockNotice.innerHTML = `
    <span class="turn-unlock-notice-icon" aria-hidden="true">${LOCK_ICON}</span>
    <span class="turn-unlock-notice-copy"><strong></strong><span></span></span>`;
  documentRef.body.appendChild(unlockNotice);
  return unlockNotice;
}

export function showTrophyUnlockNotice({ reward, itemName = reward?.shortTitle } = {}) {
  if (!reward) return null;
  const notice = ensureUnlockNotice();
  if (!notice) return null;
  const name = itemName || reward.shortTitle;
  notice.querySelector('strong').textContent = `LOCKED · ${reward.threshold} TROPHIES`;
  notice.querySelector('.turn-unlock-notice-copy > span').textContent =
    `${name} unlocks on Trophy Road. Complete achievements to reach ${reward.threshold} trophies.`;
  notice.setAttribute('aria-label', `${name} is locked. Unlocks at ${reward.threshold} trophies on Trophy Road.`);
  notice.hidden = false;
  notice.classList.remove('is-visible');
  void notice.offsetWidth;
  notice.classList.add('is-visible');
  globalThis.clearTimeout?.(unlockNoticeTimer);
  unlockNoticeTimer = globalThis.setTimeout?.(() => {
    notice.classList.remove('is-visible');
    globalThis.setTimeout?.(() => {
      if (!notice.classList.contains('is-visible')) notice.hidden = true;
    }, 180);
  }, 4200) || 0;
  return notice;
}

function safeParse(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function canRememberStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

function preparationAlreadyChecked(storage) {
  return canRememberStorage(storage) && PREPARED_STORAGE.has(storage);
}

function markPreparationChecked(storage) {
  if (canRememberStorage(storage)) PREPARED_STORAGE.add(storage);
}

function storageKeys(storage) {
  const keys = [];
  try {
    const length = Number(storage?.length) || 0;
    for (let index = 0; index < length; index += 1) {
      const key = storage?.key?.(index);
      if (typeof key === 'string' && key) keys.push(key);
    }
  } catch (_) {}
  return keys;
}

function hasPlayedRivalPayload(payload) {
  return Array.isArray(payload?.laps)
    && payload.laps.some((lap) => Number.isFinite(Number(lap?.time)) && Number(lap.time) > 5);
}

function hasPlayedLegacyGhost(payload) {
  return Number.isFinite(Number(payload?.bestTime)) && Number(payload.bestTime) > 5;
}

function hasLegacyRaceProgress(storage) {
  const keys = new Set([
    RIVAL_STORAGE_PREFIX,
    LEGACY_GHOST_STORAGE_PREFIX,
    ...storageKeys(storage).filter((key) =>
      key.startsWith(`${RIVAL_STORAGE_PREFIX}:`) || key.startsWith(`${LEGACY_GHOST_STORAGE_PREFIX}:`)
    )
  ]);

  for (const key of keys) {
    try {
      const payload = safeParse(storage?.getItem?.(key));
      if (key.startsWith(RIVAL_STORAGE_PREFIX) && hasPlayedRivalPayload(payload)) return true;
      if (key.startsWith(LEGACY_GHOST_STORAGE_PREFIX) && hasPlayedLegacyGhost(payload)) return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

function hasLegacyVehicleChoice(storage) {
  try {
    const selection = safeParse(storage?.getItem?.(LEGACY_VEHICLE_SELECTION_KEY));
    const carId = typeof selection?.carId === 'string' ? selection.carId : '';
    return Boolean(carId && carId !== 'classic');
  } catch (_) {
    return false;
  }
}

function hasLegacyProfileEvidence(storage) {
  return hasLegacyRaceProgress(storage) || hasLegacyVehicleChoice(storage);
}

// Read-only migration evidence, never an admin activation/gate. Old releases wrote
// rewards without achievements; without this guard the false-fresh-profile repair
// would erase those existing saves on their next ordinary startup. Never write or
// remove the legacy marker, and never derive session privileges from it.
function hasLegacyAdminSave(storage) {
  try {
    return storage?.getItem?.('turn-admin-unlock-v1') != null;
  } catch (_) {
    return false;
  }
}

function hasAchievementProgress(state) {
  return Object.keys(state?.unlocked || {}).length > 0
    || Object.values(state?.bonuses || {}).some((bonus) => Number(bonus?.trophies) > 0)
    || state?.progress?.driveByEarParts?.length > 0
    || state?.progress?.howToPlayDisclosures?.length > 0
    || (Array.isArray(state?.progress?.tracks) && state.progress.tracks.length > 0)
    || (Array.isArray(state?.progress?.blankTracks) && state.progress.blankTracks.length > 0);
}

// Keep the cars an existing player could drive, independently of track access,
// perk ownership and reward notifications. Empty startup saves are not evidence.
export function legacyVehicleIdsForState(state, storage) {
  const version = Number(state?.version || 0);
  if (version >= CAR_TIER_STORAGE_VERSION) {
    const saved = state.rewards?.vehicles;
    return Array.isArray(saved) ? PRE_TIER_OPEN_CAR_IDS.filter((id) => saved.includes(id)) : [];
  }
  if (version > 0 && (hasAchievementProgress(state)
    || migrateStoredRewardIdsForVersion(state.rewards?.unlocked, version).length
    || hasLegacyProfileEvidence(storage))) return [...PRE_TIER_OPEN_CAR_IDS];
  return [];
}

function hasEveryRewardStored(state) {
  const stored = new Set(Array.isArray(state?.rewards?.unlocked) ? state.rewards.unlocked : []);
  return PRE_SHIFT_GRANDFATHERED_REWARDS
    .filter((rewardId) => REWARD_BY_ID.has(rewardId))
    .every((rewardId) => stored.has(rewardId));
}

function cleanTrophyRoadState() {
  return {
    version: TROPHY_ROAD_STORAGE_VERSION,
    unlocked: {},
    seen: [],
    progress: { tracks: [], blankTracks: [] },
    rewards: { unlocked: [], seen: [], grandfathered: [], tracks: [], vehicles: [] }
  };
}

function repairFalseFreshProfile(state, storage) {
  if (!state || hasAchievementProgress(state) || hasLegacyAdminSave(storage) || hasLegacyProfileEvidence(storage)) {
    return state;
  }

  const sourceVersion = Number(state.version || 0);
  const looksLikeSettingsOnlyLegacyShell = sourceVersion < 3;
  const looksLikeFalseGrandfather = sourceVersion >= 5 && hasEveryRewardStored(state);
  if (!looksLikeSettingsOnlyLegacyShell && !looksLikeFalseGrandfather) return state;

  const clean = cleanTrophyRoadState();
  try {
    storage?.setItem?.(TROPHY_ROAD_STORAGE_KEY, JSON.stringify(clean));
  } catch (_) {
    return state;
  }
  return clean;
}

export function prepareTrophyRoadProfile(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(TROPHY_ROAD_STORAGE_KEY);
    const existing = safeParse(raw);
    if (existing) return repairFalseFreshProfile(existing, storage);
    if (preparationAlreadyChecked(storage)) return null;
    markPreparationChecked(storage);

    // Default settings can be written during a brand-new startup, so their mere
    // presence is not proof of an older TURN profile. Grandfather only when there
    // is meaningful pre-Trophy-Road evidence: a completed saved lap/ghost or a
    // genuinely non-default historical vehicle choice.
    if (!hasLegacyProfileEvidence(storage)) return null;

    const legacyShell = {
      version: 2,
      unlocked: {},
      seen: [],
      progress: { tracks: [], blankTracks: [] }
    };
    storage?.setItem?.(TROPHY_ROAD_STORAGE_KEY, JSON.stringify(legacyShell));
    return legacyShell;
  } catch (_) {
    return null;
  }
}

export function readTrophyRoadSnapshot(storage = globalThis.localStorage) {
  const prepared = prepareTrophyRoadProfile(storage);
  let state = prepared;
  if (!state) {
    try {
      state = safeParse(storage?.getItem?.(TROPHY_ROAD_STORAGE_KEY));
    } catch (_) {
      state = null;
    }
  }

  const sourceVersion = Number(state?.version || 0);
  const stored = [
    ...(Array.isArray(state?.rewards?.unlocked) ? state.rewards.unlocked : []),
    ...(Array.isArray(state?.rewards?.grandfathered) ? state.rewards.grandfathered : [])
  ];
  const migratedStored = migrateStoredRewardIdsForVersion(stored, sourceVersion);
  const migrated = state ? grandfatheredRewardIdsForVersion(sourceVersion) : [];
  const unlockedRewardIds = [...new Set([...migratedStored, ...migrated])];

  return Object.freeze({
    isLegacyProfile: Boolean(state) && sourceVersion < 3,
    unlockedRewardIds: Object.freeze(unlockedRewardIds),
    legacyTrackIds: Object.freeze(legacyTrackIdsForState(state)),
    legacyVehicleIds: Object.freeze(legacyVehicleIdsForState(state, storage))
  });
}

// Admin can preview tracks and cars separately. A shared road step is only
// fully exposed when both are enabled, or when earned through normal play.
export function isRewardExposed(reward) {
  const admin = globalThis.__turnSessionAdmin;
  return Boolean(admin?.exposes(reward?.type)
    && (!reward?.trackIds || !reward.vehicleIds || admin.exposes('vehicle')));
}

export function isTrophyRoadRewardUnlocked(rewardId, storage = globalThis.localStorage) {
  if (!REWARD_BY_ID.has(rewardId)) return true;
  if (isRewardExposed(REWARD_BY_ID.get(rewardId))) return true;
  const liveStore = globalThis.__turnAchievements?.store;
  if (liveStore?.isRewardUnlocked?.(rewardId)) return true;
  return readTrophyRoadSnapshot(storage).unlockedRewardIds.includes(rewardId);
}

export function isTrackUnlocked(trackId, storage = globalThis.localStorage) {
  const reward = rewardForTrack(trackId);
  if (!reward || globalThis.__turnSessionAdmin?.exposes('track') || isTrophyRoadRewardUnlocked(reward.id, storage)) return true;
  const liveStore = globalThis.__turnAchievements?.store;
  if (liveStore?.hasLegacyTrack?.(trackId)) return true;
  return readTrophyRoadSnapshot(storage).legacyTrackIds.includes(trackId);
}

export function isVehicleUnlocked(vehicleId, storage = globalThis.localStorage) {
  const reward = rewardForVehicle(vehicleId);
  if (!reward || globalThis.__turnSessionAdmin?.exposes('vehicle')) return true;
  const liveStore = globalThis.__turnAchievements?.store;
  if (liveStore?.isRewardUnlocked?.(reward.id) || liveStore?.state?.rewards?.vehicles?.includes(vehicleId)) return true;
  const snapshot = readTrophyRoadSnapshot(storage);
  return snapshot.unlockedRewardIds.includes(reward.id) || snapshot.legacyVehicleIds.includes(vehicleId);
}

export function isFeatureUnlocked(featureId, storage = globalThis.localStorage) {
  const reward = rewardForFeature(featureId);
  return !reward || isTrophyRoadRewardUnlocked(reward.id, storage);
}

export function isVehiclePerkUnlocked(vehicleId, storage = globalThis.localStorage) {
  const reward = rewardForVehiclePerk(vehicleId);
  return !reward || isTrophyRoadRewardUnlocked(reward.id, storage);
}

export function isPaintUnlocked(storage = globalThis.localStorage) {
  return isFeatureUnlocked('vehicle-paint', storage);
}
