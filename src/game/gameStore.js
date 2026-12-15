// Saved Play tab data, kept on the phone in its own AsyncStorage entry so the
// rest of the app's saved state is untouched:
//   pets[petId]   { progress, wardrobe, bank, streak, daily, challenge, round, powerUps, faceMomentId }
//   options       { sound }
// Nothing here is ever sent anywhere.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyProgress } from './progress';
import { emptyWardrobe, migrateWardrobe, unlockGoldPet } from './wardrobe';
import { emptyStreak, emptyWeeklyBest } from './daily';
import { emptyGiftState } from './dailyGift';
import { emptyRoundState } from './treatRound';
import { emptyLives } from './lives';
import { emptyInterstitialState } from './interstitial';
import { emptyDoubleTreatsState } from './doubleTreats';

const KEY = 'pawlingo:game:v1';

export const emptyBestScores = () => ({
  dog: { endless: 0, chase: 0 },
  cat: { endless: 0, chase: 0 }
});

export const HOW_TO_RUN_LIMIT = 2;

export const emptyModeRuns = () => ({
  endless: 0,
  chase: 0,
  daily: 0,
  stage: 0
});

export function modeKeyFor(stage) {
  if (!stage) return 'stage';
  if (stage.endless || stage.mode === 'endless') return 'endless';
  if (stage.chase || stage.mode === 'chase') return 'chase';
  if (stage.daily || stage.mode === 'daily') return 'daily';
  return 'stage';
}

export function shouldShowHowTo(modeRuns, modeOrStage) {
  const key = typeof modeOrStage === 'string' ? modeOrStage : modeKeyFor(modeOrStage);
  return (modeRuns?.[key] || 0) < HOW_TO_RUN_LIMIT;
}

export function recordModeRun(modeRuns, modeOrStage) {
  const key = typeof modeOrStage === 'string' ? modeOrStage : modeKeyFor(modeOrStage);
  const base = { ...emptyModeRuns(), ...(modeRuns || {}) };
  return { ...base, [key]: (base[key] || 0) + 1 };
}

// Runs played on this phone, over every pet and mode.
export function totalRuns(state) {
  return Object.values(state?.pets || {}).reduce(
    (n, p) => n + Object.values(p?.modeRuns || {}).reduce((m, v) => m + (Number(v) || 0), 0),
    0
  );
}

export function emptyPetGame(pet) {
  return {
    progress: emptyProgress(),
    wardrobe: emptyWardrobe(pet),
    bank: 0, // treats to spend in the wardrobe
    lifetimeTreats: 0,
    streak: emptyStreak(),
    weeklyBest: emptyWeeklyBest(),
    daily: { day: null, best: 0, plays: 0 },
    bestScores: { endless: 0, chase: 0 },
    modeRuns: emptyModeRuns(),
    recentRuns: [],
    challenge: { day: null, id: null, count: 0, done: false },
    round: emptyRoundState(),
    powerUps: [], // waiting for the next stage (from treat rounds and photo challenges)
    faceMomentId: null,
    pendingRefundNotice: 0
  };
}

export const emptyStoreState = () => ({
  starterOfferedAt: null,
  starterBought: false,
  premiumBonusGranted: false,
  processedTokens: []
});

export const emptyGameState = () => ({
  pets: {},
  bestScores: emptyBestScores(),
  lives: emptyLives(),
  interstitial: emptyInterstitialState(),
  doubleTreats: emptyDoubleTreatsState(),
  gift: emptyGiftState(),
  extraSavers: 0,
  store: emptyStoreState(),
  premium: false,
  goldOwned: false,
  options: {
    sound: true,
    vibration: true,
    reminders: false,
    reminderPromptShown: false,
    reminderPromptCount: 0,
    reminderDismissedAt: null,
    reminderIgnoredCount: 0,
    giftPromptV1: false,
    recentRunHours: [],
    livesEmptyAtClose: false,
    lastReminderDay: null,
    showJumpDuckButtons: false, // swipe first; players from before keep their buttons (see loadGame)
    reduceMotion: null, // null = follow the phone's reduce-motion setting; true/false = explicit toggle
    lastCharacterNudgeDay: null
  }
});

export function effectiveReduceMotion(options, systemReduceMotion = false) {
  if (options?.reduceMotion === null || options?.reduceMotion === undefined) {
    return Boolean(systemReduceMotion);
  }
  return Boolean(options.reduceMotion);
}

export function bestScoreFor(state, species, mode) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  return Math.max(0, state?.bestScores?.[sp]?.[mode] || 0);
}

export function recordBestScore(state, species, mode, score) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  const base = state || emptyGameState();
  const prev = bestScoreFor(base, sp, mode);
  const cleanScore = Math.max(0, Math.floor(score || 0));
  const best = Math.max(prev, cleanScore);
  const isNewBest = cleanScore > prev && cleanScore > 0;
  const bestScores = {
    ...emptyBestScores(),
    ...(base.bestScores || {}),
    [sp]: {
      ...emptyBestScores()[sp],
      ...(base.bestScores?.[sp] || {}),
      [mode]: best
    }
  };
  return { state: { ...base, bestScores }, best, isNewBest };
}

export async function loadGame() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object' && data.pets) {
      const def = emptyGameState();
      const bestScores = {
        dog: { ...def.bestScores.dog, ...(data.bestScores?.dog || {}) },
        cat: { ...def.bestScores.cat, ...(data.bestScores?.cat || {}) }
      };
      const anyGold =
        Boolean(data.goldOwned) ||
        Object.values(data.pets || {}).some(
          (p) => Array.isArray(p?.wardrobe?.ownedCharacters) && p.wardrobe.ownedCharacters.includes('char-gold')
        );
      return {
        ...def,
        ...data,
        bestScores,
        lives: { ...def.lives, ...(data.lives || {}) },
        interstitial: { ...def.interstitial, ...(data.interstitial || {}) },
        doubleTreats: { ...def.doubleTreats, ...(data.doubleTreats || {}) },
        gift: { ...def.gift, ...(data.gift || {}) },
        extraSavers: Math.max(0, Math.floor(Number(data.extraSavers) || 0)),
        store: { ...def.store, ...(data.store || {}) },
        premium: Boolean(data.premium),
        goldOwned: anyGold,
        options: {
          ...def.options,
          ...(data.options || {}),
          // Swipe-only is the default for new players; anyone who already ran keeps the buttons.
          showJumpDuckButtons: data.options?.showJumpDuckButtons ?? totalRuns(data) > 0
        }
      };
    }
  } catch (_) {}
  return emptyGameState();
}

export async function saveGame(state) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch (_) {}
}

export async function loadBestScores() {
  const state = await loadGame();
  return state.bestScores || emptyBestScores();
}

export async function saveBestScore(species, mode, score) {
  const state = await loadGame();
  const res = recordBestScore(state, species, mode, score);
  await saveGame(res.state);
  return res;
}

export async function savePremiumState(premium = true) {
  const state = await loadGame();
  if (Boolean(state.premium) !== Boolean(premium)) {
    await saveGame({ ...state, premium: Boolean(premium) });
  }
}

// A pet's game data, filling in anything added since it was saved.
export function petGame(state, pet) {
  const base = emptyPetGame(pet);
  const sp = pet?.species === 'cat' ? 'cat' : 'dog';
  const speciesBest = state?.bestScores?.[sp] || { endless: 0, chase: 0 };
  const anyGold =
    Boolean(state?.goldOwned) ||
    Object.values(state?.pets || {}).some(
      (p) => Array.isArray(p?.wardrobe?.ownedCharacters) && p.wardrobe.ownedCharacters.includes('char-gold')
    );
  const saved = state?.pets?.[pet.id];
  if (!saved) {
    return {
      ...base,
      wardrobe: anyGold ? unlockGoldPet(base.wardrobe, sp) : base.wardrobe,
      bestScores: { ...base.bestScores, ...speciesBest }
    };
  }
  const merged = {
    ...base,
    ...saved,
    bestScores: {
      endless: Math.max(speciesBest.endless || 0, saved.bestScores?.endless || 0),
      chase: Math.max(speciesBest.chase || 0, saved.bestScores?.chase || 0)
    },
    weeklyBest: { ...base.weeklyBest, ...(saved.weeklyBest || {}) },
    wardrobe: {
      ...base.wardrobe,
      ...(saved.wardrobe || {}),
      owned: Array.isArray(saved.wardrobe?.owned) ? saved.wardrobe.owned : base.wardrobe.owned,
      equipped: { ...base.wardrobe.equipped, ...(saved.wardrobe?.equipped || {}) },
      ownedCharacters: Array.isArray(saved.wardrobe?.ownedCharacters) ? saved.wardrobe.ownedCharacters : [],
      activeCharacter: saved.wardrobe?.activeCharacter ?? null,
      ownedPets: Array.isArray(saved.wardrobe?.ownedPets) ? saved.wardrobe.ownedPets : [],
      activePet: saved.wardrobe?.activePet ?? null,
      boardsV1: Boolean(saved.wardrobe?.boardsV1),
      sidePetsV1: Boolean(saved.wardrobe?.sidePetsV1)
    },
    modeRuns: { ...base.modeRuns, ...(saved.modeRuns || {}) },
    recentRuns: Array.isArray(saved.recentRuns) ? saved.recentRuns : [],
    round: { ...base.round, ...(saved.round || {}) }
  };
  // Retired outfits (v2/v3) refund into treats once and migrate onto side-scroller breeds.
  const mig = migrateWardrobe(merged.wardrobe, pet);
  let nextWardrobe = mig.wardrobe;
  if (anyGold && !nextWardrobe.ownedCharacters?.includes('char-gold')) {
    nextWardrobe = unlockGoldPet(nextWardrobe, sp);
  }
  const refund = mig.refund || 0;
  return refund || nextWardrobe !== merged.wardrobe
    ? {
        ...merged,
        wardrobe: nextWardrobe,
        bank: (Number(merged.bank) || 0) + refund,
        lifetimeTreats: (Number(merged.lifetimeTreats) || 0) + refund,
        pendingRefundNotice: (Number(merged.pendingRefundNotice) || 0) + refund
      }
    : merged;
}

export function removePetGame(state, petId) {
  const pets = { ...state.pets };
  delete pets[petId];
  return { ...state, pets };
}

// A pet was removed: forget its game progress.
export async function forgetPetGame(petId) {
  const state = await loadGame();
  if (state.pets[petId]) await saveGame(removePetGame(state, petId));
}
