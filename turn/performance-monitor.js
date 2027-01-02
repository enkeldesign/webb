const SAMPLE_LIMIT = 240;
const DISPLAY_INTERVAL_MS = 500;
const PERFORMANCE_PHASES = Object.freeze(['physics', 'scoring', 'hud', 'render']);
const RENDER_TIMING_FLAG = Symbol.for('turn.performance-render-timing');

let activeMonitor = null;

export function performanceModeRequested(search = globalThis.location?.search || '') {
  try {
    return new URLSearchParams(search).get('perf') === '1';
  } catch (_) {
    return false;
  }
}

export function summarizeFrameSamples(samples) {
  const finite = Array.from(samples || []).filter((value) => Number.isFinite(value) && value > 0);
  if (!finite.length) {
    return Object.freeze({ fps: 0, averageMs: 0, p50Ms: 0, p95Ms: 0, slowPercent: 0 });
  }

  const ordered = [...finite].sort((a, b) => a - b);
  const total = finite.reduce((sum, value) => sum + value, 0);
  const averageMs = total / finite.length;
  const slowFrames = finite.filter((value) => value > 1000 / 30).length;

  return Object.freeze({
    fps: 1000 / averageMs,
    averageMs,
    p50Ms: percentile(ordered, 0.5),
    p95Ms: percentile(ordered, 0.95),
    slowPercent: slowFrames / finite.length * 100
  });
}

export function summarizePerformancePhases(totals = {}, frameCount = 0) {
  const frames = Math.max(1, Number(frameCount) || 0);
  const summary = {};
  for (const phase of PERFORMANCE_PHASES) {
    summary[`${phase}Ms`] = Math.max(0, Number(totals?.[phase]) || 0) / frames;
  }
  return Object.freeze(summary);
}

export function installPerformanceMonitor({ getMode, getTrackId, getTrackStats } = {}) {
  if (!performanceModeRequested() || typeof document === 'undefined') return null;
  if (activeMonitor) return activeMonitor;

  const panel = document.createElement('pre');
  panel.className = 'turn-performance-monitor';
  panel.setAttribute('aria-hidden', 'true');
  panel.style.cssText = [
    'position:fixed',
    'z-index:9999',
    'top:max(6px,env(safe-area-inset-top))',
    'left:max(6px,env(safe-area-inset-left))',
    'margin:0',
    'padding:7px 9px',
    'border:2px solid #08090a',
    'border-radius:8px',
    'background:rgb(8 9 10 / 0.84)',
    'color:#fff8e8',
    'font:700 11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace',
    'pointer-events:none',
    'white-space:pre'
  ].join(';');
  document.body.appendChild(panel);

  const samples = new Float32Array(SAMPLE_LIMIT);
  let cursor = 0;
  let count = 0;
  let lastAt = null;
  const phaseTotals = Object.fromEntries(PERFORMANCE_PHASES.map((phase) => [phase, 0]));
  let phaseFrames = 0;
  let activeLabel = 'starting';
  let latestRenderers = [];
  let lastDisplayAt = null;
  let lastTrackStats = null;
  let snapshot;

  function resetSession() {
    cursor = 0;
    count = 0;
    lastAt = null;
    resetPhaseWindow(phaseTotals);
    phaseFrames = 0;
    lastTrackStats = getTrackStats?.() || null;
    lastDisplayAt = null;
    snapshot = Object.freeze({ enabled: true, label: 'collecting', trackId: getTrackId?.(), samples: 0 });
    globalThis.__turnPerfSnapshot = snapshot;
    panel.textContent = `TURN PERF · collecting…\n${currentPerformanceProfile().label}`;
  }

  window.addEventListener('turn:track-changed', resetSession);
  window.addEventListener('turn:ui-state-change', (event) => {
    const reason = event.detail?.reason;
    if (reason === 'race-started' || reason === 'race-reset' || reason === 'race-resumed') resetSession();
  });
  document.addEventListener('visibilitychange', resetSession);
  resetSession();

  activeMonitor = Object.freeze({
    enabled: true,
    recordPhase(phase, durationMs) {
      if (!PERFORMANCE_PHASES.includes(phase)) return false;
      const duration = Number(durationMs);
      if (!Number.isFinite(duration) || duration < 0 || duration > 1000) return false;
      phaseTotals[phase] += duration;
      return true;
    },
    record(label, renderers, now = performance.now(), { rendered = true } = {}) {
      const nextLabel = label || getMode?.() || 'unknown';
      if (nextLabel !== activeLabel) {
        activeLabel = nextLabel;
        resetSession();
      }
      latestRenderers = normalizeRenderers(renderers);
      for (const renderer of latestRenderers) installRendererTiming(renderer);
      if (rendered) phaseFrames += 1;

      if (lastAt != null && rendered) {
        const frameMs = now - lastAt;
        if (frameMs > 0 && frameMs < 1000) {
          samples[cursor] = frameMs;
          cursor = (cursor + 1) % SAMPLE_LIMIT;
          count = Math.min(SAMPLE_LIMIT, count + 1);
        }
      }
      lastAt = rendered ? now : null;

      lastDisplayAt ??= now;
      if (now - lastDisplayAt < DISPLAY_INTERVAL_MS) return;
      lastDisplayAt = now;
      const frames = count < SAMPLE_LIMIT ? samples.subarray(0, count) : samples;
      const summary = summarizeFrameSamples(frames);
      const render = summarizeRenderers(latestRenderers);
      const track = summarizeTrackChecks(getTrackStats?.(), lastTrackStats);
      const phases = summarizePerformancePhases(phaseTotals, phaseFrames);
      const scoringHud = currentScoringHudState();
      if (track.current) lastTrackStats = track.current;

      snapshot = Object.freeze({
        enabled: true,
        label: activeLabel,
        mode: getMode?.() || null,
        trackId: getTrackId?.() || null,
        lowGraphics: globalThis.__turnGraphicsProfile?.lowGraphics === true,
        samples: count,
        profile: currentPerformanceProfile(),
        scoringHud,
        ...summary,
        ...render,
        ...phases,
        trackChecksPerQuery: track.average
      });
      resetPhaseWindow(phaseTotals);
      phaseFrames = 0;
      globalThis.__turnPerfSnapshot = snapshot;
      panel.textContent = formatSnapshot(snapshot);
      window.dispatchEvent(new CustomEvent('turn:perf-snapshot', { detail: snapshot }));
    },
    getSnapshot() {
      return snapshot;
    }
  });

  globalThis.__turnPerfMonitor = activeMonitor;
  globalThis.__turnGetPerfSnapshot = () => activeMonitor?.getSnapshot() || null;
  globalThis.__turnPerfRecordPhase = (phase, durationMs) => activeMonitor?.recordPhase(phase, durationMs) || false;
  return activeMonitor;
}

export function recordPerformanceFrame(label, renderers, now, options) {
  activeMonitor?.record(label, renderers, now, options);
}

export function recordPerformancePhase(phase, durationMs) {
  return activeMonitor?.recordPhase(phase, durationMs) || false;
}

function installRendererTiming(renderer) {
  if (!renderer || renderer[RENDER_TIMING_FLAG] || typeof renderer.render !== 'function') return false;
  const originalRender = renderer.render;
  try {
    renderer.render = function renderWithTurnPerformanceTiming(...args) {
      const startedAt = performance.now();
      try {
        return originalRender.apply(this, args);
      } finally {
        recordPerformancePhase('render', Math.max(0, performance.now() - startedAt));
      }
    };
    Object.defineProperty(renderer, RENDER_TIMING_FLAG, {
      configurable: false,
      enumerable: false,
      writable: false,
      value: true
    });
    return true;
  } catch (_) {
    return false;
  }
}

function resetPhaseWindow(totals) {
  for (const phase of PERFORMANCE_PHASES) totals[phase] = 0;
}

function currentScoringHudState() {
  return Object.freeze({
    drift: channelHudState(globalThis.__turnDriftAttack),
    flow: channelHudState(globalThis.__turnFlow)
  });
}

function channelHudState(runtime) {
  if (!runtime || runtime.isEnabled?.() !== true) return 'locked';
  return runtime.isHudVisible?.() === false ? 'off' : 'on';
}

function currentPerformanceProfile() {
  const profile = globalThis.__turnPerformanceProfile;
  if (profile?.label) return profile;
  return Object.freeze({
    active: false,
    dprCap: 2,
    label: 'DPR≤2.00 · projected car shadows'
  });
}

function normalizeRenderers(renderers) {
  if (!renderers) return [];
  return (Array.isArray(renderers) ? renderers : [renderers]).filter(Boolean);
}

function summarizeRenderers(renderers) {
  let drawCalls = 0;
  let triangles = 0;
  let geometries = 0;
  let textures = 0;
  const pixelRatios = [];

  for (const renderer of renderers) {
    drawCalls += Number(renderer.info?.render?.calls) || 0;
    triangles += Number(renderer.info?.render?.triangles) || 0;
    geometries += Number(renderer.info?.memory?.geometries) || 0;
    textures += Number(renderer.info?.memory?.textures) || 0;
    const ratio = Number(renderer.getPixelRatio?.());
    if (Number.isFinite(ratio)) pixelRatios.push(ratio);
  }

  return {
    renderers: renderers.length,
    drawCalls,
    triangles,
    geometries,
    textures,
    pixelRatio: pixelRatios.length ? Math.max(...pixelRatios) : 0
  };
}

function summarizeTrackChecks(current, previous) {
  if (!current) return { average: 0, current: null };
  const queries = current.queryCount - (previous?.queryCount || 0);
  const checks = current.totalChecks - (previous?.totalChecks || 0);
  return {
    average: queries > 0 ? checks / queries : 0,
    current
  };
}

function formatSnapshot(snapshot) {
  const scoreHud = snapshot.scoringHud || { drift: 'unknown', flow: 'unknown' };
  const cap = Math.min(snapshot.profile.dprCap, snapshot.lowGraphics ? 1 : Infinity);
  return [
    `TURN PERF · ${snapshot.label} · ${snapshot.trackId || '–'}`,
    `${snapshot.lowGraphics ? 'LOW' : 'DEFAULT'} · ${snapshot.samples} frames · DPR≤${cap}`,
    `score HUD D:${scoreHud.drift} · F:${scoreHud.flow}`,
    `${snapshot.fps.toFixed(1)} fps · p50 ${snapshot.p50Ms.toFixed(1)} · p95 ${snapshot.p95Ms.toFixed(1)} ms`,
    `cpu/frame phy ${snapshot.physicsMs.toFixed(2)} · score ${snapshot.scoringMs.toFixed(2)} · HUD ${snapshot.hudMs.toFixed(2)} · render ${snapshot.renderMs.toFixed(2)} ms`,
    `${snapshot.drawCalls} calls · ${compactNumber(snapshot.triangles)} tris · ${snapshot.renderers} renderer${snapshot.renderers === 1 ? '' : 's'}`,
    `${snapshot.geometries} geo · ${snapshot.textures} tex · actual DPR ${snapshot.pixelRatio.toFixed(3)}`,
    `track ${snapshot.trackChecksPerQuery.toFixed(1)} checks/query · >33ms ${snapshot.slowPercent.toFixed(1)}%`
  ].filter(Boolean).join('\n');
}

function compactNumber(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
}

function percentile(ordered, percentileValue) {
  const index = Math.min(ordered.length - 1, Math.max(0, Math.ceil(ordered.length * percentileValue) - 1));
  return ordered[index];
}
