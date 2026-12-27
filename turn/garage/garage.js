// GARAGE: choose your car. One owner for the featured car, its specifications, perk,
// paint and SHIFT entry points, previous/next browsing, ALL CARS, the locked-car
// preview and the RACE dock. Styles: pre-race.css (shared with ROADBOOK) and
// garage/garage.css.
//
// ALL CARS (garage-catalog.js) is one list of every car. Phones and smaller screens
// open it in a sheet from the ALL CARS button; a wide iPad keeps it beside the
// featured car, a tall one below it.
//
// showGarage() keeps The Lot's contract: it resolves to the chosen
// { carId, color, secondaryColor } when the player races, or null when they go back.
// Selection rules live in garage-selection.js; nothing here writes the saved car, which
// the race start does, as before.

import { trackArt } from '../ui/track-art.js';
import {
  CAR_CATALOG,
  VEHICLE_STAT_LEGEND,
  getCarDefinition,
  getEffectiveVehicleStats,
  getVehicleDefaultColor,
  getVehicleDefaultSecondaryColor,
  isSportsSedanEasterEgg,
  normalizeVehicleColor,
  normalizeVehicleSecondaryColor,
  normalizeVehicleSelection
} from '../vehicle/catalog.js?revision=r250-supercar-finish';
import { vehiclePerkPresentation } from '../vehicle/perk-presentation.js?revision=r220-apex-grip';
import {
  VEHICLE_SHIFT_STAT_FIELDS,
  loadVehicleShiftProfile,
  vehicleShiftAmount,
  vehicleStatsSupportShift
} from '../vehicle/shift-profile.js?revision=r232-double-shift';
import {
  LOCK_ICON,
  TROPHY_ICON,
  getTrophyRoadReward,
  isFeatureUnlocked,
  isPaintUnlocked,
  isVehiclePerkUnlocked,
  isVehicleUnlocked,
  rewardForVehicle,
  rewardForVehiclePerk,
  showTrophyUnlockNotice
} from '../progression/trophy-road.js';
import { cornerMarkMarkup } from '../ui/corner-mark.js';
import { describeColorCue } from '../accessibility/color-cues.js?revision=r163';
import { signalSecretAchievement } from '../achievements/secret-events.js?revision=r157-hidden-achievements';
import { getSavedCarPaint, carPaintMatches, resetCarPaint, resolveCarPaint, saveCarPaint } from './saved-car-paint.js';
import { hasTriedTrainingCar, installTrainingCarGuide, TRAINING_CAR_ID } from './training-car-guide.js';
import { createShiftSetup } from './shift-setup.js';
import { remindShiftBeforeRace } from './shift-race-reminder.js';
import { createShowroomViewer } from './showroom-viewer.js';
import { createGarageCatalog } from './garage-catalog.js';
import { GARAGE_STARTER_CAR_ID, garageCarDescription, garageCarOrder } from './garage-cars.js';
import { createGarageSelection } from './garage-selection.js';
import { createGaragePerkulator } from './garage-perkulator.js';
import { PERKULATOR_CHANGE_EVENT } from '../vehicle/perkulator.js';

const ROOT_ID = 'turnGarage';
const ENTRY_TAP_GUARD_MS = 600;
const PAINT_REWARD_ID = 'paintjob';
const SECRET_NAME = 'SATAN’S SPORTS CAR';
// Specifications are always open where the screen has room for them.
const SPACIOUS_QUERY = '(min-width: 768px) and (min-height: 640px)';
// Where ALL CARS stays on the page instead of in a sheet: beside the featured car on a
// wide screen, below it on a tall one. Measured in rem, so larger text keeps the sheet.
const CATALOG_SIDE_QUERY = '(min-width: 70rem) and (min-height: 43.75rem)';
const CATALOG_BELOW_QUERY = '(min-width: 48rem) and (min-height: 60rem)';

const ORDER = garageCarOrder(CAR_CATALOG.map((car) => car.id));

// The playable choice outlives one visit, so GARAGE -> ROADBOOK -> GARAGE keeps it.
let sessionChoice = null;
// Disclosures stay as the player left them while browsing cars.
const disclosureState = { specs: false, perk: false, paint: false };
let stylesPromise = null;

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

function trophyTotal() {
  const total = Number(globalThis.__turnAchievements?.store?.trophyTotal?.());
  return Number.isFinite(total) ? total : null;
}

function carLock(carId) {
  const reward = rewardForVehicle(carId);
  return reward && !isVehicleUnlocked(carId) ? reward : null;
}

function prepareStylesheet(id, relativeUrl) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing?.sheet) {
      resolve();
      return;
    }
    const link = existing || document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    const url = new URL(relativeUrl, import.meta.url);
    const buildKey = globalThis.__TURN_BUILD__?.cacheKey;
    if (buildKey) url.searchParams.set('build', buildKey);
    link.href = url.href;
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', () => {
      link.remove();
      reject(new Error(`TURN: GARAGE stylesheet could not be loaded: ${relativeUrl}`));
    }, { once: true });
    if (!existing) document.head.appendChild(link);
  });
}

// GARAGE's stylesheets load while Home prepares the chosen track.
export function prepareGarage() {
  if (!stylesPromise) {
    stylesPromise = Promise.all([
      prepareStylesheet('turn-garage-styles', './garage.css'),
      prepareStylesheet('turn-garage-shift-styles', './shift-setup.css')
    ]).catch((error) => {
      stylesPromise = null;
      throw error;
    });
  }
  return stylesPromise;
}

// Specifications stay clean by default: what each attribute means, and the 18-point
// budget, show only when the player asks for explanations. The choice is remembered.
const EXPLANATIONS_STORAGE_KEY = 'turn-garage-explanations-v1';

function loadExplanationsShown() {
  try {
    return globalThis.localStorage?.getItem(EXPLANATIONS_STORAGE_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function saveExplanationsShown(shown) {
  try {
    globalThis.localStorage?.setItem(EXPLANATIONS_STORAGE_KEY, shown ? '1' : '0');
  } catch (_) {
    // Private mode: the choice lasts while GARAGE is open.
  }
}

function statRows(stats, shift, explained) {
  return VEHICLE_STAT_LEGEND.map(({ key, label, description }) => {
    const value = Number(stats[key]) || 0;
    const change = shift?.[key] || 0;
    const marker = change > 0 ? '<span class="garage-shift-mark is-gain" aria-hidden="true">▲</span>'
      : change < 0 ? '<span class="garage-shift-mark is-loss" aria-hidden="true">▼</span>' : '';
    const shiftCopy = change ? ` SHIFT ${change > 0 ? 'adds' : 'removes'} ${Math.abs(change)}.` : '';
    return `
      <li class="garage-spec" data-stat="${key}" aria-label="${escapeHtml(titleCase(label))}: ${value} out of 5.${shiftCopy}${explained ? ` ${escapeHtml(description)}` : ''}">
        <span class="garage-spec-label" aria-hidden="true">${escapeHtml(titleCase(label))}${marker}</span>
        <span class="garage-spec-meter" aria-hidden="true">${Array.from({ length: 5 }, (_, index) => `<i class="${index < value ? 'is-full' : ''}"></i>`).join('')}</span>
        <span class="garage-spec-value" aria-hidden="true">${value}/5</span>
        ${explained ? `<small class="garage-spec-help" aria-hidden="true">${escapeHtml(description)}</small>` : ''}
      </li>`;
  }).join('');
}

function shiftChanges(car) {
  if (!isFeatureUnlocked('vehicle-shift') || !vehicleStatsSupportShift(car.stats)) return null;
  const amount = vehicleShiftAmount(car.id, isVehiclePerkUnlocked(car.id));
  const profile = loadVehicleShiftProfile(car.id, car.stats, undefined, amount);
  if (!profile?.enabled || !Array.isArray(profile.reducedStats)) return null;
  const reduced = new Set(profile.reducedStats);
  return Object.fromEntries(VEHICLE_SHIFT_STAT_FIELDS.map(({ key }) => [key, reduced.has(key) ? -amount : amount]));
}

export function showGarage({
  initialSelection,
  trackId = '',
  trackName = '',
  trackDifficulty = '',
  trackIcon = '',
  backLabel = 'TRACKS',
  documentRef = document,
  windowRef = window
} = {}) {
  installTrainingCarGuide();
  documentRef.getElementById(ROOT_ID)?.remove();

  return new Promise((resolve) => {
    // Before Paintjob every car wears its factory colours, whatever an older save says.
    const factoryPaint = (carId) => ({
      color: getVehicleDefaultColor(carId),
      secondaryColor: getVehicleDefaultSecondaryColor(carId)
    });
    const paintFor = (carId) => (isPaintUnlocked() ? resolveCarPaint(carId) : factoryPaint(carId));
    const saved = normalizeVehicleSelection(initialSelection || undefined);
    const entry = sessionChoice && !carLock(sessionChoice.carId) ? sessionChoice : saved;
    const selection = createGarageSelection({
      order: ORDER,
      initial: isPaintUnlocked() ? entry : { ...entry, ...factoryPaint(entry.carId) },
      fallbackCarId: GARAGE_STARTER_CAR_ID,
      isLocked: (carId) => Boolean(carLock(carId)),
      paintFor
    });
    const openedAt = globalThis.performance?.now?.() ?? Date.now();
    const beginner = !hasTriedTrainingCar();

    const root = documentRef.createElement('section');
    root.id = ROOT_ID;
    root.className = 'garage';
    root.setAttribute('aria-labelledby', 'garageTitle');
    root.innerHTML = `
      <header class="garage-bar">
        <span class="garage-logo turn-pr-app-logo turn-logo-frame"><img src="/turn/TURNicon.PNG?icon=20260803-profile-512" alt="TURN"></span>
        <button class="garage-back" type="button"><span aria-hidden="true">←</span> ${escapeHtml(backLabel)}</button>
      </header>
      <div class="garage-page">
        <header class="turn-pr-page-head garage-head">
          <div>
            <h1 class="turn-pr-display" id="garageTitle" tabindex="-1">GARAGE</h1>
            <p class="turn-pr-lead">Choose your car</p>
          </div>
          <button class="turn-pr-button is-secondary is-compact is-sheet garage-all-cars-button" type="button" aria-haspopup="dialog">ALL CARS · ${ORDER.length}</button>
        </header>
        <div class="garage-layout">
          <section class="garage-feature" aria-labelledby="garageCarName">
            <div class="garage-stage">
              ${trackArt(trackId, true)}
              <span class="garage-ordinal"></span>
              <div class="garage-view" aria-hidden="true"></div>
              <p class="garage-view-state" role="status"></p>
              <p class="garage-announcer garage-visually-hidden" role="status" aria-live="polite"></p>
              <button class="garage-step is-previous" type="button" aria-label="Previous car"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5L8 12l7 7"/></svg></button>
              <button class="garage-step is-next" type="button" aria-label="Next car"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
              <div class="garage-rotate">
                <button class="garage-rotate-button" type="button" data-rotate="-45" aria-label="Turn the car left"><span aria-hidden="true">↻</span></button>
                <button class="garage-rotate-button" type="button" data-rotate="45" aria-label="Turn the car right"><span aria-hidden="true">↺</span></button>
              </div>
            </div>
            <div class="garage-identity">
              <h2 class="garage-name" id="garageCarName"></h2>
              <p class="garage-description"></p>
              <span class="turn-color-cue garage-color-cue"></span>
              <p class="garage-lock-note" hidden></p>
              <section class="garage-secret" role="status" aria-live="polite" hidden>
                <span class="turn-pr-chip garage-secret-chip">SECRET UNLOCKED</span>
                <p>Sport trim <strong>color code #666</strong> maxes every attribute. Lap results with this secret car are not saved.</p>
              </section>
            </div>
            <div class="garage-tools">
              <button class="turn-pr-button is-secondary is-compact garage-paint-toggle" type="button" aria-expanded="false" aria-controls="garagePaint">PAINT</button>
            </div>
            <div class="garage-paint" id="garagePaint" role="group" aria-label="Car paint" hidden></div>
          </section>
          <div class="garage-details">
            <section class="garage-disclosure garage-specs" data-disclosure="specs">
              <h3 class="garage-disclosure-head">
                <button class="garage-disclosure-toggle" type="button" aria-expanded="false" aria-controls="garageSpecs">
                  <span class="garage-disclosure-title">Specifications</span>
                  <span class="garage-disclosure-chevron" aria-hidden="true"></span>
                </button>
              </h3>
              <div class="garage-disclosure-panel" id="garageSpecs" hidden>
                <label class="garage-spec-explain">
                  <input type="checkbox" id="garageSpecExplain">
                  <span>Show explanations</span>
                </label>
                <ul class="garage-spec-list"></ul>
                <p class="garage-spec-note" hidden>Every car has 18 attribute points in total. What changes is how they are shared out.</p>
                <p class="garage-shift-note" hidden><span aria-hidden="true">▲▼</span> Your SHIFT setup. Switch it on during a race.</p>
              </div>
            </section>
            <section class="garage-disclosure garage-perk" data-disclosure="perk" hidden>
              <h3 class="garage-disclosure-head">
                <button class="garage-disclosure-toggle" type="button" aria-expanded="false" aria-controls="garagePerk">
                  <span class="turn-pr-chip garage-perk-chip">PERK</span>
                  <span class="garage-disclosure-title garage-perk-title"></span>
                  <span class="garage-perk-state"></span>
                  <span class="garage-disclosure-chevron" aria-hidden="true"></span>
                </button>
              </h3>
              <div class="garage-disclosure-panel" id="garagePerk" hidden>
                <p class="garage-perk-copy"></p>
              </div>
            </section>
          </div>
        </div>
        <section class="garage-catalog-inline" aria-labelledby="garageCatalogTitle" hidden>
          <h2 class="turn-pr-section-title garage-catalog-title" id="garageCatalogTitle">ALL CARS · ${ORDER.length}</h2>
        </section>
      </div>
      <dialog class="turn-pr-sheet garage-all-cars" aria-labelledby="garageAllCarsTitle">
        <div class="turn-pr-sheet-card">
          <header class="turn-pr-sheet-head">
            <h2 class="turn-pr-sheet-title" id="garageAllCarsTitle" tabindex="-1">ALL CARS · ${ORDER.length}</h2>
            <button class="turn-pr-close" type="button" aria-label="Close All cars"><span aria-hidden="true">×</span></button>
          </header>
          <div class="turn-pr-sheet-body garage-all-cars-body"></div>
        </div>
      </dialog>
      <div class="turn-pr-dock garage-dock">
        <div class="turn-pr-dock-inner">
          <div class="turn-pr-dock-context garage-dock-context" id="garageDockContext">
            <span class="garage-dock-track">
              <span class="turn-pr-icon" aria-hidden="true">${trackIcon}</span>
              <span class="turn-pr-dock-name">${escapeHtml(trackName)}</span>
              ${trackDifficulty ? `<span class="turn-pr-dock-detail">${escapeHtml(trackDifficulty)}</span>` : ''}
            </span>
            <span class="garage-dock-car"></span>
            <span class="garage-race-status" role="status" aria-live="polite"></span>
          </div>
          <div class="turn-pr-dock-actions">
            <button class="turn-pr-button is-secondary garage-leave-preview" type="button" hidden></button>
            <button class="turn-pr-button is-primary garage-race" type="button" aria-describedby="garageDockContext">
              <span class="turn-pr-button-label">RACE</span><span class="turn-pr-button-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>`;
    documentRef.body.appendChild(root);
    documentRef.body.classList.add('turn-garage-open');

    const $ = (selector) => root.querySelector(selector);
    const title = $('#garageTitle');
    const ordinalBadge = $('.garage-ordinal');
    const viewHost = $('.garage-view');
    const viewState = $('.garage-view-state');
    const announcer = $('.garage-announcer');
    const name = $('.garage-name');
    const description = $('.garage-description');
    const colorCue = $('.garage-color-cue');
    const lockNote = $('.garage-lock-note');
    const secret = $('.garage-secret');
    const tools = $('.garage-tools');
    const paintToggle = $('.garage-paint-toggle');
    const paintPanel = $('.garage-paint');
    const specs = $('.garage-specs');
    const specsToggle = specs.querySelector('.garage-disclosure-toggle');
    const specsPanel = specs.querySelector('.garage-disclosure-panel');
    const specList = $('.garage-spec-list');
    const shiftNote = $('.garage-shift-note');
    const explainToggle = $('#garageSpecExplain');
    const specNote = $('.garage-spec-note');
    let explained = loadExplanationsShown();
    explainToggle.checked = explained;
    const perk = $('.garage-perk');
    const perkToggle = perk.querySelector('.garage-disclosure-toggle');
    const perkPanel = perk.querySelector('.garage-disclosure-panel');
    const perkTitle = $('.garage-perk-title');
    const perkState = $('.garage-perk-state');
    const perkCopy = $('.garage-perk-copy');
    // PERKULATOR (#1219): the original perk's rarity and the installed perk.
    const perkulator = createGaragePerkulator({
      documentRef,
      panel: perkPanel,
      copy: perkCopy,
      dialogHost: root,
      announce: (message) => { announcer.textContent = message; },
      onSheetToggle: (open) => (open ? viewer.pause() : viewer.resume())
    });
    const dockCar = $('.garage-dock-car');
    const leavePreviewButton = $('.garage-leave-preview');
    const raceButton = $('.garage-race');
    const raceLabel = raceButton.querySelector('.turn-pr-button-label');
    const backButton = $('.garage-back');
    const dock = $('.garage-dock');
    const page = $('.garage-page');
    const layout = $('.garage-layout');
    const bar = $('.garage-bar');
    const allCarsButton = $('.garage-all-cars-button');
    const allCarsSheet = $('.garage-all-cars');
    const allCarsBody = $('.garage-all-cars-body');
    const allCarsClose = allCarsSheet.querySelector('.turn-pr-close');
    const catalogInline = $('.garage-catalog-inline');
    const spaciousMedia = windowRef.matchMedia?.(SPACIOUS_QUERY) || null;
    const catalogSideMedia = windowRef.matchMedia?.(CATALOG_SIDE_QUERY) || null;
    const catalogBelowMedia = windowRef.matchMedia?.(CATALOG_BELOW_QUERY) || null;

    // One ALL CARS panel: progress, a hint and every car. It moves between the sheet
    // and the page; it is never in both.
    const catalogPanel = documentRef.createElement('div');
    catalogPanel.className = 'garage-catalog-panel';
    catalogPanel.innerHTML = `
      <p class="garage-progress">
        <strong class="garage-available"></strong>
        <span class="garage-next"></span>
      </p>
      <p class="garage-catalog-hint"></p>`;
    const catalogHint = catalogPanel.querySelector('.garage-catalog-hint');
    const catalog = createGarageCatalog({
      documentRef,
      order: ORDER,
      carName: (carId) => getCarDefinition(carId).name,
      carLock,
      // A saved repaint shows on the card, as it does on stage.
      savedPaint: (carId) => (isPaintUnlocked() ? getSavedCarPaint(carId) : null),
      onChoose: (carId, context) => chooseFromCatalog(carId, context)
    });
    catalogPanel.appendChild(catalog.list);
    allCarsBody.appendChild(catalogPanel);

    const viewer = createShowroomViewer(viewHost);
    const shift = createShiftSetup({
      triggerHost: tools,
      dialogHost: root,
      getCarId: () => (selection.state().preview ? '' : selection.state().choice.carId),
      triggerClassName: 'turn-pr-button is-secondary is-compact garage-shift'
    });
    let shownCarKey = '';
    let secretSignalled = false;
    let disposed = false;

    function viewedCar() {
      return getCarDefinition(selection.state().viewedCarId);
    }

    function effectiveSelection() {
      const { choice, preview } = selection.state();
      return preview ? { carId: preview, ...paintFor(preview) } : choice;
    }

    function syncProgress() {
      const available = catalogPanel.querySelector('.garage-available');
      const nextUnlock = catalogPanel.querySelector('.garage-next');
      const locks = ORDER.map(carLock);
      const open = locks.filter((lock) => !lock).length;
      available.textContent = `${open} / ${ORDER.length} AVAILABLE`;
      const thresholds = locks.filter(Boolean).map((lock) => lock.threshold);
      const total = trophyTotal();
      if (!thresholds.length) {
        nextUnlock.textContent = 'Every car is yours';
      } else {
        const next = Math.min(...thresholds);
        nextUnlock.textContent = total === null
          ? `Next car at ${next} trophies`
          : `${total} trophies · next car at ${next}`;
      }
    }

    function setDisclosure(key, toggle, panel, open) {
      disclosureState[key] = open;
      toggle.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
    }

    // A panel opened below the fold scrolls up into view, clear of the RACE dock
    // (the page's scroll padding), but never so far that the button that opened it,
    // and holds focus, passes under the app bar. A panel taller than the space
    // leaves its button at the top and continues below.
    function revealPanel(toggle, panel) {
      if (panel.hidden) return;
      const scroller = scrollParent(panel);
      const page = scroller === documentRef.scrollingElement;
      const style = windowRef.getComputedStyle(scroller);
      const frame = page ? { top: 0, bottom: windowRef.innerHeight } : scroller.getBoundingClientRect();
      const top = frame.top + (parseFloat(style.scrollPaddingTop) || 0);
      const bottom = frame.bottom - (parseFloat(style.scrollPaddingBottom) || 0);
      const below = panel.getBoundingClientRect().bottom - bottom;
      const room = toggle.getBoundingClientRect().top - top;
      const delta = Math.min(below, room);
      if (delta <= 0) return;
      const reduced = windowRef.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      scroller.scrollBy({ top: delta, behavior: reduced ? 'auto' : 'smooth' });
    }

    function scrollParent(node) {
      for (let element = node.parentElement; element; element = element.parentElement) {
        const { overflowY } = windowRef.getComputedStyle(element);
        if (/(auto|scroll)/.test(overflowY) && element.scrollHeight > element.clientHeight) return element;
      }
      return documentRef.scrollingElement;
    }

    function syncDisclosures() {
      const spacious = Boolean(spaciousMedia?.matches);
      root.classList.toggle('is-spacious', spacious);
      // Spacious layouts show every specification directly.
      specsToggle.disabled = spacious;
      setDisclosure('specs', specsToggle, specsPanel, spacious || disclosureState.specs);
      if (spacious) disclosureState.specs = false;
      setDisclosure('perk', perkToggle, perkPanel, spacious || disclosureState.perk);
      if (spacious) disclosureState.perk = false;
    }

    function syncIdentity(car, lock, secretActive) {
      const displayName = secretActive ? SECRET_NAME : car.name;
      name.innerHTML = `${lock ? `<span class="turn-pr-lock-icon garage-name-lock" aria-hidden="true">${LOCK_ICON}</span>` : ''}${escapeHtml(displayName)}${car.id === TRAINING_CAR_ID && beginner ? ' <span class="turn-pr-chip is-easy garage-beginner">Beginner-friendly</span>' : ''}`;
      description.textContent = garageCarDescription(car.id);
      // Color Cues names the body colour: the choice's paint, or a preview's factory colour.
      const bodyColor = lock ? getVehicleDefaultColor(car.id) : selection.state().choice.color;
      colorCue.textContent = `CAR COLOR · ${describeColorCue(bodyColor).toUpperCase()}`;
      const index = ORDER.indexOf(car.id);
      ordinalBadge.textContent = `${ordinal(index)} / ${ORDER.length}`;
      if (lock) {
        const total = trophyTotal();
        const remaining = total === null ? null : Math.max(0, lock.threshold - total);
        lockNote.innerHTML = `<span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span><span>Locked. ${escapeHtml(car.name)} unlocks at <strong>${lock.threshold}</strong> trophies on Trophy Road${remaining ? ` · ${remaining} to go` : ''}.</span>`;
      }
      lockNote.hidden = !lock;
      secret.hidden = !secretActive;
      root.classList.toggle('is-previewing', Boolean(lock));
    }

    function syncSpecs(car, secretActive) {
      const stats = getEffectiveVehicleStats(effectiveSelection());
      const changes = selection.state().preview || secretActive ? null : shiftChanges(car);
      specList.innerHTML = statRows(stats, changes, explained);
      specNote.hidden = !explained;
      shiftNote.hidden = !changes;
    }

    function syncPerk(car) {
      const presented = vehiclePerkPresentation(car.id, car.perk);
      perk.hidden = !presented;
      if (!presented) return;
      const reward = rewardForVehiclePerk(car.id);
      const unlocked = !reward || isVehiclePerkUnlocked(car.id);
      perkState.innerHTML = unlocked
        ? '<span aria-hidden="true">✓</span><span class="garage-visually-hidden">Unlocked</span>'
        : `<span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span><span>${reward.threshold}</span>`;
      // A perk that comes with another reward says which: TORQUE with DRIFT ATTACK (#1232).
      const unlocksWith = reward && reward.type !== 'vehicle-perk' ? ` with ${escapeHtml(reward.title)}` : '';
      perkCopy.innerHTML = `${escapeHtml(presented.description)}${unlocked ? '' : `<br><span class="garage-perk-lock">Unlocks${unlocksWith} at ${reward.threshold} trophies on Trophy Road.</span>`}`;
      // With an installed perk, the closed disclosure names both.
      const installed = perkulator.sync(car, { playable: !selection.state().preview });
      perkTitle.innerHTML = `${escapeHtml(presented.name || titleCase(presented.title))}${installed
        ? ` <span class="garage-perk-plus">+ ${escapeHtml(installed.name)}</span>`
        : ''}`;
    }

    // A real HTML colour input with an explicit label: the whole row is its label, so
    // the platform picker opens natively for touch, keyboard and VoiceOver. TURN paints
    // the visible face; the input is clipped, never a full-size transparent layer over
    // the face (standalone WebKit mis-composites that).
    function colorControl(label, value, secondary) {
      const control = documentRef.createElement('label');
      control.className = 'garage-swatch';
      control.htmlFor = `garagePaint${secondary ? 'Secondary' : 'Body'}`;
      control.innerHTML = `
        <input id="${control.htmlFor}" type="color" value="${escapeHtml(value)}">
        <span class="garage-swatch-face" aria-hidden="true"></span>
        <span class="garage-swatch-copy">
          <span class="garage-swatch-label">${escapeHtml(label)}</span>
          <span class="garage-swatch-name"></span>
        </span>`;
      const input = control.querySelector('input');
      const colorName = control.querySelector('.garage-swatch-name');
      const face = control.querySelector('.garage-swatch-face');
      const syncName = () => {
        colorName.textContent = titleCase(describeColorCue(input.value));
        face.style.setProperty('--garage-swatch', input.value);
      };
      input.addEventListener('input', () => {
        syncName();
        selection.paint(secondary
          ? { secondaryColor: normalizeVehicleSecondaryColor(input.value) }
          : { color: normalizeVehicleColor(input.value) });
        const { choice } = selection.state();
        sessionChoice = choice;
        viewer.recolor(choice.color, choice.secondaryColor);
        syncPaintAction();
        render({ viewer: false });
      });
      syncName();
      return control;
    }

    function syncPaintAction() {
      const action = paintPanel.querySelector('.garage-paint-save');
      if (!action) return;
      const { choice } = selection.state();
      const car = getCarDefinition(choice.carId);
      const savedPaint = getSavedCarPaint(choice.carId);
      const factory = {
        color: getVehicleDefaultColor(choice.carId),
        secondaryColor: getVehicleDefaultSecondaryColor(choice.carId)
      };
      const matchesSaved = Boolean(savedPaint && carPaintMatches(choice, savedPaint));
      const resetMode = Boolean(savedPaint && (matchesSaved || carPaintMatches(choice, factory)));
      action.dataset.mode = resetMode ? 'reset' : 'save';
      action.textContent = resetMode ? 'Reset to factory' : 'Save colours';
      action.disabled = !resetMode && !savedPaint && carPaintMatches(choice, factory);
      action.setAttribute('aria-label', resetMode
        ? `Reset ${car.name} colours to factory colours`
        : `Save ${car.name} colours for GARAGE`);
    }

    // Paint belongs to the playable choice: locked before its Trophy Road reward,
    // fixed for the emergency liveries, never offered for a locked preview.
    function renderPaint() {
      const { choice, preview } = selection.state();
      const car = getCarDefinition(choice.carId);
      paintToggle.hidden = Boolean(preview);
      if (preview) {
        paintPanel.hidden = true;
        return;
      }
      const reward = getTrophyRoadReward(PAINT_REWARD_ID);
      if (car.fixedLivery) {
        const primary = getVehicleDefaultColor(car.id);
        const secondary = getVehicleDefaultSecondaryColor(car.id);
        paintPanel.innerHTML = `
          <p class="garage-paint-fixed">
            <span class="garage-fixed-swatch" style="--garage-fixed-primary:${escapeHtml(primary)};--garage-fixed-secondary:${escapeHtml(secondary)}" role="img" aria-label="Fixed livery: ${escapeHtml(describeColorCue(primary))} and ${escapeHtml(describeColorCue(secondary))}"></span>
            <span>${escapeHtml(car.name)} wears its fixed service livery.</span>
          </p>`;
      } else if (!isPaintUnlocked()) {
        paintPanel.innerHTML = `
          <p class="turn-pr-lock-note garage-paint-locked">
            <span class="turn-pr-lock-icon" aria-hidden="true">${LOCK_ICON}</span>
            <span>Paint unlocks at <strong>${reward?.threshold || 800}</strong> trophies on Trophy Road. Until then every car wears its factory colours.</span>
          </p>`;
      } else {
        paintPanel.replaceChildren();
        const swatches = documentRef.createElement('div');
        swatches.className = 'garage-swatches';
        swatches.append(colorControl('Body', choice.color, false));
        if (car.secondaryPaint) swatches.append(colorControl(car.secondaryPaint.label, choice.secondaryColor, true));
        const action = documentRef.createElement('button');
        action.type = 'button';
        action.className = 'turn-pr-button is-secondary is-compact garage-paint-save';
        action.addEventListener('click', () => {
          const current = selection.state().choice;
          if (action.dataset.mode === 'reset') {
            const factory = resetCarPaint(current.carId);
            selection.paint(factory);
            sessionChoice = selection.state().choice;
            viewer.recolor(factory.color, factory.secondaryColor);
            renderPaint();
            render({ viewer: false });
            return;
          }
          saveCarPaint(current.carId, current);
          syncPaintAction();
          catalog.sync();
        });
        paintPanel.append(swatches, action);
        syncPaintAction();
      }
      paintPanel.insertAdjacentHTML('afterbegin', cornerMarkMarkup('paint'));
      paintToggle.textContent = car.fixedLivery ? 'LIVERY' : 'PAINT';
      paintToggle.classList.toggle('is-locked', !car.fixedLivery && !isPaintUnlocked());
      paintPanel.hidden = !disclosureState.paint;
      paintToggle.setAttribute('aria-expanded', String(disclosureState.paint));
    }

    function syncDock(car, lock, secretActive) {
      const { choice } = selection.state();
      const choiceCar = getCarDefinition(choice.carId);
      // A locked preview has no race: the dock says what unlocks it and leads back to
      // the playable choice.
      if (lock) {
        dockCar.textContent = `${car.name} · UNLOCKS AT ${lock.threshold}`;
        leavePreviewButton.hidden = false;
        leavePreviewButton.textContent = `Back to ${choiceCar.name}`;
        raceButton.hidden = true;
        raceButton.classList.add('is-locked');
        raceButton.setAttribute('aria-disabled', 'true');
        raceLabel.textContent = `UNLOCKS AT ${lock.threshold}`;
        raceButton.setAttribute('aria-label', `${car.name} is locked until ${lock.threshold} trophies.`);
      } else {
        raceButton.hidden = false;
        const displayName = secretActive ? SECRET_NAME : car.name;
        dockCar.textContent = displayName;
        leavePreviewButton.hidden = true;
        raceButton.classList.remove('is-locked');
        raceButton.removeAttribute('aria-disabled');
        raceLabel.textContent = 'RACE';
        raceButton.setAttribute('aria-label', `Race ${titleCase(displayName)}`);
      }
    }

    function render({ viewer: refreshViewer = true } = {}) {
      if (disposed) return;
      const car = viewedCar();
      const lock = carLock(car.id);
      const secretActive = !lock && isSportsSedanEasterEgg(selection.state().choice);
      syncIdentity(car, lock, secretActive);
      syncSpecs(car, secretActive);
      syncPerk(car);
      syncDock(car, lock, secretActive);
      catalog.sync({ choiceId: selection.state().choice.carId, previewId: selection.state().preview });
      shift.sync();
      shift.trigger.hidden = Boolean(lock);
      if (secretActive && !secretSignalled) {
        secretSignalled = true;
        signalSecretAchievement('satans-sedan', {
          trackId: trackId || globalThis.__turnRuntime?.state?.trackId || '',
          vehicleId: 'sedan-sports'
        });
      }
      if (!refreshViewer) return;
      const paint = effectiveSelection();
      const key = `${paint.carId}`;
      if (key === shownCarKey) {
        viewer.recolor(paint.color, paint.secondaryColor);
        return;
      }
      shownCarKey = key;
      root.classList.add('is-loading');
      viewState.textContent = '';
      void viewer.show(paint.carId, paint.color, paint.secondaryColor).then((ok) => {
        if (disposed || shownCarKey !== key) return;
        root.classList.remove('is-loading');
        root.classList.toggle('has-view-error', !ok);
        viewState.textContent = ok ? '' : `The 3D ${car.name} could not load. You can still race it.`;
      });
    }

    function showCar(carId) {
      selection.view(carId);
      sessionChoice = selection.state().choice;
      renderPaint();
      render();
      navigatorVibrate(12);
    }

    // Say which car is now on stage when focus stays where it was.
    function announceCar() {
      const car = viewedCar();
      const lock = carLock(car.id);
      announcer.textContent = `${car.name}, ${ORDER.indexOf(car.id) + 1} of ${ORDER.length}${lock ? `. Locked until ${lock.threshold} trophies` : ''}.`;
    }

    function step(direction) {
      selection.step(direction);
      sessionChoice = selection.state().choice;
      renderPaint();
      render();
      navigatorVibrate(12);
      announceCar();
    }

    // ---------- ALL CARS ----------

    function catalogPlacement() {
      if (catalogSideMedia?.matches) return 'side';
      if (catalogBelowMedia?.matches) return 'below';
      return 'sheet';
    }

    function openAllCars() {
      if (catalogPlacement() !== 'sheet' || allCarsSheet.open) return;
      if (!allCarsSheet.open) allCarsSheet.showModal();
      catalog.setActive(true);
      viewer.pause();
      // Start where the player is: the chosen car's card, or the previewed one.
      const { choice, preview } = selection.state();
      const current = catalog.cardFor(preview || choice.carId);
      current?.scrollIntoView({ block: 'nearest' });
      // Like every TURN dialog, the sheet opens on its heading.
      allCarsSheet.querySelector('.turn-pr-sheet-title').focus({ preventScroll: true });
    }

    function closeAllCars() {
      if (allCarsSheet.open) allCarsSheet.close();
    }

    function chooseFromCatalog(carId, { card, pointer }) {
      showCar(carId);
      announceCar();
      if (allCarsSheet.open) {
        // The sheet closes on the choice; focus returns to ALL CARS.
        closeAllCars();
        return;
      }
      // On the page, a card tapped below the featured car brings the car into view.
      // Keyboard and VoiceOver users keep their place in the list.
      if (pointer && catalogPlacement() === 'below') {
        const stage = root.querySelector('.garage-stage');
        const rect = stage.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > windowRef.innerHeight) {
          const reduced = windowRef.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
          root.querySelector('.garage-feature').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
        }
      }
      card.focus({ preventScroll: true });
    }

    // The panel follows the layout: in the sheet on phones, on the page on iPad.
    function placeCatalog() {
      const placement = catalogPlacement();
      root.dataset.catalog = placement;
      allCarsButton.hidden = placement !== 'sheet';
      catalogInline.hidden = placement === 'sheet';
      catalogHint.textContent = placement === 'sheet'
        ? 'Choose a car. Locked cars can be previewed.'
        : 'Tap a locked car to preview it.';
      if (placement === 'sheet') {
        if (!allCarsSheet.open) catalog.setActive(false);
        if (catalogPanel.parentElement !== allCarsBody) {
          const focusInCatalog = catalogPanel.contains(documentRef.activeElement);
          allCarsBody.appendChild(catalogPanel);
          if (focusInCatalog) allCarsButton.focus({ preventScroll: true });
        }
      } else {
        closeAllCars();
        if (catalogPanel.parentElement !== catalogInline) catalogInline.appendChild(catalogPanel);
        catalog.setActive(true);
        // Beside the featured car it leads the reading order; below, it follows.
        if (placement === 'side' && catalogInline.nextElementSibling !== layout) page.insertBefore(catalogInline, layout);
        if (placement === 'below' && layout.nextElementSibling !== catalogInline) layout.after(catalogInline);
      }
    }

    function navigatorVibrate(pattern) {
      try {
        globalThis.navigator?.vibrate?.(pattern);
      } catch (_) {}
    }

    function finish(result) {
      if (disposed) return;
      disposed = true;
      windowRef.removeEventListener('turn:trophy-road-updated', handleProgress);
      windowRef.removeEventListener('turn:shift-profile-change', handleShiftChange);
      windowRef.removeEventListener(PERKULATOR_CHANGE_EVENT, handlePerkulatorChange);
      windowRef.removeEventListener('storage', handleStorage);
      documentRef.removeEventListener('keydown', leavePreviewByKey);
      spaciousMedia?.removeEventListener?.('change', syncDisclosures);
      catalogSideMedia?.removeEventListener?.('change', placeCatalog);
      catalogBelowMedia?.removeEventListener?.('change', placeCatalog);
      closeAllCars();
      perkulator.release();
      resizeObserver?.disconnect();
      shift.release();
      viewer.stop();
      root.remove();
      documentRef.body.classList.remove('turn-garage-open');
      viewer.dispose();
      if (globalThis.__turnGarage === api) delete globalThis.__turnGarage;
      if (result) sessionChoice = null;
      resolve(result ? normalizeVehicleSelection(result) : null);
    }

    function race(event) {
      const now = globalThis.performance?.now?.() ?? Date.now();
      // A VoiceOver double-tap that opened GARAGE can leave a second activation
      // behind where RACE now sits; only a deliberate tap races.
      if (now - openedAt < ENTRY_TAP_GUARD_MS) {
        event.preventDefault();
        return;
      }
      const state = selection.state();
      if (!state.raceable) {
        const car = viewedCar();
        showTrophyUnlockNotice({ reward: carLock(car.id), itemName: car.name });
        return;
      }
      // After SHIFT unlocks: once per car, RACE first points at ACTIVATE SHIFT (#1167).
      if (remindShiftBeforeRace(state.choice.carId, shift.trigger, { documentRef, windowRef })) return;
      finish({ ...state.choice });
    }

    const handleProgress = () => {
      selection.refreshLocks();
      syncProgress();
      renderPaint();
      render();
    };
    const handleShiftChange = () => render({ viewer: false });
    const handlePerkulatorChange = () => render({ viewer: false });
    const handleStorage = (event) => {
      if (event.key === 'turn-achievements-v1') handleProgress();
    };

    root.querySelector('.garage-step.is-previous').addEventListener('click', () => step(-1));
    root.querySelector('.garage-step.is-next').addEventListener('click', () => step(1));
    explainToggle.addEventListener('change', () => {
      explained = explainToggle.checked;
      saveExplanationsShown(explained);
      render({ viewer: false });
    });
    for (const button of root.querySelectorAll('.garage-rotate-button')) {
      button.addEventListener('click', () => viewer.rotateBy(Number(button.dataset.rotate)));
    }
    root.querySelector('.garage-stage').addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' && event.target.closest('.garage-step')) {
        event.preventDefault();
        step(-1);
      } else if (event.key === 'ArrowRight' && event.target.closest('.garage-step')) {
        event.preventDefault();
        step(1);
      }
    });
    specsToggle.addEventListener('click', () => {
      setDisclosure('specs', specsToggle, specsPanel, specsPanel.hidden);
      revealPanel(specsToggle, specsPanel);
    });
    perkToggle.addEventListener('click', () => {
      setDisclosure('perk', perkToggle, perkPanel, perkPanel.hidden);
      revealPanel(perkToggle, perkPanel);
    });
    paintToggle.addEventListener('click', () => {
      const car = getCarDefinition(selection.state().choice.carId);
      if (!car.fixedLivery && !isPaintUnlocked() && paintPanel.hidden) {
        showTrophyUnlockNotice({ reward: getTrophyRoadReward(PAINT_REWARD_ID), itemName: 'Car color' });
      }
      disclosureState.paint = paintPanel.hidden;
      paintPanel.hidden = !disclosureState.paint;
      paintToggle.setAttribute('aria-expanded', String(disclosureState.paint));
      revealPanel(paintToggle, paintPanel);
    });
    leavePreviewButton.addEventListener('click', () => {
      selection.leavePreview();
      renderPaint();
      render();
      raceButton.focus({ preventScroll: true });
    });
    const leavePreviewByKey = (event) => {
      if (event.key === 'Escape' && selection.state().preview && !documentRef.querySelector('dialog[open]')) {
        event.preventDefault();
        leavePreviewButton.click();
      }
    };
    // On the document: hiding RACE for a preview can leave focus on the page itself.
    documentRef.addEventListener('keydown', leavePreviewByKey);
    raceButton.addEventListener('click', race);
    backButton.addEventListener('click', () => finish(null));
    shift.dialog.addEventListener('close', () => viewer.resume());
    shift.trigger.addEventListener('click', () => {
      if (shift.dialog.open) viewer.pause();
    });
    windowRef.addEventListener('turn:trophy-road-updated', handleProgress);
    windowRef.addEventListener('turn:shift-profile-change', handleShiftChange);
    windowRef.addEventListener(PERKULATOR_CHANGE_EVENT, handlePerkulatorChange);
    windowRef.addEventListener('storage', handleStorage);
    spaciousMedia?.addEventListener?.('change', syncDisclosures);
    catalogSideMedia?.addEventListener?.('change', placeCatalog);
    catalogBelowMedia?.addEventListener?.('change', placeCatalog);
    allCarsButton.addEventListener('click', openAllCars);
    allCarsClose.addEventListener('click', closeAllCars);
    allCarsSheet.addEventListener('click', (event) => {
      if (event.target === allCarsSheet) closeAllCars();
    });
    allCarsSheet.addEventListener('close', () => {
      if (disposed) return;
      // A hidden list renders no repainted cards; it catches up when it opens again.
      if (catalogPlacement() === 'sheet') catalog.setActive(false);
      viewer.resume();
      if (!allCarsButton.hidden && !documentRef.querySelector('dialog[open]')) allCarsButton.focus({ preventScroll: true });
    });

    // The page keeps room to scroll its last row clear of the dock at any text size.
    // Beside ALL CARS, the featured car stays in view while the list scrolls, when it
    // fits between the app bar and the dock.
    const syncDockSpace = () => {
      const height = dock.getBoundingClientRect().height;
      // A dock that has joined the page (very large text) needs no room kept for it.
      const fixed = windowRef.getComputedStyle(dock).position === 'fixed';
      if (height > 0) root.style.setProperty('--garage-dock-height', fixed ? `${Math.ceil(height)}px` : '0px');
      const barHeight = bar.getBoundingClientRect().height;
      root.style.setProperty('--garage-bar-height', `${Math.ceil(barHeight)}px`);
      const room = root.clientHeight - barHeight - height - 24;
      root.classList.toggle('is-detail-pinned', root.dataset.catalog === 'side' && layout.getBoundingClientRect().height <= room);
      viewer.resize();
    };

    // Portrait phones: the page must look like it goes on. A fold that falls in the gap
    // between two sections, or through the description, reads as the end of the page, so
    // the stage gives up height, down to a floor, until the car's name and description
    // read whole and the next section (PAINT and SHIFT, as a rule) shows a clear slice of
    // itself above the dock. A screen too short for that lets the dock cut the name or
    // description instead, still with a clear slice showing. The stage is fitted before
    // GARAGE first paints and again only when the screen changes (rotating, the iOS
    // viewport settling, text size, fonts arriving), then holds still: a resize while
    // scrolling or from car to car zooms the car.
    const STAGE_PEEK = 52;
    const stageElement = $('.garage-stage');
    let fitKey = '';
    const fitStage = () => {
      if (disposed) return;
      const dockFixed = windowRef.getComputedStyle(dock).position === 'fixed';
      const portraitPhone = dockFixed && !root.classList.contains('is-spacious') && root.dataset.catalog !== 'side'
        && windowRef.matchMedia?.('(orientation: portrait)')?.matches;
      if (!portraitPhone) {
        fitKey = '';
        stageElement.style.removeProperty('--garage-stage-fit');
        return;
      }
      const fontSize = parseFloat(windowRef.getComputedStyle(documentRef.documentElement).fontSize);
      const key = [root.clientWidth, root.clientHeight, fontSize, documentRef.fonts?.status].join(' ');
      if (key === fitKey || !stageElement.getClientRects().length) return;
      fitKey = key;
      // Measured from the stage's usual height and as at the top of the page, so the fit
      // is the same whatever it was before and however far the page is scrolled.
      stageElement.style.removeProperty('--garage-stage-fit');
      const usual = stageElement.getBoundingClientRect().height;
      const dockTop = dock.getBoundingClientRect().top;
      // How much the stage gives up for the first of these blocks the dock reaches.
      const shrinkFor = (selector) => {
        for (const node of root.querySelectorAll(selector)) {
          const rect = node.getBoundingClientRect();
          if (!rect.height || rect.bottom + root.scrollTop <= dockTop) continue;
          return Math.min(STAGE_PEEK, rect.height - 16) - (dockTop - rect.top - root.scrollTop);
        }
        return 0;
      };
      const floor = 10 * fontSize;
      let fit = usual - shrinkFor('.garage-tools, .garage-disclosure, .garage-catalog-inline');
      if (fit < floor) fit = usual - shrinkFor('.garage-identity > *');
      fit = Math.round(Math.max(floor, fit));
      if (fit < usual) stageElement.style.setProperty('--garage-stage-fit', `${fit}px`);
    };

    // While there is more page under the dock, a soft fade above it says so.
    const syncMoreBelow = () => {
      const fixed = windowRef.getComputedStyle(dock).position === 'fixed';
      root.classList.toggle('has-more-below', fixed && root.scrollHeight - root.scrollTop - root.clientHeight > 24);
    };
    root.addEventListener('scroll', syncMoreBelow, { passive: true });

    // Observations arrive after layout and before paint, so a fit made here is already
    // in the frame that shows it. The page itself is watched for the viewport's size.
    const resizeObserver = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => { syncDockSpace(); fitStage(); syncMoreBelow(); })
      : null;
    resizeObserver?.observe(root);
    resizeObserver?.observe(dock);
    resizeObserver?.observe(viewHost);
    resizeObserver?.observe(layout);

    const api = Object.freeze({
      root,
      getChoice: () => ({ ...selection.state().choice }),
      getViewedCarId: () => selection.state().viewedCarId,
      viewCar: showCar,
      step,
      openAllCars,
      closeAllCars,
      allCarsSheet,
      installPerkSheet: perkulator.sheet,
      catalogPlacement,
      leavePreview: () => leavePreviewButton.click(),
      raceButton,
      back: () => finish(null)
    });
    globalThis.__turnGarage = api;

    placeCatalog();
    syncProgress();
    syncDisclosures();
    renderPaint();
    render();
    requestAnimationFrame(() => {
      if (disposed) return;
      syncDockSpace();
      title.focus({ preventScroll: true });
    });
  });
}
