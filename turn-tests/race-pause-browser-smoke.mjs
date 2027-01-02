import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Race PAUSE (#985) in a real race: the car drives across the start line, then
// - Ⅱ sits beside RESTART LAP only during an active lap;
// - a pause freezes the car, the lap time, BOOST and the race clock, and lets go of
//   held controls; the PAUSED dialog is modal and announced;
// - SETTINGS opens over it without resuming; Escape and back resume from where the
//   race stood, not one long step later; back during a race pauses;
// - TURN leaving the screen or losing focus pauses, and coming back stays paused
//   until RESUME;
// - RESTART LAP and LEAVE RACE from PAUSED take their usual paths;
// - portrait and left-handed layouts keep Ⅱ clear of the other controls, and a phone
//   turned while paused gets the paused frame drawn again.
const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary'
};
const server = http.createServer(async (request, response) => {
  try {
    let pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const filename = path.resolve(root, `.${pathname}`);
    if (!filename.startsWith(root)) throw new Error('Outside fixture root');
    const body = await fs.readFile(filename);
    // Keep repeated starts and synthetic laps out of live telemetry.
    if (filename.endsWith('.html')) response.setHeader('Content-Security-Policy', "connect-src 'self' blob: data:");
    response.writeHead(200, { 'content-type': types[path.extname(filename).toLowerCase()] || 'application/octet-stream' });
    response.end(body);
  } catch (_) {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const errors = [];

async function openRace({ width, height, handedness = 'right' }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  await page.addInitScript((hand) => {
    localStorage.setItem('turn-low-graphics-v1', '1');
    localStorage.setItem('turn-steering-mode-v1', 'manual');
    localStorage.setItem('turn-audio-enabled-v1', 'off');
    localStorage.setItem('turn-racing-music-volume-v1', '0');
    localStorage.setItem('turn-control-handedness-v1', hand);
    Object.defineProperty(globalThis.navigator, 'standalone', { configurable: true, value: true });
  }, handedness);
  await page.goto(`${origin}/turn/`);
  await page.waitForFunction(() => document.documentElement.classList.contains('turn-home-ready'), null, { timeout: 60000 });
  await page.locator('.m8-track-continue').click();
  await page.waitForSelector('.garage');
  await page.waitForTimeout(600);
  await page.locator('.garage-race').click();
  await page.waitForSelector('#controls:not([hidden])', { timeout: 60000 });
  return { context, page };
}

// Hold GAS until the car crosses the start line and the timed lap begins. Keyboard GAS
// only drives once focus has left the buttons and no dialog is open, as for a player;
// pressing mid-transition (just after RESTART LAP) was ignored and never sent again.
async function startLap(page) {
  await page.waitForFunction(() => !document.querySelector('dialog[open]')
    && !document.activeElement?.closest?.('button, input, select, textarea, a, [role="dialog"]'));
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => globalThis.__turnRuntime.state.mode === 'racing', null, { timeout: 30000 });
  await page.waitForTimeout(800);
}

const race = (page) => page.evaluate(() => {
  const { state } = globalThis.__turnRuntime;
  return {
    mode: state.mode,
    lap: state.lapElapsed,
    x: state.position.x,
    z: state.position.z,
    heading: state.heading,
    speed: state.speed,
    vx: state.velocity.x,
    vz: state.velocity.z,
    progress: state.progress,
    checkpoint: state.lapCheckpointIndex,
    boost: globalThis.__turnBoostCharge,
    boosting: globalThis.__turnBoostActive,
    touchGas: state.touchGas,
    heldKeys: globalThis.__turnKeyboardDrivingControls.getHeldCount(),
    paused: globalThis.__turnRacePause.paused,
    reason: globalThis.__turnRacePause.reason,
    dialog: document.querySelector('.turn-race-pause-dialog').open,
    button: !document.querySelector('.turn-race-pause-button').hidden,
    status: document.querySelector('.turn-race-pause-status').textContent
  };
});
const frozen = ({ lap, x, z, heading, speed, vx, vz, progress, checkpoint, boost }) => ({ lap, x, z, heading, speed, vx, vz, progress, checkpoint, boost });

try {
  // ---------- Landscape phone ----------
  const { context, page } = await openRace({ width: 852, height: 393 });
  let now = await race(page);
  assert.equal(now.mode, 'staged');
  assert.equal(now.button, false, 'At the start line there is no lap to pause: Ⅱ is hidden');
  assert.equal(await page.evaluate(() => globalThis.__turnRacePause.pause('player')), false, 'Staged, nothing pauses');

  await startLap(page);
  now = await race(page);
  assert.equal(now.button, true, 'During a lap Ⅱ shows');
  // #1317: sizing the canvas clears it. Viewport events without a size change (a browser
  // re-tinting its bars) leave the drawn picture alone; a real change is drawn at once,
  // before the frame is shown.
  await page.evaluate(() => {
    const { renderer } = globalThis.__turnRuntime;
    const log = { calls: [], setSize: renderer.setSize, render: renderer.render };
    let blank = false;
    renderer.setSize = (...args) => {
      log.calls.push('size');
      blank = true;
      Promise.resolve().then(() => { if (blank) log.calls.push('blank'); });
      return log.setSize.apply(renderer, args);
    };
    renderer.render = (...args) => {
      if (blank) log.calls.push('drawn');
      blank = false;
      return log.render.apply(renderer, args);
    };
    globalThis.__sizingLog = log;
  });
  const sizing = () => page.evaluate(() => [...globalThis.__sizingLog.calls]);
  for (let index = 0; index < 5; index += 1) {
    await page.evaluate(() => {
      globalThis.dispatchEvent(new globalThis.Event('resize'));
      globalThis.visualViewport?.dispatchEvent(new globalThis.Event('scroll'));
    });
    await page.waitForTimeout(50);
  }
  assert.deepEqual(await sizing(), [], 'Viewport events without a size change never clear the race picture');
  await page.setViewportSize({ width: 900, height: 393 });
  await page.waitForTimeout(300);
  const changed = await sizing();
  assert.ok(changed.includes('size') && changed.at(-1) === 'drawn' && !changed.includes('blank'),
    `A real size change is drawn before the frame is shown (${changed.join(', ')})`);
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const { renderer } = globalThis.__turnRuntime;
    renderer.setSize = globalThis.__sizingLog.setSize;
    renderer.render = globalThis.__sizingLog.render;
    delete globalThis.__sizingLog;
  });
  const geometry = await page.evaluate(() => {
    const rect = (node) => node.getBoundingClientRect().toJSON();
    return {
      restart: rect(document.querySelector('#resetButton')),
      pause: rect(document.querySelector('.turn-race-pause-button')),
      label: document.querySelector('.turn-race-pause-button').getAttribute('aria-label')
    };
  });
  assert.equal(geometry.label, 'Pause race');
  assert.ok(geometry.pause.width >= 44 && geometry.pause.height >= 44, `Ⅱ is a full touch target (${geometry.pause.width}×${geometry.pause.height})`);
  assert.ok(geometry.pause.left >= geometry.restart.right && geometry.pause.left - geometry.restart.right < 24
    && Math.abs(geometry.pause.top - geometry.restart.top) < 4, 'Ⅱ sits right beside RESTART LAP');

  // Pause while GAS (a key) and BOOST (the drive pad) are held down.
  const boostZone = await page.locator('.drive-boost-zone').boundingBox();
  await page.mouse.move(boostZone.x + boostZone.width / 2, boostZone.y + boostZone.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => globalThis.__turnBoostActive === true && globalThis.__turnBoostCharge < 0.95, null, { timeout: 10000 });
  await page.evaluate(() => document.querySelector('.turn-race-pause-button').click());
  const pausedAtMs = Date.now();
  await page.waitForTimeout(120);
  // The live region is cleared, then filled a moment later so it is read out again.
  await page.waitForFunction(() => document.querySelector('.turn-race-pause-status')?.textContent, null, { timeout: 2000 }).catch(() => {});
  const paused = await race(page);
  assert.equal(paused.paused, true);
  assert.equal(paused.reason, 'player');
  assert.equal(paused.dialog, true, 'PAUSED opens');
  assert.equal(paused.button, false, 'Ⅱ is not left behind the dialog');
  assert.equal(paused.heldKeys, 0, 'The held GAS key is let go');
  assert.equal(paused.touchGas, false, 'GAS is let go');
  assert.equal(paused.boosting, false, 'BOOST is let go');
  assert.equal(paused.status, 'Race paused.', 'The pause is announced');
  const modal = await page.evaluate(() => {
    const dialog = document.querySelector('.turn-race-pause-dialog');
    return {
      modal: dialog.matches(':modal'),
      focusInside: dialog.contains(document.activeElement),
      title: dialog.querySelector('h2').textContent,
      actions: [...dialog.querySelectorAll('[data-pause-action]')].map((button) => button.textContent),
      paused: document.body.classList.contains('turn-runtime-paused')
    };
  });
  assert.deepEqual(modal, {
    modal: true,
    focusInside: true,
    title: 'PAUSED',
    actions: ['RESUME', 'RESTART LAP', 'SETTINGS', 'LEAVE RACE'],
    paused: true
  });

  const clockAt = () => page.evaluate(async () => {
    const { raceNow } = await import('/turn/race/race-clock.js');
    return { race: raceNow(), wall: globalThis.performance.now() };
  });
  const clockBefore = await clockAt();
  await page.waitForTimeout(2000);
  const later = await race(page);
  assert.deepEqual(frozen(later), frozen(paused), 'Two seconds paused: car, lap time, progress and BOOST stand still');
  await page.mouse.up();
  const clockAfter = await clockAt();
  assert.equal(clockAfter.race, clockBefore.race,
    `The race clock stood still for ${Math.round(clockAfter.wall - clockBefore.wall)} ms of wall time`);

  // SETTINGS opens over PAUSED; the race stays paused.
  await page.locator('.turn-race-pause-dialog [data-pause-action="settings"]').click();
  await page.waitForSelector('.m8-settings-dialog[open]');
  await page.waitForTimeout(300);
  assert.equal((await race(page)).paused, true, 'Settings keeps the race paused');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.m8-settings-dialog:not([open])', { state: 'attached' });
  now = await race(page);
  assert.equal(now.paused, true, 'Closing Settings returns to PAUSED');
  assert.equal(now.dialog, true);
  assert.equal(now.lap, paused.lap);

  // Escape resumes from the paused moment: no catch-up step, no stuck GAS. The lap
  // advances by no more than the time since RESUME, never by the pause.
  const pausedForSeconds = (Date.now() - pausedAtMs) / 1000;
  const resumedAtMs = Date.now();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const resumed = await race(page);
  const sinceResumeSeconds = (Date.now() - resumedAtMs) / 1000;
  assert.equal(resumed.paused, false, 'Escape resumes');
  assert.equal(resumed.dialog, false);
  assert.equal(resumed.button, true);
  assert.equal(resumed.status, 'Race resumed.');
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('turn-race-pause-button')), true,
    'Focus returns to Ⅱ');
  assert.ok(resumed.lap > paused.lap && resumed.lap - paused.lap <= sinceResumeSeconds + 0.1,
    `The lap continues from ${paused.lap.toFixed(3)} s (now ${resumed.lap.toFixed(3)} s, ${sinceResumeSeconds.toFixed(2)} s after RESUME, ${pausedForSeconds.toFixed(1)} s paused)`);
  assert.ok(Math.hypot(resumed.x - paused.x, resumed.z - paused.z) <= paused.speed * (sinceResumeSeconds + 0.1),
    'No long physics step after the pause');
  assert.equal(resumed.boost, paused.boost, 'BOOST held through the pause does not drain on after RESUME');
  assert.equal(resumed.boosting, false);
  assert.equal(resumed.touchGas, false, 'A key held through the pause does not drive on');
  await page.keyboard.up('ArrowUp');

  // Back during a race pauses; back from PAUSED resumes.
  await page.evaluate(() => globalThis.history.back());
  await page.waitForFunction(() => globalThis.__turnRacePause.paused === true);
  assert.equal((await race(page)).dialog, true, 'Back opens PAUSED');
  await page.waitForTimeout(300);
  await page.evaluate(() => globalThis.history.back());
  await page.waitForFunction(() => globalThis.__turnRacePause.paused === false);
  assert.equal((await race(page)).mode, 'racing', 'Back from PAUSED resumes the race');

  // TURN leaving the screen pauses; coming back stays paused until RESUME.
  const setHidden = (hidden) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
    document.dispatchEvent(new globalThis.Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  now = await race(page);
  assert.equal(now.paused, true, 'Leaving the screen pauses the lap');
  assert.equal(now.reason, 'background');
  const background = frozen(now);
  await page.waitForTimeout(1000);
  await setHidden(false);
  await page.waitForTimeout(300);
  now = await race(page);
  assert.equal(now.paused, true, 'Coming back, the race is still paused');
  assert.equal(now.dialog, true, 'and PAUSED is showing');
  assert.equal(now.lap, background.lap);
  await page.locator('.turn-race-pause-resume').click();
  assert.equal((await race(page)).paused, false, 'RESUME continues');

  // Another window taking focus pauses the lap too (its controls were let go anyway).
  // The car has coasted since GAS was let go; start a fresh lap if that one ended.
  if ((await race(page)).mode !== 'racing') {
    await startLap(page);
    await page.keyboard.up('ArrowUp');
  }
  await page.evaluate(() => globalThis.dispatchEvent(new globalThis.Event('blur')));
  now = await race(page);
  assert.deepEqual([now.paused, now.reason, now.dialog], [true, 'background', true],
    `Losing focus mid-lap pauses (mode ${now.mode})`);
  // RESUME then Ⅱ at once: the first close, which arrives a task later, keeps the new pause.
  await page.evaluate(() => {
    document.querySelector('.turn-race-pause-resume').click();
    document.querySelector('.turn-race-pause-button').click();
  });
  await page.waitForTimeout(200);
  now = await race(page);
  assert.deepEqual([now.paused, now.dialog], [true, true], 'A pause right after RESUME stays paused');
  await page.locator('.turn-race-pause-resume').click();

  // RESTART LAP from PAUSED takes the usual restart path.
  await page.locator('.turn-race-pause-button').click();
  await page.locator('.turn-race-pause-dialog [data-pause-action="restart"]').click();
  await page.waitForTimeout(200);
  now = await race(page);
  assert.deepEqual([now.mode, now.paused, now.dialog, now.lap, now.button], ['staged', false, false, 0, false],
    'RESTART LAP ends the pause and stages the lap again');

  // LEAVE RACE from PAUSED takes the usual way out, back to ROADBOOK.
  await startLap(page);
  assert.equal(await page.evaluate(() => globalThis.__turnAchievements.sampling()), true, 'A running lap is sampled');
  await page.keyboard.up('ArrowUp');
  await page.locator('.turn-race-pause-button').click();
  await page.locator('.turn-race-pause-dialog [data-pause-action="leave"]').click();
  await page.waitForFunction(() => document.body.classList.contains('turn-home-open'));
  now = await race(page);
  assert.equal(now.paused, false, 'LEAVE RACE ends the pause');
  assert.equal(now.status, '', 'ROADBOOK does not keep a stale race announcement');
  assert.equal(await page.evaluate(() => document.body.classList.contains('turn-runtime-paused')), false);
  // #1045: the race world stops drawing behind ROADBOOK; its loop is guarded.
  const frames = () => page.evaluate(() => globalThis.__turnRuntime.renderer.info.render.frame);
  const beforeHome = await frames();
  await page.waitForTimeout(1000);
  const covered = await page.evaluate(() => globalThis.__turnCoveredRendering.snapshot());
  assert.ok(covered.guardedLoops >= 1, 'The race renderer loop is guarded');
  assert.ok(covered.skippedCoveredMainFrames > 0, 'Frames behind ROADBOOK are skipped');
  assert.ok(await frames() - beforeHome <= 1, 'The race world does not draw behind ROADBOOK');
  // #1045: a lap left mid-way stays marked active, but nothing samples or draws for it.
  const behindHome = await page.evaluate(() => {
    const runtime = globalThis.__turnRuntime;
    return {
      lapActive: runtime.state.lapActive,
      sampling: globalThis.__turnAchievements.sampling(),
      markers: [runtime.__playerMarkerR429Installed, runtime.__leaderMarkerR500Installed, runtime.__minorUxSpectateMarkerR229]
        .map((marker) => marker?.idle)
    };
  });
  assert.equal(behindHome.lapActive, true, 'The lap left mid-way is still marked active');
  assert.equal(behindHome.sampling, false, 'Achievement sampling stops behind ROADBOOK');
  assert.deepEqual(behindHome.markers, [true, true, true], 'The race markers stop drawing behind ROADBOOK');

  // No lap was completed: no THIS VISIT, in PAUSED or after.
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.querySelector('.turn-visit-summary-dialog').open), false,
    'A visit without a completed lap shows no summary');

  // Repeat on the same page. Each visit gets one synthetic lap result so we
  // exercise both actual entry buttons, summary handoff and focus restoration.
  const savedSetup = await page.evaluate(() => JSON.parse(localStorage.getItem('turn-last-race-v1')));
  assert.ok(savedSetup);
  const repeats = process.argv.includes('--endurance') ? 50 : 4;
  for (let i = 0; i < repeats; i += 1) {
    const fromSummary = i % 2 === 1;
    await page.locator(fromSummary ? '.turn-visit-summary-again' : '.roadbook-quick-start').click();
    await page.waitForFunction(() => globalThis.__turnRuntime.state.running
      && !document.querySelector('.roadbook-quick-start').disabled
      && !document.querySelector('.turn-visit-summary-again').hasAttribute('aria-busy'));
    const fresh = await page.evaluate(() => {
      const { state } = globalThis.__turnRuntime;
      const visit = globalThis.__turnVisitSummary.current();
      return {
        setup: visit.setup, laps: visit.laps, track: state.trackId, car: state.vehicleId,
        paused: globalThis.__turnRacePause.paused, dialogs: document.querySelectorAll('dialog[open]').length
      };
    });
    assert.deepEqual(fresh, {
      setup: savedSetup, laps: 0, track: savedSetup.trackId, car: savedSetup.selection.carId, paused: false, dialogs: 0
    }, `Repeat ${i + 1} starts a fresh visit with the original setup`);
    await page.evaluate(async () => {
      globalThis.dispatchEvent(new CustomEvent('turn:lap-result', { detail: { time: 70, valid: true, saved: true } }));
      await globalThis.__turnRuntime.openHome();
    });
    await page.waitForSelector('.turn-visit-summary-dialog[open]');
    assert.equal(await page.locator('.turn-visit-summary-context dd').textContent(), '1');
    assert.equal(await page.evaluate(() => globalThis.__turnAchievements.sampling()), false);
    if (fromSummary) {
      await page.locator('.turn-visit-summary-close').click();
      await page.waitForFunction(() => document.activeElement?.id === 'm8HomeTitle');
    }
  }
  await context.close();

  // ---------- Lesson + ordinary pause layering (#1190) ----------
  {
    const opened = await openRace({ width: 844, height: 390 });
    const lessonPage = opened.page;
    await startLap(lessonPage);
    await lessonPage.keyboard.up('ArrowUp');
    await lessonPage.evaluate(async () => {
      const imports = JSON.parse(document.querySelector('[type="importmap"]').textContent).imports;
      const { createTutorialPrompt } = await import(imports['/turn/tutorial/tutorial-prompt.js']);
      const prompt = createTutorialPrompt();
      prompt.present({ kind: 'lesson', id: 'rotation-check', title: 'DRIVE', prompt: 'Hold GAS to drive.', targets: ['.drive-gas-zone'] });
    });
    await lessonPage.locator('.turn-tutorial-card[data-ready="true"]').waitFor();
    const held = await race(lessonPage);
    assert.equal(held.reason, 'lesson');
    assert.equal(held.dialog, false, 'A lesson hold does not open PAUSED');
    for (const reason of ['player', 'background', 'rotation']) {
      await lessonPage.evaluate((value) => globalThis.__turnRacePause.pause(value), reason);
      await lessonPage.locator('[data-pause-action="resume"]').click();
      await lessonPage.waitForFunction(() => globalThis.__turnRacePause.reason === 'lesson');
      await lessonPage.waitForTimeout(150);
      const returned = await race(lessonPage);
      assert.deepEqual(frozen(returned), frozen(held), 'RESUME cannot advance the race beneath its lesson');
      assert.doesNotMatch(returned.status, /Resuming in|Race resumed/, 'Returning to a lesson does not announce driving or a countdown');
      assert.equal(await lessonPage.locator('.turn-race-countdown').isVisible(), false);
    }
    // Turning back restores the nonmodal teaching state beneath PAUSED.
    await lessonPage.setViewportSize({ width: 390, height: 844 });
    await lessonPage.waitForFunction(() => globalThis.__turnRacePause.reason === 'rotation');
    assert.equal(await lessonPage.locator('.turn-race-pause-resume').textContent(), 'CONTINUE IN PORTRAIT');
    await lessonPage.setViewportSize({ width: 844, height: 390 });
    await lessonPage.waitForFunction(() => globalThis.__turnRacePause.reason === 'lesson');
    await lessonPage.waitForTimeout(150);
    const returned = await race(lessonPage);
    assert.deepEqual(frozen(returned), frozen(held));
    assert.doesNotMatch(returned.status, /Resuming in|Race resumed/);
    assert.equal(await lessonPage.locator('.turn-race-countdown').isVisible(), false);
    assert.equal(await lessonPage.locator('.turn-tutorial-card[data-ready="true"]').count(), 1);
    await lessonPage.evaluate(() => document.activeElement?.blur());
    await lessonPage.keyboard.press('KeyE');
    assert.equal((await race(lessonPage)).paused, true, 'An unrelated control leaves the teaching hold intact');
    await lessonPage.keyboard.down('ArrowUp');
    assert.equal((await race(lessonPage)).paused, false, 'GAS releases the lesson hold');
    assert.equal((await race(lessonPage)).touchGas, true, 'The releasing key already drives');
    await lessonPage.keyboard.up('ArrowUp');
    await opened.context.close();
  }

  // ---------- THIS VISIT (#1061) ----------
  {
    const opened = await openRace({ width: 844, height: 390 });
    const { page: visitPage } = opened;
    await startLap(visitPage);
    await visitPage.keyboard.up('ArrowUp');
    // Two finished laps (the second beats the track record) and an achievement, as the
    // lap system and ACHIEVEMENTS publish them.
    const award = await visitPage.evaluate(async () => {
      const { ACHIEVEMENTS } = await import('/turn/achievements/catalog.js');
      const achievement = ACHIEVEMENTS.find((entry) => !entry.hidden && entry.trophies > 0);
      const lap = (time, drift) => globalThis.dispatchEvent(new globalThis.CustomEvent('turn:lap-result', {
        detail: { time, valid: true, saved: true, drift: { available: true, score: drift, newBest: drift > 500 }, flow: { available: false } }
      }));
      // The visit's baseline record, as if this track had a 70 s best before it.
      globalThis.__turnVisitSummary.current().previousBest = 70;
      lap(72.5, 400);
      lap(68.25, 900);
      globalThis.dispatchEvent(new globalThis.CustomEvent('turn:achievements-updated', { detail: { unlocked: [achievement.id] } }));
      return { title: achievement.title, trophies: achievement.trophies };
    });
    await visitPage.locator('.turn-race-pause-button').click();
    const line = await visitPage.evaluate(() => {
      const visit = document.querySelector('.turn-race-pause-visit');
      return { hidden: visit.hidden, text: visit.textContent.replace(/\s+/g, ' ').trim() };
    });
    assert.deepEqual(line, { hidden: false, text: 'THIS VISIT 2 LAPS · BEST 1:08.250 · NEW BEST −1.750 s · 1 EARNED' },
      'PAUSED shows the visit in one line');
    // RESTART LAP keeps the visit going.
    await visitPage.locator('.turn-race-pause-dialog [data-pause-action="restart"]').click();
    await startLap(visitPage);
    await visitPage.keyboard.up('ArrowUp');
    await visitPage.locator('.turn-race-pause-button').click();
    assert.match(await visitPage.locator('.turn-race-pause-visit').textContent(), /2\sLAPS/, 'RESTART LAP keeps the visit');
    // An award that lands while ROADBOOK paints, before the sheet has opened (#1045 A6).
    const handoff = await visitPage.evaluate(async () => {
      const { ACHIEVEMENTS } = await import('/turn/achievements/catalog.js');
      const achievement = ACHIEVEMENTS.filter((entry) => !entry.hidden)[3];
      const { getTrophyRoadReward } = await import('/turn/progression/trophy-road.js');
      globalThis.addEventListener('turn:home-shown', () => {
        globalThis.dispatchEvent(new globalThis.CustomEvent('turn:achievements-updated', { detail: { unlocked: [achievement.id] } }));
        // A Trophy Road reward's reprise at ROADBOOK, as the Home replay queues it.
        globalThis.__turnAchievements.showRewardToastBatch([getTrophyRoadReward('drift-attack')]);
      }, { once: true });
      return { title: achievement.title, trophies: achievement.trophies };
    });
    await visitPage.locator('.turn-race-pause-dialog [data-pause-action="leave"]').click();
    await visitPage.waitForSelector('.turn-visit-summary-dialog[open]');
    await visitPage.waitForTimeout(200);
    const sheet = await visitPage.evaluate(() => {
      const dialog = document.querySelector('.turn-visit-summary-dialog');
      const rows = Object.fromEntries([...dialog.querySelectorAll('.turn-visit-summary-row')]
        .map((row) => [row.querySelector('dt').textContent, row.querySelector('dd').textContent.replace(/\s+/g, ' ').trim()]));
      return {
        modal: dialog.matches(':modal'),
        focus: document.activeElement?.id,
        home: document.body.classList.contains('turn-home-open'),
        spoken: dialog.querySelector('#turnVisitSummarySpoken').textContent,
        rewardBanner: !document.querySelector('.turn-trophy-reward-toast').hidden,
        rows
      };
    });
    assert.equal(sheet.modal, true, 'The summary opens over ROADBOOK');
    assert.equal(sheet.home, true);
    assert.equal(sheet.focus, 'turnVisitSummaryTitle', 'Focus starts on its heading');
    assert.equal(sheet.rewardBanner, false, 'A reward banner waits while the summary is up');
    assert.equal(sheet.spoken, `This visit: 2 laps, new best lap, 1.750 seconds faster, 2 achievements, ${award.trophies + handoff.trophies} trophies.`);
    assert.equal(sheet.rows.LAPS, '2');
    assert.equal(sheet.rows['BEST LAP'], '1:08.250 NEW BEST −1.750 s');
    assert.equal(sheet.rows['BEST DRIFT'], '900 NEW BEST');
    assert.equal(sheet.rows['BEST FLOW'], undefined, 'No FLOW score, no FLOW row');
    assert.equal(sheet.rows.EARNED, `${award.title}${handoff.title}`, 'An award during the handoff to ROADBOOK still counts');
    assert.equal(sheet.rows.TROPHIES, `+${award.trophies + handoff.trophies}`);
    assert.ok(sheet.rows['NEXT UP'], 'NEXT UP names a goal on this track');
    // An award settled a moment after the last lap still joins the open summary.
    const late = await visitPage.evaluate(async () => {
      const { ACHIEVEMENTS } = await import('/turn/achievements/catalog.js');
      const shownIds = [...document.querySelectorAll('.turn-visit-summary-row li')].map((item) => item.textContent);
      const achievement = ACHIEVEMENTS.find((entry) => !entry.hidden && !shownIds.includes(entry.title));
      globalThis.dispatchEvent(new globalThis.CustomEvent('turn:achievements-updated', { detail: { unlocked: [achievement.id] } }));
      return { title: achievement.title, earned: [...document.querySelectorAll('.turn-visit-summary-row li')].map((item) => item.textContent) };
    });
    assert.ok(late.earned.includes(late.title), 'A late award shows in the open summary');
    await visitPage.locator('.turn-visit-summary-close').click();
    await visitPage.waitForSelector('.turn-visit-summary-dialog:not([open])', { state: 'attached' });
    assert.equal(await visitPage.evaluate(() => document.activeElement?.id), 'm8HomeTitle', 'CLOSE returns focus to ROADBOOK');
    // Then the reward banner, whole: its HOW TO PLAY line, and a tap to the Trophy Road.
    await visitPage.waitForSelector('.turn-trophy-reward-toast.is-visible', { timeout: 5000 });
    const banner = await visitPage.evaluate(() => {
      const toast = document.querySelector('.turn-trophy-reward-toast');
      return {
        title: toast.querySelector('[data-achievement-toast-title]').textContent,
        howToPlay: !toast.querySelector('[data-trophy-reward-guide]').hidden,
        focus: document.activeElement?.id
      };
    });
    assert.deepEqual(banner, { title: 'DRIFT ATTACK', howToPlay: true, focus: 'm8HomeTitle' },
      'After CLOSE the reward banner shows, with HOW TO PLAY, without taking focus');
    await visitPage.locator('.turn-trophy-reward-toast').click();
    await visitPage.waitForFunction(() => globalThis.__turnAchievements.dialog.open);
    // On that reward, with its details showing (#1173).
    await visitPage.waitForFunction(() => !document.querySelector('[data-trophy-road-detail-layer]')?.hidden);
    assert.equal(await visitPage.evaluate(() => document.querySelector('#turnTrophyRoadDetailTitle')?.textContent), 'DRIFT ATTACK',
      'The reward banner opens ACHIEVEMENTS on the reward it showed, with its details open');
    assert.equal(await visitPage.evaluate(() => document.activeElement?.matches('[data-trophy-road-detail-close]')), true,
      'Focus goes into the details, so a screen reader reads them');
    await opened.context.close();
  }

  // ---------- Portrait phone, left-handed ----------
  for (const [label, handedness] of [['portrait', 'right'], ['portrait, left-handed', 'left']]) {
    const opened = await openRace({ width: 393, height: 852, handedness });
    await startLap(opened.page);
    await opened.page.keyboard.up('ArrowUp');
    const layout = await opened.page.evaluate(() => {
      const pause = document.querySelector('.turn-race-pause-button').getBoundingClientRect();
      const overlaps = [...document.querySelectorAll('#controls button, .drive-pad, .manual-steer')]
        .filter((node) => !node.classList.contains('turn-race-pause-button') && node.getClientRects().length
          && !node.closest('.turn-race-pause-button'))
        .map((node) => ({ node: node.className || node.id, rect: node.getBoundingClientRect() }))
        .filter(({ rect }) => rect.left < pause.right - 1 && rect.right > pause.left + 1
          && rect.top < pause.bottom - 1 && rect.bottom > pause.top + 1)
        .map(({ node }) => node);
      return {
        inside: pause.left >= 0 && pause.right <= globalThis.innerWidth && pause.top >= 0 && pause.bottom <= globalThis.innerHeight,
        overlaps
      };
    });
    assert.equal(layout.inside, true, `${label}: Ⅱ is on screen`);
    assert.deepEqual(layout.overlaps, [], `${label}: Ⅱ overlaps no other control`);
    await opened.page.locator('.turn-race-pause-button').click();
    const fits = await opened.page.evaluate(() => {
      const rect = document.querySelector('.turn-race-pause-dialog .turn-dialog__surface').getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= globalThis.innerHeight && rect.left >= 0 && rect.right <= globalThis.innerWidth;
    });
    assert.equal(fits, true, `${label}: PAUSED fits the screen`);
    if (handedness === 'right') {
      // Turned on its side while paused: the paused frame is drawn again at the new size.
      // A viewport change just before the pause may still be redrawn (3 s); let it pass.
      await opened.page.waitForTimeout(3200);
      const renders = await opened.page.evaluate(() => {
        const { renderer } = globalThis.__turnRuntime;
        const render = renderer.render.bind(renderer);
        globalThis.__pausedRenders = 0;
        renderer.render = (...args) => {
          globalThis.__pausedRenders += 1;
          return render(...args);
        };
        return globalThis.__pausedRenders;
      });
      await opened.page.waitForTimeout(500);
      assert.equal(await opened.page.evaluate(() => globalThis.__pausedRenders), renders, `${label}: paused, nothing is drawn`);
      await opened.page.setViewportSize({ width: 852, height: 393 });
      await opened.page.waitForTimeout(1500);
      assert.ok(await opened.page.evaluate(() => globalThis.__pausedRenders) > 0, `${label}: turned while paused, the frame is drawn again`);
      assert.equal(await opened.page.evaluate(() => globalThis.__turnRacePause.paused), true, `${label}: and the race stays paused`);
    }
    await opened.page.locator('.turn-race-pause-resume').click();
    await opened.context.close();
  }

  // A screen rotation mid-lap (#1080) pauses as SCREEN ROTATED. Turning back resumes
  // after a fast 3-2-1; RACE IN PORTRAIT races on in the new orientation, which is then
  // the race's own.
  {
    const opened = await openRace({ width: 852, height: 393 });
    const { page } = opened;
    // Where lock() exists (Android), a running lap holds the screen in its orientation.
    await page.evaluate(() => {
      globalThis.__locks = [];
      globalThis.screen.orientation.lock = (type) => { globalThis.__locks.push(`lock ${type}`); return Promise.resolve(); };
      globalThis.screen.orientation.unlock = () => { globalThis.__locks.push('unlock'); };
    });
    await startLap(page);
    await page.keyboard.up('ArrowUp');
    assert.deepEqual(await page.evaluate(() => globalThis.__locks), ['lock landscape-primary'], 'a running lap locks the screen in its orientation');
    await page.evaluate(() => globalThis.__turnRacePause.pause('player'));
    assert.deepEqual(await page.evaluate(() => globalThis.__locks), ['lock landscape-primary', 'unlock'], 'a pause unlocks it, so the player can turn the phone');
    await page.locator('.turn-race-pause-resume').click();
    assert.equal(await page.evaluate(() => globalThis.__locks.at(-1)), 'lock landscape-primary', 'resuming locks again');
    const paused = () => page.evaluate(() => ({
      paused: globalThis.__turnRacePause.paused,
      reason: globalThis.__turnRacePause.reason,
      open: document.querySelector('.turn-race-pause-dialog').open,
      title: document.querySelector('#turnRacePauseTitle').textContent,
      action: document.querySelector('.turn-race-pause-resume').textContent,
      note: !document.querySelector('.turn-race-pause-note').hidden
    }));

    await page.setViewportSize({ width: 393, height: 852 });
    await page.waitForFunction(() => globalThis.__turnRacePause.paused);
    assert.deepEqual(await paused(), { paused: true, reason: 'rotation', open: true, title: 'SCREEN ROTATED', action: 'RACE IN PORTRAIT', note: true },
      'a rotation mid-lap pauses as SCREEN ROTATED');
    const frozenAt = (await race(page)).lap;
    await page.waitForTimeout(400);
    assert.equal((await race(page)).lap, frozenAt, 'the lap time holds while rotated');

    await page.setViewportSize({ width: 852, height: 393 });
    await page.waitForFunction(() => !document.querySelector('.turn-race-countdown').hidden);
    assert.equal(await page.evaluate(() => globalThis.__turnRacePause.paused), true, 'turned back, the race counts in before it runs');
    await page.waitForFunction(() => !globalThis.__turnRacePause.paused, null, { timeout: 3000 });
    assert.equal((await race(page)).mode, 'racing', 'turned back, the race runs on after 3-2-1');
    assert.equal(await page.evaluate(() => document.querySelector('.turn-race-pause-dialog').open), false, 'and the dialog has closed');

    // Turned back with SETTINGS open over the dialog: the pause holds, and reads as an
    // ordinary pause once Settings closes.
    await page.setViewportSize({ width: 393, height: 852 });
    await page.waitForFunction(() => globalThis.__turnRacePause.reason === 'rotation');
    await page.locator('[data-pause-action="settings"]').click();
    await page.waitForFunction(() => document.querySelector('.m8-settings-dialog')?.open);
    await page.setViewportSize({ width: 852, height: 393 });
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(() => globalThis.__turnRacePause.paused), true, 'turned back under SETTINGS, the race stays paused');
    await page.evaluate(() => document.querySelector('.m8-settings-dialog').close());
    assert.deepEqual(await paused(), { paused: true, reason: 'rotation', open: true, title: 'PAUSED', action: 'RESUME', note: false },
      'turned back, the rotation pause reads as PAUSED / RESUME');
    await page.locator('.turn-race-pause-resume').click();
    await page.waitForFunction(() => !globalThis.__turnRacePause.paused, null, { timeout: 3000 });

    // Leaving TURN mid-count holds the race: the count stops and PAUSED returns.
    await page.setViewportSize({ width: 393, height: 852 });
    await page.waitForFunction(() => globalThis.__turnRacePause.reason === 'rotation');
    await page.setViewportSize({ width: 852, height: 393 });
    await page.waitForFunction(() => !document.querySelector('.turn-race-countdown').hidden);
    await page.evaluate(() => globalThis.dispatchEvent(new globalThis.Event("blur")));
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(() => globalThis.__turnRacePause.paused), true, 'blurred mid-count, the race stays paused');
    assert.equal((await paused()).open, true, 'and PAUSED is back');
    await page.locator('.turn-race-pause-resume').click();
    await page.waitForFunction(() => !globalThis.__turnRacePause.paused, null, { timeout: 3000 });

    await page.setViewportSize({ width: 393, height: 852 });
    await page.waitForFunction(() => globalThis.__turnRacePause.reason === 'rotation');
    await page.locator('.turn-race-pause-resume').click();
    await page.waitForFunction(() => !globalThis.__turnRacePause.paused, null, { timeout: 3000 });
    assert.equal((await race(page)).mode, 'racing', 'RACE IN PORTRAIT races on in portrait');
    await page.setViewportSize({ width: 852, height: 393 });
    await page.waitForFunction(() => globalThis.__turnRacePause.reason === 'rotation');
    assert.equal((await paused()).action, 'RACE IN LANDSCAPE', 'portrait is now the race\'s own: turning to landscape pauses');
    await page.locator('.turn-race-pause-leave').click();
    await opened.context.close();
  }

  // ---------- SPECTATE shows how a lap was driven (#1217) ----------
  // A lap records its controls on its own clock: what was held as it began, then each
  // change, from keys and the drive pad alike, and keeps the setup it began with.
  // SPECTATE plays them back beside the followed rival on HOW TO PLAY's pad and steering,
  // laid out as the lap was set up, and shows nothing for a lap recorded before them.
  {
    const opened = await openRace({ width: 844, height: 390, handedness: 'left' });
    const { page } = opened;
    const recording = () => page.evaluate(() => globalThis.__turnRuntime.state.inputRecording.slice());
    await startLap(page);
    assert.deepEqual((await recording()).slice(0, 2), [0, 1], 'The lap begins with GAS held, from the keyboard');
    assert.deepEqual(await page.evaluate(() => globalThis.__turnRuntime.state.lapSetup),
      { version: 1, controls: { steering: 'screen', hand: 'left' }, build: {} },
      'and keeps its setup: steered on screen, the pad on the left, a car that cannot SHIFT yet');
    const drift = await page.locator('.drive-drift-zone').boundingBox();
    await page.mouse.move(drift.x + drift.width / 2, drift.y + drift.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => (globalThis.__turnRuntime.state.inputRecording.at(-1) & 2) === 2);
    await page.mouse.up();
    await page.waitForFunction(() => (globalThis.__turnRuntime.state.inputRecording.at(-1) & 2) === 0);
    await page.keyboard.up('ArrowUp');
    const changes = await recording();
    for (let index = 2; index < changes.length; index += 2) {
      assert.ok(Number.isInteger(changes[index]) && changes[index] >= changes[index - 2], 'Whole milliseconds that only grow');
      assert.notEqual(changes[index + 1], changes[index - 1], 'A pair only for a change');
    }

    await page.locator('#resetButton').click();
    await page.waitForFunction(() => !globalThis.__turnRuntime.state.lapActive);
    // Three rivals on the line: two recorded with their controls and setups, one from before.
    await page.evaluate(() => {
      const { state, samples } = globalThis.__turnRuntime;
      const frames = () => Array.from({ length: 400 }, (_, index) => {
        const sample = samples[(index * 3) % samples.length];
        return { t: index * 0.045, x: sample.point.x, z: sample.point.z, h: Math.atan2(sample.tangent.x, sample.tangent.z),
          s: index < 111 ? 0.5 : -0.5, d: 0, p: ((index * 3) % samples.length) / samples.length };
      });
      const shift = { reducedStats: ['speed', 'acceleration', 'boostPower'], amount: 1 };
      state.competitorLaps = [
        // On screen, right-handed, set up to SHIFT: GAS · DRIFT into LOCK · BRAKE into
        // REVERSE · out into SHIFT, turning it on · GAS with SHIFT on.
        { time: 17, hitAt: Date.now(), carId: 'sedan', frames: frames(),
          inputs: { version: 1, changes: [0, 1, 2000, 2 | 32, 4000, 8 | 16, 6000, 1 | 64 | 128, 9000, 1 | 64] },
          setup: { version: 1, controls: { steering: 'screen', hand: 'right' }, build: { shift, perks: { original: 'torque', installed: 'driftage' } } } },
        // Tilted, left-handed, on a car that could not SHIFT: GAS, then BOOST.
        { time: 18, hitAt: Date.now() - 1000, carId: 'sedan', frames: frames(),
          inputs: { version: 1, changes: [0, 1, 3000, 4] },
          setup: { version: 1, controls: { steering: 'tilt', hand: 'left' }, build: {} } },
        { time: 19, hitAt: Date.now() - 2000, carId: 'sedan', frames: frames() }
      ];
      const clock = globalThis.performance;
      const realNow = clock.now.bind(clock);
      globalThis.__spectateClock = { realNow, frozen: null };
      clock.now = () => globalThis.__spectateClock.frozen ?? realNow();
    });
    assert.equal(await page.evaluate(() => globalThis.__turnStartSpectateV3()), true);
    // Hold SPECTATE's clock at a moment of the lap and read what the controls show.
    const at = async (seconds) => {
      await page.evaluate((time) => {
        const now = globalThis.__spectateClock.realNow();
        globalThis.__turnSpectateV3.startedAt = now - time * 1000;
        globalThis.__spectateClock.frozen = now;
      }, seconds);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      return page.evaluate(() => {
        const root = document.querySelector('.spectate-controls');
        const stack = root.querySelector('.turn-demo-stack');
        const box = (element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        };
        const shown = (selector) => globalThis.getComputedStyle(root.querySelector(selector)).display !== 'none';
        return {
          hidden: root.hidden,
          ariaHidden: root.getAttribute('aria-hidden'),
          hand: root.dataset.hand,
          steer: root.dataset.steer,
          thumb: stack.dataset.thumb,
          states: [...stack.classList].filter((name) => name.startsWith('is-')).sort(),
          steering: Number(root.style.getPropertyValue('--turn-demo-steer')),
          touch: shown('.spectate-controls-touch'),
          tilt: shown('.spectate-controls-tilt'),
          realControls: root.querySelectorAll('.drive-stack, .drive-pad, .manual-steer').length,
          cluster: box(root),
          bar: box(document.querySelector('.spectate-bar')),
          liveSteering: globalThis.getComputedStyle(document.querySelector('#manualSteer')).display,
          scoreCards: globalThis.getComputedStyle(document.querySelector('#scoreFeedback')).display,
          perks: document.querySelector('.spectate-perks').hidden ? null : document.querySelector('.spectate-perks').textContent
        };
      });
    };
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    let shown = await at(1);
    assert.equal(shown.hidden, false);
    assert.equal(shown.ariaHidden, 'true', 'A picture, like HOW TO PLAY\'s demos');
    assert.equal(shown.realControls, 0, 'Nothing that looks for the real controls finds it');
    assert.deepEqual([shown.thumb, shown.states, shown.steer, shown.hand], ['gas', ['is-gas-ready', 'is-shift-available'], 'touch', 'right'],
      'GAS, on a car set up to SHIFT');
    assert.equal(shown.steering, 0.5, 'The steering box shows the lap\'s steering');
    assert.deepEqual([shown.touch, shown.tilt], [true, false]);
    assert.ok(apart(shown.cluster, shown.bar), 'Beside the bar, not over it');
    assert.ok(shown.cluster.left > 844 / 2, 'On the side a right-handed lap held them');
    assert.deepEqual([shown.liveSteering, shown.scoreCards], ['none', 'none'], 'Live steering and the score cards give way');
    assert.equal(shown.perks, 'PERKS · Torque + Driftage', 'The bar names the perks the lap ran (#1219)');
    shown = await at(3);
    assert.deepEqual([shown.thumb, shown.states], ['lock', ['is-drift-locking', 'is-drift-ready', 'is-shift-available']], 'DRIFT, out into LOCK');
    shown = await at(5);
    assert.deepEqual([shown.thumb, shown.states], ['reverse', ['is-brake-ready', 'is-reversing', 'is-shift-available']], 'BRAKE, out into REVERSE');
    shown = await at(7.5);
    assert.deepEqual([shown.thumb, shown.states], ['shift', ['is-gas-ready', 'is-shift-active', 'is-shift-available', 'is-shift-pressing']],
      'Out into SHIFT, turning it on');
    assert.equal(shown.steering, -0.5);
    shown = await at(10);
    assert.deepEqual([shown.thumb, shown.states], ['gas', ['is-gas-ready', 'is-shift-active', 'is-shift-available']], 'GAS with SHIFT on');
    assert.equal(await page.evaluate(() => globalThis.__turnNextSpectateV3()), true);
    shown = await at(1);
    assert.deepEqual([shown.steer, shown.hand, shown.thumb, shown.states], ['tilt', 'left', 'gas', ['is-gas-ready']],
      'A tilted, left-handed lap on a car that could not SHIFT');
    assert.equal(shown.perks, null, 'A lap that ran no perks names none');
    assert.deepEqual([shown.touch, shown.tilt, shown.steering], [false, true, 0.5], 'shows the phone, tilted as the lap was steered');
    assert.ok(shown.cluster.right < 844 / 2 && apart(shown.cluster, shown.bar), 'on the left, the bar clear of it');
    shown = await at(4);
    assert.deepEqual([shown.thumb, shown.states], ['boost', ['is-boost-ready']]);
    assert.equal(await page.evaluate(() => globalThis.__turnNextSpectateV3()), true);
    assert.equal((await at(3)).hidden, true, 'A lap from before input tracks shows no controls');
    await page.locator('.spectate-close').click();
    assert.equal(await page.evaluate(() => document.querySelector('.spectate-controls').hidden), true, 'STOP takes them away');
    assert.equal(await page.evaluate(() => document.body.classList.contains('turn-spectating')), false,
      'and the race HUD comes back');
    await opened.context.close();
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('Race pause: Ⅱ beside RESTART LAP during a lap; frozen car, lap time, BOOST and race clock; released controls; Settings, Escape, back, background, RESTART LAP and LEAVE RACE; landscape, portrait (turned while paused) and left-handed; a running lap locks the screen where the platform can; a rotation mid-lap pauses as SCREEN ROTATED and resumes after 3-2-1; THIS VISIT in PAUSED and over ROADBOOK after LEAVE RACE, with reward banners after it closes; a lap records its controls and setup, and SPECTATE plays them back as it was set up, passed.');
} finally {
  await browser.close();
  server.close();
}
