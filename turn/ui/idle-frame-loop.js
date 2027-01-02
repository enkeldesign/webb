// Race markers (#1045) wake on a race state change. During a race, render(now)
// can return false for a slow visibility check or a shorter delay in ms.

const IDLE_CHECK_MS = 250;

export function createIdleFrameLoop(render, { windowRef = window } = {}) {
  let frame = 0;
  let timer = 0;
  let stopped = false;

  function tick(now) {
    frame = 0;
    if (stopped) return;
    const result = render(now);
    if (result === false) {
      // The final render hides the marker on leave. Race start and Garage
      // cancellation both publish a state change, so Home needs no polling.
      if (windowRef.__turnRuntime?.state?.running) timer = windowRef.setTimeout(wake, IDLE_CHECK_MS);
    } else if (typeof result === 'number') timer = windowRef.setTimeout(wake, result);
    else frame = windowRef.requestAnimationFrame(tick);
  }

  function suspend() {
    windowRef.cancelAnimationFrame(frame);
    windowRef.clearTimeout(timer);
    frame = timer = 0;
  }

  function wake() {
    if (stopped) return;
    if (windowRef.document?.hidden || windowRef.__turnRacePause?.paused) {
      suspend();
      return;
    }
    windowRef.clearTimeout(timer);
    timer = 0;
    if (!frame) frame = windowRef.requestAnimationFrame(tick);
  }

  windowRef.addEventListener('turn:ui-state-change', wake);
  windowRef.document?.addEventListener('visibilitychange', wake);
  wake();

  return Object.freeze({
    wake,
    get idle() {
      return !frame;
    },
    stop() {
      stopped = true;
      suspend();
      windowRef.removeEventListener('turn:ui-state-change', wake);
      windowRef.document?.removeEventListener('visibilitychange', wake);
    }
  });
}
