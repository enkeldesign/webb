import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { trophyRoadDetailPlacement } from '../turn/achievements/view.js';
import {
  ICONS,
  TRACK_IDS,
  getAchievement
} from '../turn/achievements/catalog.js';
import {
  ICONS as PRESENTATION_ICONS,
  TRACK_IDS as PRESENTATION_TRACK_IDS,
  getAchievement as getPresentationAchievement
} from '../turn/achievements/catalog.js';
import {
  TROPHY_ROAD_REWARDS,
  TROPHY_ROAD_REWARD_ICONS
} from '../turn/progression/trophy-road.js';
import {
  TROPHY_ROAD_REWARD_ICONS as PRESENTATION_TROPHY_ROAD_REWARD_ICONS,
  getTrophyRoadReward as getPresentationTrophyRoadReward
} from '../turn/progression/trophy-road.js';
import {
  TRACK_ICON_ASSETS,
  TRACK_ICON_MARKUP
} from '../turn/ui/track-icons.js';
import {
  AUTHORED_DRIFT_ICON,
  AUTHORED_PAINT_ICON,
  AUTHORED_SAFETY_ICON,
  FLOW_ICON,
  SIREN_ICON
} from '../turn/ui/authored-icons.js';

const [
  view,
  feedback,
  showcase,
  styles,
  productionIndex,
  homeRewardReplay,
  trophyRoadPerksFacade,
  garageSource,
  homeSource,
  ...trackIconSources
] = await Promise.all([
  fs.readFile(new URL('../turn/achievements/view.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/achievements/trophy-road-feedback.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/achievements/trophy-road-showcase.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/progression/trophy-road.css', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/index.html', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/achievements/home-reward-replay-r225.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/progression/trophy-road.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/garage/garage.js', import.meta.url), 'utf8'),
  fs.readFile(new URL('../turn/m8-home.js', import.meta.url), 'utf8'),
  ...TRACK_IDS.map((trackId) => fs.readFile(
    new URL(`../turn/assets/trophy-road/${trackId}.svg`, import.meta.url),
    'utf8'
  ))
]);

assert.deepEqual(trophyRoadDetailPlacement({
  rowRect: { top: 120, bottom: 220 },
  mapRect: { left: 40, right: 960 },
  detailHeight: 130,
  viewportWidth: 1000,
  viewportHeight: 700
}), {
  placement: 'below',
  top: 228,
  left: 40,
  width: 920
}, 'A selected row with room beneath it must anchor the reward modal below');

assert.deepEqual(trophyRoadDetailPlacement({
  rowRect: { top: 480, bottom: 580 },
  mapRect: { left: -20, right: 1040 },
  detailHeight: 150,
  viewportWidth: 1000,
  viewportHeight: 640
}), {
  placement: 'above',
  top: 322,
  left: 10,
  width: 980
}, 'A lower selected row must place the modal above and clamp it to viewport edges');

assert.equal(ICONS.drift, AUTHORED_DRIFT_ICON,
  'Achievement DRIFT artwork must come from the shared authored SVG source');
assert.equal(ICONS.safety, AUTHORED_SAFETY_ICON,
  'Achievement SAFETY artwork must come from the shared authored SVG source');
// #1267: EMERGENCY and FLOW have one form each, shared by Achievements and Trophy Road.
assert.equal(ICONS.siren, SIREN_ICON, 'Achievement EMERGENCY artwork must come from the shared source');
assert.equal(TROPHY_ROAD_REWARD_ICONS.emergency, SIREN_ICON, 'Trophy Road EMERGENCY must use the same form as the achievement');
assert.equal(ICONS.flow, FLOW_ICON, 'Achievement FLOW artwork must come from the shared source');
assert.equal(TROPHY_ROAD_REWARD_ICONS.flow, FLOW_ICON, 'Trophy Road FLOW must use the same form as the achievement');
assert.equal(getAchievement('turn-tutorial')?.icon, 'flag', 'TURN TUTORIAL uses the FLAG icon');
assert.equal(ICONS.route, undefined, 'The retired route icon has no remaining users');
assert.match(AUTHORED_PAINT_ICON, /<g fill="currentColor" stroke="currentColor" stroke-width="\d+" stroke-linejoin="round">/,
  'PAINTJOB softens its traced corners with a round-joined outline');
assert.doesNotMatch(ICONS.restart, /M4 9V4l4 3/, 'TAKE IT FROM THE TOP no longer uses the detached arrow');
assert.match(ICONS.level, /rotate\(-16 12 12\)[\s\S]*M2\.2 11\.3h19\.2/,
  'LEVEL HEAD shows a tilted phone whose horizon stays level');
assert.equal(getAchievement('level-head')?.icon, 'level');
assert.equal(getAchievement('around-the-turn')?.icon, 'safety');
assert.equal(getAchievement('on-course-of-course')?.icon, 'safety',
  'ON COURSE, OF COURSE belongs to the SAFETY artwork family');
for (const trackId of TRACK_IDS) {
  assert.equal(getAchievement(`${trackId}-safety`)?.icon, 'safety',
    `${trackId} SAFETY must use the shared SAFETY artwork`);
}
assert.equal(TROPHY_ROAD_REWARD_ICONS.drift, AUTHORED_DRIFT_ICON,
  'The DRIFT ATTACK Trophy Road reward must reuse the authored DRIFT SVG');
assert.equal(TROPHY_ROAD_REWARD_ICONS.paint, AUTHORED_PAINT_ICON,
  'The PAINTJOB Trophy Road reward must reuse the optimized authored spray-can SVG');
assert.match(AUTHORED_DRIFT_ICON, /currentColor/);
assert.match(AUTHORED_SAFETY_ICON, /currentColor/);
assert.match(AUTHORED_PAINT_ICON, /currentColor/);
assert.match(AUTHORED_DRIFT_ICON, /aria-hidden="true"/);
assert.match(AUTHORED_SAFETY_ICON, /aria-hidden="true"/);
assert.match(AUTHORED_PAINT_ICON, /aria-hidden="true"/);
assert.match(AUTHORED_PAINT_ICON, /viewBox="150 160 700 1335"/,
  'The supplied PAINTJOB artwork must use its cropped production viewBox instead of the oversized source canvas');
assert.doesNotMatch(AUTHORED_PAINT_ICON, /<\?xml|<!DOCTYPE|width="958px"|height="1571px"|fill="#(?:000000|ffffff)"/i,
  'The production PAINTJOB icon must drop source-document boilerplate, fixed dimensions and hard-coded black/white fills');
assert.doesNotMatch(AUTHORED_DRIFT_ICON, /mask/i);
assert.doesNotMatch(AUTHORED_SAFETY_ICON, /mask/i);
assert.doesNotMatch(AUTHORED_PAINT_ICON, /mask/i);

const trustYourEarsIcon = getAchievement('trust-your-ears')?.icon;
assert.equal(trustYourEarsIcon, 'blind');
for (const achievementId of ['drive-by-ear', 'listen-closely', 'beyond-sight']) {
  assert.equal(getAchievement(achievementId)?.icon, trustYourEarsIcon,
    `${achievementId} must use the same non-visual-driving icon as TRUST YOUR EARS`);
}

assert.deepEqual(PRESENTATION_TRACK_IDS, TRACK_IDS,
  'The track-icon presentation catalog must preserve the canonical track set');
for (const [index, trackId] of TRACK_IDS.entries()) {
  const iconKey = `track-${trackId}`;
  assert.equal(getPresentationAchievement(`${trackId}-winner`)?.icon, iconKey,
    `${trackId.toUpperCase()} WINNER must use its own track pictogram`);
  assert.equal(PRESENTATION_ICONS[iconKey], TRACK_ICON_MARKUP[trackId],
    `${trackId} achievement artwork must reuse the shared track icon source`);
  assert.equal(TRACK_ICON_ASSETS[trackId], `/turn/assets/trophy-road/${trackId}.svg`);
  assert.match(trackIconSources[index], /<svg[^>]+viewBox=/,
    `${trackId} track pictogram must remain a vector SVG`);
  assert.match(trackIconSources[index], /currentColor/,
    `${trackId} track pictogram must inherit the surface colour`);
  assert.doesNotMatch(trackIconSources[index], /<image\b|data:image|\.png|\.jpe?g/i,
    `${trackId} track pictogram must not embed raster artwork`);
}
assert.equal(getPresentationAchievement('an-army-of-me')?.icon, 'trophy',
  'AN ARMY OF ME must use the TROPHY icon');
assert.equal(getPresentationAchievement('your-own-rival')?.icon, 'flag',
  'YOUR OWN RIVAL must use the FLAG icon');
assert.equal(getPresentationAchievement('charge-through-it')?.icon, 'drift',
  'CHARGE THROUGH IT must use the authored DRIFT icon');
assert.equal(getPresentationAchievement('catch-the-charge')?.icon, 'safety',
  'CATCH THE CHARGE must use the authored SAFETY icon');
assert.equal(PRESENTATION_ICONS.drift, AUTHORED_DRIFT_ICON);
assert.equal(PRESENTATION_ICONS.safety, AUTHORED_SAFETY_ICON);

// A difficulty-tier reward shows the authored pictograms of every track it unlocks.
for (const rewardId of ['medium-tracks', 'advanced-tracks', 'expert-tracks']) {
  const reward = getPresentationTrophyRoadReward(rewardId);
  const markup = PRESENTATION_TROPHY_ROAD_REWARD_ICONS[reward.icon];
  assert.equal(reward.trackIds.length, rewardId === 'expert-tracks' ? 3 : 2);
  let position = -1;
  for (const trackId of reward.trackIds) {
    const next = markup.indexOf(TRACK_ICON_MARKUP[trackId]);
    assert.ok(next > position, `${rewardId} must show the ${trackId} pictogram, in catalog order`);
    position = next;
  }
}

const release = JSON.parse(await fs.readFile(new URL('../turn/release.json', import.meta.url), 'utf8'));
for (const document of [productionIndex]) {
  const imports = JSON.parse(document.match(/<script type="importmap">\s*([\s\S]*?)\s*<\/script>/)[1]).imports;
  for (const pathname of ['/turn/achievements/catalog.js', '/turn/progression/trophy-road.js']) {
    assert.equal(imports[pathname], `${pathname}?build=${release.cacheKey}`,
      `${pathname} is one canonical module, carrying the authored track icons, on the current build`);
  }
  assert.ok(!Object.keys(imports).some((specifier) => /\/(achievements\/catalog|progression\/trophy-road)\.js\?revision=/.test(specifier)),
    'No revision alias may route achievements or Trophy Road consumers to a second module instance');
}
for (const [name, source] of [['Home reward replay', homeRewardReplay], ['Reward-detail rehydration', feedback]]) {
  assert.match(source, /from '\.\.\/progression\/trophy-road\.js'/,
    `${name} must import the one canonical Trophy Road module that carries the authored track icons`);
}
assert.match(trophyRoadPerksFacade, /TRACK_ICON_MARKUP\[trackId\]/,
  'Trophy Road itself owns the authored track icon presentation');
assert.match(homeSource, /trackIcon: trackIconMarkup\(trackId\)/,
  'GARAGE receives the chosen track pictogram from ROADBOOK instead of owning duplicate state');
assert.match(garageSource, /<span class="turn-pr-icon" aria-hidden="true">\$\{trackIcon\}<\/span>/,
  'The chosen-track pictogram in the GARAGE dock stays decorative beside the track name');

assert.match(view, /data-trophy-road-detail-layer hidden/);
assert.match(view, /role="dialog"[\s\S]*aria-modal="true"[\s\S]*aria-labelledby="turnTrophyRoadDetailTitle"/,
  'Reward details must be exposed as a labelled modal within the one Achievements top-layer dialog');
assert.match(view, /data-trophy-road-detail-close aria-label="Close reward details"/);
assert.match(view, /data-trophy-reward="\$\{reward\.id\}"[\s\S]*aria-haspopup="dialog"[\s\S]*aria-controls="turnTrophyRoadDetailDialog"/,
  'Every reward control must announce that it opens the detail dialog');
assert.match(view, /if \(event\.target === trophyRoadDetailLayer\) closeTrophyRoadDetail\(\)/,
  'Clicking outside the reward paper must close it');
assert.match(view, /event\.key === 'Escape'[\s\S]*closeTrophyRoadDetail\(\)/,
  'Escape must close reward details before closing Achievements');
assert.match(view, /achievementsCard\.inert = true/,
  'The underlying Achievements content must be inert while reward details are modal');
assert.match(view, /selectedRewardMarker\(\)\?\.focus\(\{ preventScroll: true \}\)/,
  'Closing reward details must restore focus to the selected reward');
assert.match(view, /row\.getBoundingClientRect\(\)[\s\S]*trophyRoadMap\.getBoundingClientRect\(\)/,
  'Placement must be measured from the selected reward row and the road map');
assert.match(view, /horizontalPlacement[\s\S]*--turn-trophy-road-detail-width[\s\S]*detailHeight: trophyRoadDetail\.getBoundingClientRect\(\)\.height/,
  'The modal must establish its final road width before measuring wrapped content height');
assert.match(view, /<span>TROPHY ROAD<\/span>/);
assert.doesNotMatch(view, /TROPHY ROAD\s+2|turn-achievements-percent|>COMPLETION</,
  'The current UI must use the plain Trophy Road name and trophies rather than a competing percentage');

assert.match(styles, /\.turn-trophy-road-detail-layer \{[\s\S]*position: fixed/);
assert.match(styles, /\.turn-trophy-road-detail \{[\s\S]*top: var\(--turn-trophy-road-detail-top[^;]*;[\s\S]*left: var\(--turn-trophy-road-detail-left/);
assert.match(styles, /\.turn-trophy-road-detail-layer \{[\s\S]*touch-action: pan-y/,
  'Compact reward details must remain vertically scrollable on touch devices');
assert.doesNotMatch(styles, /\.turn-trophy-road-detail(?:-layer)?[^}]*animation(?:-name)?:/,
  'The modal and its placement must not add a continuous animation path');

assert.match(feedback, /function renderedSelection\(\)/,
  'The enhanced Trophy Road must adopt the reward selected by the canonical view');
assert.match(feedback, /trophy-road-showcase\.js\?revision=r253-supercar-release/,
  'The reward preview must use the current vehicle catalog through a fresh module identity');
assert.match(feedback, /trophy-road-r157\.css\?build=\$\{buildKey\}-r244-reward-toast-guide/,
  'The detail enhancement must share the current serpentine stylesheet identity');
assert.match(feedback, /syncRenderedSelection: \(\) => preserveUserSelection\(\{ adoptRendered: true \}\)/,
  'Opening Achievements must preserve the already rendered first reward card');
assert.doesNotMatch(feedback, /homeTrigger\?\.addEventListener\('click', resetView\)/,
  'The Home trigger must not clear the detail card after the canonical view opens it');
assert.doesNotMatch(feedback, /raceTrigger\?\.addEventListener\('click', resetView\)/,
  'The race trigger must not clear the detail card after the canonical view opens it');
assert.match(feedback, /queueMicrotask\(\(\) => \{[\s\S]*preserveUserSelection\(\{ adoptRendered \}\)/,
  'Reward synchronization must run after the canonical click renderer has replaced the card DOM');
assert.match(feedback, /if \(reward\.type !== 'vehicle' && reward\.type !== 'vehicle-pack'\) \{[\s\S]*showcase\.clear\(\);[\s\S]*restoreStaticRewardIcon\(reward, host\)/,
  'Only vehicle rewards may start WebGL; tracks, features, perks and scoring systems restore static artwork');
assert.match(feedback, /host\.innerHTML = icon/,
  'The selected line-art reward must be rehydrated even if the previous canvas removed its contents');
assert.match(feedback, /if \(summary\.detailLayer\.hidden \|\| !reward \|\| !host\) \{[\s\S]*showcase\.clear\(\)/,
  'A closed reward modal must not leave the 3D showcase rendering');
assert.match(feedback, /turn:trophy-road-detail-closed[\s\S]*handleDetailClosed/,
  'Closing the reward modal must release its showcase');
assert.doesNotMatch(feedback, /requestAnimationFrame|scrollLeft|scrollBy|scrollWidth|clientWidth/,
  'The complete road grid must not retain carousel geometry or an animation-frame layout path');

const vehicleRewards = TROPHY_ROAD_REWARDS.filter((reward) => (
  reward.type === 'vehicle' || reward.type === 'vehicle-pack'
));
for (const reward of vehicleRewards) {
  const keyPattern = reward.id.includes('-')
    ? `['\"]${reward.id}['\"]`
    : `(?:['\"]${reward.id}['\"]|${reward.id})`;
  assert.match(showcase, new RegExp(`${keyPattern}\\s*:\\s*Object\\.freeze\\(\\[`),
    `${reward.id} must have a 3D Trophy Road reward-description showcase`);
}
assert.match(showcase, /supercar:\s*Object\.freeze\(\[[\s\S]*carId: 'supercar'/,
  'The 2300 SUPERCAR reward must load the actual Supercar vehicle model rather than stop at its line-art icon');

console.log('TURN Trophy Road anchored reward modal, shared track icons, chosen-track GARAGE cue and complete vehicle showcase coverage passed.');
