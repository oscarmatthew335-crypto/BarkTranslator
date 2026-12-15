import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newRun,
  step,
  buildChunk,
  playerBox,
  entityBox,
  PLAYER_W,
  PLAYER_H,
  DUCK_H
} from '../src/game/engine.js';
import {
  PATTERNS,
  SET_PIECE_IDS,
  hasClearPath
} from '../src/game/chunks.js';
import {
  PLACE_CYCLE,
  VISIBLE_PLACES,
  ALL_PLACES,
  PLACE_SPAN_DIST,
  DOG_MIX,
  CAT_MIX,
  SURPRISE_OBSTACLES,
  SURPRISE_ENDLESS_DIST,
  placeAtDist,
  placeObstaclesFor,
  stageObstaclesAt,
  endlessStage,
  chaseStage
} from '../src/game/stages.js';
import { ALLOWED_EVENTS } from '../src/game/analytics.js';
import { emptyGameState, effectiveReduceMotion } from '../src/game/gameStore.js';

// ---------- 1. Places cycle & hidden places (v4.0) ----------

test('visible places ship only Lounge (home) and Park; garden/beach/braai/vet stay hidden', () => {
  assert.deepEqual(VISIBLE_PLACES, ['home', 'park']);
  assert.deepEqual(PLACE_CYCLE, ['home', 'park']);
  const hidden = ALL_PLACES.filter((p) => p.hidden).map((p) => p.place);
  assert.deepEqual(hidden.sort(), ['beach', 'braai', 'garden', 'vet']);

  const metres = [0, 400, 800, 1200];
  const expected = ['home', 'park', 'home', 'park'];
  metres.forEach((m, i) => {
    assert.equal(placeAtDist(m * 10), expected[i], `at ${m} m`);
  });
  assert.equal(PLACE_SPAN_DIST, 4000);

  for (const make of [endlessStage, chaseStage]) {
    let run = newRun(make('dog'), { seed: 5 });
    assert.equal(run.place, 'home');
    run = { ...run, dist: 3998, entities: [] };
    const next = step(run, 1 / 60, {});
    assert.ok(next.dist >= 4000);
    assert.equal(next.place, 'park');
    assert.ok(next.events.includes('placeChange'));
  }
});

test('obstacle mix follows current place for dog and cat (home Lounge + park Park)', () => {
  for (const place of PLACE_CYCLE) {
    const dogMix = placeObstaclesFor('dog', place);
    const catMix = placeObstaclesFor('cat', place);
    for (const k of Object.keys(DOG_MIX[place])) assert.equal(dogMix[k], DOG_MIX[place][k]);
    for (const k of Object.keys(CAT_MIX[place])) assert.equal(catMix[k], CAT_MIX[place][k]);
  }
  assert.equal(placeObstaclesFor('dog', 'park').bench, DOG_MIX.park.bench);
  assert.equal(placeObstaclesFor('cat', 'home').cucumber, CAT_MIX.home.cucumber);
  const endless = endlessStage('dog');
  assert.deepEqual(stageObstaclesAt(endless, 4000), placeObstaclesFor('dog', 'park'));
  assert.deepEqual(stageObstaclesAt(endless, 8000), placeObstaclesFor('dog', 'home'));

  // Surprise obstacles still wait until 500 m (5000 units)
  const early = buildChunk(endlessStage('dog'), { seed: 9, chunkIndex: 1, startX: 2500 });
  for (const e of early.entities) {
    if (e.kind === 'obstacle' && e.x < SURPRISE_ENDLESS_DIST) {
      assert.ok(!SURPRISE_OBSTACLES.has(e.type), `unexpected surprise ${e.type} at ${e.x}`);
    }
  }
});

// ---------- 3. Variety, breathers, treat runs & set pieces ----------

function generateRunStream(stage, seed, chunkCount = 30) {
  let entities = [];
  let startX = 420;
  let nextId = 0;
  let vState = null;
  for (let c = 0; c < chunkCount; c++) {
    const chunk = buildChunk(stage, { seed, chunkIndex: c, startX, nextId, varietyState: vState });
    entities.push(...chunk.entities);
    startX = chunk.nextX;
    nextId = chunk.nextId;
    vState = chunk.varietyState;
  }
  return { entities, totalDist: startX };
}

test('over 1000 generated obstacles: never 3 identical in a row and every 10 include >= 3 distinct types', () => {
  const allObs = [];
  for (const stage of [endlessStage('dog'), endlessStage('cat'), chaseStage('dog')]) {
    const { entities } = generateRunStream(stage, 17, 100);
    const obs = entities.filter((e) => e.kind === 'obstacle').sort((a, b) => a.x - b.x || a.id - b.id);
    assert.ok(obs.length >= 350, `expected >= 350 obstacles, got ${obs.length}`);
    for (let i = 2; i < obs.length; i++) {
      const same3 = obs[i].type === obs[i - 1].type && obs[i].type === obs[i - 2].type;
      assert.equal(same3, false, `${stage.id} had 3 ${obs[i].type} in a row at index ${i} (${obs[i].x})`);
    }
    for (let i = 0; i + 10 <= obs.length; i++) {
      const distinct = new Set(obs.slice(i, i + 10).map((o) => o.type));
      assert.ok(distinct.size >= 3, `${stage.id} window [${i}..${i + 9}] only had ${distinct.size} types: ${[...distinct]}`);
    }
    allObs.push(...obs);
  }
  assert.ok(allObs.length >= 1000, `checked ${allObs.length} obstacles`);
});

test('breathers (no obstacles with curving treats) and single-track treat runs appear in runs', () => {
  const { entities } = generateRunStream(endlessStage('dog'), 23, 25);
  const breathers = entities.filter((e) => e.kind === 'treat' && e.breather);
  const treatRuns = entities.filter((e) => e.kind === 'treat' && e.treatRun);
  const obs = entities.filter((e) => e.kind === 'obstacle');
  assert.ok(breathers.length >= 12, `expected breathers, got ${breathers.length}`);
  assert.ok(treatRuns.length >= 12, `expected treat runs, got ${treatRuns.length}`);
  for (const tr of treatRuns) {
    assert.ok(!obs.some((o) => Math.abs(o.x - tr.x) < 25), `obstacle overlapped treat run at ${tr.x}`);
  }
});

test('all side-scroller set pieces appear in a 3-minute run and never twice in a row', () => {
  for (const sp of ['dog', 'cat']) {
    const seed = 31;
    const { entities } = generateRunStream(endlessStage(sp), seed, 28);
    const seq = [];
    for (const e of entities) {
      if (e.kind === 'obstacle' && SET_PIECE_IDS.includes(e.pattern)) {
        if (seq[seq.length - 1]?.pattern !== e.pattern || Math.abs(e.x - seq[seq.length - 1].endX) > 1200) {
          seq.push({ pattern: e.pattern, x: e.x, endX: e.x });
        } else {
          seq[seq.length - 1].endX = Math.max(seq[seq.length - 1].endX, e.x);
        }
      }
    }
    const seen = new Set(seq.map((s) => s.pattern));
    for (const id of SET_PIECE_IDS) {
      assert.ok(seen.has(id), `${sp} missing set piece ${id} in 3-minute run (saw: ${[...seen].join(', ')})`);
    }
    for (let i = 1; i < seq.length; i++) {
      assert.notEqual(seq[i].pattern, seq[i - 1].pattern, `${sp} set piece ${seq[i].pattern} appeared twice in a row`);
    }
  }
  for (const id of SET_PIECE_IDS) {
    const p = PATTERNS.find((pat) => pat.id === id);
    assert.ok(p);
    assert.ok(hasClearPath(p, { jd: 200, speed: 285 }));
    assert.ok(hasClearPath(p, { jd: 300, speed: 410 }));
  }
});

// ---------- 4. Hitboxes, Reduce Motion & Analytics ----------

test('hitboxes are unchanged', () => {
  const standing = playerBox({ ducking: false, height: 0 }, 500);
  assert.deepEqual(standing, { x: 506, y: 2, w: PLAYER_W - 12, h: PLAYER_H - 6 });
  const ducking = playerBox({ ducking: true, height: 0 }, 500);
  assert.deepEqual(ducking, { x: 506, y: 2, w: PLAYER_W - 12, h: DUCK_H - 6 });
  const ent = entityBox({ x: 100, y: 0, w: 58, h: 28 });
  assert.deepEqual(ent, { x: 106, y: 1, w: 46, h: 26 });
});

test('reduce_motion setting and analytics events follow spec', () => {
  const def = emptyGameState();
  assert.equal(effectiveReduceMotion(def.options, false), false);
  assert.equal(effectiveReduceMotion(def.options, true), true);
  assert.equal(effectiveReduceMotion({ reduceMotion: false }, true), false);
  assert.equal(effectiveReduceMotion({ reduceMotion: true }, false), true);
  assert.ok(ALLOWED_EVENTS.has('place_reached'));
  assert.ok(ALLOWED_EVENTS.has('reduce_motion'));
});
