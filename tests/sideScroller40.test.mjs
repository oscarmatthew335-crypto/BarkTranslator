import test from 'node:test';
import assert from 'node:assert/strict';

import {
  newRun,
  step,
  resultOf,
  TRICK_TREATS,
  HIT_INVULN_S
} from '../src/game/engine.js';
import * as engineMod from '../src/game/engine.js';
import * as chunksMod from '../src/game/chunks.js';
import {
  ALL_PLACES,
  VISIBLE_PLACES,
  PLACE_CYCLE,
  OBSTACLES,
  stagesFor,
  allStagesFor,
  placeAtDist,
  endlessStage,
  chaseStage
} from '../src/game/stages.js';
import {
  SIDE_PETS,
  PET_PRICES,
  RETIRED_CHARACTER_PRICES,
  defaultSidePetForColour,
  emptyWardrobe,
  migrateWardrobe,
  buySidePet,
  selectSidePet,
  unlockGoldPet,
  isSidePetOwned,
  goldSidePetFor
} from '../src/game/wardrobe.js';
import { petGame, emptyGameState } from '../src/game/gameStore.js';
import { CHAR_GOLD_PRODUCT_ID, CHARACTER_PRODUCTS, ALL_PRODUCT_IDS } from '../src/game/storeItems.js';
import { restorePremium, isProductPurchase } from '../src/game/purchases.js';
import { ALLOWED_EVENTS, sanitizeParams } from '../src/game/analytics.js';
import { reportError, resetCrashReporter, configureCrashReporting } from '../src/crash.js';

const DT = 1 / 60;

test('4.0 no-lane engine removes lanes and handles jump, double-jump spin trick, duck, grind, and hit', () => {
  assert.equal('LANES' in engineMod, false);
  assert.equal('laneLean' in engineMod, false);
  assert.equal('trackLane' in engineMod, false);
  assert.equal('trackCurveAt' in chunksMod, false);
  assert.equal('trackHillAt' in chunksMod, false);

  const stage = { ...stagesFor('dog')[0], powerUps: [] };
  const obs = (overrides) => ({
    id: 777,
    kind: 'obstacle',
    lane: 'low',
    y: 0,
    w: 46,
    h: 28,
    move: 0,
    ...overrides
  });

  // Jump clears low obstacle
  let rJump = step(
    { ...newRun(stage, { seed: 1 }), entities: [obs({ x: 80 })], cursor: 0 },
    DT,
    { jump: true }
  );
  for (let i = 0; i < 30; i++) rJump = step(rJump, DT, {});
  assert.equal(rJump.hits, 0);

  // Double jump performs spin trick and pays TRICK_TREATS on clean landing
  let rSpin = step({ ...newRun(stage, { seed: 2 }), entities: [], cursor: 0 }, DT, { jump: true });
  for (let i = 0; i < 8; i++) rSpin = step(rSpin, DT, {});
  rSpin = step(rSpin, DT, { jump: true });
  assert.equal(rSpin.player.spinT, 0);
  let sawTrick = false;
  while (rSpin.player.height > 0) {
    rSpin = step(rSpin, DT, {});
    if (rSpin.events.includes('trick')) sawTrick = true;
  }
  assert.equal(sawTrick, true);
  assert.equal(rSpin.treats, TRICK_TREATS);

  // Ducking avoids high obstacle while standing hits it
  let rStand = { ...newRun(stage, { seed: 3 }), entities: [obs({ type: 'lamp', lane: 'high', y: 30, w: 42, h: 32, x: 40 })], cursor: 0 };
  let rDuck = { ...newRun(stage, { seed: 3 }), entities: [obs({ type: 'lamp', lane: 'high', y: 30, w: 42, h: 32, x: 40 })], cursor: 0 };
  for (let i = 0; i < 20; i++) {
    rStand = step(rStand, DT, {});
    rDuck = step(rDuck, DT, { duck: true });
  }
  assert.equal(rStand.hits, 1);
  assert.equal(rDuck.hits, 0);

  // Coming down onto a grindable low obstacle above GRIND_MIN grinds cleanly without taking a hit
  const bench = OBSTACLES.bench;
  let rGrind = {
    ...newRun(stage, { seed: 4 }),
    player: { ...newRun(stage, { seed: 4 }).player, height: bench.h * 0.65, vy: -45 },
    entities: [obs({ type: 'bench', w: bench.w, h: bench.h, x: 0 })],
    cursor: 0
  };
  rGrind = step(rGrind, DT, {});
  assert.ok(rGrind.events.includes('grind'));
  assert.equal(rGrind.hits, 0);

  // Direct hit decrements hearts and triggers invulnerability
  const rHit = step(
    { ...newRun(stage, { seed: 5 }), entities: [obs({ x: 8 })], cursor: 0 },
    DT,
    {}
  );
  assert.ok(rHit.events.includes('hit'));
  assert.equal(rHit.hits, 1);
  assert.equal(rHit.hearts, stage.hearts - 1);
  assert.ok(rHit.invuln > HIT_INVULN_S - 0.1);
});

test('4.0 place rotation ships Lounge (home) and Park while keeping 4 other places hidden', () => {
  assert.deepEqual(VISIBLE_PLACES, ['home', 'park']);
  assert.deepEqual(PLACE_CYCLE, ['home', 'park']);
  assert.equal(ALL_PLACES.length, 6);
  assert.deepEqual(stagesFor('dog').map((s) => s.theme), ['home', 'park']);
  assert.deepEqual(stagesFor('cat').map((s) => s.theme), ['home', 'park']);
  assert.equal(allStagesFor('dog').length, 6);

  assert.equal(placeAtDist(0), 'home');
  assert.equal(placeAtDist(4000), 'park');
  assert.equal(placeAtDist(8000), 'home');

  const end = endlessStage('dog');
  const ch = chaseStage('cat');
  assert.equal(end.theme, 'home');
  assert.equal(ch.theme, 'home');
  assert.equal(ch.chaser.id, 'vacuum');
});

test('4.0 wardrobe migration refunds retired boards & treat characters once and keeps free/streak at 0', () => {
  const legacySave = {
    colour: 'black',
    owned: ['board-coral', 'board-grape', 'board-midnight', 'board-gold', 'hat-crown', 'bandana-champ'],
    equipped: { board: 'board-grape', hat: 'hat-crown', neck: 'bandana-champ' },
    ownedCharacters: ['char-cyber', 'char-zebra', 'char-gold'],
    activeCharacter: 'char-cyber',
    boardsV1: false
  };
  // Retired items expected refund:
  // hat-crown (250) + board-grape (80) + board-midnight (450) + char-cyber (1500) + char-zebra (900)
  // Free board-coral (0), streak-only bandana-champ (0) & board-gold (0), paid char-gold (0 treat refund)
  const expectedRefund = 250 + 80 + 450 + RETIRED_CHARACTER_PRICES['char-cyber'] + RETIRED_CHARACTER_PRICES['char-zebra'];

  const first = migrateWardrobe(legacySave, { id: 'p1', species: 'dog' });
  assert.equal(first.refund, expectedRefund);
  assert.equal(first.wardrobe.sidePetsV1, true);
  assert.equal(isSidePetOwned(first.wardrobe, 'dog_gold'), true);
  assert.equal(isSidePetOwned(first.wardrobe, 'cat_gold'), true);
  assert.ok(first.wardrobe.ownedPets.includes('dog_black_lab'));
  assert.equal(first.wardrobe.activePet, 'dog_black_lab');

  // Migrating a second time refunds 0
  const second = migrateWardrobe(first.wardrobe, { id: 'p1', species: 'dog' });
  assert.equal(second.refund, 0);

  // petGame credits refund to bank and pendingRefundNotice exactly once
  const state = {
    ...emptyGameState(),
    pets: { p1: { bank: 100, lifetimeTreats: 100, wardrobe: legacySave } }
  };
  const pg1 = petGame(state, { id: 'p1', species: 'dog' });
  assert.equal(pg1.bank, 100 + expectedRefund);
  assert.equal(pg1.pendingRefundNotice, expectedRefund);
  const pg2 = petGame({ ...state, pets: { p1: pg1 } }, { id: 'p1', species: 'dog' });
  assert.equal(pg2.bank, 100 + expectedRefund);
});

test('4.0 all 8 body colours map to exact default dog and cat side-scroller breeds', () => {
  const expectedDogs = {
    golden: 'dog_golden',
    cream: 'dog_tan_cream',
    brown: 'dog_tan_cream',
    black: 'dog_black_lab',
    grey: 'dog_golden',
    ginger: 'dog_golden',
    white: 'dog_dalmatian',
    spotty: 'dog_dalmatian'
  };
  const expectedCats = {
    golden: 'cat_ginger_tabby',
    cream: 'cat_ginger_tabby',
    brown: 'cat_ginger_tabby',
    black: 'cat_tuxedo',
    grey: 'cat_grey_tabby',
    ginger: 'cat_ginger_tabby',
    white: 'cat_calico',
    spotty: 'cat_calico'
  };
  for (const [colour, petId] of Object.entries(expectedDogs)) {
    assert.equal(defaultSidePetForColour('dog', colour), petId, `dog ${colour}`);
  }
  for (const [colour, petId] of Object.entries(expectedCats)) {
    assert.equal(defaultSidePetForColour('cat', colour), petId, `cat ${colour}`);
  }
});

test('4.0 Gold ownership & restore propagates across both species and treat buys work cleanly', async () => {
  assert.ok(ALL_PRODUCT_IDS.includes(CHAR_GOLD_PRODUCT_ID));
  assert.equal(CHARACTER_PRODUCTS[CHAR_GOLD_PRODUCT_ID], 'char-gold');
  assert.equal(isProductPurchase({ productId: CHAR_GOLD_PRODUCT_ID, purchaseState: 'purchased' }, CHAR_GOLD_PRODUCT_ID), true);

  // Treat buy for side pet
  let w = emptyWardrobe({ species: 'cat' });
  assert.equal(isSidePetOwned(w, 'cat_grey_tabby'), true);
  assert.equal(isSidePetOwned(w, 'cat_ginger_tabby'), false);
  const bought = buySidePet(w, PET_PRICES.tier1, 'cat_ginger_tabby');
  assert.equal(bought.bank, 0);
  assert.equal(bought.wardrobe.activePet, 'cat_ginger_tabby');
  assert.equal(isSidePetOwned(bought.wardrobe, 'cat_ginger_tabby'), true);
  w = selectSidePet(bought.wardrobe, 'cat_grey_tabby');
  assert.equal(w.activePet, 'cat_grey_tabby');

  // Gold unlocked on a dog automatically unlocks cat_gold when inspecting/opening a new cat profile
  const dogWithGold = unlockGoldPet(emptyWardrobe({ species: 'dog' }), 'dog', { equip: true });
  assert.equal(dogWithGold.activePet, 'dog_gold');
  const rootState = {
    ...emptyGameState(),
    goldOwned: true,
    pets: { dog1: { wardrobe: dogWithGold } }
  };
  const newCatProfile = petGame(rootState, { id: 'cat1', species: 'cat' });
  assert.equal(isSidePetOwned(newCatProfile.wardrobe, goldSidePetFor('cat')), true);
  assert.equal(SIDE_PETS.filter((p) => p.productId === 'char_gold').length, 2);

  await restorePremium({ silent: true });
});

test('4.0 analytics run_quit + run_end place/pet & crash reporter work cleanly', async () => {
  assert.equal(ALLOWED_EVENTS.has('run_quit'), true);
  assert.equal(ALLOWED_EVENTS.has('run_end'), true);
  assert.equal(ALLOWED_EVENTS.has('place_reached'), true);

  const runEndParams = sanitizeParams({ mode: 'endless', stage_id: 'endless', place: 'park', pet: 'dog_dalmatian', petName: 'Buddy' });
  assert.equal(runEndParams.place, 'park');
  assert.equal(runEndParams.pet, 'dog_dalmatian');
  assert.equal('petName' in runEndParams, false);

  const run = newRun(stagesFor('dog')[0], { seed: 10 });
  assert.equal(resultOf(run).place, 'home');

  await resetCrashReporter();
  const sent = [];
  configureCrashReporting({
    api: 'https://example.invalid',
    fetchImpl: async (url, init) => {
      sent.push({ url, body: JSON.parse(init.body) });
      return { ok: true };
    }
  });
  const ok = await reportError(new Error('runner test crash at C:\\Users\\omatt\\secret'), { where: 'runner' });
  configureCrashReporting({ api: null, key: null, fetchImpl: null });
  assert.equal(ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://example.invalid/errors');
  assert.equal(sent[0].body.where, 'runner');
  assert.equal(sent[0].body.appVersion, '4.0.0');
  assert.equal(sent[0].body.message.includes('omatt'), false);
});
