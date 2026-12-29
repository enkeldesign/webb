// The same read-only report must work in installed production and preview apps.
// Measure on demand. DOM positions are relative to the web viewport, not the
// physical screen — compare them with a ROADBOOK screenshot for the native offset.
const INSTALL_KEY = '__turnViewportReadout';

function measure(documentRef, height) {
  const probe = documentRef.createElement('i');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position:fixed;left:-10000px;top:0;width:1px;height:${height};visibility:hidden;pointer-events:none;`;
  documentRef.body.appendChild(probe);
  const value = Math.round(probe.getBoundingClientRect().height);
  probe.remove();
  return value;
}

export function viewportSnapshot({ documentRef = document, windowRef = window } = {}) {
  const root = documentRef.documentElement;
  const visual = windowRef.visualViewport;
  const screenRef = windowRef.screen;
  const header = documentRef.querySelector('.m8-home-head');
  const top = (selector) => {
    const element = documentRef.querySelector(selector);
    return element?.getClientRects().length ? Math.round(element.getBoundingClientRect().top) : '–';
  };
  const display = ['standalone', 'fullscreen', 'minimal-ui', 'browser']
    .find((mode) => windowRef.matchMedia(`(display-mode: ${mode})`).matches);
  return {
    host: windowRef.location.hostname,
    display: display || 'unknown',
    standalone: String(windowRef.navigator.standalone ?? '–'),
    statusBar: documentRef.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.content ?? 'absent',
    screen: `${screenRef?.width || 0}×${screenRef?.height || 0}`,
    inner: `${windowRef.innerWidth}×${windowRef.innerHeight}`,
    client: `${root.clientWidth}×${root.clientHeight}`,
    visual: visual ? `${Math.round(visual.width)}×${Math.round(visual.height)}` : '–',
    offsetTop: visual ? Math.round(visual.offsetTop) : '–',
    svh: measure(documentRef, '100svh'),
    dvh: measure(documentRef, '100dvh'),
    lvh: measure(documentRef, '100lvh'),
    safeTop: measure(documentRef, 'env(safe-area-inset-top, 0px)'),
    safeBottom: measure(documentRef, 'env(safe-area-inset-bottom, 0px)'),
    padding: header ? windowRef.getComputedStyle(header).paddingTop : '–',
    menuTop: top('.turn-home-menu-button'),
    dockTop: top('.roadbook-dock'),
    repair: root.dataset.turnViewportRepair || 'none',
    gap: root.dataset.turnViewportGap || 'none'
  };
}

function rows(s) {
  return [
    ['Host', s.host],
    ['Display mode', s.display],
    ['iOS standalone', s.standalone],
    ['Status bar meta', s.statusBar],
    ['Screen', s.screen],
    ['Inner', s.inner],
    ['Client', s.client],
    ['Visual', s.visual],
    ['Visual offset top', s.offsetTop],
    ['svh / dvh / lvh', `${s.svh} / ${s.dvh} / ${s.lvh}`],
    ['Safe top / bottom', `${s.safeTop} / ${s.safeBottom}`],
    ['Header padding top', s.padding],
    ['Menu / dock top', `${s.menuTop} / ${s.dockTop}`],
    ['Viewport repair', s.repair],
    ['Viewport gap', s.gap]
  ];
}

export function installViewportReadout({ documentRef = document, windowRef = window } = {}) {
  if (globalThis[INSTALL_KEY]) return globalThis[INSTALL_KEY];
  const build = documentRef.querySelector('.turn-home-sheet-footer .m8-home-build');
  if (!build) return null;

  const trigger = documentRef.createElement('button');
  trigger.type = 'button';
  trigger.className = 'turn-viewport-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-label', `${build.textContent}, viewport details`);
  build.replaceWith(trigger);
  trigger.appendChild(build);

  const dialog = documentRef.createElement('dialog');
  dialog.className = 'm8-dialog turn-dialog turn-dialog--compact';
  dialog.setAttribute('aria-labelledby', 'turnViewportTitle');
  dialog.innerHTML = `
    <article class="m8-dialog-card turn-dialog__surface">
      <header class="m8-dialog-head turn-dialog__header">
        <div><span></span><h2 id="turnViewportTitle">VIEWPORT</h2></div>
        <button type="button" data-dialog-close aria-label="Close viewport details">×</button>
      </header>
      <dl class="turn-dialog__body turn-viewport-readout" tabindex="0" data-turn-no-drag></dl>
    </article>`;
  dialog.querySelector('header span').textContent = build.textContent;
  const report = dialog.querySelector('dl');
  documentRef.body.appendChild(dialog);

  function refresh() {
    const data = rows(viewportSnapshot({ documentRef, windowRef }));
    report.replaceChildren(...data.map(([label, value]) => {
      const row = documentRef.createElement('div');
      const term = documentRef.createElement('dt');
      const detail = documentRef.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      row.append(term, detail);
      return row;
    }));
  }

  trigger.addEventListener('click', () => {
    refresh();
    dialog.showModal();
    report.scrollTop = 0;
    windowRef.addEventListener('resize', refresh);
    windowRef.visualViewport?.addEventListener('resize', refresh);
  });
  dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    windowRef.removeEventListener('resize', refresh);
    windowRef.visualViewport?.removeEventListener('resize', refresh);
    trigger.focus({ preventScroll: true });
  });

  const api = Object.freeze({ refresh });
  globalThis[INSTALL_KEY] = api;
  return api;
}
