import {
  lapResultAnnouncement,
  lapVoidAnnouncement,
  ordinalWord,
  setLiveAnnouncement,
  spokenPosition,
  spokenRivalCount
} from './race-announcements.js';
import { activeSessionPolicy } from '../race/session-policy.js';
import { drivePadGuidance } from './drive-pad-guidance.js';
import { estimatedSpeechMs, holdSpeechFloor, releaseSpeechFloor, speechFloorWait } from './speech-floor.js';

const FLOOR_OWNER = 'race-speech';

const START_CONTEXT_DELAY_MS = 320;
const POSITION_STABLE_MS = 500;
const LAP_PRIORITY_MIN_MS = 3200;
const LAP_PRIORITY_MAX_MS = 7200;

let installed = false;

export function lapAnnouncementPriorityMs(message) {
  return Math.min(LAP_PRIORITY_MAX_MS, Math.max(LAP_PRIORITY_MIN_MS, estimatedSpeechMs(message)));
}

export function installRaceSpeech() {
  if (installed) return true;

  const hud = document.querySelector('#hud');
  const positionHud = document.querySelector('.race-position-hud');
  const positionValue = positionHud?.querySelector('strong');
  const positionLabel = positionHud?.querySelector('span');
  const baseSetRacePosition = globalThis.__turnSetRacePosition;
  if (!hud || !positionHud || !positionValue || typeof baseSetRacePosition !== 'function') {
    requestAnimationFrame(installRaceSpeech);
    return false;
  }

  installed = true;
  positionLabel?.setAttribute('aria-hidden', 'true');

  const positionAnnouncer = createAnnouncer('race-position-announcer', 'polite');
  const contextAnnouncer = createAnnouncer('race-context-announcer', 'polite');
  hud.append(positionAnnouncer, contextAnnouncer);

  let lastPosition = null;
  let lastTotal = null;
  let contextTimer = 0;
  let drivePadTimer = 0;
  let positionTimer = 0;
  let announcedPosition = null;
  let lapPriorityUntil = -Infinity;

  // An ordinary race start says where the drive pad is (#1301), once what is being said
  // has been, and only until the car drives off. Tutorials and DRIVE BY EAR parts say it
  // themselves, with the whole pad.
  function cancelDrivePad() {
    window.clearTimeout(drivePadTimer);
    drivePadTimer = 0;
  }

  function sayDrivePad() {
    drivePadTimer = 0;
    if (!globalThis.__turnRuntime?.state?.running || globalThis.__turnRacePause?.paused) return;
    const wait = speechFloorWait();
    if (wait > 0) {
      drivePadTimer = window.setTimeout(sayDrivePad, wait + START_CONTEXT_DELAY_MS);
      return;
    }
    const message = drivePadGuidance();
    if (!message) return;
    holdSpeechFloor(estimatedSpeechMs(message), FLOOR_OWNER);
    setLiveAnnouncement(contextAnnouncer, message);
  }

  function lapPriorityActive() {
    return performance.now() < lapPriorityUntil;
  }

  function cancelPosition() {
    window.clearTimeout(positionTimer);
    positionTimer = 0;
  }

  // The HUD always has the current place. Only speak a pass that sticks, once
  // the lap result, pace notes and any other active guidance are out of the way.
  function flushPendingPosition() {
    positionTimer = 0;
    if (lastPosition == null || lastPosition === announcedPosition) return;
    if (document.hidden || !globalThis.__turnRuntime?.state?.running || globalThis.__turnRacePause?.paused) return;
    if (positionAnnouncer.getAttribute('aria-live') === 'off') return;
    const wait = speechFloorWait();
    if (wait > 0) {
      positionTimer = window.setTimeout(flushPendingPosition, Math.ceil(wait));
      return;
    }
    announcedPosition = lastPosition;
    holdSpeechFloor(estimatedSpeechMs(ordinalWord(lastPosition)), FLOOR_OWNER);
    setLiveAnnouncement(positionAnnouncer, ordinalWord(lastPosition));
  }

  positionAnnouncer.addEventListener('turn:position-ready', () => {
    if (!positionTimer && lastPosition != null && lastPosition !== announcedPosition) {
      positionTimer = window.setTimeout(flushPendingPosition, 0);
    }
  });

  function beginLapPriority(message, finish = lastPosition) {
    window.clearTimeout(contextTimer);
    contextTimer = 0;
    cancelPosition();
    announcedPosition = finish;
    lastPosition = null;
    setLiveAnnouncement(positionAnnouncer, '');

    const priorityMs = lapAnnouncementPriorityMs(message);
    lapPriorityUntil = performance.now() + priorityMs;
    holdSpeechFloor(priorityMs, FLOOR_OWNER);
  }

  globalThis.__turnSetRacePosition = (position, total) => {
    baseSetRacePosition(position, total);

    if (position == null) {
      if (lastTotal != null) positionValue.removeAttribute('aria-label');
      lastTotal = null;
      cancelPosition();
      lastPosition = null;
      if (!lapPriorityActive()) announcedPosition = null;
      return;
    }

    const normalizedPosition = Math.max(1, Math.round(Number(position) || 1));
    const normalizedTotal = Math.max(1, Math.round(Number(total) || 1));
    // The race samples this every frame. Leave an unchanged accessible name alone.
    if (normalizedPosition === lastPosition && normalizedTotal === lastTotal) return;
    lastTotal = normalizedTotal;
    positionValue.setAttribute(
      'aria-label',
      `Position, ${spokenPosition(normalizedPosition, normalizedTotal)}`
    );

    if (normalizedPosition === lastPosition) return;
    cancelPosition();
    if (lastPosition == null && !lapPriorityActive()) announcedPosition = normalizedPosition;
    lastPosition = normalizedPosition;
    if (lastPosition !== announcedPosition) {
      positionTimer = window.setTimeout(flushPendingPosition, POSITION_STABLE_MS);
    }
  };

  window.addEventListener('turn:lap-result', (event) => {
    beginLapPriority(lapResultAnnouncement(event.detail), event.detail?.position);
  });

  window.addEventListener('turn:lap-invalid', (event) => {
    beginLapPriority(lapVoidAnnouncement(event.detail?.reason));
  });

  window.addEventListener('turn:ui-state-change', (event) => {
    const reason = event.detail?.reason;

    if (reason === 'race-started') {
      cancelDrivePad();
      const teaching = activeSessionPolicy().id === 'tutorial-lap'
        || globalThis.__turnDriveByEarTraining?.getState?.().active === true;
      if (!teaching) drivePadTimer = window.setTimeout(sayDrivePad, START_CONTEXT_DELAY_MS);
    }

    if (reason === 'lap-started') {
      cancelDrivePad();
      window.clearTimeout(contextTimer);
      contextTimer = 0;
      if (!lapPriorityActive()) {
        const rivalCount = globalThis.__turnRuntime?.state?.competitorLaps?.length || 0;
        if (rivalCount > 0) {
          holdSpeechFloor(START_CONTEXT_DELAY_MS + estimatedSpeechMs(spokenRivalCount(rivalCount)), FLOOR_OWNER);
          contextTimer = window.setTimeout(() => {
            contextTimer = 0;
            setLiveAnnouncement(contextAnnouncer, spokenRivalCount(rivalCount));
          }, START_CONTEXT_DELAY_MS);
        }
      }
    }

    // A pause drops what was waiting to be said: nothing speaks up late.
    if (!event.detail?.running || reason === 'race-reset' || reason === 'race-paused') {
      window.clearTimeout(contextTimer);
      contextTimer = 0;
      cancelDrivePad();
      cancelPosition();
      lastPosition = null;
      announcedPosition = null;
      lapPriorityUntil = -Infinity;
      setLiveAnnouncement(positionAnnouncer, '');
      setLiveAnnouncement(contextAnnouncer, '');
      // And lets go of the floor it held, so nothing waits on words no longer coming.
      releaseSpeechFloor(FLOOR_OWNER);
    }
  });

  return true;
}

function createAnnouncer(className, politeness) {
  const announcer = document.createElement('div');
  announcer.className = `turn-sr-only ${className}`;
  announcer.setAttribute('aria-live', politeness);
  announcer.setAttribute('aria-atomic', 'true');
  return announcer;
}
