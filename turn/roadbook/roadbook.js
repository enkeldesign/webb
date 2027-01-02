import { achievementRewardText } from '../achievements/reward-presentation.js';
// ROADBOOK: choose your track. One owner for the track list, its selection and lock
// state, the pre-race dock (chosen track, Track sheet, CHOOSE CAR), the Track sheet
// dialog and, where the screen is large enough, the inline track overview.
//
// Home (m8-home.js) owns the flow around it: it tells ROADBOOK which track is chosen,
// and ROADBOOK calls back when the player picks another track or continues to GARAGE.
// Styles: pre-race.css (the shared primitives GARAGE reuses) and roadbook.css.

import { TRACK_PRESENTATION_CATALOG, TRACK_PLACEHOLDERS, getTrackLengthMetres, getTrackPreviewPoints } from '/turn/tracks/catalog.js?source=20260729-r118-m8';
import { trackArt } from '../ui/track-art.js';
import { carIconMarkup, trackIconMarkup } from '/turn/ui/track-icons.js';
import { LAST_RACE_KEY, lastRace } from '../race/last-race.js';
import {
  LOCK_ICON,
  TROPHY_ICON,
  isFeatureUnlocked,
  isTrackUnlocked,
  readTrophyRoadSnapshot,
  rewardForFeature,
  rewardForTrack,
  showTrophyUnlockNotice
} from '/turn/progression/trophy-road.js';
import { RIVAL_LIMIT, getStoredBestLap, getStoredRivalSummaries } from '/turn/race/rival-storage.js?source=20260729-r118-m8';
import { getCarDefinition } from '/turn/vehicle/catalog.js?source=20260729-r118-m8';
import { renderBestCarThumbnail } from '/turn/ui/track-best-car.js?revision=r253-supercar-release';
import { getBestDriftRecord } from '/turn/scoring/drift-records.js?revision=r206-home-track-records';
import { getBestFlowRecord } from '/turn/scoring/flow-records.js?revision=r206-home-track-records';
import { ICONS as ACHIEVEMENT_ICONS, trackAchievements } from '/turn/achievements/catalog.js';

const SCORE_FORMATTER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const SHEET_ID = 'turnTrackSheet';
const DIFFICULTY_TOKENS = Object.freeze({
  EASY: 'easy',
  MEDIUM: 'medium',
  ADVANCED: 'advanced',
  EXPERT: 'expert'
});
// DRIFT and FLOW records exist only once their scoring modes are unlocked.
const RECORD_KINDS = Object.freeze([
  Object.freeze({ kind: 'time', label: 'TIME', featureId: null, read: getStoredBestLap }),
  Object.freeze({ kind: 'drift', label: 'DRIFT', featureId: 'drift-attack', read: getBestDriftRecord }),
  Object.freeze({ kind: 'flow', label: 'FLOW', featureId: 'flow', read: getBestFlowRecord })
]);
// A DRIFT or FLOW goal can only be scored once its mode is unlocked on Trophy Road.
const SCORE_GOAL_FEATURES = Object.freeze({ drift: 'drift-attack', flow: 'flow' });
const SCORE_GOAL_RECORDS = Object.freeze({ drift: getBestDriftRecord, flow: getBestFlowRecord });
const GOAL_STATUS_TEXT = Object.freeze({ earned: 'EARNED', progress: 'IN PROGRESS', open: 'NOT EARNED' });
// The chip each goal wears, in ACHIEVEMENTS' words.
const GOAL_TAGS = Object.freeze({
  racing: 'RACING',
  'time-trials': 'TIME TRIALS',
  scoring: 'SCORING',
  exploration: 'EXPLORATION',
  'ways-to-play': 'WAYS TO PLAY',
  onboarding: 'GETTING STARTED'
});
// The inline overview replaces the Track sheet once the screen has room for it: beside
// the grid on large landscape screens, below it on tall portrait ones.
const OVERVIEW_QUERY = '(min-width: 1000px) and (min-height: 640px), (min-width: 700px) and (min-height: 1000px)';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function ordinal(index) {
  return String(index + 1).padStart(2, '0');
}

function titleCase(name) {
  return String(name || '')
    .toLocaleLowerCase('en')
    .replace(/(^|\s)\p{L}/gu, (character) => character.toLocaleUpperCase('en'));
}

export function formatRecordTime(seconds) {
  if (!Number.isFinite(seconds)) return '';
  // Whole milliseconds, cut, not rounded; the epsilon keeps 39.812 from reading 39.811
  // (it is stored as 39.81199…).
  const total = Math.floor(seconds * 1000 + 1e-6);
  const minutes = Math.floor(total / 60000);
  const secs = Math.floor((total % 60000) / 1000).toString().padStart(2, '0');
  const ms = (total % 1000).toString().padStart(3, '0');
  return `${minutes}:${secs}.${ms}`;
}

function formatRecordScore(score) {
  const rounded = Math.round(Number(score));
  return Number.isFinite(rounded) && rounded > 0 ? SCORE_FORMATTER.format(rounded) : '';
}

// The track's real route, fitted to a square. The stroke widths stay constant at any
// rendered size; the colours come from CSS (Ink outline, the track's accent inside).
const routeCache = new Map();
function routeMarkup(trackId) {
  if (!routeCache.has(trackId)) {
    const points = getTrackPreviewPoints(trackId, 110);
    const xs = points.map((point) => point.x);
    const zs = points.map((point) => point.z);
    const minX = Math.min(...xs);
    const minZ = Math.min(...zs);
    const width = Math.max(1, Math.max(...xs) - minX);
    const height = Math.max(1, Math.max(...zs) - minZ);
    const scale = 84 / Math.max(width, height);
    const offsetX = (100 - width * scale) / 2;
    const offsetY = (100 - height * scale) / 2;
    const path = points.map((point, index) => {
      const x = offsetX + (point.x - minX) * scale;
      const y = offsetY + (point.z - minZ) * scale;
      return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
    routeCache.set(trackId, `
      <svg class="turn-pr-route" viewBox="0 0 100 100" focusable="false" aria-hidden="true">
        <path class="turn-pr-route-outline" d="${path} Z"></path>
        <path class="turn-pr-route-line" d="${path} Z"></path>
      </svg>`);
  }
  return routeCache.get(trackId);
}

function lockFor(trackId, readSnapshot) {
  const reward = rewardForTrack(trackId);
  if (!reward) return null;
  // A tap always rechecks live entitlement. A list render shares one storage read.
  const unlocked = readSnapshot
    ? isTrackUnlocked(trackId, undefined, readSnapshot)
    : isTrackUnlocked(trackId);
  return unlocked ? null : reward;
}

function difficultyChip(track) {
  const token = DIFFICULTY_TOKENS[track.difficulty] || 'easy';
  return `<span class="turn-pr-chip is-${token}">${escapeHtml(track.difficulty)}</span>`;
}

function renderCard(track, index) {
  return `
    <li class="roadbook-item">
      <button
        class="turn-pr-card roadbook-card"
        type="button"
        data-track-id="${escapeHtml(track.id)}"
        aria-pressed="false"
        style="--turn-pr-accent:${escapeHtml(track.accent)}"
      >
        <span class="turn-pr-card-tab" aria-hidden="true">
          ${trackArt(track.id)}
          <span class="turn-pr-card-ordinal">${ordinal(index)}</span>
          <span class="turn-pr-icon">${trackIconMarkup(track.id)}</span>
        </span>
        <span class="turn-pr-card-body">
          <span class="turn-pr-card-meta">
            ${difficultyChip(track)}
            <span class="turn-pr-card-state" aria-hidden="true"></span>
          </span>
          <span class="turn-pr-card-name">${escapeHtml(track.name)}</span>
        </span>
        <span class="turn-pr-card-art" aria-hidden="true">${routeMarkup(track.id)}</span>
      </button>
    </li>`;
}

function renderPlaceholder(track, index) {
  return `
    <li class="roadbook-item">
      <div class="turn-pr-card roadbook-card is-coming-soon" role="group" aria-label="${escapeHtml(track.name || 'New track')}, coming soon">
        <span class="turn-pr-card-tab" aria-hidden="true"><span class="turn-pr-card-ordinal">${ordinal(index)}</span></span>
        <span class="turn-pr-card-body">
          <span class="turn-pr-card-meta"><span class="turn-pr-chip">SOON</span></span>
          <span class="turn-pr-card-name">${escapeHtml(track.name || 'Coming soon')}</span>
        </span>
      </div>
    </li>`;
}

// Track sheet and overview share one detail renderer.
function renderDetail(track, { idPrefix }) {
  const lock = lockFor(track.id);
  const records = RECORD_KINDS.map(({ kind, label }) => `
    <li class="turn-pr-record is-${kind}" data-record-kind="${kind}">
      <span class="turn-pr-record-copy">
        <span class="turn-pr-record-label">${label}</span>
        <strong class="turn-pr-record-value"></strong>
      </span>
      <span class="turn-pr-record-car">
        <span class="turn-pr-record-car-name"></span>
        <img class="turn-pr-record-model" alt="" draggable="false" hidden>
      </span>
    </li>`).join('');
  return `
    <div class="turn-pr-detail-route${lock ? ' is-locked' : ''}" style="--turn-pr-accent:${escapeHtml(track.accent)}">
      ${trackArt(track.id)}
      ${difficultyChip(track)}
      <span class="turn-pr-icon is-large" aria-hidden="true">${trackIconMarkup(track.id)}</span>
      ${routeMarkup(track.id)}
      <span class="turn-pr-detail-length">Length: ${(getTrackLengthMetres(track.id) / 1000).toFixed(1)} km</span>
      ${lock ? '' : '<span class="turn-pr-detail-rivals"></span>'}
    </div>
    <p class="turn-pr-detail-description">${escapeHtml(track.description)}</p>
    ${lock ? `
      <p class="turn-pr-lock-note">
        <span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span>
        <span>Locked. ${escapeHtml(track.name)} unlocks at <strong>${lock.threshold}</strong> trophies on Trophy Road.</span>
      </p>` : ''}
    <section class="turn-pr-records" aria-labelledby="${idPrefix}RecordsTitle">
      <h3 class="turn-pr-section-title" id="${idPrefix}RecordsTitle">Personal bests</h3>
      <ul class="turn-pr-record-list">${records}</ul>
      <div class="turn-pr-detail-actions"></div>
    </section>
    <section class="roadbook-goals" aria-labelledby="${idPrefix}GoalsTitle">
      <h3 class="turn-pr-section-title roadbook-goals-title" id="${idPrefix}GoalsTitle">
        <span>Track achievements</span><span class="roadbook-goals-count"></span>
      </h3>
      <ol class="roadbook-goal-list"></ol>
    </section>
    ${lock ? '' : `
    <section class="roadbook-rivals" aria-labelledby="${idPrefix}RivalsTitle">
      <h3 class="turn-pr-section-title roadbook-rivals-title" id="${idPrefix}RivalsTitle" tabindex="-1">
        <span>Rivals</span><span class="roadbook-rivals-count"></span>
      </h3>
      <ul class="roadbook-rival-list"></ul>
      <p class="roadbook-rivals-empty" hidden>No rivals yet. Your ${RIVAL_LIMIT} fastest laps here become the rivals you race.</p>
      <div class="roadbook-rivals-reset"></div>
    </section>`}`;
}

// ---------- Goals (#1031) ----------
// A track's goals are its achievements, straight from the catalog: each with its
// state, the one to go for next first, and a way into ACHIEVEMENTS.

function achievementEarned(id) {
  const store = globalThis.__turnAchievements?.store;
  if (store?.isUnlocked) return store.isUnlocked(id) === true;
  // Before ACHIEVEMENTS has started, the saved state says the same.
  try {
    const unlocked = JSON.parse(globalThis.localStorage?.getItem('turn-achievements-v1') || 'null')?.unlocked;
    return Array.isArray(unlocked) ? unlocked.includes(id) : Boolean(unlocked?.[id]);
  } catch (_) {
    return false;
  }
}

// How far the player is: DRIFT and FLOW by their best score, a SPRINT by the best lap.
// The rest are earned in one go and have no progress to show.
function goalProgress(achievement, trackId) {
  const channel = achievement.scoreChannel;
  if (channel && SCORE_GOAL_FEATURES[channel]) {
    const score = Math.max(0, Math.round(Number(SCORE_GOAL_RECORDS[channel](trackId)?.score) || 0));
    const target = Number(achievement.target) || 0;
    if (!score || !target) return null;
    return {
      ratio: Math.min(1, score / target),
      text: `${channel.toUpperCase()} ${SCORE_FORMATTER.format(score)} / ${SCORE_FORMATTER.format(target)}`
    };
  }
  if (achievement.targetSeconds) {
    const best = Number(getStoredBestLap(trackId)?.time);
    if (!Number.isFinite(best) || best <= 0) return null;
    return {
      ratio: Math.min(1, achievement.targetSeconds / best),
      text: `BEST ${formatRecordTime(best)} / UNDER ${formatRecordTime(achievement.targetSeconds)}`
    };
  }
  return null;
}

// Each goal is EARNED, IN PROGRESS, NOT EARNED, or gated: a DRIFT or FLOW score whose
// mode Trophy Road has yet to unlock.
export function trackGoals(trackId) {
  const goals = trackAchievements(trackId).map((achievement) => {
    const earned = achievementEarned(achievement.id);
    const featureId = SCORE_GOAL_FEATURES[achievement.scoreChannel];
    const gate = !earned && featureId && !isFeatureUnlocked(featureId) ? rewardForFeature(featureId) : null;
    const progress = earned || gate ? null : goalProgress(achievement, trackId);
    const state = earned ? 'earned' : gate ? 'gated' : progress?.ratio > 0 ? 'progress' : 'open';
    // A hidden achievement keeps its secret until it is earned, as in ACHIEVEMENTS.
    const secret = achievement.hidden === true && !earned;
    return { achievement, state, progress, gate, secret };
  });
  // Next: the goal the player is closest to, else the first open one in catalog order.
  // Never a secret, nor a gated score.
  const open = goals.filter((goal) => (goal.state === 'progress' || goal.state === 'open') && !goal.secret);
  const next = open.reduce((best, goal) => (
    goal.state === 'progress' && (!best || best.state !== 'progress' || goal.progress.ratio > best.progress.ratio) ? goal : best
  ), null) || open[0] || null;
  if (next) next.next = true;
  const rank = (goal) => (goal.next ? 0 : goal.state === 'earned' ? 2 : 1);
  return goals
    .map((goal, index) => ({ goal, index }))
    .sort((a, b) => rank(a.goal) - rank(b.goal) || a.index - b.index)
    .map(({ goal }) => goal);
}

function goalMarkup({ achievement, state, progress, gate, secret, next }) {
  const description = secret
    ? (Object.hasOwn(achievement, 'lockedDescription') ? achievement.lockedDescription : 'Hidden achievement. The title is your clue.')
    : achievement.description;
  const icon = ACHIEVEMENT_ICONS[secret ? 'secret' : achievement.icon] || ACHIEVEMENT_ICONS.trophy;
  const tag = achievement.hidden === true ? 'HIDDEN' : GOAL_TAGS[achievement.category] || String(achievement.category).toUpperCase();
  const channel = String(achievement.scoreChannel || '').toUpperCase();
  const status = gate
    ? `<span class="roadbook-goal-gate"><span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span><span>Unlock ${channel} at ${gate.threshold}<span class="turn-pr-lock-icon" aria-hidden="true">${TROPHY_ICON}</span><span class="turn-sr-only"> trophies</span></span></span>`
    : `<span class="roadbook-goal-pill">${state === 'earned' ? '<span aria-hidden="true">✓</span>' : ''}${GOAL_STATUS_TEXT[state]}</span>`;
  const progressMarkup = progress && !secret ? `
        <span class="roadbook-goal-progress">
          <span class="roadbook-goal-progress-text">${escapeHtml(progress.text)}</span>
          <span class="roadbook-goal-bar" aria-hidden="true"><i style="--roadbook-goal-progress:${(progress.ratio * 100).toFixed(1)}%"></i></span>
        </span>` : '';
  // Title first for screen readers; the grid puts the chip row on top.
  return `
    <li class="roadbook-goal-item">
      <button class="roadbook-goal is-${state}${next ? ' is-next' : ''}" type="button" aria-haspopup="dialog" data-achievement-id="${escapeHtml(achievement.id)}">
        <span class="roadbook-goal-icon" aria-hidden="true">${icon}</span>
        <span class="roadbook-goal-copy">
          <span class="roadbook-goal-name">${escapeHtml(achievement.title)}</span>
          ${description ? `<span class="roadbook-goal-description">${escapeHtml(description)}</span>` : ''}
          ${progressMarkup}
        </span>
        <span class="roadbook-goal-meta">
          <span class="roadbook-goal-tag${achievement.hidden === true ? ' is-hidden' : ''}">${tag}</span>
          <span class="roadbook-goal-reward">${achievementRewardText(achievement, { revealed: isFeatureUnlocked('perkulator'), earned: state === 'earned' })}</span>
        </span>
        <span class="roadbook-goal-status">${next ? '<span class="roadbook-goal-next">NEXT UP</span>' : ''}${status}</span>
      </button>
    </li>`;
}

function fillGoals(container, track) {
  const list = container.querySelector('.roadbook-goal-list');
  const count = container.querySelector('.roadbook-goals-count');
  if (!list) return;
  const goals = trackGoals(track.id);
  const earned = goals.filter((goal) => goal.state === 'earned').length;
  count.textContent = `${earned} / ${goals.length} EARNED`;
  list.innerHTML = goals.map(goalMarkup).join('');
}

let thumbnailGeneration = 0;

// Fill the record rows of a rendered detail. Car artwork comes from the same
// renderer the rest of TURN uses, one thumbnail at a time, after the text is in.
// ---------- Rivals ----------
// The saved rivals of a track, without starting a race there: how many on the map, and
// each one's car as it races (rival paint) with its lap time.

let rivalThumbnailGeneration = 0;

function fillRivals(container, track) {
  const section = container.querySelector('.roadbook-rivals');
  const mapCount = container.querySelector('.turn-pr-detail-rivals');
  if (!section) return [];
  const rivals = getStoredRivalSummaries(track.id);
  if (mapCount) mapCount.textContent = `Rivals: ${rivals.length}`;
  const count = section.querySelector('.roadbook-rivals-count');
  count.textContent = `${rivals.length} / ${RIVAL_LIMIT}`;
  count.setAttribute('aria-label', `${rivals.length} of ${RIVAL_LIMIT}`);
  section.querySelector('.roadbook-rivals-empty').hidden = rivals.length > 0;
  const list = section.querySelector('.roadbook-rival-list');
  list.hidden = !rivals.length;
  list.innerHTML = rivals.map((rival) => `
    <li class="roadbook-rival">
      <img class="roadbook-rival-car" alt="" draggable="false" hidden>
      <span class="roadbook-rival-name">${escapeHtml(getCarDefinition(rival.carId)?.name || '')}</span>
      <span class="roadbook-rival-time">${formatRecordTime(rival.time)}</span>
    </li>`).join('');
  const generation = ++rivalThumbnailGeneration;
  const images = [...list.querySelectorAll('.roadbook-rival-car')];
  void (async () => {
    for (const [index, rival] of rivals.entries()) {
      try {
        const source = await renderBestCarThumbnail(rival, { ghost: true });
        if (generation !== rivalThumbnailGeneration || !images[index].isConnected) return;
        images[index].src = source;
        images[index].hidden = false;
      } catch (error) {
        console.warn('TURN: could not render a rival car.', error);
      }
    }
  })();
  return rivals;
}

function fillRecords(container, track) {
  const generation = ++thumbnailGeneration;
  const requests = [];
  for (const { kind, featureId, read } of RECORD_KINDS) {
    const row = container.querySelector(`[data-record-kind="${kind}"]`);
    if (!row) continue;
    const value = row.querySelector('.turn-pr-record-value');
    const carName = row.querySelector('.turn-pr-record-car-name');
    const model = row.querySelector('.turn-pr-record-model');
    const locked = featureId && !isFeatureUnlocked(featureId);
    const reward = locked ? rewardForFeature(featureId) : null;
    const record = locked ? null : read(track.id);
    const shown = record
      ? (kind === 'time' ? formatRecordTime(record.time) : formatRecordScore(record.score))
      : '';
    row.classList.toggle('is-locked', Boolean(locked));
    row.classList.toggle('is-empty', !locked && !shown);
    if (locked) {
      value.innerHTML = `<span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span>Unlocks at ${reward?.threshold ?? ''} trophies`;
    } else {
      value.textContent = shown || (kind === 'time' ? 'No time yet' : 'No score yet');
    }
    const car = shown && record?.carId ? getCarDefinition(record.carId) : null;
    carName.textContent = car?.name || '';
    model.hidden = true;
    model.removeAttribute('src');
    if (car) requests.push({ model, record });
  }
  void (async () => {
    for (const { model, record } of requests) {
      try {
        const source = await renderBestCarThumbnail(record);
        if (generation !== thumbnailGeneration || !model.isConnected) return;
        model.src = source;
        model.hidden = false;
      } catch (error) {
        console.warn('TURN: could not render a record car.', error);
      }
    }
  })();
}

export function installRoadbook({
  home,
  getSelectedTrackId,
  onSelectTrack,
  onChooseCar,
  onQuickStart,
  onResetRivals = null,
  documentRef = document,
  windowRef = window
}) {
  const tracks = TRACK_PRESENTATION_CATALOG;
  const placeholders = Array.isArray(TRACK_PLACEHOLDERS) ? TRACK_PLACEHOLDERS : [];

  const root = documentRef.createElement('main');
  root.className = 'roadbook';
  root.innerHTML = `
    <div class="roadbook-layout">
      <div class="roadbook-tracks">
        <header class="turn-pr-page-head">
          <h1 class="turn-pr-display" id="m8HomeTitle" tabindex="-1">ROADBOOK</h1>
          <button type="button" class="turn-pr-card roadbook-quick-start" hidden>
            <span class="roadbook-quick-setup">
              <span class="turn-pr-card-name">QUICK START</span>
              <span class="roadbook-quick-car"></span><span class="roadbook-quick-car-name"></span>
              <span class="roadbook-quick-track"></span><span class="roadbook-quick-track-name"></span>
            </span>
            <span class="turn-pr-button-arrow" aria-hidden="true">→</span>
          </button>
          <p class="turn-pr-lead">Choose your track</p>
        </header>
        <ol class="roadbook-list" aria-labelledby="m8HomeTitle">
          ${tracks.map(renderCard).join('')}
          ${placeholders.map((track, index) => renderPlaceholder(track, tracks.length + index)).join('')}
        </ol>
      </div>
      <aside class="roadbook-overview turn-pr-panel" aria-labelledby="roadbookOverviewTitle" hidden>
        <header class="turn-pr-panel-head">
          <h2 class="turn-pr-panel-title" id="roadbookOverviewTitle" tabindex="-1"></h2>
        </header>
        <div class="turn-pr-panel-body"></div>
      </aside>
    </div>
    <div class="turn-pr-dock roadbook-dock">
      <div class="turn-pr-dock-inner">
        <p class="turn-pr-dock-context" id="roadbookDockContext">
          <span class="turn-pr-icon" aria-hidden="true"></span>
          <span class="turn-pr-dock-name"></span>
          <span class="turn-pr-dock-detail"></span>
        </p>
        <div class="turn-pr-dock-actions">
          <button class="turn-pr-button is-secondary is-sheet roadbook-sheet-button" type="button" aria-haspopup="dialog" aria-controls="${SHEET_ID}">Track sheet</button>
          <button class="turn-pr-button is-primary m8-track-continue" type="button" aria-describedby="roadbookDockContext">
            <span class="turn-pr-button-label">CHOOSE CAR</span><span class="turn-pr-button-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>`;

  const sheet = documentRef.createElement('dialog');
  sheet.id = SHEET_ID;
  sheet.className = 'turn-pr-sheet roadbook-sheet';
  sheet.setAttribute('aria-labelledby', 'turnTrackSheetTitle');
  sheet.innerHTML = `
    <div class="turn-pr-sheet-card">
      <header class="turn-pr-sheet-head">
        <h2 class="turn-pr-sheet-title" id="turnTrackSheetTitle"></h2>
        <button class="turn-pr-close" type="button" aria-label="Close Track sheet"><span aria-hidden="true">×</span></button>
      </header>
      <div class="turn-pr-sheet-body"></div>
    </div>`;
  documentRef.body.appendChild(sheet);

  const list = root.querySelector('.roadbook-list');
  const quickStart = root.querySelector('.roadbook-quick-start');
  let quickSetup = null;
  const cards = [...list.querySelectorAll('.roadbook-card[data-track-id]')];
  const overview = root.querySelector('.roadbook-overview');
  const overviewTitle = overview.querySelector('.turn-pr-panel-title');
  const overviewBody = overview.querySelector('.turn-pr-panel-body');
  const dockIcon = root.querySelector('.turn-pr-dock-context .turn-pr-icon');
  const dockName = root.querySelector('.turn-pr-dock-name');
  const dockDetail = root.querySelector('.turn-pr-dock-detail');
  const sheetButton = root.querySelector('.roadbook-sheet-button');
  const chooseButton = root.querySelector('.m8-track-continue');
  const chooseLabel = chooseButton.querySelector('.turn-pr-button-label');
  const sheetTitle = sheet.querySelector('.turn-pr-sheet-title');
  const sheetBody = sheet.querySelector('.turn-pr-sheet-body');
  const sheetClose = sheet.querySelector('.turn-pr-close');
  const overviewMedia = windowRef.matchMedia?.(OVERVIEW_QUERY) || null;
  let busyLabel = '';
  let overviewTrackId = '';

  function selectedTrack() {
    const id = getSelectedTrackId();
    return tracks.find((track) => track.id === id) || tracks[0];
  }

  function overviewShown() {
    return Boolean(overviewMedia?.matches);
  }

  function shareSlot(container, track) {
    const actions = container.querySelector('.turn-pr-detail-actions');
    if (!actions) return;
    actions.replaceChildren();
    const share = globalThis.__turnYourTurnShare;
    if (!share?.canShare?.(track.id) || lockFor(track.id)) return;
    const button = documentRef.createElement('button');
    button.type = 'button';
    button.className = 'turn-pr-button is-secondary is-compact roadbook-share';
    button.textContent = 'Share your best lap';
    button.setAttribute('aria-label', `Share your best lap on ${titleCase(track.name)} as a YOUR TURN challenge`);
    button.addEventListener('click', () => share.openForTrack(track.id, button));
    actions.appendChild(button);
  }

  // Reset this track's rivals, after a confirmation in place. Their laps are the best
  // time too, so that goes with them; other tracks keep theirs.
  function rivalResetSlot(container, track, rivals, idPrefix) {
    const slot = container.querySelector('.roadbook-rivals-reset');
    if (!slot) return;
    slot.replaceChildren();
    if (!rivals.length || typeof onResetRivals !== 'function') return;
    const name = titleCase(track.name);
    const confirmId = `${idPrefix}RivalsConfirm`;
    slot.innerHTML = `
      <button type="button" class="turn-pr-button is-compact roadbook-rivals-reset-button" aria-expanded="false" aria-controls="${confirmId}">Reset ${escapeHtml(name)} rivals</button>
      <div class="roadbook-rivals-confirm" id="${confirmId}" role="group" aria-labelledby="${confirmId}Text" hidden>
        <p id="${confirmId}Text">Remove the ${rivals.length === 1 ? 'saved rival' : `${rivals.length} saved rivals`} on ${escapeHtml(name)}? Your best time there goes with ${rivals.length === 1 ? 'it' : 'them'}. Other tracks keep theirs.</p>
        <div class="roadbook-rivals-confirm-actions">
          <button type="button" class="turn-pr-button is-compact roadbook-rivals-cancel">Cancel</button>
          <button type="button" class="turn-pr-button is-compact roadbook-rivals-confirm-button">Reset rivals</button>
        </div>
      </div>`;
    const resetButton = slot.querySelector('.roadbook-rivals-reset-button');
    const confirm = slot.querySelector('.roadbook-rivals-confirm');
    const confirmButton = slot.querySelector('.roadbook-rivals-confirm-button');
    const showConfirm = (shown) => {
      confirm.hidden = !shown;
      resetButton.hidden = shown;
      resetButton.setAttribute('aria-expanded', String(shown));
    };
    resetButton.addEventListener('click', () => {
      showConfirm(true);
      confirmButton.focus();
    });
    slot.querySelector('.roadbook-rivals-cancel').addEventListener('click', () => {
      showConfirm(false);
      resetButton.focus();
    });
    confirmButton.addEventListener('click', async () => {
      confirmButton.disabled = true;
      try {
        await onResetRivals(track.id);
      } finally {
        refreshRecords();
        const title = documentRef.getElementById(`${idPrefix}RivalsTitle`);
        title?.focus({ preventScroll: false });
      }
    });
  }

  function renderDetailInto(container, track, idPrefix) {
    container.innerHTML = renderDetail(track, { idPrefix });
    fillRecords(container, track);
    shareSlot(container, track);
    fillGoals(container, track);
    rivalResetSlot(container, track, fillRivals(container, track), idPrefix);
  }

  // A goal opens ACHIEVEMENTS on that track's achievements, at the one chosen; closing
  // it comes back here.
  function openGoal(event) {
    const button = event.target.closest('.roadbook-goal[data-achievement-id]');
    const achievements = globalThis.__turnAchievements;
    if (!button || !achievements?.open) return;
    achievements.open(button, { trackId: selectedTrack().id, achievementId: button.dataset.achievementId });
  }

  function refreshGoals() {
    if (home.hidden) return;
    const track = selectedTrack();
    if (!overview.hidden && overviewTrackId === track.id) fillGoals(overviewBody, track);
    if (sheet.open) fillGoals(sheetBody, track);
  }

  function syncCards(readSnapshot) {
    const selectedId = selectedTrack().id;
    for (const card of cards) {
      const track = tracks.find((entry) => entry.id === card.dataset.trackId);
      const lock = lockFor(track.id, readSnapshot);
      const selected = track.id === selectedId;
      card.classList.toggle('is-selected', selected);
      card.classList.toggle('is-locked', Boolean(lock));
      card.setAttribute('aria-pressed', String(selected));
      const state = card.querySelector('.turn-pr-card-state');
      if (lock) {
        state.innerHTML = `<span class="turn-pr-lock-icon">${LOCK_ICON}</span><span class="turn-pr-threshold">${lock.threshold}</span><span class="turn-pr-lock-icon">${TROPHY_ICON}</span>`;
      } else if (selected) {
        state.innerHTML = '<span class="turn-pr-check">✓</span><span>Selected</span>';
      } else {
        state.textContent = '';
      }
      const label = `${titleCase(track.name)}, ${track.difficulty.toLocaleLowerCase('en')} difficulty track`;
      card.setAttribute('aria-label', lock ? `${label}, locked. Unlocks at ${lock.threshold} trophies.` : `${label}.`);
    }
  }

  function syncDock(readSnapshot) {
    const track = selectedTrack();
    const lock = lockFor(track.id, readSnapshot);
    dockIcon.innerHTML = trackIconMarkup(track.id);
    dockName.textContent = track.name;
    dockDetail.textContent = lock ? `${track.difficulty} · LOCKED` : track.difficulty;
    sheetButton.hidden = overviewShown();
    chooseButton.classList.toggle('is-locked', Boolean(lock));
    if (busyLabel) {
      chooseLabel.textContent = busyLabel;
      chooseButton.removeAttribute('aria-disabled');
      chooseButton.removeAttribute('aria-label');
      return;
    }
    if (lock) {
      chooseLabel.textContent = `UNLOCKS AT ${lock.threshold}`;
      chooseButton.setAttribute('aria-disabled', 'true');
      chooseButton.setAttribute('aria-label', `Choose car. ${titleCase(track.name)} is locked until ${lock.threshold} trophies.`);
    } else {
      chooseLabel.textContent = 'CHOOSE CAR';
      chooseButton.removeAttribute('aria-disabled');
      chooseButton.removeAttribute('aria-label');
    }
  }

  function syncOverview({ force = false } = {}) {
    const shown = overviewShown();
    overview.hidden = !shown;
    root.classList.toggle('has-overview', shown);
    if (!shown) {
      overviewTrackId = '';
      return;
    }
    const track = selectedTrack();
    if (!force && overviewTrackId === track.id) return;
    overviewTrackId = track.id;
    overviewTitle.textContent = track.name;
    renderDetailInto(overviewBody, track, 'roadbookOverview');
  }

  function syncQuickStart() {
    quickSetup = lastRace();
    quickStart.hidden = !quickSetup;
    if (!quickSetup) return;
    const { trackId, selection: { carId } } = quickSetup;
    const track = tracks.find((entry) => entry.id === trackId);
    const car = getCarDefinition(carId);
    const label = `Quick Start, ${titleCase(car.name)} on ${titleCase(track.name)}`;
    if (quickStart.getAttribute('aria-label') === label) return;
    quickStart.setAttribute('aria-label', label);
    quickStart.querySelector('.roadbook-quick-car').innerHTML = carIconMarkup(carId);
    quickStart.querySelector('.roadbook-quick-car-name').textContent = car.name;
    quickStart.querySelector('.roadbook-quick-track').innerHTML = trackIconMarkup(trackId);
    quickStart.querySelector('.roadbook-quick-track-name').textContent = track.name;
  }

  function sync() {
    // showHome refreshes the list and details after unhiding the Roadbook.
    if (home.hidden) return;
    let snapshot;
    const readSnapshot = (storage) => snapshot ??= readTrophyRoadSnapshot(storage);
    syncQuickStart();
    syncCards(readSnapshot);
    syncDock(readSnapshot);
    syncOverview();
  }

  function refreshRecords() {
    if (home.hidden) return;
    syncOverview({ force: true });
    if (sheet.open) renderSheet();
  }

  function renderSheet() {
    const track = selectedTrack();
    sheetTitle.textContent = track.name;
    renderDetailInto(sheetBody, track, 'turnTrackSheet');
  }

  function openSheet() {
    renderSheet();
    if (!sheet.open) sheet.showModal();
    sheetClose.focus();
  }

  function closeSheet() {
    if (sheet.open) sheet.close();
  }

  function setBusy(label) {
    busyLabel = label || '';
    quickStart.disabled = Boolean(label);
    chooseButton.disabled = Boolean(label);
    if (label) chooseButton.setAttribute('aria-busy', 'true');
    else chooseButton.removeAttribute('aria-busy');
    syncDock();
  }

  quickStart.addEventListener('click', () => {
    if (!busyLabel && quickSetup) onQuickStart(quickSetup);
  });

  for (const card of cards) {
    card.addEventListener('click', () => {
      if (busyLabel) return;
      onSelectTrack(card.dataset.trackId);
      sync();
      const lock = lockFor(card.dataset.trackId);
      if (lock) {
        const track = tracks.find((entry) => entry.id === card.dataset.trackId);
        showTrophyUnlockNotice({ reward: lock, itemName: titleCase(track?.name) });
      }
    });
  }

  chooseButton.addEventListener('click', (event) => {
    const track = selectedTrack();
    const lock = lockFor(track.id);
    if (lock) {
      event.preventDefault();
      event.stopImmediatePropagation();
      showTrophyUnlockNotice({ reward: lock, itemName: titleCase(track.name) });
      return;
    }
    onChooseCar();
  });
  sheetButton.addEventListener('click', openSheet);
  sheetBody.addEventListener('click', openGoal);
  overviewBody.addEventListener('click', openGoal);
  sheetClose.addEventListener('click', closeSheet);
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) closeSheet();
  });
  // Focus returns to the Track sheet button, or, when the screen has just grown into
  // the overview (which replaces that button), to the overview's heading.
  sheet.addEventListener('close', () => {
    if (documentRef.querySelector('dialog[open]')) return;
    if (!sheetButton.hidden) sheetButton.focus({ preventScroll: true });
    else if (!overview.hidden) overviewTitle.focus({ preventScroll: true });
  });

  overviewMedia?.addEventListener?.('change', () => {
    if (home.hidden) return;
    // Focus inside the overview must survive the overview disappearing.
    const focusInOverview = overview.contains(documentRef.activeElement);
    // Show the overview and hide its button first, so a closing sheet never returns
    // focus to a control that is about to disappear.
    sync();
    if (overviewShown()) closeSheet();
    else if (focusInOverview) sheetButton.focus({ preventScroll: true });
  });
  windowRef.addEventListener('turn:trophy-road-updated', sync);
  windowRef.addEventListener('storage', (event) => {
    if (!event.key || event.key === 'turn-achievements-v1' || event.key === LAST_RACE_KEY) sync();
  });
  windowRef.addEventListener('turn:rivals-reset', refreshRecords);
  windowRef.addEventListener('turn:achievements-ready', refreshGoals);
  windowRef.addEventListener('turn:achievements-updated', refreshGoals);
  documentRef.addEventListener('turn:your-turn-share-changed', refreshRecords);

  home.querySelector('.m8-home-shell').appendChild(root);
  // The page keeps room to scroll its last card clear of the dock, whatever height
  // the dock takes at the current text size.
  const dock = root.querySelector('.roadbook-dock');
  // A dock that has joined the page (very large text) needs no room kept for it.
  const syncDockSpace = () => {
    const height = dock.getBoundingClientRect().height;
    const fixed = windowRef.getComputedStyle(dock).position === 'fixed';
    if (height > 0) home.style.setProperty('--roadbook-dock-height', fixed ? `${Math.ceil(height)}px` : '0px');
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncDockSpace).observe(dock);
  windowRef.addEventListener('resize', syncDockSpace);
  sync();
  syncDockSpace();

  return Object.freeze({
    root,
    sheet,
    chooseButton,
    sheetButton,
    cards: Object.freeze(cards),
    sync,
    refreshRecords,
    setBusy,
    openSheet,
    closeSheet,
    focusSelected() {
      cards.find((card) => card.classList.contains('is-selected'))?.focus({ preventScroll: false });
    }
  });
}
