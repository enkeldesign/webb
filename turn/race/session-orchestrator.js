import { showRaceOrientationRecommendation } from '../ui/race-orientation.js';
import { START_PROVISIONAL_MS, centreTiltSteering, startTiltCentring } from '../input/tilt-centring.js';
function requireFunction(value, name) {
  if (typeof value !== 'function') {
    throw new TypeError(`TURN race session requires ${name}().`);
  }
  return value;
}

function requireElement(elements, name) {
  const element = elements?.[name];
  if (!element || typeof element !== 'object') {
    throw new TypeError(`TURN race session requires elements.${name}.`);
  }
  return element;
}

function selectedVehicle(state) {
  return {
    carId: state.vehicleId,
    color: state.vehicleColor,
    secondaryColor: state.vehicleSecondaryColor
  };
}

function motionEventType(environment, windowRef) {
  return environment.DeviceMotionEvent || windowRef?.DeviceMotionEvent;
}

function errorMessage(error) {
  return error instanceof Error && error.message
    ? error.message
    : 'Motion could not be enabled.';
}

export function createRaceSessionOrchestrator({
  state,
  elements,
  environment = globalThis,
  showRaceSetup,
  applyVehicleSelection,
  prepareRaceStartState,
  publishUiState,
  handleMotion,
  resize,
  showMessage,
  now
} = {}) {
  if (!state || typeof state !== 'object') {
    throw new TypeError('TURN race session requires state.');
  }

  const intro = requireElement(elements, 'intro');
  const hud = requireElement(elements, 'hud');
  const controls = requireElement(elements, 'controls');
  const manualSteer = requireElement(elements, 'manualSteer');
  const status = requireElement(elements, 'status');
  const chooseSetup = requireFunction(showRaceSetup, 'showRaceSetup');
  const applySelection = requireFunction(applyVehicleSelection, 'applyVehicleSelection');
  const prepareRace = requireFunction(prepareRaceStartState, 'prepareRaceStartState');
  const publish = requireFunction(publishUiState, 'publishUiState');
  const receiveMotion = requireFunction(handleMotion, 'handleMotion');
  const resizeViewport = requireFunction(resize, 'resize');
  const announce = requireFunction(showMessage, 'showMessage');

  const windowRef = environment.window || environment;
  const documentRef = environment.document || windowRef?.document;
  const clock = typeof now === 'function'
    ? now
    : () => environment.performance?.now?.() ?? windowRef?.performance?.now?.() ?? Date.now();
  const setTimer = typeof windowRef?.setTimeout === 'function'
    ? windowRef.setTimeout.bind(windowRef)
    : globalThis.setTimeout.bind(globalThis);
  const clearTimer = typeof windowRef?.clearTimeout === 'function'
    ? windowRef.clearTimeout.bind(windowRef)
    : globalThis.clearTimeout.bind(globalThis);
  let cancelTiltCentring = () => {};
  const startTimers = new Set();
  let startGeneration = 0;

  let phase = 'idle';

  // Fullscreen can settle after LEAVE RACE, even after another race has started.
  function cancelStartWork() {
    startGeneration += 1;
    cancelTiltCentring();
    cancelTiltCentring = () => {};
    for (const timer of startTimers) clearTimer(timer);
    startTimers.clear();
  }

  function afterStart(callback, delay) {
    const timer = setTimer(() => {
      startTimers.delete(timer);
      callback();
    }, delay);
    startTimers.add(timer);
  }

  function syncMotion(active) {
    if (active) windowRef.addEventListener('devicemotion', receiveMotion, { passive: true });
    else {
      windowRef.removeEventListener?.('devicemotion', receiveMotion);
      state.motionSeen = false;
    }
  }

  // iPad Safari honours page fullscreen but shows it empty, and the player has to leave
  // it before racing, missing the steering centring (Erik, iPad 9). iPhone Safari has no
  // page fullscreen, and installed TURN already runs full screen: Apple touch devices are
  // not asked.
  function appleTouchDevice() {
    const nav = environment.navigator || windowRef?.navigator;
    return /iPad|iPhone|iPod/.test(String(nav?.userAgent || ''))
      || (nav?.platform === 'MacIntel' && Number(nav?.maxTouchPoints) > 1);
  }

  function requestGameFullscreen() {
    if (appleTouchDevice()) return Promise.resolve(false);
    const root = documentRef?.documentElement;
    const request = root?.requestFullscreen || root?.webkitRequestFullscreen;
    if (!request || documentRef?.fullscreenElement || documentRef?.webkitFullscreenElement) {
      return Promise.resolve(false);
    }
    try {
      return Promise.resolve(request.call(root)).then(() => true).catch(() => false);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function stopDrivingInputs() {
    state.touchGas = false;
    state.touchBrake = false;
    state.touchReverse = false;
    state.manualSteering = 0;
    environment.__turnAnalogGas = 0;
    environment.__turnBoostActive = false;
    environment.__turnDriftHeld = false;
    environment.__turnDriftLockAmount = 0;
  }

  function stopSpectating() {
    const spectateState = environment.__turnGetSpectateV3State?.();
    if (!spectateState?.active) return;
    environment.__turnStopSpectateV3?.();
    documentRef?.body?.classList?.remove?.('turn-spectating');
  }

  function resetManualMotionState() {
    state.sensorMode = false;
    state.roll = 0;
    state.targetRoll = 0;
    state.neutralRoll = 0;
    state.horizonRollReference = 0;
    state.pitch = 0;
    state.targetPitch = 0;
    state.neutralPitch = 0;
  }

  async function prepareMotionAccess() {
    phase = 'authorizing';
    const fullscreenPromise = requestGameFullscreen();
    const MotionEvent = motionEventType(environment, windowRef);
    if (typeof MotionEvent === 'undefined') {
      phase = 'idle';
      throw new Error('Motion sensors are not available in this browser.');
    }
    if (typeof MotionEvent.requestPermission === 'function') {
      const permission = await MotionEvent.requestPermission();
      if (permission !== 'granted') {
        phase = 'idle';
        throw new Error('Motion permission was not granted.');
      }
    }
    if (typeof windowRef?.addEventListener !== 'function') {
      phase = 'idle';
      throw new Error('Motion sensors are not available in this browser.');
    }
    // Permission belongs to the tap. Subscribe when the race actually starts,
    // or immediately for a live steering change.
    state.sensorMode = true;
    if (state.running) syncMotion(true);
    return Object.freeze({ mode: 'motion', fullscreenPromise });
  }

  function prepareManualAccess() {
    phase = 'authorizing';
    const fullscreenPromise = requestGameFullscreen();
    syncMotion(false);
    resetManualMotionState();
    return Object.freeze({ mode: 'manual', fullscreenPromise });
  }

  async function startGame(fullscreenPromise = Promise.resolve(false), { announceStart = true } = {}) {
    cancelStartWork();
    const generation = startGeneration;
    phase = 'starting';
    if (documentRef?.body?.appendChild) {
      showRaceOrientationRecommendation(documentRef.body, { staged: true });
    }
    state.running = true;
    // Drive by Ear reuses the permission across training parts.
    syncMotion(state.sensorMode);
    state.lastFrame = clock();
    prepareRace(state);
    environment.__turnRefillBoost?.();
    intro.hidden = true;
    hud.hidden = false;
    controls.hidden = false;
    manualSteer.hidden = state.sensorMode;
    publish('race-started');
    if (generation !== startGeneration) return false;

    // Tilt: the race pill asks for a comfortable driving position, then says
    // STEERING CENTRED (#1032). There is no GO!: the player chooses when to start.
    // Drive By Ear 101 starts its parts quietly and centres as before.
    if (state.sensorMode && announceStart) {
      cancelTiltCentring = startTiltCentring({ state, showMessage: announce, setTimer, clearTimer, environment });
    } else if (state.sensorMode) {
      afterStart(() => centreTiltSteering(state, { horizon: true }), START_PROVISIONAL_MS);
    }

    await fullscreenPromise;
    if (generation !== startGeneration) return false;

    resizeViewport();
    afterStart(resizeViewport, 300);
    afterStart(resizeViewport, 900);
    phase = 'racing';
    return true;
  }

  async function selectVehicle(selection, options) {
    if (!selection) return false;
    await applySelection(selection, options);
    return true;
  }

  async function chooseRaceSetupAndStart(fullscreenPromise = Promise.resolve(false)) {
    phase = 'choosing';
    intro.hidden = true;
    const selection = await chooseSetup({
      initialSelection: selectedVehicle(state)
    });

    if (!selection) {
      intro.hidden = false;
      phase = 'idle';
      return false;
    }

    await selectVehicle(selection);
    return startGame(fullscreenPromise);
  }

  async function requestMotion() {
    try {
      const access = await prepareMotionAccess();
      return await chooseRaceSetupAndStart(access.fullscreenPromise);
    } catch (error) {
      phase = 'idle';
      status.textContent = `${errorMessage(error)} Manual mode still works.`;
      return false;
    }
  }

  async function useManualMode() {
    const access = prepareManualAccess();
    return chooseRaceSetupAndStart(access.fullscreenPromise);
  }

  async function openGarageFromRace() {
    if (!state.running || documentRef?.body?.classList?.contains?.('turn-garage-open')) return false;

    stopSpectating();
    const wasRunning = state.running;
    phase = 'lot';
    state.running = false;
    stopDrivingInputs();

    hud.hidden = true;
    controls.hidden = true;
    manualSteer.hidden = true;
    publish('lot-open');

    const selection = await chooseSetup({
      initialSelection: selectedVehicle(state),
      entry: 'race'
    });

    if (!selection) {
      state.running = wasRunning;
      state.lastFrame = clock();
      hud.hidden = false;
      controls.hidden = false;
      manualSteer.hidden = state.sensorMode;
      resizeViewport();
      publish('lot-cancelled');
      phase = wasRunning ? 'racing' : 'idle';
      return false;
    }

    await selectVehicle(selection);
    return startGame();
  }

  function leaveRace() {
    cancelStartWork();
    syncMotion(false);
    stopSpectating();
    phase = 'home';
    state.running = false;
    stopDrivingInputs();
    // The engine and the other driving sounds stop with the race. ROADBOOK covers the
    // frame loop that would otherwise fade them, so their last level would hum on.
    environment.__turnAudio?.silence?.();
    intro.hidden = true;
    hud.hidden = true;
    controls.hidden = true;
    manualSteer.hidden = true;
    publish('home-open');
    return true;
  }

  return Object.freeze({
    route: 'session-orchestrator',
    requestGameFullscreen,
    prepareMotionAccess,
    prepareManualAccess,
    requestMotion,
    useManualMode,
    chooseRaceSetupAndStart,
    selectVehicle,
    openGarageFromRace,
    leaveRace,
    startGame,
    getPhase: () => phase
  });
}
