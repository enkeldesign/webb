// Track selection also changes on the way into GARAGE. Only an ordinary start
// pairs a track with the car, paint and SHIFT setting it actually raced with.
import { TRACK_IDS } from '../tracks/definitions.js';
import { getCarDefinition, getEffectiveVehicleStats, normalizeVehicleSelection } from '../vehicle/catalog.js';
import { isFeatureUnlocked, isPaintUnlocked, isTrackUnlocked, isVehiclePerkUnlocked, isVehicleUnlocked } from '../progression/trophy-road.js';
import { loadVehicleShiftProfile, shiftedVehicleStats, vehicleShiftAmount } from '../vehicle/shift-profile.js';

export const LAST_RACE_KEY = 'turn-last-race-v1';
let unsaved = null;

export function raceSetup(trackId, selection) {
  const { carId } = selection;
  const amount = vehicleShiftAmount(carId, isVehiclePerkUnlocked(carId));
  const profile = isFeatureUnlocked('vehicle-shift')
    ? loadVehicleShiftProfile(carId, getEffectiveVehicleStats(selection), undefined, amount) : null;
  const shift = profile?.enabled ? { amount, reducedStats: profile.reducedStats } : null;
  return { trackId, selection, shift };
}

export function rememberRace(setup) {
  try {
    localStorage.setItem(LAST_RACE_KEY, JSON.stringify(setup));
    unsaved = null;
  } catch {
    unsaved = setup;
  }
}

export function lastRace() {
  try {
    return restorableRace(unsaved || JSON.parse(localStorage.getItem(LAST_RACE_KEY)));
  } catch {
    return null;
  }
}

// Never silently substitute the starter car, first track or a different paint.
// Rebuild SHIFT from the current stats and unlocks, never from saved tuning.
export function restorableRace(setup) {
  if (!TRACK_IDS.includes(setup?.trackId) || !isTrackUnlocked(setup.trackId)) return null;
  const { trackId, selection, shift } = setup;
  const normalized = normalizeVehicleSelection(selection);
  const { carId, color, secondaryColor } = normalized;
  if (selection?.carId !== carId || selection.color !== color || selection.secondaryColor !== secondaryColor
    || !isVehicleUnlocked(carId)) return null;
  const car = getCarDefinition(carId);
  if ((color !== car.defaultColor || secondaryColor !== car.defaultSecondaryColor) && !isPaintUnlocked()) return null;
  if (shift === null) return { trackId, selection: normalized, shift: null };
  const amount = vehicleShiftAmount(carId, isVehiclePerkUnlocked(carId));
  if (shift?.amount !== amount || !isFeatureUnlocked('vehicle-shift') || shift.reducedStats?.length !== 3) return null;
  if (!shiftedVehicleStats(getEffectiveVehicleStats(normalized), shift.reducedStats, amount)) return null;
  return { trackId, selection: normalized, shift: { amount, reducedStats: shift.reducedStats } };
}
