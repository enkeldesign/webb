const HEALTH_CHECK_INTERVAL_MS = 1000;
const RECOVERY_GRACE_MS = 900;

let installed = null;

export function installRacingMusicHealth(music = globalThis.__turnRacingMusic, environment = globalThis) {
  if (installed) return installed;
  if (!music) return null;

  let checkTimer = 0;
  let unhealthySince = null;
  let recovering = false;
  let hasPlayed = false;
  let recoveryCount = 0;

  // Playback transitions wake the monitor. A blocked first start still waits
  // for the player's gesture, with no background polling or forced autoplay.
  function sync() {
    environment.clearTimeout(checkTimer);
    checkTimer = 0;
    if (recovering) return;
    if (!music.playbackExpected) {
      unhealthySince = null;
      return;
    }
    if (music.state === 'running' && music.playing) {
      hasPlayed = true;
      unhealthySince = null;
    }
    if (hasPlayed) checkTimer = environment.setTimeout(check, HEALTH_CHECK_INTERVAL_MS);
  }

  async function check() {
    checkTimer = 0;
    if (!music.playbackExpected || (music.state === 'running' && music.playing)) {
      sync();
      return;
    }

    const now = environment.performance.now();
    unhealthySince ??= now;
    const remaining = RECOVERY_GRACE_MS - (now - unhealthySince);
    if (remaining > 0) {
      checkTimer = environment.setTimeout(check, remaining);
      return;
    }

    recovering = true;
    try {
      if (await music.recoverPlayback()) recoveryCount += 1;
    } finally {
      recovering = false;
      unhealthySince = null;
      sync();
    }
  }

  environment.document.addEventListener('turn:music-playback-change', sync);
  sync();
  installed = Object.freeze({
    id: 'r164-long-session-music-health',
    check: sync,
    get recoveryCount() {
      return recoveryCount;
    }
  });
  environment.__turnRacingMusicHealth = installed;
  return installed;
}
