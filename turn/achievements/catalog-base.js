import { TROPHY_ICON } from '../progression/trophy-road.js';
// Internal foundation for TURN's production achievement catalog.
// Runtime code should import ./catalog.js; this file intentionally contains only
// the base achievements that the production catalog extends.
import {
  TIME_TRIALS,
  TIME_TRIAL_ACHIEVEMENT_IDS
} from './time-trials.js?revision=r166-bella-records';
import { SECRET_ACHIEVEMENTS } from './secret-catalog.js?revision=r181-hatchback-rally';
import {
  TRACK_IDS as PRODUCTION_TRACK_IDS,
  TRACK_NAMES as PRODUCTION_TRACK_NAMES
} from '../tracks/definitions.js';

export const TRACK_IDS = PRODUCTION_TRACK_IDS;

export const TRAINING_CAR_ID = 'classic';
export const POLICE_CAR_ID = 'police';
export const MIDNIGHT_CITY_ID = 'midnight-city';

export const CATEGORY = Object.freeze({
  ONBOARDING: 'onboarding',
  WAYS_TO_PLAY: 'ways-to-play',
  EXPLORATION: 'exploration',
  RACING: 'racing',
  SCORING: 'scoring',
  TIME_TRIALS: 'time-trials'
});

export const CATEGORY_LABELS = Object.freeze({
  [CATEGORY.ONBOARDING]: 'Getting started',
  [CATEGORY.WAYS_TO_PLAY]: 'Ways to play',
  [CATEGORY.EXPLORATION]: 'Exploration',
  [CATEGORY.RACING]: 'Racing',
  [CATEGORY.SCORING]: 'Scoring',
  [CATEGORY.TIME_TRIALS]: 'Time trials'
});

export const TRACK_NAMES = PRODUCTION_TRACK_NAMES;

export const VEHICLE_NAMES = Object.freeze({
  convertible: 'AWD',
  classic: 'Learner Car',
  'vintage-racer': 'Vintage Racer',
  'toy-racer': 'Rally Racer',
  'monster-truck': 'Monster Truck',
  'race-future': 'Future Racer',
  race: 'Race Car',
  'sedan-sports': 'Sports Car',
  compact: 'Compact',
  sedan: 'Sedan',
  suv: 'SUV',
  firetruck: 'Fire Truck',
  police: 'Police Car',
  ambulance: 'Ambulance',
  truck: 'Truck',
  van: 'Van'
});

function symbol(path) {
  return `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="${path}"/></svg>`;
}

export const ICONS = Object.freeze({
  flag: symbol('M4 28V4m0 1c9-7 13 5 24-1l-4 7 4 7c-10 6-14-6-24 0M1 28h8'),
  restart: symbol('M5 13A12 12 0 1 1 6 23M4 5v9h9M16 10v7l5 3'),
  charge: '<svg viewBox="0 0 24 24"><path d="M7 4h8v16H7Z"></path><path d="M9 2h4"></path><path d="m13 7-3 5h3l-2 5"></path><path d="M18 9c2 1 3 3 3 5"></path></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M4 8h10c3 0 3-4 0-4-2 0-2 2-2 2"></path><path d="M3 12h14c4 0 4 6 0 6-2 0-3-2-2-3"></path><path d="M5 16h6"></path></svg>',
  drift: '<svg viewBox="0 0 24 24"><path d="M4 5c8 1 11 5 10 14"></path><path d="M10 4c8 2 11 7 9 15"></path><path d="M3 9h3M8 12h3M12 16h3M16 20h3"></path></svg>',
  spectate: symbol('M2 16q14-21 28 0-14 21-28 0zm19 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0z'),
  rival: '<svg viewBox="0 0 24 24"><path d="M3 15h8l2-5h5l3 5v4h-2"></path><path d="M5 19H3v-4"></path><circle cx="7" cy="19" r="2"></circle><circle cx="17" cy="19" r="2"></circle><path d="M4 10h6l1-3h4"></path></svg>',
  level: '<svg viewBox="0 0 24 24"><rect x="2.75" y="5.75" width="18.5" height="12.5" rx="2.5" transform="rotate(-16 12 12)"></rect><path d="M2.2 11.3h19.2"></path><path d="M10.6 11.3h4l2.7 5.68-8.9 2.55ZM12.35 12.7h.6v.7h-.6ZM12.3 14.1h.8v.9h-.8ZM12.25 15.7h1v1.2h-1Z" fill="currentColor" fill-rule="evenodd" stroke="none"></path></svg>',
  wheel: symbol('M29 16a13 13 0 1 1-26 0 13 13 0 0 1 26 0Zm-9 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 13l8 2m8 0 8-2M16 20v8'),
  map: symbol('M3 7l8-4 10 4 8-4v22l-8 4-10-4-8 4zM11 3v22M21 7v22'),
  blind: symbol('M3 4l26 24M4 12l-2 4q8 11 17 9M12 7q9-2 18 9l-3 4M12 15q-1 5 5 5'),
  listen: symbol('M8 16v-4a9 9 0 1 1 16 6l-4 5q-4 10-10 3m3-12q-1-8 6-5 4 3-1 7l-3 4'),
  blindRoute: '<svg viewBox="0 0 24 24"><circle cx="5" cy="18" r="2"></circle><circle cx="19" cy="6" r="2"></circle><path d="M7 18h3c3 0 3-5 6-5h1M17 6h-3c-3 0-3 4-6 4H5"></path><path d="M4 4l16 16"></path></svg>',
  trophy: TROPHY_ICON,
  stopwatch: symbol('M27 18a11 11 0 1 1-22 0 11 11 0 0 1 22 0zM12 2h8m-4 1v4m9 2 2-2m-11 5v7h5'),
  cat: '<svg viewBox="0 0 24 24"><path d="M7 8 5 3l5 3h4l5-3-2 5c1.3 1.2 2 2.8 2 4.8A7 7 0 0 1 12 20a7 7 0 0 1-7-7.2C5 10.8 5.7 9.2 7 8Z"></path><path d="M9 12h.01M15 12h.01M10 15c1.3 1 2.7 1 4 0M4 17c-1 0-2 .5-2 1.5M20 17c1 0 2 .5 2 1.5"></path></svg>',
  secret: symbol('M16 2l12 5v10q0 8-12 13Q4 25 4 17V7zm-4 10c0-6 9-5 8 0-.5 3-4 3-4 6m0 4v.5')
});

export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({ id: 'first-turn', category: CATEGORY.ONBOARDING, trophies: 25, title: 'FIRST TURN', description: 'Finish any valid lap.', icon: 'flag' }),
  Object.freeze({ id: 'take-it-from-the-top', category: CATEGORY.ONBOARDING, trophies: 25, title: 'TAKE IT FROM THE TOP', description: 'Use Restart Lap after the current lap becomes void.', icon: 'restart' }),
  Object.freeze({ id: 'charge-through-it', category: CATEGORY.ONBOARDING, trophies: 25, title: 'CHARGE THROUGH IT', description: 'Recharge at least 25% of the Boost meter while drifting in one lap.', icon: 'charge', progressMax: 25 }),
  Object.freeze({ id: 'second-wind', category: CATEGORY.ONBOARDING, trophies: 25, title: 'SECOND WIND', description: 'Run Boost empty, let it recharge, then activate Boost again.', icon: 'wind' }),
  Object.freeze({ id: 'flow-state', category: CATEGORY.ONBOARDING, trophies: 50, title: 'FLOW STATE', description: 'Finish a valid lap using only Drift and Boost for forward drive.', recommendation: 'Recommended: Learner Car · Countryside', icon: 'flow' }),
  Object.freeze({ id: 'watch-and-learn', category: CATEGORY.ONBOARDING, trophies: 25, title: 'WATCH AND LEARN', description: 'Spectate a rival for five seconds, then return to the start.', icon: 'spectate', progressMax: 5 }),
  Object.freeze({ id: 'your-own-rival', category: CATEGORY.ONBOARDING, trophies: 25, title: 'YOUR OWN RIVAL', description: 'Finish a valid lap with one of your saved rivals on the track.', icon: 'rival' }),
  Object.freeze({ id: 'level-head', category: CATEGORY.ONBOARDING, trophies: 25, title: 'LEVEL HEAD', description: 'Recalibrate, then finish a valid lap.', icon: 'level' }),
  Object.freeze({ id: 'new-wheels', category: CATEGORY.ONBOARDING, trophies: 25, title: 'NEW WHEELS', description: 'Finish a valid lap with a vehicle other than the Learner Car.', icon: 'wheel' }),
  Object.freeze({ id: 'new-ground', category: CATEGORY.ONBOARDING, trophies: 25, title: 'NEW GROUND', description: 'Finish valid laps on two different tracks.', icon: 'map', progressMax: 2 }),
  Object.freeze({ id: 'trust-your-ears', category: CATEGORY.WAYS_TO_PLAY, trophies: 200, title: 'TRUST YOUR EARS', description: 'Finish a valid lap with Blank screen mode on from start to finish.', icon: 'blind' }),
  Object.freeze({ id: 'listen-closely', category: CATEGORY.WAYS_TO_PLAY, trophies: 100, title: 'LISTEN CLOSELY', description: 'Set Sound balance to at least 75% Drive By Ear, then drive for ten seconds with Blank screen mode on.', recommendation: 'Recommended for non-visual driving: 90% Drive By Ear', icon: 'listen', progressMax: 10 }),
  Object.freeze({ id: 'beyond-sight', category: CATEGORY.WAYS_TO_PLAY, trophies: 300, title: 'BEYOND SIGHT', description: 'Finish a valid lap on every track with Blank screen mode on from start to finish.', icon: 'blindRoute', progressMax: TRACK_IDS.length }),
  Object.freeze({ id: 'around-the-turn', category: CATEGORY.EXPLORATION, trophies: 100, title: 'AROUND THE TURN', description: 'Finish a valid lap on every track.', icon: 'flag', progressMax: TRACK_IDS.length }),
  Object.freeze({ id: 'ahead-of-yourself', category: CATEGORY.RACING, trophies: 50, title: 'AHEAD OF YOURSELF', description: 'Finish first in a lap with at least one saved rival.', icon: 'trophy' }),
  Object.freeze({ id: 'night-shift-sheriff', category: CATEGORY.RACING, trophies: 100, title: 'NIGHT SHIFT SHERIFF', description: 'In Midnight City, use the Police Car to beat four non-police rivals. Overtake each one while Boost is active.', icon: 'siren', progressMax: 4 }),
  Object.freeze({ id: 'an-army-of-me', category: CATEGORY.RACING, trophies: 200, title: 'AN ARMY OF ME', description: 'Finish first against four saved rivals on every track.', icon: 'rival' }),
  Object.freeze({ id: 'on-course-of-course', category: CATEGORY.RACING, trophies: 100, title: 'ON COURSE, OF COURSE', description: 'Finish every track without going off-road and within its clean-lap target.', recommendation: 'Targets: Countryside, Airport and Cliffside < 0:30 · Harbor < 1:00 · Mountain < 1:50 · Midnight City < 2:00', icon: 'flag' }),
  ...SECRET_ACHIEVEMENTS,
  ...TIME_TRIALS.map((trial) => Object.freeze({
    id: trial.id,
    category: CATEGORY.TIME_TRIALS,
    trophies: 25,
    title: trial.title,
    description: trial.description,
    recommendation: 'Recommended: Future Racer',
    icon: 'stopwatch'
  })),
  Object.freeze({
    id: 'faster-than-the-dev',
    category: CATEGORY.TIME_TRIALS,
    trophies: 100,
    title: 'FASTER THAN THE DEV',
    description: 'Beat every developer target time.',
    recommendation: 'The target times were set with the Future Racer.',
    icon: 'trophy',
    progressMax: TIME_TRIAL_ACHIEVEMENT_IDS.length
  })
]);

export const ONBOARDING_ACHIEVEMENT_IDS = Object.freeze(
  ACHIEVEMENTS
    .filter((achievement) => achievement.category === CATEGORY.ONBOARDING)
    .map((achievement) => achievement.id)
);

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((achievement) => [achievement.id, achievement]));

export function getAchievement(id) {
  return ACHIEVEMENT_BY_ID.get(id) || null;
}
