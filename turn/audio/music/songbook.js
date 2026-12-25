import { assertTrackConfigCoverage } from '../../tracks/definitions.js';
import { MENU_SONG } from './menu-theme.js?revision=r197-audio-mix';
import { COUNTRYSIDE_SONG } from './countryside.js?revision=r197-audio-mix';
import { AIRPORT_SONG } from './airport.js?revision=r209-paper-skies';
import { CLIFFSIDE_SONG } from './cliffside.js?revision=r212-open-horizon-final';
import { HARBOR_SONG } from './harbor.js?revision=r211-breakwater';
import { MIDNIGHT_CITY_SONG } from './midnight-city.js?revision=r197-audio-mix';
import { MOUNTAIN_SONG } from './mountain.js?revision=r214-mountain-ccttbb';
import { POLARIS_SONG } from './polaris.js';

export { MENU_SONG };

// BEACHFRONT and DEAD CANYON deliberately reuse the CLIFFSIDE and MOUNTAIN songs.
export const TRACK_SONGS = Object.freeze({
  countryside: COUNTRYSIDE_SONG,
  cliffside: CLIFFSIDE_SONG,
  lowlands: COUNTRYSIDE_SONG,
  airport: AIRPORT_SONG,
  beachfront: CLIFFSIDE_SONG,
  savanna: AIRPORT_SONG,
  harbor: HARBOR_SONG,
  'dead-canyon': MOUNTAIN_SONG,
  caldera: HARBOR_SONG,
  'midnight-city': MIDNIGHT_CITY_SONG,
  mountain: MOUNTAIN_SONG,
  polaris: POLARIS_SONG
});
assertTrackConfigCoverage(TRACK_SONGS, 'track music');

export const SONGBOOK = Object.freeze([
  MENU_SONG,
  COUNTRYSIDE_SONG,
  AIRPORT_SONG,
  CLIFFSIDE_SONG,
  HARBOR_SONG,
  MIDNIGHT_CITY_SONG,
  MOUNTAIN_SONG,
  POLARIS_SONG
]);

export function songForTrack(trackId) {
  return TRACK_SONGS[trackId] || COUNTRYSIDE_SONG;
}
