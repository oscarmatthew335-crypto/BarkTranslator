// What a Play stage is made of (v4.0 side-scroller).
// Places ship with `home` (Lounge) and `park` (Park) enabled; `garden`, `beach`,
// `braai`, and `vet` stay in data with `hidden: true` until side-view art is ready.

export const OBSTACLES = {
  // lane 'low' = jump over it (grindable if coming down above GRIND_MIN);
  // 'high' = duck under it. y = bottom height above ground.
  // move = speed moving left toward the pet.
  puddle: { lane: 'low', w: 56, h: 12, y: 0, move: 0, emoji: '💧' },
  cucumber: { lane: 'low', w: 48, h: 16, y: 0, move: 0, emoji: '🥒' },
  petBed: { lane: 'low', w: 58, h: 22, y: 0, move: 0, emoji: '🛏️' },
  basket: { lane: 'low', w: 46, h: 26, y: 0, move: 0, emoji: '🧺' },
  pouffe: { lane: 'low', w: 48, h: 24, y: 0, move: 0, emoji: '🛋️' },
  sofa: { lane: 'low', w: 92, h: 32, y: 0, move: 0, grind: true, emoji: '🛋️' },
  coffeeTable: { lane: 'low', w: 80, h: 24, y: 0, move: 0, grind: true, emoji: '🪑' },
  bin: { lane: 'low', w: 38, h: 34, y: 0, move: 0, emoji: '🗑️' },
  birdbath: { lane: 'low', w: 46, h: 34, y: 0, move: 0, emoji: '⛲' },
  aloe: { lane: 'low', w: 44, h: 32, y: 0, move: 0, emoji: '🪴' },
  bench: { lane: 'low', w: 88, h: 28, y: 0, move: 0, grind: true, emoji: '🪑' },
  trash: { lane: 'low', w: 38, h: 34, y: 0, move: 0, emoji: '🗑️' },
  vacuum: { lane: 'low', w: 48, h: 28, y: 0, move: 65, emoji: '🧹' },

  sprinkler: { lane: 'high', w: 50, h: 32, y: 30, move: 0, emoji: '💦' },
  lamp: { lane: 'high', w: 42, h: 32, y: 30, move: 0, emoji: '💡' },
  hangingPlant: { lane: 'high', w: 44, h: 30, y: 30, move: 0, emoji: '🪴' },
  postman: { lane: 'high', w: 42, h: 32, y: 30, move: 30, emoji: '📦' },
  spray: { lane: 'high', w: 44, h: 28, y: 30, move: 0, emoji: '💦' },
  dog: { lane: 'low', w: 52, h: 34, y: 0, move: 45, emoji: '🐕' },

  catDash: { lane: 'low', w: 46, h: 30, y: 0, move: 110, emoji: '🐈', warningS: 0.6 },
  dogDash: { lane: 'low', w: 50, h: 34, y: 0, move: 110, emoji: '🐕', warningS: 0.6 },
  bird: { lane: 'high', w: 42, h: 26, y: 32, move: 55, bob: true, emoji: '🐦' }
};

export const SURPRISE_OBSTACLES = new Set(['catDash', 'dogDash', 'bird']);
export const SURPRISE_ENDLESS_DIST = 5000; // 500 m (10 world units per metre)

export function isSurpriseObstacleAllowed(stage, type, dist = 0) {
  if (!SURPRISE_OBSTACLES.has(type)) return true;
  if (!stage) return false;
  if (stage.endless || stage.chase) return Number(dist || 0) >= SURPRISE_ENDLESS_DIST;
  return Number(stage.index ?? -1) >= 1;
}

export const COLLECTIBLES = {
  dog: ['bone', 'ball'],
  cat: ['fish', 'yarn']
};

export const POWER_UPS = ['speed', 'shield', 'magnet', 'double'];

export const ALL_PLACES = [
  { place: 'home', hidden: false, seconds: 55, speed: 230, ramp: 55, density: 1.25, hearts: 5, combo: 0.1 },
  { place: 'park', hidden: false, seconds: 65, speed: 255, ramp: 70, density: 1.45, hearts: 4, combo: 0.2 },
  { place: 'garden', hidden: true, seconds: 45, speed: 210, ramp: 45, density: 1.1, hearts: 5, combo: 0 },
  { place: 'beach', hidden: true, seconds: 60, speed: 250, ramp: 65, density: 1.5, hearts: 3, combo: 0.2 },
  { place: 'braai', hidden: true, seconds: 70, speed: 270, ramp: 75, density: 1.7, hearts: 3, combo: 0.28 },
  { place: 'vet', hidden: true, seconds: 80, speed: 290, ramp: 85, density: 1.9, hearts: 3, combo: 0.35 }
];

export const VISIBLE_PLACES = ALL_PLACES.filter((p) => !p.hidden).map((p) => p.place);
export const PLACE_CYCLE = VISIBLE_PLACES; // ['home', 'park']
export const PLACE_SPAN_DIST = 4000; // 400 m (10 world units per metre)
export const PLACE_EMOJIS = {
  home: '🛋️',
  park: '🌳',
  garden: '🌻',
  beach: '🏖️',
  braai: '🔥',
  vet: '🩺'
};

export function placeAtDist(dist = 0) {
  const d = Math.max(0, Number(dist) || 0);
  const idx = Math.floor(d / PLACE_SPAN_DIST) % PLACE_CYCLE.length;
  return PLACE_CYCLE[idx];
}

export const DOG_MIX = {
  home: { petBed: 3, basket: 2, pouffe: 2, coffeeTable: 2, sofa: 1, lamp: 2, hangingPlant: 2, vacuum: 1 },
  park: { puddle: 3, bin: 2, aloe: 2, birdbath: 2, bench: 2, sprinkler: 3, bird: 2 },
  garden: { puddle: 3, sprinkler: 3, postman: 1, bench: 1, bin: 1 },
  beach: { puddle: 4, sprinkler: 2, postman: 1, bench: 1, bin: 1 },
  braai: { puddle: 2, sprinkler: 2, vacuum: 1, postman: 2, bird: 1 },
  vet: { puddle: 2, vacuum: 3, sprinkler: 2, postman: 1, bird: 1 }
};

export const CAT_MIX = {
  home: { cucumber: 3, petBed: 2, basket: 2, pouffe: 2, coffeeTable: 2, sofa: 1, lamp: 2, hangingPlant: 2, vacuum: 1 },
  park: { bin: 2, aloe: 2, birdbath: 2, bench: 2, puddle: 2, sprinkler: 2, bird: 2 },
  garden: { cucumber: 3, spray: 3, bench: 1, bin: 1 },
  beach: { cucumber: 3, spray: 3, bench: 1, bin: 1 },
  braai: { cucumber: 3, spray: 2, vacuum: 1, bird: 1 },
  vet: { cucumber: 2, spray: 3, vacuum: 3, bird: 1 }
};

export function placeObstaclesFor(species, place) {
  const mix = species === 'cat' ? CAT_MIX : DOG_MIX;
  const fallback = mix[VISIBLE_PLACES[0]] || mix.home;
  return { ...(mix[place] || fallback) };
}

export function stageObstaclesAt(stage, dist = 0) {
  if (!stage) return {};
  const obs = stage.obstacles || {};
  const isDefaultEndlessMix =
    (stage.endless || stage.chase) &&
    stage.usePlaceMix !== false &&
    obs.bench === 3 &&
    obs.trash === 3 &&
    Object.keys(obs).length === 2;
  if (isDefaultEndlessMix) {
    return placeObstaclesFor(stage.species, placeAtDist(dist));
  }
  return obs;
}

const build = (species, mix) =>
  ALL_PLACES.map((p, i) => ({
    id: `${species}-${p.place}`,
    index: i,
    species,
    nameKey: `game.place.${p.place}`,
    theme: p.place,
    hidden: Boolean(p.hidden),
    seconds: p.seconds,
    speed: p.speed,
    ramp: p.ramp,
    density: p.density,
    hearts: p.hearts,
    combo: p.combo,
    obstacles: mix[p.place],
    powerUps: i === 0 ? ['shield', 'magnet'] : POWER_UPS
  }));

export const STAGES = {
  dog: build('dog', DOG_MIX),
  cat: build('cat', CAT_MIX)
};

export const allStagesFor = (species) => STAGES[species] || STAGES.dog;
export const stagesFor = (species) => allStagesFor(species).filter((s) => !s.hidden);

export const CHASER_OPTIONS = {
  vacuum: { id: 'vacuum', emoji: '🤖', nameKey: 'game.chaser.vacuum' },
  bath: { id: 'bath', emoji: '🛁', nameKey: 'game.chaser.bath' },
  dog: { id: 'dog', emoji: '🐕', nameKey: 'game.chaser.dog' }
};

export const CHASERS = {
  dog: CHASER_OPTIONS.vacuum,
  cat: CHASER_OPTIONS.vacuum
};

export const chaserFor = (species) => CHASERS[species] || CHASERS.dog;
export const CHASE_ENABLED = true;

export const ENDLESS_MAX_SPEED = 420;

function mixedObstacles(species) {
  const list = stagesFor(species);
  const obstacles = {};
  list.forEach((s) => Object.entries(s.obstacles).forEach(([k, w]) => (obstacles[k] = (obstacles[k] || 0) + w)));
  return obstacles;
}

export function endlessStage(species) {
  const sp = STAGES[species] ? species : 'dog';
  return {
    id: `${sp}-endless`,
    mode: 'endless',
    endless: true,
    index: -2,
    species: sp,
    nameKey: 'game.endless.title',
    theme: VISIBLE_PLACES[0],
    speed: 285,
    ramp: 125,
    maxSpeed: 410,
    density: 1.5,
    hearts: 3,
    combo: 0.22,
    doubleJumpCombo: 0.22,
    obstacles: { bench: 3, trash: 3 },
    powerUps: POWER_UPS
  };
}

export function chaseStage(species) {
  const sp = STAGES[species] ? species : 'dog';
  return {
    id: `${sp}-chase`,
    mode: 'chase',
    chase: true,
    chaser: chaserFor(sp),
    index: -3,
    species: sp,
    nameKey: 'game.chase.title',
    theme: VISIBLE_PLACES[0],
    speed: 292,
    ramp: 123,
    maxSpeed: 415,
    density: 1.55,
    hearts: 99,
    combo: 0.22,
    doubleJumpCombo: 0.2,
    obstacles: { bench: 3, trash: 3 },
    powerUps: POWER_UPS
  };
}

export const modesFor = (species) => (CHASE_ENABLED ? [endlessStage(species), chaseStage(species)] : [endlessStage(species)]);

export const DAILY_SECONDS = 75;
export function dailyStage(species) {
  const sp = STAGES[species] ? species : 'dog';
  return {
    id: `${sp}-daily`,
    mode: 'daily',
    index: -1,
    species: sp,
    nameKey: 'game.daily.title',
    theme: VISIBLE_PLACES[1] || VISIBLE_PLACES[0],
    seconds: DAILY_SECONDS,
    speed: 220,
    ramp: 150,
    density: 1.6,
    hearts: 3,
    combo: 0.25,
    obstacles: mixedObstacles(sp),
    powerUps: POWER_UPS,
    daily: true
  };
}

export function getStage(species, id) {
  const found = allStagesFor(species).find((s) => s.id === id);
  if (found) return found;
  if (id === `${species}-endless`) return endlessStage(species);
  if (id === `${species}-chase`) return chaseStage(species);
  if (id === `${species}-daily`) return dailyStage(species);
  return null;
}

export { MILESTONES, milestonesFor, milestonesReached, earnedMilestones, milestoneReward } from './milestones';
