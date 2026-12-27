import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  DRIFT_LOCK_ENGAGE_SECONDS,
  DRIFT_LOCK_RELEASE_SECONDS,
  DRIFT_LOCK_RECHARGE_MULTIPLIER,
  REGULAR_DRIFT_RECHARGE_BLEND,
  advanceDriftLockAmount,
  driftThrottleForLock,
  pointerUsesDriftLock,
  resolveDriftBoostRechargeMultiplier
} from '../../turn/input/drift-lock.js';
import {
  BOOST_OVERCHARGE_MAX_WIDTH,
  BOOST_OVERCHARGE_PHASE,
  advanceBoostOvercharge,
  boostOverchargeVisualWidth,
  qualifiesForBoostOvercharge,
  resolveBoostSlipAngle,
  BOOST_OVERCHARGE_MAX_SECONDS,
  transferBoostAcrossShift
} from '../../turn/input/boost-overcharge.js';
import { updateVehiclePhysicsState } from '../../turn/vehicle/physics.js';
import { PRECISION_OVERCHARGE_SPEND_SCALE, consumeBoostTank } from '../../turn/input/boost-tank.js';
import { spokenRivalCount } from '../../turn/ui/race-announcements.js';
import { lapAnnouncementPriorityMs } from '../../turn/ui/race-speech.js';

assert.equal(spokenRivalCount(1), 'one rival');
assert.equal(spokenRivalCount(4), 'four rivals');
assert.ok(
  lapAnnouncementPriorityMs('Lap. First. One minute, fifteen point three four six seconds.') >= 5000,
  'A full lap summary needs a conservative uninterrupted VoiceOver window'
);
assert.ok(
  lapAnnouncementPriorityMs('Lap void. Stay on the track.') >= 3200,
  'A void-lap summary also needs priority over live race updates'
);

const driftLockGeometry = {
  driftActive: true,
  padLeft: 100,
  padTop: 50,
  padHeight: 200,
  bubbleWidth: 60
};
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 50, pointerY: 80 }), true);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 104, pointerY: 80 }), true);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 105, pointerY: 80 }), false);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 21, pointerY: 80 }), false);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 50, pointerY: 37 }), false);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 50, pointerY: 127 }), false);
assert.equal(pointerUsesDriftLock({ ...driftLockGeometry, pointerX: 50, pointerY: 80, driftActive: false }), false);
const rightDriftLockGeometry = {
  ...driftLockGeometry,
  padRight: 300,
  lockSide: 'right'
};
assert.equal(pointerUsesDriftLock({ ...rightDriftLockGeometry, pointerX: 296, pointerY: 80 }), true);
assert.equal(pointerUsesDriftLock({ ...rightDriftLockGeometry, pointerX: 350, pointerY: 80 }), true);
assert.equal(pointerUsesDriftLock({ ...rightDriftLockGeometry, pointerX: 295, pointerY: 80 }), false);
assert.equal(pointerUsesDriftLock({ ...rightDriftLockGeometry, pointerX: 379, pointerY: 80 }), false);
assert.equal(advanceDriftLockAmount(0, true, DRIFT_LOCK_ENGAGE_SECONDS / 2), 0.5);
assert.equal(advanceDriftLockAmount(0.5, true, DRIFT_LOCK_ENGAGE_SECONDS / 2), 1);
assert.equal(advanceDriftLockAmount(1, false, DRIFT_LOCK_RELEASE_SECONDS / 2), 0.5);
assert.equal(advanceDriftLockAmount(0.5, false, DRIFT_LOCK_RELEASE_SECONDS / 2), 0);
assert.equal(driftThrottleForLock(0), 1);
assert.equal(driftThrottleForLock(0.5), 0.5);
assert.equal(driftThrottleForLock(1), 0);
assert.equal(REGULAR_DRIFT_RECHARGE_BLEND, 0.5);
assert.equal(DRIFT_LOCK_RECHARGE_MULTIPLIER, 3.6);
assert.equal(resolveDriftBoostRechargeMultiplier({ driftHeld: false, driftLockAmount: 1, lockedMultiplier: 2.4 }), 0);
// Legacy helper calls remain deterministic for older callers.
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({ driftHeld: true, driftLockAmount: 0, lockedMultiplier: 2.4 }) - 1.7) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({ driftHeld: true, driftLockAmount: 0.5, lockedMultiplier: 2.4 }) - 2.05) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({ driftHeld: true, driftLockAmount: 1, lockedMultiplier: 2.4 }) - 2.4) < 1e-12);
// Production balance restores the old ordinary DRIFT rate and makes LOCK use the former Rally perk rate.
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({
  driftHeld: true,
  driftLockAmount: 0,
  lockedMultiplier: 2.4,
  lockCeilingMultiplier: 3.6
}) - 2.4) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({
  driftHeld: true,
  driftLockAmount: 0.5,
  lockedMultiplier: 2.4,
  lockCeilingMultiplier: 3.6
}) - 3.0) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({
  driftHeld: true,
  driftLockAmount: 1,
  lockedMultiplier: 2.4,
  lockCeilingMultiplier: 3.6
}) - 3.6) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({
  driftHeld: true,
  driftLockAmount: 0,
  lockedMultiplier: 3.6,
  lockCeilingMultiplier: 3.6
}) - 3.6) < 1e-12);
assert.ok(Math.abs(resolveDriftBoostRechargeMultiplier({
  driftHeld: true,
  driftLockAmount: 1,
  lockedMultiplier: 3.6,
  lockCeilingMultiplier: 3.6
}) - 3.6) < 1e-12);

assert.equal(resolveBoostSlipAngle({ heading: 0, velocity: { x: 0, z: 20 } }), 0);
assert.ok(Math.abs(resolveBoostSlipAngle({ heading: 0, velocity: { x: 20, z: 0 } }) - Math.PI / 2) < 1e-12);
assert.ok(Math.abs(resolveBoostSlipAngle({ heading: 0, velocity: { x: 0, z: -20 } }) - Math.PI) < 1e-12,
  'A backwards spin must retain its full slip angle instead of folding back toward zero');
assert.equal(qualifiesForBoostOvercharge({
  driftHeld: true,
  speed: 14,
  slipAngle: 10 * Math.PI / 180
}), true, 'Overcharge should engage at the documented speed and slip thresholds');
assert.equal(qualifiesForBoostOvercharge({ driftHeld: false, speed: 40, slipAngle: Math.PI / 2 }), false);

const halfBuiltOvercharge = advanceBoostOvercharge({
  dt: 0.9,
  zone: 'drift',
  qualifyingDrift: true
});
assert.ok(Math.abs(halfBuiltOvercharge.amount - 0.5) < 1e-12);
assert.equal(halfBuiltOvercharge.phase, BOOST_OVERCHARGE_PHASE.BUILDING);
const caughtOvercharge = advanceBoostOvercharge({
  ...halfBuiltOvercharge,
  dt: 4,
  zone: 'gas'
});
assert.equal(caughtOvercharge.amount, halfBuiltOvercharge.amount,
  'GAS must freeze caught Overcharge without silently draining it');
const peakedOvercharge = advanceBoostOvercharge({
  ...caughtOvercharge,
  dt: 0.9,
  zone: 'drift',
  qualifyingDrift: true
});
assert.equal(peakedOvercharge.amount, 1);
assert.equal(peakedOvercharge.phase, BOOST_OVERCHARGE_PHASE.DECAYING);
assert.equal(peakedOvercharge.peaked, true);
const consumedOvercharge = advanceBoostOvercharge({
  ...peakedOvercharge,
  dt: 0.6,
  zone: 'boost',
  consuming: true
});
assert.equal(consumedOvercharge.amount, 0);
// #1282: PRECISION makes OVERCHARGE last five times as long when SPENT. It never
// stretches the leak before that: loose OVERCHARGE leaks in the ordinary eight seconds
// with or without it, SHIFT-made OVERCHARGE included.
const looseLeak = advanceBoostOvercharge({ amount: 1, phase: BOOST_OVERCHARGE_PHASE.DECAYING, dt: 8 });
assert.equal(looseLeak.amount, 0, 'Loose OVERCHARGE leaks in eight seconds, PRECISION or not');
assert.equal(advanceBoostOvercharge({ amount: 1, dt: 24, zone: 'gas' }).amount, 1, 'Caught OVERCHARGE holds on GAS');
function shiftOvercharge() {
  const shifted = transferBoostAcrossShift({ charge: 1, fromSeconds: 2.92 * 1.5, toSeconds: 2.3 * 1.5,
    fromPower: 1, toPower: 2, overchargeOn: true });
  let state = { amount: shifted.overcharge, phase: BOOST_OVERCHARGE_PHASE.DECAYING };
  let seconds = 0;
  for (const [zone, frames] of [['gas', 240], ['drift', 360], ['', Infinity]]) {
    for (let frame = 0; frame < frames && state.amount > 0; frame += 1) {
      state = advanceBoostOvercharge({ ...state, dt: 1 / 120, zone, qualifyingDrift: zone === 'drift' });
      if (zone !== 'gas') seconds += 1 / 120;
    }
  }
  return { start: shifted.overcharge, seconds };
}
const shiftLeak = shiftOvercharge();
assert.equal(shiftLeak.start, 1, 'VAN 4/5 → 3/5 with more BOOST POWER makes a full OVERCHARGE');
assert.ok(Math.abs(shiftLeak.seconds - 8) < 0.02, `SHIFT-made loose OVERCHARGE leaks in 8 s (${shiftLeak.seconds.toFixed(2)})`);
// SPENT: a full OVERCHARGE lasts 0.6 s of BOOST, or 3 s with PRECISION, whether it was
// caught or still loose when BOOST began. The base tank drains as before after it.
assert.equal(PRECISION_OVERCHARGE_SPEND_SCALE, 5);
function spend(spendScale, phase) {
  const tank = { charge: 1, overcharge: 1, converted: 0, burningOvercharge: false, overchargePhase: phase };
  let overchargeSeconds = 0;
  while (tank.overcharge > 1e-9 && overchargeSeconds < 5) {
    consumeBoostTank(tank, 1 / 120, 4, 1, spendScale);
    overchargeSeconds += 1 / 120;
  }
  return { overchargeSeconds, charge: tank.charge };
}
for (const phase of [BOOST_OVERCHARGE_PHASE.BUILDING, BOOST_OVERCHARGE_PHASE.DECAYING]) {
  const ordinary = spend(1, phase);
  const precise = spend(PRECISION_OVERCHARGE_SPEND_SCALE, phase);
  assert.ok(Math.abs(ordinary.overchargeSeconds - BOOST_OVERCHARGE_MAX_SECONDS) < 0.01, `Ordinary SPEND: ${ordinary.overchargeSeconds.toFixed(2)} s`);
  assert.ok(Math.abs(precise.overchargeSeconds - 5 * BOOST_OVERCHARGE_MAX_SECONDS) < 0.01, `PRECISION SPEND (${phase}): ${precise.overchargeSeconds.toFixed(2)} s`);
  assert.ok(precise.charge > 0.999, 'The base tank is untouched while OVERCHARGE is SPENT');
}
const plainSpendTank = { charge: 1, overcharge: 0, converted: 0 };
const preciseSpendTank = { charge: 1, overcharge: 0, converted: 0 };
consumeBoostTank(plainSpendTank, 1, 4, 1, 1);
consumeBoostTank(preciseSpendTank, 1, 4, 1, PRECISION_OVERCHARGE_SPEND_SCALE);
assert.deepEqual(preciseSpendTank, plainSpendTank, 'Ordinary BOOST SPEND is unchanged by PRECISION');
assert.equal(advanceBoostOvercharge({ dt: 1, buildDt: 0, zone: 'drift', qualifyingDrift: true }).amount, 0,
  'A frame between canonical scoring samples cannot invent recharge time');
assert.equal(advanceBoostOvercharge({ dt: 0.01, buildDt: 0.9, zone: 'drift', qualifyingDrift: true }).amount, 0.5,
  'The actual scoring time, not render-frame duration, determines recharge');
assert.equal(consumedOvercharge.phase, BOOST_OVERCHARGE_PHASE.READY);
assert.equal(boostOverchargeVisualWidth(1), BOOST_OVERCHARGE_MAX_WIDTH);

class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vec3(this.x, this.y, this.z); }
  dot(other) { return this.x * other.x + this.y * other.y + this.z * other.z; }
  addScaledVector(other, scale) { this.x += other.x * scale; this.y += other.y * scale; this.z += other.z * scale; return this; }
  multiplyScalar(scale) { this.x *= scale; this.y *= scale; this.z *= scale; return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
}

const [
  index,
  releaseSource,
  app,
  controls,
  positionLayout,
  raceSpeech,
  css,
  gameplayCss,
  semanticCss,
  positionCss,
  analogGas,
  spectate,
  mainSource
] = await Promise.all([
  fs.readFile(new URL('../../turn/index.html', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/release.json', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/app.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/ui/gameplay-controls.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/ui/race-position-layout.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/ui/race-speech.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/drive-pad.css', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/gameplay-v2.css', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/design-semantic.css', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/position-hud-r83.css', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/input/analog-gas.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/ui/spectate.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../../turn/main.js', import.meta.url), 'utf8')
]);

const release = JSON.parse(releaseSource);
assert.match(index, new RegExp(`TURN v${release.version.replaceAll('.', '\\.')} · Build ${release.id.replaceAll('.', '\\.')}`));
assert.match(index, new RegExp(`drive-pad\\.css\\?build=${release.cacheKey}`));
assert.match(index, new RegExp(`gameplay-v2\\.css\\?build=${release.cacheKey}`));
assert.match(index, new RegExp(`gameplay-v2\\.css\\?build=${release.cacheKey}&revision=r217-drift-lock-design`),
  'The Boost gradient fix must bypass stale production CSS caches');
assert.match(index, new RegExp(`drive-pad\\.css\\?build=${release.cacheKey}&revision=r217-drift-lock-design`),
  'The connected LOCK geometry must bypass stale production CSS caches');
assert.match(index, new RegExp(`position-hud-r83\\.css\\?build=${release.cacheKey}`));
assert.ok(
  index.indexOf('gameplay-v2.css') < index.indexOf('position-hud-r83.css'),
  'The topbar position override must load after the legacy gameplay HUD rules'
);
assert.match(app, /race-position-layout\.js/, 'The production module graph must install the position layout after gameplay controls');
assert.match(app, /gameplay-controls\.js\?revision=r255-flow-shift-accessibility/,
  'The recovery-safe FLOW SHIFT control must bypass stale production module caches');
assert.match(app, /installRaceSpeech\(\)/, 'The production graph must install concise race speech before the runtime starts');
assert.ok(
  app.indexOf('./ui/gameplay-controls.js') < app.indexOf('./ui/race-speech.js')
    && app.indexOf('./ui/race-speech.js') < app.indexOf('./main.js'),
  'Race speech must wrap the position setter after controls create it and before the runtime publishes positions'
);
assert.match(positionLayout, /positionHud\.classList\.add\('chip'\)/, 'Race position must use the same chip component as the other topbar stats');
assert.match(positionLayout, /lapChip\.after\(positionHud\)/, 'Race position must sit immediately after LAP');
assert.doesNotMatch(positionLayout, /innerHTML|replaceChildren/, 'Moving the HUD must preserve the live position value node captured by gameplay controls');
assert.match(positionCss, /\.stats \.race-position-hud \{[\s\S]*position: relative;/, 'Race position must no longer float over the car');
assert.match(positionCss, /\.race-position-hud\[hidden\][\s\S]*visibility: hidden;/, 'The top row must reserve the position slot before a lap starts');
assert.match(positionCss, /\.stats \.chip:nth-child\(3\)/, 'The third compact chip slot must belong to POSITION');
assert.match(positionCss, /\.stats \.chip:nth-child\(5\)/, 'TIME and BEST must remain sized after inserting POSITION');
assert.match(positionCss, /\.turn-sr-only \{[\s\S]*clip: rect\(0 0 0 0\)/, 'Dedicated announcers must stay visually hidden without leaving the accessibility tree');
assert.match(positionCss, /prefers-reduced-motion: reduce/, 'Position-change feedback must respect reduced motion');
assert.match(raceSpeech, /const positionAnnouncer = createAnnouncer\('race-position-announcer', 'polite'\)/, 'Passing updates must yield to other race audio');
assert.match(raceSpeech, /const contextAnnouncer = createAnnouncer\('race-context-announcer', 'polite'\)/, 'Start-line rival context must use a separate polite channel');
assert.match(raceSpeech, /positionLabel\?\.setAttribute\('aria-hidden', 'true'\)/, 'The visual POSITION label must not be repeated beside its spoken value');
assert.match(raceSpeech, /`Position, \$\{spokenPosition\(normalizedPosition, normalizedTotal\)\}`/, 'The visible 1/5 value must remain inspectable as first of five');
assert.match(raceSpeech, /lastPosition == null && !lapPriorityActive\(\)\) announcedPosition = normalizedPosition/, 'Initial placement must stay quiet outside lap-summary handoffs');
assert.match(raceSpeech, /if \(normalizedPosition === lastPosition\) return;\s+cancelPosition\(\);/, 'Only a change of place restarts the wait');
assert.match(raceSpeech, /if \(lastPosition !== announcedPosition\) \{\s+positionTimer = window\.setTimeout\(flushPendingPosition, POSITION_STABLE_MS\)/, 'A brief pass and return must stay quiet');
assert.match(raceSpeech, /setLiveAnnouncement\(positionAnnouncer, ordinalWord\(lastPosition\)\)/, 'The deferred handoff must announce only the latest ordinal');
assert.match(raceSpeech, /beginLapPriority\(lapResultAnnouncement\(event\.detail\), event\.detail\?\.position\)/, 'A valid lap result must start the speech priority window from the finishing place');
assert.match(raceSpeech, /beginLapPriority\(lapVoidAnnouncement\(event\.detail\?\.reason\)\)/, 'A void lap must receive the same priority over live position changes');
assert.match(raceSpeech, /if \(!lapPriorityActive\(\)\) \{[\s\S]*spokenRivalCount\(rivalCount\)/, 'Next-lap rival context must not slip into an active lap summary');
assert.doesNotMatch(raceSpeech, /LAP_RESULT_HANDOFF_MS|suppressPositionUntil/, 'The retired 450 ms suppression must not return');
assert.match(raceSpeech, /reason === 'lap-started'/, 'Rival count must remain tied to crossing the start line');
assert.doesNotMatch(raceSpeech, /VoiceOver|screenReader|blindMode|userAgent/i, 'The same race information must remain available without detecting disability');
assert.match(controls, /className = 'drive-pad'/, 'Gameplay controls must create one unified drive pad');
assert.match(controls, /Double tap and hold, then slide between GAS, DRIFT, BOOST, and BRAKE/, 'The drive group must explain its continuous VoiceOver gesture');
assert.match(controls, /While holding BRAKE, slide outward into REVERSE/,
  'The drive group must explain the separate attached REVERSE gesture');
assert.match(controls, /DRIFT charges BOOST; after the bar is full, it builds OVERCHARGE/);
assert.match(controls, /GAS\.[^\n]*Catches and holds OVERCHARGE/);
assert.match(controls, /BOOST spends OVERCHARGE before normal BOOST/);
assert.match(controls, /caught and held with GAS/,
  'The accessible meter must use the same catch-and-hold vocabulary as the guide');
assert.match(controls, /drivePad\.append\(driveTop, gasButton, brakeButton\)/, 'BRAKE must remain inside the same continuous drive surface');
assert.match(controls, /driveStack\.append\(driftLockBubble, drivePad, reverseBubble, shiftBubble, shiftStatus\)/,
  'REVERSE must attach outside the drive surface alongside its contextual controls');
assert.match(controls, /topDriveZoneAt\(x, controlHandedness\)/,
  'Top drive pad must split into Drift and Boost according to the selected handedness');
assert.match(controls, /y >= BRAKE_ZONE_START\) return 'brake'/, 'Bottom drive pad must map to stopping-only BRAKE');
assert.match(controls, /return 'gas'/, 'Middle drive pad must map to Gas');
assert.match(controls, /const forwardDrive = nextZone === 'gas' \|\| nextZone === 'drift' \|\| nextZone === 'boost'/, 'Only forward-driving zones may keep gas engaged');
assert.match(controls, /globalThis\.__turnAnalogGas = forwardDrive \? forwardThrottle : 0/,
  'Brake must release gas while the smooth binary LOCK transition may reduce it');
assert.match(controls, /globalThis\.__turnDriftHeld = nextZone === 'drift'/, 'Drift zone must add drift to gas');
assert.match(controls, /pointerUsesDriftLock\(\{/,
  'The external bubble must own a dedicated forgiving hit target');
assert.match(controls, /driftActive: driveZone === 'drift'/,
  'LOCK must only become available after the player has engaged DRIFT');
assert.match(controls, /if \(lockRequested\) return \{ zone: 'drift', lockRequested: true, shiftRequested: false, reverseRequested: false \}/,
  'Entering the bubble must keep DRIFT held while switching binary LOCK on');
assert.match(controls, /advanceDriftLockAmount\(/,
  'The binary target must use a short mechanical transition instead of snapping');
assert.match(controls, /globalThis\.__turnDriftLockAmount = lockCanRun \? driftLockAmount : 0/,
  'The smoothed LOCK amount must be published for vehicle physics');
assert.match(controls, /driftThrottleForLock\(driftLockAmount\)/,
  'Gas must fade out over the same short LOCK transition');
assert.match(controls, /resolveDriftBoostRechargeMultiplier\(\{/,
  'Boost recharge must be owned by the standard-versus-LOCK DRIFT balance rule');
assert.match(controls, /BOOST_TANK_DURATION_MULTIPLIER = 1\.5/,
  'Every Boost tank must last 50 percent longer after passive recharge removal');
assert.match(controls, /DRIFT_RECHARGE_MULTIPLIER = 2\.4/,
  'Ordinary DRIFT must restore the former default recharge rate');
assert.match(controls, /lockCeilingMultiplier: DRIFT_LOCK_RECHARGE_MULTIPLIER/,
  'LOCK recharge must use the shared 3.6x ceiling');
assert.doesNotMatch(controls, /__turnDriftHeld \? getDriftRechargeMultiplier\(\) : 1/,
  'Boost must no longer refill passively outside DRIFT');
assert.doesNotMatch(controls, /Advanced DRIFT|turn:advanced-drift-change/,
  'Binary LOCK must be standard behavior without an experimental setting');
assert.match(controls, /boostRequested = nextZone === 'boost'/, 'Boost zone must add boost to gas');
assert.match(controls, /runtimeState\.touchBrake = Boolean\(active\)/, 'The unified BRAKE zone must drive stopping physics');
assert.match(controls, /runtimeState\.touchReverse = Boolean\(active\)/, 'The attached R control must own explicit reverse input');
assert.match(controls, /brakeButton\.classList\.toggle\('is-active', nextZone === 'brake'\)/, 'Brake must receive the same active-state treatment as every other zone');
assert.match(controls, /pointerdown'[\s\S]*capture: true/, 'The unified pad must own the gesture before the legacy standalone brake listener');
assert.match(controls, /event\.stopPropagation\(\)/, 'The continuous pad gesture must not leak into the old per-button pointer handler');
assert.match(controls, /boostRequested && !boostExhausted/, 'Boost must stay locked while the thumb remains in Boost after exhaustion');
assert.match(controls, /boostOvercharge > 0 \|\| boostCharge > 0\.001/,
  'Tiny Overcharge remainders must keep flowing through the state machine until they reach zero');
assert.match(controls, /previousZone === 'boost' && nextZone !== 'boost'\) boostExhausted = false/, 'Leaving Boost for any other drive zone must re-arm Boost without requiring pointer release');
assert.match(controls, /brakeButton\.textContent = 'Brake'/, 'The integrated BRAKE control must no longer imply automatic reverse');
assert.match(controls, /function refillBoost\(\)/, 'Gameplay controls must expose one reset-safe boost refill path');
assert.match(controls, /let boostCharge = 1;/, 'Boost must still begin full even though passive recharge is removed');
assert.match(controls, /boostCharge = 1;\s*previousBoostCharge = 1;\s*boostExhausted = false;/s, 'Restarting must fully refill and unlock boost without creating a recharge transition');
assert.match(controls, /const reason = event\.detail\?\.reason;[\s\S]*if \(reason === 'race-reset'\) refillBoost\(\)/,
  'The race reset event must refill boost');
assert.match(controls, /globalThis\.__turnRefillBoost = refillBoost/, 'Boost refill must remain reusable by the runtime');
assert.match(controls, /becameEmpty = previousBoostCharge > 0\.001 && boostCharge <= 0\.001/, 'Empty feedback must trigger on the actual depletion transition');
assert.match(controls, /becameFull = previousBoostCharge < 0\.999 && boostCharge >= 0\.999/, 'Full feedback must trigger only when recharge crosses the full threshold');
assert.match(controls, /flashBoostHud\('is-boost-empty-flash'\)/, 'Empty boost must trigger its distinct HUD feedback class');
assert.match(controls, /flashBoostHud\('is-boost-full-flash'\)/, 'Full boost must trigger its distinct HUD feedback class');
assert.match(css, /--turn-drive-pad-rows: 32% 44% 24%;[\s\S]*grid-template-rows: var\(--turn-drive-pad-rows\)/, 'The integrated surface must preserve a large Gas zone and a reachable bottom Brake zone');
assert.match(css, /place-items: center/, 'Drive-zone labels must be vertically and horizontally centered');
assert.doesNotMatch(css, /content: "LEAVE"/, 'An exhausted Boost under the thumb carries no label; leaving the zone still re-arms it (#1200)');
assert.match(css, /\.drive-pad \.drive-brake-zone \{/, 'BRAKE must be styled as an internal drive-pad zone');
assert.match(css, /\.drive-brake-zone\.is-active/, 'Brake must have visible active feedback');
assert.match(css, /\.drive-lock-bubble \{[\s\S]*right: calc\(100% - 3px\);[\s\S]*background: var\(--turn-control-lock\)/,
  'LOCK must be a separate bubble attached outside the left edge of the pad');
assert.match(css, /\.drive-stack\.is-drift-ready \.drive-lock-bubble \{[\s\S]*opacity: 1;[\s\S]*scaleX\(1\)/,
  'The LOCK bubble must animate quickly into view while DRIFT is held');
assert.match(css, /\.drive-lock-bubble \{[\s\S]*height: calc\(32% \+ 4\.08px\)/,
  'The LOCK bubble bottom border must share the lower edge of the DRIFT row divider');
assert.doesNotMatch(css, /drift-lock-row-offset/,
  'LOCK and SHIFT must use the exact grid seams instead of overlapping row offsets');
assert.match(css, /\.drive-stack\.is-drift-ready \.drive-pad \{[\s\S]*border-top-left-radius: 0;/,
  'The pad must drop its upper-left radius while LOCK is attached');
assert.match(css, /\.drive-stack\.is-drift-locking \.drive-lock-bubble \{[\s\S]*var\(--turn-control-overcharge\)/,
  'The bubble must visibly confirm the binary LOCK state in purple');
assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.drive-lock-bubble/,
  'The bubble reveal must respect reduced-motion preferences');
assert.match(gameplayCss, /\.boost-hud i \{[\s\S]*box-shadow: 2\.25px 0 0 var\(--turn-shadow-color\);/, 'Boost charge must have a high-contrast ink edge at the live fill level');
assert.match(gameplayCss, /\.boost-hud\.is-drift-charging i \{[\s\S]*linear-gradient\(90deg, #38d9ff, #8ce99a\)/,
  'Ordinary DRIFT recharge must show the Boost gradient from blue to green');
assert.match(gameplayCss, /\.boost-hud\.is-drift-locking i \{[\s\S]*linear-gradient\(90deg, #8b5cf6, #8ce99a\)/,
  'LOCK must change the existing Boost gradient from purple to green');
assert.match(semanticCss, /\.boost-hud\.is-drift-locking i \{[\s\S]*#8b5cf6[\s\S]*!important/,
  'The semantic !important layer must define LOCK after ordinary DRIFT so it cannot mask the purple state');
assert.match(controls, /setProperty\('background', DRIFT_LOCK_BOOST_GRADIENT, 'important'\)/,
  'Runtime LOCK feedback must also survive stale semantic CSS precedence');
assert.match(controls, /boostHud\.innerHTML = '<span>BOOST<\/span>/,
  'The Boost HUD label must stay BOOST instead of becoming a second LOCK meter');
assert.match(mainSource, /driftLock: globalThis\.__turnDriftLockAmount \|\| 0/,
  'The production runtime must pass the smoothed binary LOCK value into vehicle physics');
assert.match(gameplayCss, /\.boost-hud\.is-boost-full-flash/, 'Boost HUD must visibly react when recharge reaches full capacity');
assert.match(gameplayCss, /\.boost-hud\.is-boost-empty-flash/, 'Boost HUD must react distinctly when the tank becomes empty');
assert.match(gameplayCss, /@keyframes turn-boost-full-flash/, 'Full boost feedback must have its own animation');
assert.match(gameplayCss, /@keyframes turn-boost-empty-flash/, 'Empty boost feedback must have a distinct animation');
assert.match(gameplayCss, /prefers-reduced-motion: reduce/, 'Boost feedback must respect reduced-motion preferences');
assert.match(controls, /boostHud\.setAttribute\('role', 'meter'\)/,
  'The visual Boost and Overcharge bar must expose meter semantics');
assert.match(controls, /boostHud\.setAttribute\('aria-valuemax', '120'\)/,
  'The accessible meter range must include the visible 20 percent Overcharge extension');
assert.match(controls, /boostHud\.setAttribute\('aria-valuetext', ariaValueText\)/,
  'The meter must expose whether Overcharge is building, leaking, caught or being used');
assert.doesNotMatch(analogGas, /pointerdown/, 'Legacy analog gas pointer handling must stay retired');
assert.doesNotMatch(spectate, /updateBoostZoneHaptic/, 'Spectator UI must not own obsolete gas-zone pointer state');

const forward = new Vec3(0, 0, 1);
const right = new Vec3(1, 0, 0);
const trackSample = { point: new Vec3(), tangent: forward.clone(), normal: right.clone() };
const state = {
  position: new Vec3(), velocity: new Vec3(0, 0, 5), touchGas: true, touchBrake: true, touchReverse: false,
  throttle: 0, brake: 0, reverse: 0, steering: 0, driftAmount: 0, heading: 0, progress: 0,
  lastProgress: 0, nearestTrackIndex: 0, trackDistance: 0, offRoad: false, speed: 5
};
const physicsArgs = {
  state, dt: 0.1, updateMotionInput: () => {},
  findNearestTrack: () => ({ index: 0, distance: 0, sample: trackSample }),
  getForward: () => forward.clone(), getRight: () => right.clone(),
  trackWidth: 27, trackSampleCount: 100, maxSpeed: 80, analogGas: 1, boostActive: true, driftHeld: false,
  vehicleTuning: { accelerationMultiplier: 1, controlMultiplier: 1, driftEngineMultiplier: 0.93, driftDragAdd: 0.085, boostPowerMultiplier: 1, boostSpeedMultiplier: 1.32 }
};

updateVehiclePhysicsState(physicsArgs);
assert.equal(state.velocity.z, 0, 'BRAKE must stop forward motion at zero');
updateVehiclePhysicsState(physicsArgs);
assert.equal(state.velocity.z, 0, 'Holding BRAKE after stopping must not engage reverse');
state.touchReverse = true;
updateVehiclePhysicsState(physicsArgs);
assert.ok(state.velocity.z < -0.1, 'The explicit R control must engage reverse');
for (let i = 0; i < 100; i += 1) updateVehiclePhysicsState(physicsArgs);
assert.ok(state.velocity.z >= -(80 * 0.32 + 0.5), 'Reverse must stay capped well below forward top speed');

function runDriftLock(lockAmount) {
  const driftState = {
    position: new Vec3(), velocity: new Vec3(0, 0, 30), touchGas: false, touchBrake: false,
    throttle: 0, brake: 0, steering: 1, driftAmount: 0.7, heading: 0, progress: 0,
    lastProgress: 0, nearestTrackIndex: 0, trackDistance: 0, offRoad: false, speed: 30
  };
  updateVehiclePhysicsState({
    ...physicsArgs,
    state: driftState,
    analogGas: driftThrottleForLock(lockAmount),
    boostActive: false,
    driftHeld: true,
    driftLock: lockAmount
  });
  return driftState;
}

const ordinaryDrift = runDriftLock(0);
const fullLockDrift = runDriftLock(1);
assert.equal(ordinaryDrift.driftLockAmount, 0);
assert.equal(fullLockDrift.driftLockAmount, 1);
assert.ok(
  Math.abs(fullLockDrift.heading) > Math.abs(ordinaryDrift.heading),
  'LOCK must increase yaw authority for a larger slip angle'
);
assert.ok(
  Math.abs(fullLockDrift.velocity.x) > Math.abs(ordinaryDrift.velocity.x),
  'LOCK must preserve and strengthen the lateral slide'
);
assert.ok(
  fullLockDrift.speed < ordinaryDrift.speed,
  'Full LOCK must release gas and add modest handbrake drag'
);

// TURBO changes the canonical BOOST contribution, including its speed headroom,
// without multiplying ordinary engine propulsion or the car's unboosted limit.
function boostStep(installedPerkId, boostActive, initialSpeed = 20, boostOvercharge = 0) {
  const boosted = {
    ...state, vehicleId: 'convertible', vehicleInstalledPerkId: installedPerkId,
    position: new Vec3(), velocity: new Vec3(0, 0, initialSpeed),
    touchGas: true, touchBrake: false, touchReverse: false,
    steering: 0, heading: 0, driftAmount: 0, speed: initialSpeed
  };
  updateVehiclePhysicsState({ ...physicsArgs, state: boosted, dt: 0.00001, boostActive, boostOvercharge });
  return boosted.speed;
}
const coasting = boostStep('', false);
const ordinaryBoost = boostStep('', true);
const turboBoost = boostStep('turbo', true);
assert.ok(Math.abs((turboBoost - coasting) / (ordinaryBoost - coasting) - 2) < 0.00001,
  'TURBO adds 2 times ordinary BOOST propulsion through the real physics path');
// OVERCHARGE keeps its own +20%: an OVERCHARGED TURBO burn composes to 2.4×, never baked in.
assert.ok(Math.abs((boostStep('turbo', true, 20, 1) - coasting) / (ordinaryBoost - coasting) - 2.4) < 0.00001,
  'OVERCHARGED TURBO is 2 × 1.2 = 2.4 times ordinary BOOST');
assert.ok(Math.abs((boostStep('', true, 20, 1) - coasting) / (ordinaryBoost - coasting) - 1.2) < 0.00001,
  'OVERCHARGE alone stays 1.2 times ordinary BOOST');
assert.equal(boostStep('turbo', false), coasting, 'TURBO does not change ordinary GAS');
assert.ok(Math.abs(boostStep('turbo', true, 200) - 80 * (1 + 0.32 * 2)) < 1e-9,
  'Only the BOOST speed bonus is multiplied');
assert.equal(boostStep('turbo', false, 200), boostStep('', false, 200));

// The controller's only OVERCHARGE step leaks at the ordinary rate, and PRECISION's
// scale rides the BOOST SPEND instead (#1282). SHIFT hands its OVERCHARGE to that same
// step as loose (DECAYING) pressure.
assert.equal(controls.match(/advanceBoostOvercharge\(\{/g)?.length, 1);
assert.doesNotMatch(controls, /decayMultiplier/);
assert.match(controls, /const overchargeSpendScale = precision \? PRECISION_OVERCHARGE_SPEND_SCALE : 1;/);
assert.match(controls, /consumeBoostTank\(boostTank, dt, getBoostDrainSeconds\(\), [^;]*, overchargeSpendScale\);/);
assert.match(controls, /boostOvercharge = transfer\.overcharge;\n\s*boostOverchargePhase = BOOST_OVERCHARGE_PHASE\.DECAYING;/);

console.log(`TURN ${release.id} connected DRIFT LOCK, 50% larger Boost tanks, 2.4x→3.6x recharge balance, reliable LOCK gradient, restart refill and separate reverse passed.`);
