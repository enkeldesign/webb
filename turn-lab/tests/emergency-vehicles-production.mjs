import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getAchievement as getProductionAchievement } from '../../turn/achievements/catalog.js';

const root = process.cwd();
const turnDir = path.join(root, 'turn');
const catalogSource = await fs.readFile(path.join(turnDir, 'vehicle/catalog.js'), 'utf8');
const catalog = await import('../../turn/vehicle/catalog.js');

const expected = new Map([
  ['firetruck', { name: 'Fire Truck', stats: { speed: 2, acceleration: 2, control: 4, drift: 4, boostPower: 1, boostDuration: 5 } }],
  ['police', { name: 'Police Car', stats: { speed: 4, acceleration: 3, control: 3, drift: 2, boostPower: 1, boostDuration: 5 } }],
  ['ambulance', { name: 'Ambulance', stats: { speed: 3, acceleration: 2, control: 3, drift: 4, boostPower: 1, boostDuration: 5 } }]
]);

for (const retired of ['suv-luxury', 'hatchback-sports', 'truck-flat']) {
  assert.equal(catalog.CAR_CATALOG.some((car) => car.id === retired), false, `${retired} must be retired from The Lot`);
}

for (const [id, contract] of expected) {
  const car = catalog.CAR_CATALOG.find((candidate) => candidate.id === id);
  assert.ok(car, `${contract.name} must be in The Lot`);
  assert.equal(car.name, contract.name);
  assert.deepEqual(car.stats, contract.stats);
  assert.equal(catalog.getVehicleStatTotal(car.stats), catalog.VEHICLE_STAT_BUDGET);
  assert.equal(car.stats.boostDuration, 5, `${contract.name} needs a full emergency-service boost tank`);
  assert.equal(car.emergencyService, id);
  assert.equal(car.fixedLivery, true);
  const glb = await fs.readFile(path.join(turnDir, `assets/cars/${id}.glb`));
  assert.equal(glb.toString('utf8', 0, 4), 'glTF');
  assert.ok(glb.length > 10_000, `${id}.glb must contain the vendored Kenney model`);
}

assert.equal(catalog.normalizeVehicleId('suv-luxury'), 'suv');
assert.equal(catalog.normalizeVehicleId('hatchback-sports'), 'police');
assert.equal(catalog.normalizeVehicleId('truck-flat'), 'ambulance');

const mayday = getProductionAchievement('golden-hour');
assert.equal(mayday?.title, 'MAYDAY!');
assert.equal(mayday?.hidden, true);
assert.equal(mayday?.category, 'racing');
assert.equal(mayday?.trophies, 100);
assert.match(mayday?.description || '', /Ambulance/);
assert.match(mayday?.description || '', /30 seconds/);

const [
  carModels,
  emergencyLiveries,
  garage,
  garageCss,
  controls,
  audio,
  maydayAudio,
  airportEmergency,
  maydayPolish,
  maydayHud,
  maydayFinal,
  airportWorldR56,
  trackRegistry,
  license,
  index,
  releaseSource
] = await Promise.all([
  fs.readFile(path.join(turnDir, 'vehicle/car-models.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'vehicle/emergency-livery-models.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'garage/garage.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'garage/garage.css'), 'utf8'),
  fs.readFile(path.join(turnDir, 'ui/gameplay-controls.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'audio/audio-system.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'audio/mayday-audio-r493.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/airport-emergency-r493.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/airport-emergency-r494.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/airport-emergency-r496.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/airport-emergency-r497.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/airport-world-r56.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'tracks/registry.js'), 'utf8'),
  fs.readFile(path.join(turnDir, 'assets/cars/KENNEY-CAR-KIT.md'), 'utf8'),
  fs.readFile(path.join(turnDir, 'index.html'), 'utf8'),
  fs.readFile(path.join(turnDir, 'release.json'), 'utf8')
]);
const release = JSON.parse(releaseSource);

assert.match(carModels, /!car\.fixedLivery/);
assert.match(carModels, /installEmergencyLightRig/);
assert.match(carModels, /THREE\.AdditiveBlending/);
assert.match(carModels, /new THREE\.PointLight\(0xffffff, 0, lightDistance, 2\)/);
assert.match(carModels, /setThreeColor\(pointLight\.color, colorSpec\)/,
  'Emergency point lights should use Display P3 when the renderer supports it');
assert.match(carModels, /makeWideGamutSpec\('#ff3158'\)/);
assert.match(carModels, /makeWideGamutSpec\('#2ab7ff'\)/);
assert.match(carModels, /record\.wideHalo\.visible = active && !rig\.reducedMotion && on/);
assert.match(carModels, /record\.haloMaterial\.opacity = active && on \? \(rig\.reducedMotion \? 0\.42 : 0\.68\) : 0/);
assert.match(carModels, /record\.pointLight\.intensity = active && on \? \(rig\.reducedMotion \? 70 : 110\) : 0/);
assert.match(carModels, /prefers-reduced-motion: reduce/);
assert.match(carModels, /periodMs = reducedMotion \? 1400/);
assert.match(carModels, /globalThis\.__turnBoostActive/);

assert.match(emergencyLiveries, /createBaseCarVisual/);
assert.match(emergencyLiveries, /native-kenney-palette/,
  'Emergency vehicles must keep the livery already authored into the Kenney atlas');
assert.doesNotMatch(emergencyLiveries, /applyFixedEmergencyLivery|turnEmergencyLiveryAccent|BoxGeometry|installSecondaryAccent/,
  'Emergency liveries must not add recolour geometry or procedural panels');
assert.doesNotMatch(emergencyLiveries, /turnEmergencyLightRig|PointLight|AdditiveBlending/);

// GARAGE says a fixed livery is fixed, with no colour inputs to change it.
assert.match(garage, /if \(car\.fixedLivery\) \{[\s\S]*?garage-paint-fixed[\s\S]*?wears its fixed service livery[\s\S]*?\} else if/,
  'GARAGE shows fixed liveries as fixed, without paint controls');
assert.doesNotMatch(garage.match(/if \(car\.fixedLivery\) \{[\s\S]*?\} else if/)[0], /type="color"|colorControl/,
  'A fixed livery offers no colour inputs');
assert.match(garageCss, /\.garage-fixed-swatch/);
assert.doesNotMatch(garage, /installFixedLiveryUiGuard|MutationObserver/,
  'GARAGE must not need a fixed-livery DOM observer');
assert.doesNotMatch(index, /syncFixedLiveryRail|emergencyVehicleNames/,
  'Production index must not contain another fixed-livery DOM observer');

assert.match(airportWorldR56, /airport-world-r53\.js/,
  'The MAYDAY layer must preserve the current real-aircraft Airport world');
assert.match(airportWorldR56, /airport-emergency-r497\.js\?revision=r498-wreck-depth-cache/,
  'The r498 playtest must cache-bust the revised wreck depth');
assert.match(airportWorldR56, /removeMedicalBayJetBridge\(world\)/,
  'The jet bridge in front of the medical H sign must remain removed');
assert.match(airportWorldR56, /nearly\(node\.position\?\.x, -52\)/);
assert.match(airportWorldR56, /nearly\(node\.position\?\.z, -32\)/);
assert.match(trackRegistry, /airport-world-r56\.js\?build=20260815-r498/,
  'Production Airport must cache-bust the r498 MAYDAY layer');
assert.match(trackRegistry, /airport\(\{ scene, samples, trackWidth, runtime \}\)/,
  'Airport world installation must receive the live TURN runtime');

assert.match(airportEmergency, /export const AIRPORT_EMERGENCY_CONFIG/);
assert.match(airportEmergency, /vehicleId: AMBULANCE_ID/);
assert.match(airportEmergency, /TRANSFER_LIMIT_MS = 30_000/);
assert.match(airportEmergency, /MEDICAL_RADIUS = 42/,
  'The medical bay should remain forgiving');
assert.match(airportEmergency, /crashActive !== true/,
  'The Airport crash should happen only once per page session');
assert.match(airportEmergency, /trackId === AIRPORT_TRACK_ID/,
  'The crash trigger must remain Airport-only');
assert.match(airportEmergency, /vehicleId === AMBULANCE_ID/,
  'No other car may trigger the Airport crash');
assert.match(airportEmergency, /detail\?\.valid === true/,
  'Only a valid completed lap may trigger the crash');
assert.match(airportEmergency, /globalThis\.__turnBoostActive === true/,
  'The pickup action must require the Ambulance siren\/Boost to be active near the crash');
assert.match(airportEmergency, /signalSecretAchievement\('golden-hour'/);
assert.match(airportEmergency, /WRECK_TARGET_LENGTH = 62/,
  'The wreck should retain full aircraft scale');
assert.match(airportEmergency, /aircraftMount\.rotation\.x = THREE\.MathUtils\.degToRad\(-20\)/);
assert.match(airportEmergency, /aircraftMount\.rotation\.y = Math\.PI/);
assert.match(airportEmergency, /aircraftMount\.rotation\.z = THREE\.MathUtils\.degToRad\(20\)/);
assert.match(airportEmergency, /makeFlameTongue/,
  'The improved layered crash fire must remain in place');
assert.match(airportEmergency, /THREE\.AdditiveBlending/);
assert.match(airportEmergency, /\[7\.0, 65, 2\.0, 4\.9\]/,
  'The smoke column should stay tall above the full-scale wreck');

assert.match(airportEmergency, /preloadCarModels\(\['firetruck', 'ambulance'\]\)/,
  'Ambulance Airport runs should preload both medical responder models');
assert.doesNotMatch(airportEmergency, /globalThis\.requestIdleCallback\s*\(/,
  'iOS must not defer responder preparation until the finish line');
const aircraftSource = await fs.readFile(new URL('../../turn/tracks/airport-world-r53.js', import.meta.url), 'utf8');
assert.doesNotMatch(aircraftSource, /overflight|airborne/i, 'The distant silhouette must not load a full aircraft model');
assert.match(airportEmergency, /distantAircraft\.visible = false;\s*crashScene\.visible = true;/,
  'The distant plane disappears when the MAYDAY scene appears');
assert.match(aircraftSource, /export async function buildMaydayAircraft[\s\S]*model: 'b787'[\s\S]*const model = source\.clone\(true\)/,
  'The MAYDAY factory must build a separate B787 without reparenting a live plane');
assert.match(airportEmergency, /function mountWreckAircraft[\s\S]*wreckAircraft\.visible = false;[\s\S]*aircraftMount\.add\(wreckAircraft\)/,
  'The staged B787 remains hidden until the rescue event');
assert.match(airportEmergency, /startWreckPrewarm\(\)/,
  'The B787 wreck preparation should start during the first lap');
assert.match(airportEmergency, /renderer\.compileAsync\(staging, camera\)/,
  'MAYDAY-only materials should be asynchronously shader-warmed before the crash reveal');
assert.match(airportEmergency, /setTimeout\(revealCrashVisuals, 120\)/,
  'The prepared crash scene should still reveal after the lap-transition frame');
assert.doesNotMatch(airportEmergency, /aircraftMount\.add\(aircraft\)/,
  'The finish path must not reparent a live plane');
assert.match(airportEmergency, /WRECK_GROUND_Y - bounds\.min\.y/,
  'The tilted wreck must first be fitted to measured geometry before deliberate penetration');
assert.match(airportEmergency, /playMaydayCrashSound\(\);[\s\S]*session\.crashActive = true/,
  'The impact must be requested before crash-state work');
assert.match(airportEmergency, /maydayInfoPlate\(\);[\s\S]*prepareMaydayAudio\(\)/,
  'The MAYDAY info plate should be created before the finish line to avoid first-use DOM work');

assert.match(airportEmergency, /carId: 'firetruck'/,
  'The medical bay needs a Fire Truck responder');
assert.match(airportEmergency, /carId: 'ambulance'/,
  'The medical bay needs an Ambulance responder too');
assert.match(airportEmergency, /const medicalPoint = ambulancePoint\.clone\(\)/,
  'The medical trigger must remain centred on the responder Ambulance');
assert.match(airportEmergency, /function isInsideMedicalBay\(position\)[\s\S]*placement\.medicalPoint/);
assert.match(airportEmergency, /renderScene\.onBeforeRender = function airportEmergencyFrame/,
  'MAYDAY logic must keep running after the wreck leaves the camera frustum');

const responderLightStart = airportEmergency.indexOf('function updateResponderLights(rig)');
const responderLightEnd = airportEmergency.indexOf('\n\nfunction primitiveGroup', responderLightStart);
assert.ok(responderLightStart >= 0 && responderLightEnd > responderLightStart,
  'The MAYDAY responder-light updater must remain available for the LOW GRAPHICS regression');
const responderLightSource = airportEmergency.slice(responderLightStart, responderLightEnd);
const updateResponderLights = Function(
  'performance',
  'session',
  `"use strict"; return (${responderLightSource});`
)({ now: () => 100 }, { crashActive: true, resolved: false });
const lowGraphicsRecord = {
  index: 0,
  lamp: { visible: false },
  halo: { visible: false },
  wideHalo: { visible: false },
  material: { opacity: 0 },
  haloMaterial: { opacity: 0 },
  wideHaloMaterial: { opacity: 0 },
  pointLight: null
};
assert.doesNotThrow(() => updateResponderLights({
  lastFrameAt: -Infinity,
  periodMs: 840,
  reducedMotion: false,
  lamps: [lowGraphicsRecord]
}), 'MAYDAY responder rendering must tolerate LOW GRAPHICS omitting PointLights');
assert.equal(lowGraphicsRecord.lamp.visible, true,
  'The visible LOW GRAPHICS responder lamp still updates without a real PointLight');

assert.match(airportEmergency, /PATIENT ON BOARD · MEDICAL BAY · 30 SECONDS/);
assert.doesNotMatch(airportEmergency, /FOLLOW THE SIRENS/);
assert.match(airportEmergency, /\.turn-mayday-info-plate[\s\S]*top: max\(12px, calc\(env\(safe-area-inset-top\) \+ 7\.5px\)\)[\s\S]*border: 2\.25px solid var\(--turn-outline\)[\s\S]*box-shadow: 3\.75px 3\.75px 0 var\(--turn-shadow-color\)/,
  'The base MAYDAY info plate should retain the established card treatment');
assert.match(airportEmergency, /new THREE\.BoxGeometry\(10\.4, 6\.4, 0\.65\)/,
  'The terminal H plate should cover the window it occupies');
assert.match(airportEmergency, /sign\.position\.set\(0, 8\.7, 12\.72\)/);

assert.match(airportEmergency, /runtime\?\.getRight\?\.\(\)/);
assert.match(airportEmergency, /updateMaydayFire\(\{[\s\S]*placement\.crashPoint/,
  'The continuous fire source must point at the exact crash trigger');
assert.match(airportEmergency, /updateMaydayResponderSiren\(\{[\s\S]*placement\.medicalPoint/,
  'The responder siren source must point at the exact medical trigger');
assert.doesNotMatch(airportEmergency, /const source = firetruckTurn/,
  'The guide siren must not alternate between visual responder positions');
assert.match(airportEmergency, /marker\.textContent = kind === 'medical' \? 'H' : '🔥'/);
assert.match(airportEmergency, /sessionPersistent: true/);
assert.match(airportEmergency, /clearsOnPageReload: true/);
assert.doesNotMatch(airportEmergency, /localStorage|sessionStorage/);

assert.match(maydayPolish, /airport-emergency-r493\.js\?revision=r493/,
  'The corrected stereo and medical-door layer must remain underneath r496/r497');
assert.match(maydayPolish, /cameraRight\.set\(1, 0, 0\)\.applyQuaternion\(camera\.quaternion\)/,
  'Stereo direction must keep using actual camera screen-right');
assert.match(maydayPolish, /-Number\(physicsRight\.x \|\| 0\)/,
  'The no-camera fallback must retain corrected screen-relative handedness');
assert.match(maydayPolish, /const WRECK_PENETRATION_Y = 4\.40/,
  'The final calibration should build from the corrected r494 baseline rather than rewrite it');
assert.match(maydayPolish, /mount\.position\.y -= WRECK_PENETRATION_Y/);
assert.match(maydayPolish, /Airport MAYDAY medical entrance/,
  'The medical bay needs a permanent facade entrance beside the H sign');
assert.match(maydayPolish, /const MEDICAL_WINDOW_X = 12\.5/,
  'The medical entrance should use the actual adjacent window centreline');
assert.match(maydayPolish, /const MEDICAL_WINDOW_Z = 12\.25/);
assert.match(maydayPolish, /const replacedWindow = terminal\.children\.find/,
  'The door should replace the existing terminal window instead of overlaying it');
assert.match(maydayPolish, /terminal\.remove\(replacedWindow\)/);
assert.match(maydayPolish, /new THREE\.BoxGeometry\(6\.8, 7\.4, 0\.72\)/,
  'The medical entrance should keep the approved playtest proportions');
assert.match(maydayPolish, /entrance\.position\.set\(MEDICAL_WINDOW_X, 0, 12\.68\)/,
  'The door should align exactly with the window bay it replaces');

assert.match(maydayHud, /airport-emergency-r494\.js\?revision=r496-hud-depth/,
  'r496 must explicitly cache-bust its calibrated parent layer');
assert.match(maydayHud, /const TARGET_WRECK_PENETRATION_Y = 10\.5/,
  'r497 should build from the tested r496 wreck depth');
assert.match(maydayHud, /mount\.position\.y -= EXTRA_WRECK_PENETRATION_Y/,
  'r496 must apply only the additional depth beyond the r494 baseline');
assert.match(maydayHud, /var\(--turn-action-danger, #ff6b6b\)/,
  'MAYDAY instructions and unlock toast must use the danger design token');
assert.match(maydayHud, /bottom: calc\(clamp\(69px, 20vh, 112\.5px\) \+ 28\.5px\)/,
  'MAYDAY messages should sit immediately above the boost HUD');
assert.match(maydayHud, /turn:achievements-updated/);
assert.match(maydayHud, /unlocked\.includes\('golden-hour'\)/,
  'Only the MAYDAY unlock should receive the danger achievement-toast treatment');

assert.match(maydayFinal, /airport-emergency-r496\.js\?revision=r497-depth-fire/,
  'r497 must preserve and cache-bust the approved r496 HUD behavior');
assert.match(maydayFinal, /const TARGET_WRECK_PENETRATION_Y = 16\.0/,
  'The r498 playtest should lower the B787 another four world units from the tested r497 result');
assert.match(maydayFinal, /const FIRE_SCALE = 1\.7/,
  'The crash fire should remain materially larger against the full-scale B787');
assert.match(maydayFinal, /fire\.scale\.setScalar\(FIRE_SCALE\)/,
  'The larger fire should reuse the existing layered animated fire group');
assert.match(maydayFinal, /mount\.position\.y -= EXTRA_WRECK_PENETRATION_Y/,
  'The final wreck calibration should apply the revised 16-unit target');

assert.match(maydayAudio, /export function playMaydayCrashSound/);
assert.match(maydayAudio, /playDistortedNoise\(now \+ 0\.015, 3\.05/,
  'The aircraft impact should last about three seconds');
assert.match(maydayAudio, /export function updateMaydayFire/);
assert.match(maydayAudio, /fireSource\.loop = true/,
  'Crash fire guidance must be a continuous loop with no pulse gaps');
assert.match(maydayAudio, /export function updateMaydayResponderSiren/);
assert.match(maydayAudio, /Math\.floor\(now \/ 0\.58\) % 2 === 0 \? 430 : 570/,
  'The medical guide must use TURN\'s existing Fire Truck 430\/570 Hz siren skid');
assert.match(maydayAudio, /responderSirenTone\.type = 'triangle'/);
assert.match(maydayAudio, /responderSirenHarmonic\.type = 'sine'/);
assert.match(maydayAudio, /responderSirenFilter\.frequency\.value = 1800/);
assert.match(maydayAudio, /createStereoPanner/,
  'MAYDAY world audio should preserve left/right direction when supported');
assert.match(maydayAudio, /__turnAudioPreferences\?\.getSettings/,
  'The supplemental rescue audio must respect TURN audio-off preferences');

for (const [html, target] of [
  [index, `/turn/vehicle/emergency-livery-models.js?revision=r223-training-car-taxi&build=${release.cacheKey}`]
]) {
  assert.match(
    html,
    new RegExp(`"\\.\\/vehicle\\/car-models\\.js\\?build=20260720-r19": "${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`)
  );
  assert.match(
    html,
    new RegExp(`"\\.\\/vehicle\\/car-models\\.js\\?build=20260720-r22": "${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`)
  );
}

assert.match(controls, /vehicleId: runtimeState\?\.vehicleId/);
assert.match(audio, /EMERGENCY_SERVICE_BY_VEHICLE_ID/);
assert.match(audio, /installEmergencySirenGraph/);
assert.match(audio, /emergencySirenFrequency/);
assert.match(audio, /sirenActive = boostActive/);
assert.match(license, /Creative Commons CC0 1\.0 Universal/);

console.log('TURN emergency vehicles and MAYDAY r498 wreck-depth calibration passed.');
