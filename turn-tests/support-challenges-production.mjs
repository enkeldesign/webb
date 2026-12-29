import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  SUPPORT_CHALLENGE_CONFIG_CACHE_KEY,
  SUPPORT_CHALLENGE_CONFIG_URL,
  loadSupportChallengeConfig,
  normalizeSupportChallengeConfig,
  normalizeSupportChallengeState,
  selectSupportChallenge,
  supportChallengeOfferDue
} from '../turn/achievements/support-challenges.js';
import {
  isRaceSupportBonusId,
  showCompactRacePill
} from '../turn/achievements/support-challenge-feedback.js';
import { createAchievementStore, normalizeAchievementState } from '../turn/achievements/store.js';
import { createRewardPreviewSession, PATROL_CHALLENGE, EXCURSION_CHALLENGE } from '../turn/race/reward-preview.js';
import { isTrackUnlocked, isVehicleUnlocked } from '../turn/progression/trophy-road.js';

const rawConfig = JSON.parse(await fs.readFile(new URL('../turn/support-challenges.json', import.meta.url), 'utf8'));
const source = await fs.readFile(new URL('../turn/achievements/support-challenges.js', import.meta.url), 'utf8');
const feedbackSource = await fs.readFile(new URL('../turn/achievements/support-challenge-feedback.js', import.meta.url), 'utf8');
const facadeSource = await fs.readFile(new URL('../turn/achievements.js', import.meta.url), 'utf8');
const runtimeSource = await fs.readFile(new URL('../turn/achievements/runtime.js', import.meta.url), 'utf8');
const viewSource = await fs.readFile(new URL('../turn/achievements/view.js', import.meta.url), 'utf8');
const homeSource = await fs.readFile(new URL('../turn/m8-home.js', import.meta.url), 'utf8');
const homeReplaySource = await fs.readFile(new URL('../turn/achievements/home-reward-replay-r225.js', import.meta.url), 'utf8');
const config = normalizeSupportChallengeConfig(rawConfig);

assert.equal(config.enabled, true);
assert.equal(config.offerAfterValidLapsWithoutTrophy, 6);
assert.equal(config.rerollAfterAdditionalValidLaps, 10);
assert.equal(config.stopAtTrophies, 2300);
assert.deepEqual(config.priority, ['winner', 'safety', 'drift']);
assert.equal(config.learning.title, 'DID YOU READ ALL OF IT?');
assert.equal(config.learning.rewardPerPart, 5);
assert.doesNotMatch(JSON.stringify(rawConfig), /disclosure/i, 'Player-facing support rules must not call HOW TO PLAY parts disclosures');
assert.match(config.safety.cleanLapExplanation, /staying on the road from start to finish/i);
assert.match(config.safety.cleanLapExplanation, /off-road breaks the clean lap/i);
assert.equal(config.drift.requiredReward, 'drift-attack');
assert.ok(source.includes('achievements.store.isRewardUnlocked(config.drift.requiredReward)'), 'DRIFT support must remain gated behind the DRIFT ATTACK reward');
assert.ok(source.includes('storedRivalCount(trackId, { runtime, storage }) < RIVAL_LIMIT'), 'WINNER support must require all four stored rivals');
assert.ok(source.includes('detail?.onCourseThroughout === true'), 'SAFETY support must consume the physics-owned clean-lap result');
assert.ok(source.includes('baselineParts'), 'HOW TO PLAY support must remember what was already read before the challenge');
assert.ok(source.includes('REROLL CHALLENGE'), 'Continued stalled progress must expose the reroll action');

assert.equal(isRaceSupportBonusId('support:winner:airport'), true);
assert.equal(isRaceSupportBonusId('support:safety:harbor'), true);
assert.equal(isRaceSupportBonusId('support:drift:mountain'), true);
assert.equal(isRaceSupportBonusId('support:how-to-play:dbe'), false);
assert.equal(showCompactRacePill('FLOW SHIFT ACTIVE'), false,
  'Compact race feedback must remain safe to import in non-DOM regression environments');
assert.match(facadeSource, /import '\.\/achievements\/support-challenge-feedback\.js';/,
  'The production achievement facade must install the challenge feedback coordinator without a manual revision identifier');
assert.doesNotMatch(
  facadeSource.match(/import '\.\/achievements\/support-challenge-feedback\.js[^']*';/)?.[0] || '',
  /revision=/,
  'The support feedback module must use the canonical revision-free import path'
);
assert.match(feedbackSource, /\[data-support-start\]/,
  'START CHALLENGE must arm the recommended vehicle before the existing track navigation runs');
assert.match(feedbackSource, /viewCarWhenGarageOpens\(active\.vehicleId\)/,
  'The recommended car must be featured in GARAGE');
// Shared with the SHIFT introduction's SEDAN (progression/unlock-introductions.js).
const garageFocusSource = await fs.readFile(new URL('../turn/garage/garage-focus.js', import.meta.url), 'utf8');
assert.match(garageFocusSource, /garage\.viewCar\(vehicleId\)/, 'Featured through GARAGE\'s own viewCar');
assert.match(feedbackSource, /turn-support-home-toast/,
  'Challenge completion must replay as a compact success toast on Home');
assert.match(feedbackSource, /turn-support-completion-indicator/,
  'Home completion feedback must animate the challenge notification before it disappears');
assert.match(feedbackSource, /turn:trophy-bonus/,
  'Challenge completion must follow the authoritative support bonus event');
assert.match(feedbackSource, /turn:home-shown/,
  'Home challenge replay must use the canonical Home lifecycle rather than watching DOM state');
assert.match(feedbackSource, /holdRewardPresentation/,
  'Home challenge replay must acquire the achievement runtime reward hold before presenting');
assert.match(feedbackSource, /releaseRewardPresentation/,
  'Home challenge replay must release the runtime reward hold after its pill and notification finish');
assert.doesNotMatch(feedbackSource, /achievementObserver|rewardObserver|supportObserver|bodyObserver/,
  'Support feedback must not coordinate achievement and reward ordering by observing toast DOM');
assert.match(runtimeSource, /rewardPresentationHolds: new Set\(\)/,
  'The achievement runtime must own reward presentation holds');
assert.ok(runtimeSource.includes('if (session.rewardPresentationHolds.size) return;'),
  'Queued Trophy Road rewards must stay queued while a presentation hold is active');
assert.match(viewSource, /turn:trophy-road-toast-shown/,
  'The achievement view must publish reward presentation explicitly');
assert.match(homeSource, /turn:home-shown/,
  'Home navigation must publish a real Home shown lifecycle event');
assert.match(homeReplaySource, /turn:support-home-feedback-started/,
  'Home reward replay must pause while support feedback owns the cue lane');
assert.match(homeReplaySource, /turn:support-home-feedback-ended/,
  'Home reward replay must resume after support feedback ends');
assert.doesNotMatch(homeReplaySource, /new MutationObserver/,
  'Home reward replay must use explicit presentation and Home lifecycle events rather than DOM observation');
assert.match(feedbackSource, /border-radius:\s*749\.25px/,
  'Challenge success feedback must use the compact pill presentation');
assert.match(feedbackSource, /turn-graduated-pill/,
  'LEARNER CAR GRADUATED feedback must reuse the thin compact pill geometry');
assert.match(feedbackSource, /var\(--turn-rarity-\$\{getVehiclePerk\('graduated'\)\.rarity\}\)/,
  'LEARNER CAR GRADUATED feedback wears GRADUATED’s rarity, LEGENDARY yellow (#1273)');
assert.match(feedbackSource, /turn-compact-race-pill--blue/,
  'Information pills keep the compact pill with a blue treatment');
// #1273: a pill a perk raises wears that perk's rarity, from the shared rarity tokens.
assert.match(feedbackSource, /const rarity = getVehiclePerk\(perkId\)\?\.rarity;\s*const normalizedTone = rarity \|\|/);
assert.match(feedbackSource, /\.turn-compact-race-pill--\$\{rarity\} \{\s*background: var\(--turn-rarity-\$\{rarity\}\) !important;\s*color: var\(--turn-ink\) !important;/);
assert.match(feedbackSource, /typeof globalThis\.MutationObserver !== 'function'/,
  'The shared pill lane must stay import-safe in partial DOM environments without MutationObserver');
assert.match(feedbackSource, /typeof globalThis\.requestAnimationFrame === 'function'/,
  'Compact race pills must tolerate partial DOM environments without requestAnimationFrame');
assert.doesNotMatch(feedbackSource, /revision=/,
  'The new support feedback module must not invent manual revision identities');

const normalized = normalizeSupportChallengeState({
  dryValidLaps: 6.9,
  lapsSinceChallengeProgress: 10.4,
  completed: ['winner:countryside', 'winner:countryside'],
  skipped: ['safety:airport']
});
assert.equal(normalized.dryValidLaps, 6);
assert.equal(normalized.lapsSinceChallengeProgress, 10);
assert.deepEqual(normalized.completed, ['winner:countryside']);

const memory = new Map();
const storage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value))
};
const store = createAchievementStore(storage);
const select = (options = {}) => selectSupportChallenge({ config, achievements: { store }, storage, ...options });
assert.equal(select().type, 'learning', 'The reading challenge precedes all procedural candidates');
assert.equal(select({ excluded: ['learning:how-to-play'] }).type, 'patrol');
assert.equal(isTrackUnlocked('midnight-city', storage), false);
assert.equal(isVehicleUnlocked('police', storage), false);
assert.equal(select({ excluded: ['learning:how-to-play', PATROL_CHALLENGE.key] }).type, 'safety',
  'Procedural challenges resume after both fixed challenges are resolved');
assert.equal(select({ includeFixed: false }), null, 'Procedural rerolls cannot skip the reading challenge');
assert.equal(select({ includeFixed: false, excluded: ['learning:how-to-play'] }), null,
  'An existing procedural challenge cannot reroll past a pending PATROL');
assert.equal(select({ includeFixed: false, excluded: ['learning:how-to-play', PATROL_CHALLENGE.key] }).type, 'safety',
  'Procedural rerolls resume after the fixed sequence is resolved');
assert.equal(isRaceSupportBonusId(`support:${PATROL_CHALLENGE.key}`), true);
assert.equal(normalizeSupportChallengeConfig({ enabled: true }).patrol.enabled, true,
  'Existing offline rules receive PATROL without a config-cache reset');
assert.equal(normalizeSupportChallengeConfig({ enabled: true }).excursion.enabled, true,
  'Existing offline rules receive EXCURSION without a config-cache reset');
const firstFixed = ['learning:how-to-play', PATROL_CHALLENGE.key];
const third = select({ excluded: firstFixed });
assert.equal(third.type, 'safety', 'Slot three remains a normal procedural challenge');
assert.equal(third.vehicleId, 'classic', 'The first EASY challenge can be raced before the car tiers unlock');
assert.equal(isVehicleUnlocked(third.vehicleId, storage), true);
assert.notEqual(select({ excluded: [...firstFixed, third.key], includeFixed: false })?.type, 'excursion',
  'Rerolling slot three must not consume it or select EXCURSION');
const firstThree = [...firstFixed, third.key];
assert.equal(select({ excluded: firstThree, completed: firstThree }).key, EXCURSION_CHALLENGE.key,
  'EXCURSION is fourth, after one completed procedural challenge');
assert.equal(select({ excluded: firstThree, completed: firstThree, includeFixed: false }), null,
  'Procedural selection cannot reroll past a pending EXCURSION');
const firstFour = [...firstThree, EXCURSION_CHALLENGE.key];
assert.equal(select({ excluded: firstFour, completed: firstFour }).type, 'safety',
  'Procedural selection resumes after EXCURSION');
assert.equal(select({ config: normalizeSupportChallengeConfig({ ...rawConfig, excursion: { enabled: false } }),
  excluded: firstThree, completed: firstThree }).type, 'safety', 'Live rules can disable EXCURSION');
assert.equal(isRaceSupportBonusId(`support:${EXCURSION_CHALLENGE.key}`), true);

// #1218: one cadence for every challenge. The fixed ones keep their places (DID YOU READ
// ALL OF IT?, PATROL, the first procedural challenge, EXCURSION), but each waits, like any
// other, for the same run of valid laps without a trophy after the one before it ends.
{
  const gap = config.offerAfterValidLapsWithoutTrophy;
  const run = { active: null, dryValidLaps: 0, completed: [] };
  const offers = [];
  for (let offer = 0; offer < 5; offer += 1) {
    let laps = 0;
    while (!supportChallengeOfferDue(run, config)) {
      run.dryValidLaps += 1;
      laps += 1;
    }
    run.active = select({ excluded: run.completed, completed: run.completed });
    offers.push(`${run.active.type} after ${laps} laps`);
    run.dryValidLaps += 3;
    assert.equal(supportChallengeOfferDue(run, config), false, 'Nothing else is offered while one is active');
    // Finishing it earns trophies, which starts the count again.
    run.completed.push(run.active.key);
    run.active = null;
    run.dryValidLaps = 0;
  }
  assert.deepEqual(offers, ['learning', 'patrol', 'safety', 'excursion', 'safety'].map((type) => `${type} after ${gap} laps`),
    'DID YOU READ ALL OF IT?, PATROL, slot three, EXCURSION and the next procedural challenge each follow a full gap');
  assert.equal(supportChallengeOfferDue({ dryValidLaps: gap - 0.5 }, config), false);
  assert.equal(supportChallengeOfferDue({}, config), false);
}
assert.match(source, /if \(!force && !supportChallengeOfferDue\(state, config\)\) return false;/,
  'Every challenge is offered on the one cadence');
assert.doesNotMatch(source, /getRewardPreviewChallenge\(candidate\)/,
  'PATROL and EXCURSION have no way around the cadence');
assert.equal(source.match(/finishActiveChallenge\(\);/g)?.length, 2,
  'A race challenge and HOW TO PLAY finish the same way, starting the count again');
assert.match(source, /trigger\.hidden = !challenge \|\| completionShowing;/,
  'A new challenge\'s button waits while Home shows the last one\'s completion');

// PATROL and EXCURSION preview EXPERT TRACKS: once it is unlocked neither is offered,
// and an active one is withdrawn.
const expertStore = { ...store, isRewardUnlocked: (id) => id === 'expert-tracks' || store.isRewardUnlocked(id) };
const selectAfterExpert = (options = {}) => select({ achievements: { store: expertStore }, ...options });
assert.equal(selectAfterExpert({ excluded: ['learning:how-to-play'] }).type, 'safety',
  'PATROL is not offered once EXPERT TRACKS is unlocked');
assert.equal(selectAfterExpert({ excluded: firstThree, completed: firstThree }).type, 'safety',
  'EXCURSION is not offered once EXPERT TRACKS is unlocked');
assert.match(source, /getRewardPreviewChallenge\(active\) && rewardPreviewRetired\(achievements\)\) return null/,
  'An active PATROL or EXCURSION is withdrawn once EXPERT TRACKS is unlocked');

// A preview is a trial without unlocks: while it runs the store unlocks no achievement
// and records no track progress. The challenge's own bonus still lands.
{
  const previewMemory = new Map();
  const previewStore = createAchievementStore({
    getItem: (key) => previewMemory.get(key) ?? null,
    setItem: (key, value) => previewMemory.set(key, String(value))
  });
  const previousRuntime = globalThis.__turnRuntime;
  globalThis.__turnRuntime = { state: { rewardPreview: { key: PATROL_CHALLENGE.key } } };
  try {
    assert.equal(previewStore.unlock('midnight-sprint', { trackId: 'midnight-city' }), null,
      'A preview lap cannot unlock an achievement');
    assert.equal(previewStore.addTrack('midnight-city'), false, 'A preview lap is not track progress');
    assert.ok(previewStore.grantBonus(`support:${PATROL_CHALLENGE.key}`, 25), 'The PATROL bonus still lands');
    globalThis.__turnRuntime.state.rewardPreview = null;
    assert.ok(previewStore.unlock('midnight-sprint', { trackId: 'midnight-city' }), 'Normal play unlocks again');
    assert.equal(previewStore.addTrack('midnight-city'), true);
  } finally {
    globalThis.__turnRuntime = previousRuntime;
  }
}

// Exercise the real preview lifecycle without any storage adapter: borrowing a
// locked reward must never require a write to achievement or selection storage.
for (const challenge of [PATROL_CHALLENGE, EXCURSION_CHALLENGE]) {
  const normal = { trackId: 'countryside', vehicleId: 'sedan', vehicleColor: '#123456', vehicleSecondaryColor: '#abcdef' };
  const raceState = { ...normal, running: false };
  const storageBefore = [...memory];
  let launches = 0;
  let failTrack = false;
  const preview = createRewardPreviewSession({
    state: raceState,
    raceSession: {
      leaveRace() { raceState.running = false; },
      async selectVehicle(selection, options) {
        assert.equal(options.persist, false);
        Object.assign(raceState, { vehicleId: selection.carId, vehicleColor: selection.color, vehicleSecondaryColor: selection.secondaryColor });
      },
      async startGame() { launches += 1; raceState.running = true; }
    },
    async activateTrack(trackId, options) {
      assert.equal(options.persist, false);
      if (failTrack && trackId === challenge.trackId) throw new Error('Track unavailable');
      raceState.trackId = trackId;
    },
    prepareAccess: () => ({ fullscreenPromise: Promise.resolve(false) }),
    showTrackIntro: async () => {}, hideHome() {}, showHome() {}
  });
  assert.equal(await preview.start(challenge), true);
  assert.equal(await preview.start(challenge), false, 'Double taps cannot create concurrent preview sessions');
  assert.equal(raceState.trackId, challenge.trackId);
  assert.equal(raceState.vehicleId, challenge.vehicleId);
  assert.equal(raceState.rewardPreview.key, challenge.key);
  assert.equal(raceState.rewardPreview.maxCompletedLaps, 2);
  assert.equal(raceState.rewardPreview.completedLaps, 0);
  await preview.restore();
  assert.equal(preview.active, false);
  for (const [key, value] of Object.entries(normal)) assert.equal(raceState[key], value);
  assert.equal(raceState.rewardPreview, null);
  assert.equal(await preview.start(challenge), true, 'An early leave can be retried');
  await preview.restore();
  failTrack = true;
  await assert.rejects(preview.start(challenge), /Track unavailable/);
  assert.equal(preview.active, false, 'A failed launch restores the normal session');
  assert.equal(raceState.trackId, normal.trackId);
  failTrack = false;
  assert.equal(await preview.start(challenge), true, 'A failed launch does not consume the preview');
  await preview.restore();
  assert.equal(launches, 3);
  assert.deepEqual([...memory], storageBefore);
  assert.equal(isTrackUnlocked(challenge.trackId, storage), false);
  assert.equal(isVehicleUnlocked(challenge.vehicleId, storage), false);
}

assert.equal(store.trophyTotal(), 0);
assert.equal(store.grantBonus('support:test', 5, { reason: 'support-test' })?.trophies, 5);
assert.equal(store.trophyTotal(), 5);
assert.equal(store.grantBonus('support:test', 5), null, 'A support bonus must be idempotent');
assert.equal(store.hasBonus('support:test'), true);
assert.equal(normalizeAchievementState(JSON.parse(memory.get('turn-achievements-v1'))).bonuses['support:test'].trophies, 5);

let requestedUrl = '';
let requestedOptions = null;
const fetched = await loadSupportChallengeConfig({
  storage,
  now: () => 12345,
  fetchImpl: async (url, options) => {
    requestedUrl = String(url);
    requestedOptions = options;
    return { ok: true, json: async () => rawConfig };
  }
});
assert.equal(fetched.enabled, true);
assert.ok(requestedUrl.includes(SUPPORT_CHALLENGE_CONFIG_URL));
assert.ok(requestedUrl.includes('fresh=12345'));
assert.equal(requestedOptions?.cache, 'no-store');
assert.ok(memory.get(SUPPORT_CHALLENGE_CONFIG_CACHE_KEY), 'Fetched rules must retain a last-known-good offline copy');

const uncached = await loadSupportChallengeConfig({
  storage: { getItem: () => null, setItem: () => { throw new Error('quota'); } },
  fetchImpl: async () => ({ ok: true, json: async () => rawConfig })
});
assert.equal(uncached.enabled, true, 'A cache write failure must not discard valid live challenge rules');
const offline = await loadSupportChallengeConfig({ storage, fetchImpl: async () => { throw new Error('offline'); } });
assert.equal(offline.enabled, true, 'Offline play must use the last known good rules');

console.log('TURN Trophy Road support challenge regression passed.');
