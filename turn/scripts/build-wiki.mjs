import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import { trackArt } from '../ui/track-art.js';
import { garageCarOrder } from '../garage/garage-cars.js';
import { ARTICLES, CAR_ADVICE, PERK_ADVICE, PERK_COMBOS, TECHNIQUES, TRACK_ADVICE } from '../wiki/content.mjs';

const ROOT = new URL('../../', import.meta.url);
const WIKI = new URL('../wiki/', import.meta.url);
const BASE = '/turn/wiki/';
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
const section = (title, body, id = slug(title)) => `<section aria-labelledby="${id}"><h2 id="${id}">${escapeHtml(title)}</h2>${body}</section>`;
const paragraph = (value) => `<p>${value}</p>`;
// TURN's own chip (pre-race.css): a track's difficulty or a perk's rarity on its colour.
const chip = (text, tone = '') => `<span class="turn-pr-chip${tone ? ` is-${tone.toLowerCase()}` : ''}">${escapeHtml(text)}</span>`;
const titleCase = (value) => String(value).toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

// Build time only: reuse the game's precise track sampling with the already-vendored
// Three copy. Neither Three nor any game module is shipped to the wiki's browser.
let registered = false;
async function gameData() {
  if (!registered) {
    const three = new URL('../../postal/vendor/three.module.min.js', import.meta.url).href;
    register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c);}`)}`);
    registered = true;
  }
  const [cars, tracks, perks, road, achievements, categories, maps, history, icons, view, shift, trackIcons] = await Promise.all([
    import('../vehicle/catalog.js'), import('../tracks/definitions.js'), import('../vehicle/perks.js'),
    import('../progression/trophy-road.js'), import('../achievements/catalog.js'),
    import('../achievements/catalog-base.js'), import('../tracks/catalog.js'),
    import('../content/about-history.js'), import('../ui/authored-icons.js'),
    import('../garage/car-view.js'), import('../vehicle/shift-profile.js'), import('../ui/track-icons.js')
  ]);
  return { ...cars, ...tracks, ...perks, ...road, ...achievements, CATEGORY_LABELS: categories.CATEGORY_LABELS, ...maps, ...history, ...icons, ...view, ...shift, ...trackIcons };
}

export async function renderWiki() {
  const game = await gameData();
  const release = JSON.parse(await fs.readFile(new URL('../release.json', import.meta.url), 'utf8'));
  // Copy the same control and meter tokens that HOW TO PLAY uses. Loading the
  // race stylesheets in the Wiki would also disable text selection.
  const values = [];
  for (const file of ['drive-pad.css', 'gameplay-v2.css']) {
    const css = await fs.readFile(new URL(`../${file}`, import.meta.url), 'utf8');
    for (const [, block] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^:root\s*\{([^}]*)\}/gm)) {
      for (const [, name, value] of block.matchAll(/(--turn-(?:drive|boost)-[a-z-]+):\s*([^;]+);/g)) {
        values.push(`${name}: ${value.trim().replace(/\s+/g, ' ')}`);
      }
    }
  }
  const demoValues = values.join('; ');
  for (const [, name] of (await fs.readFile(new URL('../ui/how-to-play-demos.js', import.meta.url), 'utf8')).matchAll(/var\((--turn-(?:drive|boost)-[a-z-]+)\)/g)) {
    assert(demoValues.includes(`${name}:`), `Missing Wiki demo token ${name}`);
  }
  const { CAR_CATALOG: cars, PERKS: perks, TROPHY_ROAD_REWARDS: rewards, ACHIEVEMENTS: achievements, VEHICLE_STAT_LEGEND: stats } = game;
  // Tracks appear in the order players meet them, as ROADBOOK numbers them (#1271).
  const tracks = game.inTrackPresentationOrder(game.TRACK_DEFINITIONS);
  for (const [items, advice, label] of [[cars, CAR_ADVICE, 'car'], [tracks, TRACK_ADVICE, 'track'], [perks, PERK_ADVICE, 'perk']]) {
    assert.deepEqual(Object.keys(advice).sort(), items.map(({ id }) => id).sort(), `Wiki ${label} advice must cover the current catalog exactly`);
  }
  for (const combo of PERK_COMBOS) {
    assert.equal(game.originalVehiclePerk(combo.car)?.id, combo.original, `Build ideas: ${combo.original} is ${combo.car}'s ORIGINAL perk`);
    const installed = perks.find((perk) => perk.id === combo.installed);
    assert.ok(installed?.installable && !installed.vehicleIds.includes(combo.car), `Build ideas: ${combo.installed} can be INSTALLED on ${combo.car}`);
  }
  const pages = new Map();
  const carPath = (id) => `cars/${slug(cars.find((car) => car.id === id).name)}`;
  const url = (path = '') => BASE + (path ? `${path.replace(/\/$/, '')}/` : '');
  const link = (path, label) => `<a href="${url(path.split('#')[0])}${path.includes('#') ? '#' + path.split('#')[1] : ''}">${escapeHtml(label || pages.get(path)?.title || path)}</a>`;
  const copy = (text) => escapeHtml(text).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, path, title) => link(path, title));
  const add = (path, page) => {
    assert(!pages.has(path), `Duplicate wiki page: ${path}`);
    pages.set(path, { path, ...page });
  };
  const authoredAssets = new Set();
  const assetIcon = (name) => `<span class="asset-icon" aria-hidden="true" style="--icon: url('/turn/assets/trophy-road/${name}.svg')"></span>`;
  const icon = (name = 'map') => ['shift', 'perkulator'].includes(name) ? assetIcon(name)
    : `<span class="line-icon" aria-hidden="true">${name === 'perk' ? game.TROPHY_ROAD_REWARD_ICONS.perk : (game.ICONS[name] || game.ICONS.map)}</span>`;
  const carImage = (id, large = false) => `<img class="car-image" src="/turn/assets/cars/stills/${id}.webp" alt="" width="${game.CAR_VIEW.still.width}" height="${game.CAR_VIEW.still.height}" ${large ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  // TURN writes track names in capitals (CLIFFSIDE), in titles and in running text alike.
  const trackName = (id) => tracks.find((t) => t.id === id).name.toUpperCase();
  const trophyLink = (reward) => reward ? link(`progress/trophy-road#${reward.id}`, `${reward.threshold.toLocaleString('en-US')} trophies · ${reward.shortTitle}`) : 'Available from the start';
  const thresholdLink = (reward) => reward ? link(`progress/trophy-road#${reward.id}`, `${reward.threshold.toLocaleString('en-US')} trophies`) : 'Available from the start';
  const facts = (entries) => `<dl class="facts">${entries.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  // Corner marks (#1230): a page or card about one feature shows that feature's own TURN
  // icon in its top-right corner, as the Track sheet shows its track. No icon, no mark.
  // Authored Trophy Road icons are masks whose source the game's trophy-road.css names;
  // the wiki names it inline, from the same asset.
  const authored = (art) => art.replace(/class="turn-trophy-road-authored-icon is-([a-z-]+)"/g, (match, name) => {
    authoredAssets.add(name);
    return `${match} style="--turn-trophy-road-authored-source: url('/turn/assets/trophy-road/${name}.svg')"`;
  });
  const mark = (key) => {
    const art = game.TRACK_ICON_MARKUP[key] || game.TROPHY_ROAD_REWARD_ICONS[key];
    return art ? `<span class="turn-corner-mark" aria-hidden="true">${authored(art)}</span>` : '';
  };
  const unlockLine = (reward) => reward ? `Unlocks at ${reward.threshold.toLocaleString('en-US')} trophies` : 'Available from the start';
  // GARAGE's attribute meter: five segments in the colour of the control each pair feeds.
  const STAT_CONTROL = { speed: 'gas', acceleration: 'gas', control: 'drift', drift: 'drift', boostPower: 'boost', boostDuration: 'boost' };
  const meters = (car) => `<span class="stat-meters">${stats.map(({ key, label }) => {
    assert(STAT_CONTROL[key], `Stat meter colour for ${key}`);
    const value = Number(car.stats[key]) || 0;
    return `<span class="stat-meter is-${STAT_CONTROL[key]}"><span class="stat-meter-label">${escapeHtml(titleCase(label))}</span><span class="stat-meter-segments" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<i${i < value ? ' class="is-full"' : ''}></i>`).join('')}</span><span class="stat-meter-value">${value}<span class="sr-only"> out of </span><span aria-hidden="true">/</span>5</span></span>`;
  }).join('')}</span>`;
  const trackLengths = {};
  // ROADBOOK's track card: ordinal and pictogram, difficulty and name, and the real route.
  const trackCard = (p) => {
    const track = tracks.find((t) => t.id === p.trackId);
    return `<li><a class="turn-pr-card wiki-track-card" href="${url(p.path)}" style="--turn-pr-accent:${escapeHtml(track.accent)}"><span class="turn-pr-card-tab" aria-hidden="true">${trackArt(track.id, true)}<span class="turn-pr-card-ordinal">${String(tracks.indexOf(track) + 1).padStart(2, '0')}</span><span class="turn-pr-icon">${game.TRACK_ICON_MARKUP[track.id]}</span></span><span class="turn-pr-card-body"><span class="turn-pr-card-meta">${chip(track.difficulty, track.difficulty)}<span class="turn-pr-card-state">≈ ${trackLengths[track.id]} km</span></span><span class="turn-pr-card-name">${escapeHtml(trackName(track.id))}</span><span class="wiki-card-line">${escapeHtml(track.description)}</span><span class="wiki-card-line">${unlockLine(game.rewardForTrack(track.id))}</span></span><span class="turn-pr-card-art" aria-hidden="true">${routeArt(track)}</span></a></li>`;
  };
  // A car beside its rivals: the still, its original perk, the six meters and its unlock.
  const carCard = (p) => {
    const car = cars.find((c) => c.id === p.carId);
    const perk = game.originalVehiclePerk(car.id);
    return `<li><a class="card car-card" href="${url(p.path)}">${carImage(car.id)}<span class="car-card-head"><strong>${escapeHtml(car.name)}</strong><span>${escapeHtml(perk.title)} ${chip(perk.rarity, perk.rarity)}</span></span>${meters(car)}<span class="wiki-card-line">${unlockLine(game.rewardForVehicle(car.id))}</span></a></li>`;
  };
  const perkSource = (perk) => perk.achievementId ? achievements.find((a) => a.id === perk.achievementId).title : perk.vehicleIds.map((id) => cars.find((c) => c.id === id).name).join(' · ');
  // PERKULATOR's perk row: name and rarity, the effect, the car it comes from.
  const perkCard = (p) => {
    const perk = perks.find((k) => k.id === p.perkId);
    return `<li><a class="card perk-card" href="${url(p.path)}"><span class="card-copy"><strong>${escapeHtml(perk.title)}</strong>${chip(perk.rarity, perk.rarity)}<span>${escapeHtml(perk.description)}</span><span class="wiki-card-line">From ${escapeHtml(perkSource(perk))}</span></span></a></li>`;
  };
  const cards = (paths) => {
    const items = paths.map((path) => {
      const p = pages.get(path);
      assert(p, `Unknown card: ${path}`);
      return p;
    });
    const kind = items.every((p) => p.trackId) ? 'track-list' : items.every((p) => p.carId) ? 'card-grid car-grid' : 'card-grid';
    return `<ul class="${kind}">${items.map((p) => p.trackId ? trackCard(p) : p.carId ? carCard(p) : p.perkId ? perkCard(p)
      : `<li><a class="card" href="${url(p.path)}">${p.mark ? mark(p.mark) : ''}<span class="card-copy"><strong>${escapeHtml(p.title)}</strong><span>${escapeHtml(p.teaser || p.intro)}</span>${p.badges || ''}</span></a></li>`).join('')}</ul>`;
  };
  const related = (paths) => section('Related', `<ul class="related">${[...new Set(paths)].map((path) => {
    assert(pages.has(path), `Unknown related article: ${path}`);
    return `<li>${link(path, pages.get(path).title)}<span aria-hidden="true"> →</span></li>`;
  }).join('')}</ul>`, 'related');

  // Maps are drawn from the very same centreline the race uses. The text description
  // and advice carry the useful information for someone who cannot see the diagram.
  function trackMap(track, description) {
    const runtime = game.createTrackRuntime(track.id, track.sampleCount || game.TRACK_SAMPLE_COUNT);
    const points = runtime.samples.filter((_, i) => i % Math.ceil(runtime.samples.length / 160) === 0).map(({ point }) => point);
    const minX = Math.min(...points.map((p) => p.x)), maxX = Math.max(...points.map((p) => p.x));
    const minZ = Math.min(...points.map((p) => p.z)), maxZ = Math.max(...points.map((p) => p.z));
    const scale = Math.min(480 / (maxX - minX), 250 / (maxZ - minZ));
    const pos = (p) => [((p.x - (minX + maxX) / 2) * scale + 280).toFixed(1), ((p.z - (minZ + maxZ) / 2) * scale + 160).toFixed(1)];
    const coordinates = points.map(pos);
    return { length: (runtime.trackLength / 1000).toFixed(2), html: `<figure class="track-map" style="--turn-pr-accent:${escapeHtml(track.accent)}">${trackArt(track.id, true)}<svg class="turn-pr-route" viewBox="0 0 560 320" role="img" aria-labelledby="map-title map-description"><title id="map-title">${escapeHtml(trackName(track.id))} route</title><desc id="map-description">${escapeHtml(description)}</desc><path class="turn-pr-route-outline" d="M${coordinates.map((p) => p.join(',')).join(' L')} Z"/><path class="turn-pr-route-line" d="M${coordinates.map((p) => p.join(',')).join(' L')} Z"/><circle class="map-start" cx="${coordinates[0][0]}" cy="${coordinates[0][1]}" r="9"/></svg><figcaption>Route from the game · Circle marks the start/finish.<br>${escapeHtml(description)}</figcaption></figure>` };
  }
  function routeArt(track) {
    const runtime = game.createTrackRuntime(track.id, track.sampleCount || game.TRACK_SAMPLE_COUNT);
    const points = runtime.samples.filter((_, i) => i % Math.ceil(runtime.samples.length / 120) === 0).map(({ point }) => point);
    const minX = Math.min(...points.map((p) => p.x)), maxX = Math.max(...points.map((p) => p.x));
    const minZ = Math.min(...points.map((p) => p.z)), maxZ = Math.max(...points.map((p) => p.z));
    const scale = 88 / Math.max(maxX - minX, maxZ - minZ);
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${(50 + (p.x - (minX + maxX) / 2) * scale).toFixed(1)} ${(50 + (p.z - (minZ + maxZ) / 2) * scale).toFixed(1)}`).join(' ');
    return `<svg class="turn-pr-route" viewBox="0 0 100 100" focusable="false" aria-hidden="true"><path class="turn-pr-route-outline" d="${d} Z"></path><path class="turn-pr-route-line" d="${d} Z"></path></svg>`;
  }
  function exampleShift(car) {
    const amount = game.vehicleShiftAmount(car.id, true);
    const keys = stats.map(({ key }) => key);
    const combinations = [];
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 6; c++) {
      const down = [keys[a], keys[b], keys[c]];
      if (game.isVehicleShiftConfigurationValid(car.stats, down, amount)) combinations.push(down);
    }
    assert(combinations.length, `No valid SHIFT example for ${car.id}`);
    const down = combinations[0], labels = (selected) => stats.filter(({ key }) => selected.includes(key)).map(({ label }) => label).join(', ');
    return paragraph(`${car.id === 'sedan' ? 'With DOUBLE SHIFT unlocked, one legal example moves two points per attribute. ' : 'One legal example moves one point per attribute. '}Lower <strong>${labels(down)}</strong>; raise <strong>${labels(keys.filter((key) => !down.includes(key)))}</strong>. Try the two states on the same section to feel the trade-off.`)
      + paragraph(`${link('skills/shift', 'Set up SHIFT in GARAGE')} after ${trophyLink(game.getTrophyRoadReward('shift'))}.${car.id === 'sedan' ? ' DOUBLE SHIFT has its own later unlock.' : ''}`);
  }
  const carsById = new Map(cars.map((car) => [car.id, car]));
  for (const id of garageCarOrder([...carsById.keys()])) {
    const car = carsById.get(id);
    const [personality, how, build, trackId, installedId] = CAR_ADVICE[car.id];
    const perk = game.originalVehiclePerk(car.id);
    const carReward = game.rewardForVehicle(car.id);
    const perkReward = game.rewardForVehiclePerk(car.id) || carReward;
    add(carPath(car.id), { title: car.name, group: 'Cars', icon: 'wheel', carId: car.id, intro: personality, teaser: how, aliases: `${car.id} ${perk.title}`,
      body: () => `<div class="car-hero"><div class="hero-facts">${meters(car)}<p class="muted">${game.VEHICLE_STAT_BUDGET} base points · ${link('cars/stats', 'What the stats mean')}</p>${facts(perkReward === carReward
        ? [['Unlock', thresholdLink(carReward)], ['Original perk', link(`perks/${perk.id}`, perk.title)]]
        : [['Unlock', thresholdLink(carReward)], ['Original perk', link(`perks/${perk.id}`, perk.title)], ['Perk unlock', trophyLink(perkReward)]])}</div><figure>${carImage(car.id, true)}<figcaption>${escapeHtml(car.name)} · Factory paint</figcaption></figure></div>`
        + section('How it drives', paragraph(copy(how)))
        + section('Original perk', paragraph(copy(perk.description)) + paragraph(`${chip(perk.rarity, perk.rarity)} ${perk.installable ? 'Can also be installed on other cars through PERKULATOR.' : 'Stays with this car.'}`))
        + section('Try a build', paragraph(copy(build)) + paragraph(`Practice: ${link(`tracks/${trackId}`, trackName(trackId))}. ${link(`perks/${installedId}`, `Explore ${game.getVehiclePerk(installedId).title}`)}.`))
        + section('Example SHIFT setup', exampleShift(car)),
      related: [`perks/${perk.id}`, `tracks/${trackId}`, 'skills/shift', 'perks/perkulator', 'progress/trophy-road'] });
  }
  for (const perk of perks) {
    const [use, interaction, carId, technique] = PERK_ADVICE[perk.id];
    add(`perks/${perk.id}`, { title: perk.title, group: 'Perks', perkId: perk.id, mark: 'perk', intro: perk.description, badges: chip(perk.rarity, perk.rarity),
      aliases: `${perk.id} ${perk.vehicleIds.map((id) => cars.find((c) => c.id === id).name).join(' ')} ${perk.rarity}`,
      body: () => `<div class="perk-banner">${chip(perk.rarity, perk.rarity)}<strong>${perk.installable ? 'INSTALLABLE' : 'STAYS WITH ITS CAR'}</strong></div>`
        + facts(perk.achievementId ? [['Source', escapeHtml(perkSource(perk))], ['Unlock', 'Complete its achievement collection, then install through PERKULATOR. Earlier completions are remembered.']] : [['Original car', perk.vehicleIds.map((id) => link(carPath(id), cars.find((c) => c.id === id).name)).join(' · ')], ['Unlock', trophyLink(game.rewardForVehiclePerk(perk.vehicleIds[0]) || game.rewardForVehicle(perk.vehicleIds[0]))]])
        + section('Use it', paragraph(copy(use))) + section('Make it work together', paragraph(copy(interaction)))
        + section('Try it on', `<div class="mini-car">${carImage(carId)}<div>${link(carPath(carId), cars.find((c) => c.id === carId).name)}${paragraph(perk.installable ? 'An illustrative pairing once the car, perk and PERKULATOR are unlocked. Compare it with the same car’s original setup.' : 'This is a vehicle-defining perk. Add an eligible INSTALLED perk beside it through PERKULATOR.')}</div></div>`)
        + section('Installing', paragraph(perk.achievementId ? 'Earn the collection reward, then install it once PERKULATOR is available. It uses the same one INSTALLED slot. No replay or cloning is needed.' : perk.installable ? 'Unlock its source car and the perk, then choose it in PERKULATOR. No cloning or collecting copies is needed. It uses the one INSTALLED slot and cannot duplicate the destination car’s own perk.' : 'This LEGENDARY perk cannot be cloned or installed on another car. Its original car can still equip one eligible INSTALLED perk.')),
      related: [...new Set([perk.achievementId ? 'progress/achievements' : carPath(perk.vehicleIds[0]), `skills/${technique}`, 'perks/perkulator', 'perks/build-ideas', 'progress/trophy-road'])] });
  }
  const previews = {
    'midnight-city': 'PATROL previews this course in the POLICE CAR.',
    mountain: 'EXCURSION previews this course in the MONSTER TRUCK.',
    polaris: 'WINTER DRIVING TEST previews this course in the RALLY RACER.'
  };
  for (const track of tracks) {
    const advice = TRACK_ADVICE[track.id], map = trackMap(track, advice.map);
    trackLengths[track.id] = map.length;
    add(`tracks/${track.id}`, { title: trackName(track.id), group: 'Tracks', trackId: track.id, mark: track.id, intro: track.description, badges: chip(track.difficulty, track.difficulty),
      body: () => `<div class="track-hero"><div class="hero-facts">${chip(track.difficulty, track.difficulty)}${facts([['Format', 'Circuit · continuous laps'], ['Length', `≈ ${map.length} km`], ['Unlock', trophyLink(game.rewardForTrack(track.id))]])}</div>${map.html}</div>`
        + section('Read the route', paragraph(copy(advice.sections)))
        + section('Find time', paragraph(copy(advice.advice)))
        + section('Practise here', paragraph(copy(advice.practice)) + paragraph(`Try ${link(carPath(advice.car), cars.find((c) => c.id === advice.car).name)} and ${link(`skills/${advice.technique}`, TECHNIQUES.find((t) => t.id === advice.technique).title)}.`))
        + section('Track goals', list(game.trackAchievements(track.id).filter((a) => !a.hidden).map((a) => link(`progress/achievements#${a.id}`, a.title))) + paragraph(`Exact requirements and trophy values: ${link('progress/achievements', 'Achievements')}. Hidden discoveries are under its spoiler disclosure.`))
        + (previews[track.id] ? section('A first taste', paragraph(previews[track.id])) : ''),
      related: [`skills/${advice.technique}`, carPath(advice.car), 'start/drive-by-ear', 'start/spectate', 'progress/challenges'] });
  }
  const driveSequence = (items) => `<ol class="drive-sequence">${items.map(([label, text, color]) => `<li class="cue-${color}"><strong>${label}</strong><span>${escapeHtml(text)}</span></li>`).join('')}</ol>`;
  const chargeSequence = () => driveSequence([['DRIFT', 'Fill BOOST', 'drift'], ['DRIFT', 'Build OVERCHARGE', 'overcharge'], ['GAS', 'Catch and hold', 'gas'], ['BOOST', 'Spend the KICK', 'boost']]);
  // The text stands on its own. Only reveal the disclosure once its picture exists.
  function demo(kind, label, open = true) {
    const needsPad = ['drive', 'braking', 'boost', 'overcharge', 'shift'].includes(kind);
    return `<details class="pad-demo" ${open ? 'open ' : ''}hidden><summary>${escapeHtml(label)}</summary><div data-wiki-demo="${kind}" data-module="/turn/ui/how-to-play-demos.js?build=${release.cacheKey}"${needsPad ? ` style="${escapeHtml(demoValues)}"` : ''}></div></details>`;
  }
  const skillDemos = {
    steering: demo('motion', 'Device rotation and RECALIBRATE') + demo('manual', 'On-screen steering', false),
    drift: demo('drive', 'Slide from GAS to DRIFT'),
    lock: demo('drive', 'Slide out from DRIFT to LOCK'),
    braking: demo('braking', 'Slide from BRAKE to REVERSE'),
    boost: demo('boost', 'Refill and use BOOST'),
    overcharge: demo('overcharge', 'Build, catch and spend OVERCHARGE'),
    shift: demo('shift', 'Switch setups with SHIFT'),
    'drift-attack': demo('drift-attack', 'Bank a slide and link the next'),
    flow: demo('flow', 'Build a FLOW combo')
  };
  const SKILL_MARKS = { shift: 'shift', flow: 'flow', 'drift-attack': 'drift' };
  for (const t of TECHNIQUES) add(`skills/${t.id}`, { ...t, group: 'Skills', mark: SKILL_MARKS[t.id],
    body: () => (skillDemos[t.id] || '')
      + (t.id === 'overcharge' ? chargeSequence() : '')
      + (t.reward ? paragraph(`Unlock: ${trophyLink(game.getTrophyRoadReward(t.reward))}.`) : '')
      + [['What it does', t.what], ['How to do it', t.how], ['Why use it', t.why], ['Timing', t.timing], ['Advanced', t.advanced]].map(([title, text]) => section(title, paragraph(copy(text)))).join('')
      + section('Practise it', paragraph(`Try ${link(`tracks/${t.practice}`, trackName(t.practice))}. ${link('start/tutorials', 'Tutorials')} give you a guided starting point.`))
  });
  const controlsVisual = () => `<figure class="control-figure">${demo('drive', 'Watch the drive pad')}<figcaption>Drive pad · Slide between actions without lifting your thumb.<br>LOCK extends DRIFT, SHIFT extends GAS, and REVERSE extends BRAKE. Layout mirrors for left-handed controls.</figcaption></figure>`;
  const visuals = {
    start: () => `<div class="start-picture">${carImage('classic', true)}${driveSequence([['STEER', 'Find a comfortable neutral', 'gas'], ['DRIVE', 'Learn the pad', 'drift'], ['FINISH', 'Race your first rival', 'boost']])}</div>`,
    controls: controlsVisual,
    rivals: () => demo('rivals', 'Your position and best lap'),
    sound: () => driveSequence([['GUIDANCE', 'Where to steer', 'gas'], ['PACE NOTES', 'What comes next', 'drift'], ['CAR SOUNDS', 'What is happening now', 'boost']]),
    build: () => `<div class="build-picture">${carImage('race', true)}<div>${chip('ORIGINAL · APEX GRIP', 'epic')}<span class="build-plus" aria-hidden="true">+</span>${chip('INSTALLED · TORQUE', 'epic')}<p>Example: Race Car with TORQUE</p></div></div>`,
    ideas: () => PERK_COMBOS.map((combo) => {
      const car = cars.find((c) => c.id === combo.car);
      // The perk as PERKULATOR shows it: its slot, name, rarity and effect.
      const perkCard = (slot, id) => {
        const perk = perks.find((k) => k.id === id);
        return `<a class="card perk-card" href="${url(`perks/${id}`)}"><span class="card-copy"><small>${slot}</small><strong>${escapeHtml(perk.title)}</strong>${chip(perk.rarity, perk.rarity)}<span>${escapeHtml(perk.description)}</span></span></a>`;
      };
      return section(`${car.name}: ${combo.title}`, `<div class="combo"><figure class="combo-car">${carImage(car.id)}<figcaption>${link(carPath(car.id), car.name)}</figcaption></figure>`
        + `<div class="combo-perks">${perkCard('ORIGINAL', combo.original)}<span class="build-plus" aria-hidden="true">+</span>${perkCard('INSTALLED', combo.installed)}</div></div>`
        + paragraph(escapeHtml(combo.copy)), `combo-${combo.car}`);
    }).join(''),
    tutorials: () => `<div class="car-lineup" aria-hidden="true">${['classic', 'tractor'].map((id) => carImage(id)).join('')}</div>`
  };
  for (const article of ARTICLES) add(article.path, { ...article, mark: article.icon === 'perkulator' ? 'perkulator' : undefined,
    body: () => (article.visual ? visuals[article.visual]() : '')
      + (article.reward ? paragraph(`Unlock: ${trophyLink(game.getTrophyRoadReward(article.reward))}.`) : '')
      + article.sections.map(([title, text]) => section(title, paragraph(copy(text)))).join('')
  });

  const rewardLinks = (reward) => {
    if (reward.trackIds || reward.vehicleIds) return [
      ...(reward.trackIds || []).map((id) => link(`tracks/${id}`, trackName(id))),
      ...(reward.vehicleIds || []).map((id) => link(carPath(id), carsById.get(id).name))
    ].join(' · ');
    if (reward.vehicleId) return link(`perks/${game.originalVehiclePerk(reward.vehicleId).id}`, reward.perkTitle);
    if (reward.id === 'perkulator') return link('perks/perkulator', 'PERKULATOR');
    if (reward.id === 'paintjob') return link('cars', 'GARAGE and cars');
    return link(`skills/${reward.id}`, reward.title);
  };
  add('progress/trophy-road', { title: 'Trophy Road', group: 'Progress', icon: 'trophy', intro: 'Earn trophies through achievements and challenges. A check marks an earned reward, NEXT marks your target and a closed lock marks later steps. Choose any step for details.',
    body: () => paragraph(`Start with ${link(carPath('classic'), 'LEARNER CAR')} and ${link(carPath('tractor'), 'TRACTOR')} on the EASY tracks. MEDIUM and ADVANCED each unlock three tracks and three cars together. Race any available car on any open track. Returning players keep their earlier unlocks.`)
      + `<ol class="reward-road">${rewards.map((reward) => `<li id="${reward.id}"><span class="reward-threshold"><span class="reward-icon" aria-hidden="true">${authored(game.TROPHY_ROAD_REWARD_ICONS[reward.icon] || '')}</span>${reward.threshold.toLocaleString('en-US')}<small>trophies</small></span><div><h2>${escapeHtml(reward.title)}</h2><p>${rewardLinks(reward)}</p><p>${escapeHtml(reward.description.replace(/<[^>]+>/g, ' '))}</p>${reward.id === 'drift-attack' ? paragraph(`Also unlocks the Truck’s ${link('perks/torque', 'TORQUE')}.`) : ''}</div></li>`).join('')}</ol>`,
    related: ['progress/achievements', 'progress/challenges', 'cars', 'tracks', 'perks/builds'] });
  const achievementEntry = (a) => `<li id="${a.id}" class="achievement"><div class="achievement-symbol">${icon(a.icon)}</div><div><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.description)}</p>${a.recommendation ? `<p class="muted">${escapeHtml(a.recommendation)}</p>` : ''}${a.trackId ? paragraph(link(`tracks/${a.trackId}`, trackName(a.trackId))) : ''}</div><strong class="trophies">${a.reward?.type === 'perk' ? `${escapeHtml(perks.find((p) => p.id === a.reward.perkId).title)}<span>PERK</span>` : `${a.trophies}<span>trophies</span>`}</strong></li>`;
  add('progress/achievements', { title: 'Achievements', group: 'Progress', icon: 'trophy', intro: 'Every current goal, its exact requirement and its trophy reward. Hidden discoveries stay folded until you choose to reveal them.', aliases: achievements.filter((a) => !a.hidden && !a.calibrationPending).map((a) => a.title).join(' '),
    body: () => `<nav class="jump-links" aria-label="Achievement categories">${Object.entries(game.CATEGORY_LABELS).map(([id, title]) => link(`progress/achievements#${id}`, title)).join('')}${link('progress/achievements#secrets', 'Hidden discoveries')}</nav>`
      + Object.entries(game.CATEGORY_LABELS).map(([id, title]) => section(title, `<ul class="achievement-list">${achievements.filter((a) => a.category === id && !a.hidden && !a.calibrationPending).map(achievementEntry).join('')}</ul>`, id)).join('')
      + `<details class="spoilers" id="secrets"><summary>Reveal hidden discoveries — spoilers</summary><ul class="achievement-list">${achievements.filter((a) => a.hidden && !a.calibrationPending).map(achievementEntry).join('')}</ul></details>`,
    related: ['progress/trophy-road', 'progress/challenges', 'skills/drift-attack', 'skills/flow'] });
  add('cars/stats', { title: 'Car stats', group: 'Cars', icon: 'wheel', intro: 'Six attributes. Eighteen base points per car. Different ways to spend them.',
    body: () => `<dl class="stat-legend">${stats.map((s) => `<div><dt>${escapeHtml(s.label)}</dt><dd>${escapeHtml(s.description)}</dd></div>`).join('')}</dl>`
      + section('Compare the garage', `<p>Base stats before SHIFT or active perk effects. Scroll the table horizontally on a narrow screen.</p><div class="table-scroll" role="region" aria-label="Car attribute comparison" tabindex="0"><table><caption>All cars · base attributes out of 5</caption><thead><tr><th scope="col">Car</th>${stats.map((s) => `<th scope="col">${escapeHtml(s.label)}</th>`).join('')}</tr></thead><tbody>${cars.map((car) => `<tr><th scope="row">${link(carPath(car.id), car.name)}</th>${stats.map((s) => `<td>${car.stats[s.key]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)
      + section('Read the whole build', paragraph('A stat bar is a baseline. SHIFT redistributes attributes, while perks may build a stat or change handling during a lap. Compare the same car in the same state before deciding what helped.')),
    related: ['cars', 'skills/shift', 'perks', 'perks/build-ideas'] });
  add('whats-new', { title: 'What’s new', group: 'Help', icon: 'flag', intro: `TURN ${release.version} · Player-facing milestones.`,
    body: () => [...game.CHANGELOG].reverse().map(({ date, entries }, index) => index < 3
      ? section(date, entries.map(([title, text]) => `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>`).join(''))
      : `<details><summary>${escapeHtml(date)}</summary>${entries.map(([title, text]) => `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>`).join('')}</details>`).join(''),
    related: ['start/getting-started', 'progress/trophy-road', 'perks/perkulator'] });

  // The six sections, in the order a player meets them (#1246). An index lists its
  // pages, or groups them when a section holds two kinds of page.
  const MECHANICS = ['drift', 'boost', 'overcharge', 'lock', 'shift', 'flow', 'drift-attack'];
  const sections = [
    ['start', 'Start', 'flag', 'Your first laps, the controls and the ways to play.', ['start/getting-started', 'start/controls', 'start/drive-by-ear', 'start/tutorials', 'start/rivals', 'start/spectate', 'start/your-turn']],
    ['tracks', 'Tracks', 'map', 'Learn a line, chase a record and find your rhythm on each circuit.', tracks.map((t) => `tracks/${t.id}`)],
    ['cars', 'Cars', 'wheel', 'Find a car by its personality, then inspect the facts.', [...pages.keys()].filter((p) => p.startsWith('cars/') && p !== 'cars/stats')],
    ['perks', 'Perks', 'perk', 'Read the effect, find its original car and build around it.', [['Builds', ['perks/builds', 'perks/perkulator', 'perks/build-ideas']], ['Perks', perks.map((p) => `perks/${p.id}`)]]],
    ['skills', 'Skills', 'drift', 'Learn the action. Understand the timing. Make it work in a lap.', [['Mechanics', MECHANICS.map((id) => `skills/${id}`)], ['Techniques', TECHNIQUES.filter((t) => !MECHANICS.includes(t.id)).map((t) => `skills/${t.id}`)]]],
    ['progress', 'Progress', 'trophy', 'Trophies, unlocks and the goals that earn them.', ['progress/trophy-road', 'progress/achievements', 'progress/challenges']]
  ];
  assert.deepEqual(TECHNIQUES.map((t) => t.id).slice(0, MECHANICS.length), MECHANICS, 'Skills list mechanics first');
  for (const [path, title, sectionIcon, intro, children] of sections) add(path, { title, group: title, icon: sectionIcon, intro, index: true,
    body: () => (Array.isArray(children[0]) ? children.map(([heading, paths]) => section(heading, cards(paths))).join('') : cards(children)),
    related: path === 'cars' ? ['cars/stats', 'perks/builds', 'progress/trophy-road'] : undefined });
  // The compact home is a routing surface, not an encyclopedia article.
  add('', { title: 'TURN Wiki', intro: 'Find your car. Learn the line. Make the next lap count.', home: true,
    body: () => `<div class="home-art" aria-hidden="true">${trackArt('cliffside', true)}${carImage('vintage-racer', true)}${carImage('classic', true)}${carImage('race-future', true)}</div>`
      + searchForm('home-search')
      + section('Start here', cards(['start/getting-started', 'start/controls', 'skills/drift', 'start/drive-by-ear']))
      + section('Explore TURN', cards(sections.map(([path]) => path)))
      + section('Popular', `<nav class="jump-links" aria-label="Popular articles">${['skills/drift', 'skills/boost', 'skills/shift', 'tracks/countryside', 'perks/perkulator'].map((p) => link(p, pages.get(p).title)).join('')}</nav>`) });
  function searchForm(id) {
    return `<form class="search-form" role="search" action="${url('search')}" method="get"><label for="${id}">Search the wiki</label><div><input id="${id}" type="search" name="q" placeholder="Try drift, full tank, Harbor…" maxlength="120"><button type="submit">SEARCH</button></div></form>`;
  }
  add('search', { title: 'Find something', group: 'Search', intro: 'Search titles, descriptions and familiar terms. Or browse every article below.',
    body: () => searchForm('wiki-query') + '<p id="search-status" role="status" aria-live="polite" aria-atomic="true">All articles</p>'
      + `<ul class="search-results">${[...pages.values()].filter((p) => p.path && p.path !== 'search').map((p) => `<li data-search="${escapeHtml(`${p.title} ${p.intro} ${p.aliases || ''} ${p.group}`.toLowerCase())}"><a href="${url(p.path)}"><small>${escapeHtml(p.group)}</small><strong>${escapeHtml(p.title)}</strong><span>${escapeHtml(p.intro)}</span></a></li>`).join('')}</ul>`
      + '<p id="no-results" hidden>No matching articles. Try a shorter term, or browse the sections in the menu.</p><noscript><p>Use your browser’s Find command to search this complete article list.</p></noscript>' });
  const nav = sections.map(([path, title]) => [path, title.toUpperCase()]);
  const footerLinks = ['settings', 'install', 'accessibility', 'terminology', 'whats-new'];
  const logo = '/turn/TURNicon.PNG?icon=20260803-profile-512';
  const themeBoot = `(()=>{let p='system';try{p=localStorage.getItem('turn-theme-v1')||p}catch{}document.documentElement.dataset.theme=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'})();`;
  const rendered = new Map();
  for (const [path, page] of pages) {
    const active = path.split('/')[0];
    const parent = path.includes('/') ? path.split('/')[0] : '';
    const parentTitle = pages.get(parent)?.title;
    const body = page.body();
    const html = `<!doctype html>
<!-- Generated by turn/scripts/build-wiki.mjs. Edit wiki/content.mjs for advice. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(page.title)}${page.home ? '' : ' · TURN Wiki'}</title><meta name="description" content="${escapeHtml(page.intro)}"><link rel="canonical" href="https://enkel.design${url(path)}"><link rel="icon" href="${logo}" type="image/png" sizes="512x512"><script>${themeBoot}</script><link rel="stylesheet" href="/turn/design-tokens.css?build=${release.cacheKey}"><link rel="stylesheet" href="/turn/design-scale.css?build=${release.cacheKey}"><link rel="stylesheet" href="/turn/pre-race.css?build=${release.cacheKey}"><link rel="stylesheet" href="${BASE}wiki.css?build=${release.cacheKey}"><script defer src="${BASE}wiki.js?build=${release.cacheKey}"></script></head>
<body><a class="skip-link" href="#main">Skip to content</a><header class="site-header"><div class="header-bar"><a class="brand" href="${BASE}" aria-label="TURN Wiki home"><img src="${logo}" width="40" height="40" alt=""><span>TURN <small>WIKI</small></span></a><div class="header-actions">${page.home ? '' : `<a class="search-link" href="${url('search')}">SEARCH</a>`}<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="wiki-sections" hidden>MENU</button></div></div><nav class="primary-nav" id="wiki-sections" aria-label="Wiki sections"><ul>${nav.map(([p, title]) => `<li><a href="${url(p)}"${active === p ? (path === p ? ' aria-current="page"' : ' aria-current="true"') : ''}>${title}</a></li>`).join('')}</ul><a class="button play-button" href="/turn/">PLAY TURN</a></nav></header>
<main id="main" tabindex="-1" class="${page.home ? 'home' : page.index ? 'index-page' : 'article-page'}">${page.home ? '' : `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li>${link('', 'Wiki')}</li>${parent && parentTitle ? `<li>${link(parent, parentTitle)}</li>` : ''}<li aria-current="page">${escapeHtml(page.title)}</li></ol></nav>`}<header class="page-heading">${page.mark ? mark(page.mark) : ''}<h1>${escapeHtml(page.title)}</h1><p class="intro">${escapeHtml(page.intro)}</p></header>${body}${page.related ? related(page.related) : ''}</main>
<footer class="site-footer"><div><a class="brand footer-brand" href="${BASE}">TURN WIKI</a><p>Learn it here. Drive it in TURN.</p><small>TURN ${release.version} · ${release.id}</small></div><div class="footer-links">${footerLinks.map((p) => link(p, pages.get(p).title)).join('')}<a href="#main">Back to top</a></div><label class="theme-control" hidden>Appearance<select id="wiki-theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></footer></body></html>\n`;
    rendered.set(`${path ? path + '/' : ''}index.html`, html);
  }
  // Pages that moved in the #1246 revamp keep their old address. It serves the new page's
  // content, so a reader without script still lands on the section asked for; with script it
  // moves on to the new address, #section included. Search engines see the new address only.
  const moved = {
    'getting-started': 'start/getting-started', 'getting-started/controls': 'start/controls', 'getting-started/drive-by-ear': 'start/drive-by-ear',
    builds: 'perks/builds', 'builds/perkulator': 'perks/perkulator', 'builds/ideas': 'perks/build-ideas',
    driving: 'skills', ...Object.fromEntries(TECHNIQUES.map((t) => [`driving/${t.id}`, `skills/${t.id}`])),
    play: 'start', 'play/rivals': 'start/rivals', 'play/spectate': 'start/spectate', 'play/your-turn': 'start/your-turn', 'play/tutorials': 'start/tutorials', 'play/challenges': 'progress/challenges',
    reference: 'progress', 'reference/trophy-road': 'progress/trophy-road', 'reference/achievements': 'progress/achievements', 'reference/car-stats': 'cars/stats',
    'reference/whats-new': 'whats-new', 'reference/accessibility': 'accessibility', 'reference/settings': 'settings', 'reference/terminology': 'terminology', 'reference/install': 'install'
  };
  for (const [from, to] of Object.entries(moved)) {
    assert(!pages.has(from) && pages.has(to), `Wiki redirect ${from} → ${to}`);
    const page = rendered.get(`${to}/index.html`);
    const head = '<html lang="en"><head><meta charset="utf-8">';
    assert(page.includes(head), `Wiki redirect ${from}: page head`);
    rendered.set(`${from}/index.html`, page.replace('<!doctype html>\n', `<!doctype html>\n<!-- Moved to ${url(to)} (#1246) -->\n`)
      .replace(head, `${head}<meta name="robots" content="noindex"><script>location.replace(${JSON.stringify(url(to))} + location.hash)</script>`));
  }
  for (const name of authoredAssets) await fs.access(new URL(`../assets/trophy-road/${name}.svg`, import.meta.url));
  // Fail the build on editorial dead ends, missing shared assets or a stale anchor.
  for (const [name, html] of rendered) {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(ids.length, new Set(ids).size, `Duplicate id in ${name}`);
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (href.startsWith(BASE)) {
        const parsed = new URL(href, 'https://enkel.design');
        if (!parsed.pathname.endsWith('/')) continue;
        const target = rendered.get(parsed.pathname.slice(BASE.length) + 'index.html');
        assert(target, `${name} has a broken wiki link: ${href}`);
        if (parsed.hash) assert(target.includes(`id="${parsed.hash.slice(1)}"`), `${name} has a broken anchor: ${href}`);
      } else if (href.startsWith('/turn/') && !href.endsWith('/')) {
        const pathname = new URL(href, 'https://enkel.design').pathname;
        await fs.access(new URL(pathname.slice(1), ROOT));
      }
    }
  }
  return { rendered, release, counts: { pages: pages.size, cars: cars.length, tracks: tracks.length, perks: perks.length, achievements: achievements.filter((a) => !a.calibrationPending).length } };
}

export async function buildWiki({ write = false } = {}) {
  const { rendered, counts } = await renderWiki();
  let changed = false;
  const previous = JSON.parse(await fs.readFile(new URL('generated-pages.json', WIKI), 'utf8').catch(() => '[]'));
  for (const name of previous.filter((name) => !rendered.has(name))) {
    assert(/^(?:[a-z0-9-]+\/)*index\.html$/.test(name), 'Unsafe generated page path');
    if (write) { await fs.rm(new URL(name, WIKI), { force: true }); changed = true; }
    else assert.fail(`Stale wiki page: ${name}. Run node turn/scripts/release.mjs --write`);
  }
  rendered.set('generated-pages.json', JSON.stringify([...rendered.keys()], null, 2) + '\n');
  for (const [name, expected] of rendered) {
    const target = new URL(name, WIKI);
    const current = await fs.readFile(target, 'utf8').catch(() => '');
    if (current === expected) continue;
    if (!write) assert.fail(`Wiki is stale: ${name}. Run node turn/scripts/release.mjs --write`);
    await fs.mkdir(new URL('./', target), { recursive: true });
    await fs.writeFile(target, expected);
    changed = true;
  }
  return { changed, counts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = await buildWiki({ write: process.argv.includes('--write') });
  console.log(`TURN Wiki ${JSON.stringify(result)}`);
}
