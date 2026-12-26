import assert from 'node:assert/strict';
import { TRACK_IDS } from '../turn/tracks/definitions.js';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.TURN_PLAYWRIGHT_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const generated = JSON.parse(await fs.readFile(new URL('../turn/wiki/generated-pages.json', import.meta.url)));
// Pages that moved in the #1246 revamp keep their old address: the new page's content,
// which moves on to the new address when script runs.
const isRedirect = async (file) => (await fs.readFile(new URL(`../turn/wiki/${file}`, import.meta.url), 'utf8')).includes('<!-- Moved to ');
const redirects = [];
for (const file of generated) if (file.endsWith('.html') && await isRedirect(file)) redirects.push(file);
const articles = generated.filter((file) => file.endsWith('.html') && !redirects.includes(file));
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const file = path.resolve(root, `.${url.pathname}${url.pathname.endsWith('/') ? 'index.html' : ''}`);
    assert(file.startsWith(root));
    const body = await fs.readFile(file);
    response.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, ...(process.env.TURN_CHROMIUM_PATH ? { executablePath: process.env.TURN_CHROMIUM_PATH } : {}) });
const failures = [];
const requests = new Set();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
page.on('pageerror', (error) => failures.push(error.message));
page.on('response', (response) => { if (response.status() >= 400) failures.push(`${response.status()}: ${response.url()}`); });
page.on('request', (request) => requests.add(new URL(request.url()).pathname));
const visit = (route) => page.goto(`${origin}/turn/wiki/${route}`);
try {
  // All generated pages work as direct entries, with one main heading, labelled
  // navigation, no missing images and no horizontal page overflow on a phone.
  for (const file of articles) {
    await visit(file.replace('index.html', ''));
    assert.equal(await page.locator('h1').count(), 1, file);
    assert.equal(await page.locator('main').count(), 1, file);
    assert.deepEqual(await page.locator('.primary-nav ul a').allTextContents(), ['START', 'TRACKS', 'CARS', 'PERKS', 'SKILLS', 'PROGRESS'], file);
    assert.equal(await page.locator('img:not([alt])').count(), 0, `${file}: image alternatives`);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth + 1), `${file}: phone overflow`);
    assert.equal(await page.locator('body').evaluate((body) => [...body.querySelectorAll('a')].filter((a) => !a.textContent.trim() && !a.getAttribute('aria-label')).length), 0, `${file}: unnamed links`);
  }
  const samples = ['', 'tracks/mountain/', 'cars/vintage-racer/', 'perks/torque/', 'start/controls/', 'skills/overcharge/', 'skills/', 'cars/stats/', 'progress/trophy-road/', 'progress/achievements/'];
  for (const theme of ['light', 'dark']) {
    await visit('');
    await page.locator('#wiki-theme').selectOption(theme);
    await page.reload();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const header = await page.locator('.header-bar .brand').evaluate((brand) => {
      const styles = globalThis.getComputedStyle(brand);
      const background = globalThis.getComputedStyle(brand.closest('.header-bar'), '::before').backgroundColor;
      const luminance = (rgb) => rgb.match(/\d+/g).slice(0, 3).reduce((sum, value, i) => {
        const c = Number(value) / 255;
        const linear = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        return sum + linear * [.2126, .7152, .0722][i];
      }, 0);
      const contrast = (color) => {
        const a = luminance(background), b = luminance(color);
        return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      };
      return { text: contrast(styles.color), ring: contrast(styles.outlineColor),
        visible: brand.matches(':focus-visible') && parseFloat(styles.outlineWidth) > 0 };
    });
    assert(header.text >= 4.5, `${theme}: wiki brand contrasts with the header`);
    assert(header.visible && header.ring >= 3, `${theme}: wiki brand has visible keyboard focus`);
    for (const [width, height] of [[320, 568], [852, 393], [810, 1080], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      for (const route of samples) {
        await visit(route);
        await page.locator('#wiki-theme').selectOption(theme);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth + 1), `${theme} ${width} ${route}: overflow`);
        const broken = await page.locator('img').evaluateAll((images) => images.filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src));
        assert.deepEqual(broken, [], `${route}: images`);
      }
    }
  }
  // 200% text on a small and a common phone: nothing scrolls sideways or is squeezed.
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 700 });
    for (const route of [...samples, 'tracks/', 'cars/']) {
      await visit(route);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth + 1), `${width} ${route}: 200% text reflow`);
      // Squeezed text wraps a letter at a time rather than overflowing, so each block that
      // holds a name or label must leave room for a few characters per line.
      const squeezed = await page.locator('.turn-pr-card-body, .car-card-head, .stat-meter-label').evaluateAll((nodes) => nodes
        .filter((node) => node.getBoundingClientRect().width < parseFloat(globalThis.getComputedStyle(node).fontSize) * 4)
        .map((node) => node.textContent));
      assert.deepEqual(squeezed, [], `${width} ${route}: 200% text has room to read`);
    }
  }
  await visit('');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').textContent(), 'Skip to content');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'main');
  await page.locator('#home-search').fill('full tank');
  await page.locator('#home-search').press('Enter');
  await page.waitForURL('**/search/?q=full+tank');
  assert.equal(await page.locator('.search-results li:visible a strong', { hasText: 'FULL TANK' }).count(), 1);
  assert.equal(await page.locator('#wiki-query').inputValue(), 'full tank');
  for (const [query, title] of [['drift', 'DRIFT'], ['future-racer', 'Future Racer'], ['DBE', 'DRIVE BY EAR'], ['harbor', 'HARBOR'], ['overcharge', 'OVERCHARGE']]) {
    await page.locator('#wiki-query').fill(query);
    await page.locator('#wiki-query').press('Enter');
    assert(await page.locator('.search-results li:visible strong').allTextContents().then((titles) => titles.includes(title)), query);
  }
  await page.locator('#wiki-query').fill('<img src=x onerror=alert(1)>');
  await page.locator('#wiki-query').press('Enter');
  assert(await page.locator('#no-results').isVisible());
  assert.equal(await page.locator('#search-status img').count(), 0);
  await page.locator('#wiki-query').fill('');
  await page.locator('#wiki-query').press('Enter');
  assert.equal(await page.locator('.search-results li:visible').count(), articles.length - 2);
  // Old addresses land on the new page, keeping the part of the page asked for.
  assert(redirects.length >= 30, `${redirects.length} redirects`);
  for (const [from, to] of [['reference/achievements/#golden-hour', 'progress/achievements/#golden-hour'], ['driving/drift/', 'skills/drift/'], ['builds/perkulator/', 'perks/perkulator/'], ['getting-started/', 'start/getting-started/'], ['play/', 'start/'], ['reference/settings/', 'settings/']]) {
    await visit(from);
    await page.waitForURL(`**/turn/wiki/${to}`);
  }
  assert(await page.locator('h1').isVisible());
  // On a phone the sections fold into MENU: one compact bar, the list on demand, Escape
  // closes it and returns to MENU.
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('cars/sedan/');
  assert(await page.locator('#wiki-sections').isHidden(), 'Sections fold into MENU on a phone');
  assert((await page.locator('main').boundingBox()).y < 120, 'Content starts under one compact bar');
  const menu = page.getByRole('button', { name: 'MENU' });
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#wiki-sections a[aria-current]').textContent(), 'CARS');
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'MENU');
  await page.setViewportSize({ width: 1440, height: 900 });
  assert(await page.locator('#wiki-sections').isVisible(), 'Wide screens list the sections');
  assert(await menu.isHidden());
  // The wiki wears the game's own components (#1246): ROADBOOK track cards, GARAGE meters,
  // rarity and difficulty chips, and the corner marks drawn from the game's icons.
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('tracks/');
  assert.equal(await page.locator('.wiki-track-card.turn-pr-card').count(), TRACK_IDS.length, 'One ROADBOOK card per track');
  assert.equal(await page.locator('.wiki-track-card .turn-pr-route-line').count(), TRACK_IDS.length, 'Every track card draws its route');
  assert.equal(await page.locator('.wiki-track-card .turn-pr-chip').first().textContent(), 'EASY');
  await visit('cars/');
  const firstCar = page.locator('.car-grid .car-card').first();
  assert.equal(await firstCar.locator('.stat-meter').count(), 6, 'A car card shows its six GARAGE meters');
  assert.equal(await firstCar.locator('.stat-meter-segments i').count(), 30);
  assert.match(await firstCar.locator('.stat-meter-value').first().evaluate((node) => [...node.childNodes].filter((child) => child.nodeType === 3 || child.getAttribute('aria-hidden') !== 'true').map((child) => child.textContent).join('')), /^\d out of 5$/, 'Meters read as a value out of 5');
  assert.equal(await page.evaluate(() => globalThis.getComputedStyle(document.querySelector('.stat-meter.is-boost i.is-full')).backgroundColor === globalThis.getComputedStyle(document.querySelector('.stat-meter.is-gas i.is-full')).backgroundColor), false, 'Meters keep the control colours');
  for (const route of ['tracks/harbor/', 'skills/shift/', 'perks/perkulator/']) {
    await visit(route);
    const mark = page.locator('.page-heading .turn-corner-mark');
    assert.equal(await mark.count(), 1, `${route}: corner mark`);
    assert(await mark.evaluate((node) => node.getBoundingClientRect().width > 0 && node.getAttribute('aria-hidden') === 'true'), `${route}: corner mark is drawn and decorative`);
  }
  // Hierarchy and copy (#1246): breadcrumb, title and intro; facts before pictures; one
  // unlock line that does not name the car on its own page; track names as TURN writes them.
  await visit('skills/drift/');
  assert.equal(await page.locator('.eyebrow, .technique-banner').count(), 0, 'No eyebrow or banner repeating the intro');
  assert.equal(await page.locator('section a[href$="/tracks/cliffside/"]').first().textContent(), 'CLIFFSIDE');
  const targets = await page.locator('.breadcrumbs a, .footer-links a').evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().height)));
  assert(targets.every((height) => height >= 44), `Breadcrumb and footer links are 44 px targets (${targets})`);
  await visit('cars/rally-racer/');
  assert.equal(await page.locator('.car-hero > :first-child').getAttribute('class'), 'hero-facts', 'A car page opens with its facts');
  assert.deepEqual(await page.locator('.car-hero .facts dt').allTextContents(), ['Unlock', 'Original perk']);
  assert.equal(await page.locator('.car-hero .facts dd').first().textContent(), '2,100 trophies');
  await visit('tracks/harbor/');
  assert.equal(await page.locator('.track-hero > :first-child').getAttribute('class'), 'hero-facts', 'A track page opens with its facts');
  // Controls shows HOW TO PLAY's own drive pad, sized by the race's values.
  await visit('start/controls/');
  const drivePad = page.locator('.pad-demo .turn-demo-stack[data-demo="drive"] .turn-demo-pad');
  await drivePad.waitFor();
  assert.equal(await drivePad.evaluate((node) => globalThis.getComputedStyle(node).borderTopWidth), '4px');
  assert.equal(await page.locator('.pad-demo .turn-demo').getAttribute('aria-hidden'), 'true');
  // On a wide screen an article starts on the header's left edge.
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit('skills/drift/');
  const edges = await page.evaluate(() => [document.querySelector('.brand'), document.querySelector('main h1')].map((node) => Math.round(node.getBoundingClientRect().left)));
  assert.equal(edges[0], edges[1], `Article aligns with the header (${edges})`);
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('progress/achievements/#golden-hour');
  assert(await page.locator('#golden-hour').isVisible(), 'A deep link opens its spoiler disclosure');
  await page.locator('#wiki-theme').selectOption('light');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
  const fallback = await noJs.newPage();
  // Without script an old deep link still reaches its section.
  await fallback.goto(`${origin}/turn/wiki/driving/drift/#timing`);
  assert.equal(await fallback.locator('h1').textContent(), 'DRIFT');
  assert(await fallback.locator('#timing').isVisible());
  await fallback.goto(`${origin}/turn/wiki/`);
  await fallback.getByRole('link', { name: 'TRACKS', exact: true }).click();
  await fallback.locator('.wiki-track-card').filter({ hasText: 'HARBOR' }).click();
  assert.equal(await fallback.locator('h1').textContent(), 'HARBOR');
  assert(await fallback.locator('#find-time').isVisible());
  await fallback.goto(`${origin}/turn/wiki/start/controls/`);
  assert(await fallback.locator('.pad-demo').isHidden(), 'Without script the pad picture stays out of the way; its caption remains');
  await noJs.close();
  // Older Safari exposes only MediaQueryList.addListener. Theme updates must
  // still work, and must not prevent search or achievement deep links starting.
  const legacyContext = await browser.newContext({ colorScheme: 'light' });
  await legacyContext.addInitScript(() => {
    const matchMedia = globalThis.matchMedia.bind(globalThis);
    globalThis.matchMedia = (query) => {
      const media = matchMedia(query);
      Object.defineProperty(media, 'addEventListener', { value: undefined });
      return media;
    };
  });
  const legacy = await legacyContext.newPage();
  const legacyErrors = [];
  legacy.on('pageerror', (error) => legacyErrors.push(error.message));
  await legacy.goto(`${origin}/turn/wiki/search/?q=harbor`);
  assert.equal(await legacy.locator('.search-results li:visible strong', { hasText: /^HARBOR$/ }).count(), 1);
  await legacy.emulateMedia({ colorScheme: 'dark' });
  await legacy.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await legacy.emulateMedia({ colorScheme: 'light' });
  await legacy.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await legacy.goto(`${origin}/turn/wiki/progress/achievements/#golden-hour`);
  assert(await legacy.locator('#golden-hour').isVisible());
  assert.deepEqual(legacyErrors, []);
  await legacyContext.close();
  assert(![...requests].some((request) => /three|\/turn\/(?:app|main)\.js|\.glb$/.test(request)), 'No game renderer or race modules in the wiki browser');
  assert.deepEqual(failures, []);
  if (process.env.TURN_WIKI_SCREENSHOTS) {
    await fs.mkdir(process.env.TURN_WIKI_SCREENSHOTS, { recursive: true });
    for (const [name, route, width, height, theme] of [['home', '', 1440, 1100, 'light'], ['mobile', '', 390, 844, 'dark'], ['car', 'cars/vintage-racer/', 1100, 1100, 'dark'], ['track', 'tracks/mountain/', 390, 844, 'light'], ['controls', 'start/controls/', 390, 844, 'light']]) {
      await page.setViewportSize({ width, height });
      await visit(route);
      await page.locator('#wiki-theme').selectOption(theme);
      await page.evaluate(() => globalThis.scrollTo(0, 0));
      await page.screenshot({ path: path.join(process.env.TURN_WIKI_SCREENSHOTS, `${name}.png`), fullPage: true });
    }
  }
  console.log(`Wiki browser smoke passed: ${articles.length} direct pages, ${redirects.length} redirects; light/dark, phone/tablet/desktop, 200% text, keyboard, search, no-JS and no game runtime.`);
} finally {
  await browser.close();
  server.close();
}
