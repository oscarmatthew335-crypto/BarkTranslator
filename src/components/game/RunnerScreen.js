import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, Image, StyleSheet, AppState, PanResponder, BackHandler } from 'react-native';
import Svg, { G, Ellipse, Text as SvgText, Image as SvgImage, ClipPath, Defs, Circle, Line } from 'react-native-svg';
import { C, F, INK_WIDTH, R, SP } from '../../theme';
import { useI18n } from '../../i18n';
import {
  PLAYER_X,
  PLAYER_W,
  GROUND,
  HIT_INVULN_S,
  POWER_DURATION,
  CHASE_GAP_MAX,
  currentSpeed,
  newRun,
  step,
  visible,
  resultOf,
  canContinueRun,
  continueRun
} from '../../game/engine';
import { placeAtDist, PLACE_EMOJIS } from '../../game/stages';
import { defaultSidePetForColour, freeSidePetFor, getSidePet } from '../../game/wardrobe';
import { runGoalProgress } from '../../game/runFeel';
import { startGameAudio, gameEvent, setGameReduceMotion } from '../../game/sfx';
import { track as trackEvent, runModeFor } from '../../game/analytics';
import { count } from '../../game/counters';
import { isRewardedReady, showRewardedAd } from '../../game/ads';
import { preloadPlaceArt } from './sideArt';
import PetSprite, { SPIN_S } from './PetSprite';
import PetPreview from './PetPreview';
import Thing, { PowerIcon, Chaser } from './Things';
import { CAM_W, PLAYER_GROUND_Y, Backdrop, Midground, Goal } from './Scenery';
import { SPRITES } from './sprites';
import { StickerButton } from '../ui';

// A swipe counts after about 6% of the screen width (24-48 px), so it feels
// the same on small and large phones.
export const swipeThreshold = (width) => Math.max(24, Math.min(48, Math.round((width || 0) * 0.06)));
const SWIPE_HINT_RUNS = 3;
const SWIPE_HINT_S = 4;
const FPS_WINDOW_S = 2;
const BG_QUIT_MS = 30 * 1000;
let controlsModeSent = false;

const FX_ART = {
  pop: [SPRITES.fxPop1, SPRITES.fxPop2, SPRITES.fxPop3],
  bonk: [SPRITES.fxBonk1, SPRITES.fxBonk2]
};
const FX_LIFE = { pop: 0.3, bonk: 0.45, plus: 0.4 };
const MAX_FX = 8;
const COUNTDOWN_ART = { 3: SPRITES.cd3, 2: SPRITES.cd2, 1: SPRITES.cd1 };
const COUNTDOWN_STEP_MS = 500;
const REDUCE_MOTION_START_MS = 400;
const CONTINUE_RING_SECONDS = 5;
const MAX_PARTICLES = 12;
const PET_DRAW_H = 64;
const PET_CX = PLAYER_X + PLAYER_W / 2;

function spawnParticles(pool, kind, x, y) {
  const next = pool.slice();
  const push = (p) => {
    if (next.length >= MAX_PARTICLES) next.shift();
    next.push({ id: `${Date.now()}-${Math.random()}`, age: 0, ...p });
  };
  if (kind === 'jump' || kind === 'doubleJump' || kind === 'land') {
    for (let i = 0; i < 3; i++) {
      push({ kind: 'dot', x: x + (i - 1) * 6, y, vx: -40 - i * 18, vy: -18 - i * 12, life: 0.35, r: 3.2, color: C.paper });
    }
  } else if (kind === 'splash') {
    for (let i = 0; i < 4; i++) {
      push({ kind: 'dot', x: x + (i - 1.5) * 5, y, vx: (i - 1.5) * 32, vy: -60 - (i % 2) * 20, life: 0.42, r: 2.8, color: C.sky });
    }
  } else if (kind === 'collect') {
    for (let i = 0; i < 3; i++) {
      push({ kind: 'dot', x: x + (i - 1) * 7, y: y - i * 4, vx: 15 - i * 18, vy: -45, life: 0.38, r: 2.6, color: C.butter });
    }
  } else if (kind === 'nearMiss') {
    push({ kind: 'streak', x, y: y - 4, vx: -120, vy: 0, life: 0.32, r: 16, color: C.tomato });
    push({ kind: 'streak', x: x + 4, y: y + 4, vx: -130, vy: 0, life: 0.32, r: 12, color: C.butter });
  } else if (kind === 'smash') {
    for (let i = 0; i < 4; i++) {
      push({ kind: 'dot', x: x + i * 3, y: y + (i % 2) * 6 - 3, vx: 40 + i * 22, vy: -35 + (i % 2) * 30, life: 0.45, r: 4, color: C.butter });
    }
  }
  return next;
}

// 2D side-scroller runner screen: horizontal skate strip filling full portrait height,
// translucent HUD pills, tap/swipe + optional Jump & Duck arcade buttons.
export default function RunnerScreen({
  stage,
  pet,
  wardrobe,
  faceUri,
  seed,
  startPowerUps = [],
  bestScore = 0,
  runGoal = null,
  instantStart = false,
  showHowTo = true,
  showJumpDuckButtons = true,
  treatBalance = 0,
  continueTreatCost = 30,
  onPayContinueTreats = null,
  onTrack = null,
  reduceMotion,
  soundOn,
  vibrationOn = true,
  premium = false,
  onFinish,
  onQuit,
  onFps,
  runNumber = 0
}) {
  const { t } = useI18n();
  const runRef = useRef(null);
  if (!runRef.current) runRef.current = newRun(stage, { seed, startPowerUps, reduceMotion, firstRun: runNumber === 1 });
  const initialPlace = stage.endless || stage.chase ? placeAtDist(0) : stage.theme || 'home';
  const activePetId = useMemo(() => {
    if (wardrobe?.activePet && getSidePet(wardrobe.activePet)) return wardrobe.activePet;
    if (wardrobe?.colour) return defaultSidePetForColour(pet.species, wardrobe.colour);
    return freeSidePetFor(pet.species);
  }, [wardrobe?.activePet, wardrobe?.colour, pet.species]);

  const placeFxRef = useRef({ current: initialPlace, prev: null, fadeStartT: 0, bannerUntilT: -1 });
  const reachedPlacesRef = useRef(new Set([initialPlace]));
  const fxRef = useRef([]);
  const goUntilRef = useRef(0);
  const newBestAtRef = useRef(null);
  const swipePxRef = useRef(swipeThreshold(0));
  const fpsStatRef = useRef({ avg: 0, min: 0, dts: [] });
  const fpsTapsRef = useRef({ n: 0, at: 0 });
  const [fpsShown, setFpsShown] = useState(false);
  const [artReady, setArtReady] = useState(false);
  const [duckPressed, setDuckPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const showSwipeHint = !showJumpDuckButtons && runNumber > 0 && runNumber <= SWIPE_HINT_RUNS;
  const input = useRef({ jump: false, duck: false, swipeDuck: false });
  const pausedRef = useRef(true);
  const runStartedRef = useRef(false);
  const endedRef = useRef(false);
  const backgroundAtRef = useRef(null);
  const particlesRef = useRef([]);
  const [paused, setPaused] = useState(Boolean(showHowTo));
  const [started, setStarted] = useState(!showHowTo);
  const [countdown, setCountdown] = useState(() => (showHowTo ? null : reduceMotion ? 0 : instantStart ? 1 : 3));
  const [continuePrompt, setContinuePrompt] = useState(false);
  const [continueBusy, setContinueBusy] = useState(false);
  const [continueTimer, setContinueTimer] = useState(CONTINUE_RING_SECONDS);
  const [, setTick] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const quitRef = useRef(onQuit);
  quitRef.current = onQuit;
  const fpsRef = useRef(onFps);
  fpsRef.current = onFps;
  const premiumRef = useRef(premium);
  premiumRef.current = premium;
  const trackRef = useRef(onTrack);
  trackRef.current = onTrack;

  const resetInputs = () => {
    input.current = { jump: false, duck: false, swipeDuck: false };
    setDuckPressed(false);
    setJumpPressed(false);
  };

  const setPause = (p) => {
    pausedRef.current = p;
    setPaused(p);
    if (p) resetInputs();
  };

  const emitFinish = (runState) => {
    if (endedRef.current) return;
    endedRef.current = true;
    finishRef.current?.(resultOf(runState));
  };

  const emitQuit = (reason = 'quit') => {
    if (endedRef.current) return;
    endedRef.current = true;
    quitRef.current?.({ ...resultOf(runRef.current), reason });
  };

  // Preload active place & active pet sprite frames before countdown begins/completes.
  useEffect(() => {
    let alive = true;
    preloadPlaceArt(initialPlace, activePetId)
      .then(() => {
        if (alive) setArtReady(true);
        // Prefetch the sibling visible place silently for seamless seamless endless transitions.
        const other = initialPlace === 'home' ? 'park' : 'home';
        preloadPlaceArt(other, activePetId).catch(() => null);
      })
      .catch(() => {
        if (alive) setArtReady(true);
      });
    return () => {
      alive = false;
    };
  }, [initialPlace, activePetId]);

  const continueRef = useRef(false);
  continueRef.current = continuePrompt;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (continueRef.current || endedRef.current) return true;
      if (!pausedRef.current) {
        setPause(true);
      } else {
        emitQuit('back');
      }
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let bgTimer = null;
    const clearBgTimer = () => {
      if (bgTimer) {
        clearTimeout(bgTimer);
        bgTimer = null;
      }
    };
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        if (!backgroundAtRef.current) backgroundAtRef.current = Date.now();
        setPause(true);
        if (!bgTimer && runStartedRef.current && !endedRef.current) {
          bgTimer = setTimeout(() => {
            bgTimer = null;
            if (runStartedRef.current && !endedRef.current) {
              emitQuit('background');
            }
          }, BG_QUIT_MS);
        }
      } else {
        clearBgTimer();
        if (backgroundAtRef.current) {
          const awayMs = Date.now() - backgroundAtRef.current;
          backgroundAtRef.current = null;
          if (awayMs > BG_QUIT_MS && runStartedRef.current && !endedRef.current) {
            emitQuit('background');
          }
        }
      }
    });
    return () => {
      clearBgTimer();
      sub.remove();
    };
  }, []);

  // Ensure unexpected unmounts mid-run emit run_quit once.
  useEffect(() => {
    return () => {
      if (runStartedRef.current && !endedRef.current) {
        endedRef.current = true;
        quitRef.current?.({ ...resultOf(runRef.current), reason: 'unmount' });
      }
    };
  }, []);

  useEffect(() => {
    startGameAudio(soundOn, vibrationOn);
  }, [soundOn, vibrationOn]);

  useEffect(() => {
    setGameReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    if (controlsModeSent) return;
    controlsModeSent = true;
    trackEvent('controls_mode', { mode: showJumpDuckButtons ? 'buttons' : 'swipe' });
  }, []);

  useEffect(() => {
    if (countdown === null || paused || !artReady) return;
    if (reduceMotion) {
      const tm = setTimeout(() => {
        resetInputs();
        runStartedRef.current = true;
        setCountdown(null);
        setStarted(true);
        pausedRef.current = false;
      }, REDUCE_MOTION_START_MS);
      return () => clearTimeout(tm);
    }
    if (countdown <= 0) {
      resetInputs();
      goUntilRef.current = Date.now() + 600;
      runStartedRef.current = true;
      setCountdown(null);
      setStarted(true);
      pausedRef.current = false;
      return;
    }
    const tm = setTimeout(() => setCountdown((c) => (c != null ? c - 1 : null)), COUNTDOWN_STEP_MS);
    return () => clearTimeout(tm);
  }, [countdown, paused, reduceMotion, artReady]);

  useEffect(() => {
    let raf = 0;
    let last = null;
    let frames = 0;
    let frameTime = 0;
    const frame = (ts) => {
      const dt = last == null ? 0 : (ts - last) / 1000;
      last = ts;
      if (!pausedRef.current && !endedRef.current) {
        runStartedRef.current = true;
        const next = step(runRef.current, dt, input.current);
        input.current.jump = false;
        input.current.swipeDuck = false;
        next.events.forEach(gameEvent);
        if (!reduceMotion) {
          let pool = particlesRef.current
            .map((p) => ({ ...p, age: p.age + dt, x: p.x + p.vx * dt, y: p.y + p.vy * dt }))
            .filter((p) => p.age < p.life);
          const px = PET_CX;
          const py = PLAYER_GROUND_Y - next.player.height;
          for (const ev of next.events) {
            if (ev === 'jump' || ev === 'doubleJump') pool = spawnParticles(pool, ev, px, py - 4);
            else if (ev === 'land' || ev === 'splash') pool = spawnParticles(pool, ev, px, PLAYER_GROUND_Y - 2);
            else if (ev === 'collect') pool = spawnParticles(pool, ev, px + 8, py - 24);
            else if (ev === 'trick') {
              pool = spawnParticles(pool, 'collect', px - 8, py - 26);
              pool = spawnParticles(pool, 'collect', px + 8, py - 30);
            } else if (ev === 'nearMiss') pool = spawnParticles(pool, ev, px, py - 20);
            else if (ev === 'smash') pool = spawnParticles(pool, ev, px + 14, py - 18);
          }
          particlesRef.current = pool;
          let fx = fxRef.current.map((f) => ({ ...f, age: f.age + dt })).filter((f) => f.age < FX_LIFE[f.kind]);
          const addFx = (f) => {
            fx.push({ id: `${next.t}-${Math.random()}`, age: 0, ...f });
            if (fx.length > MAX_FX) fx = fx.slice(-MAX_FX);
          };
          for (const ev of next.events) {
            if (ev === 'collect') {
              addFx({ kind: 'pop', x: px + 12, y: py - 24 });
              addFx({ kind: 'plus', x: px + 18, y: py - 42 });
            } else if (ev === 'trick') addFx({ kind: 'pop', x: px, y: py - 34 });
            else if (ev === 'hit' || ev === 'shield') addFx({ kind: 'bonk', x: px + 6, y: py - 34 });
          }
          fxRef.current = fx;
        } else if (particlesRef.current.length || fxRef.current.length) {
          particlesRef.current = [];
          fxRef.current = [];
        }
        const st = fpsStatRef.current;
        if (dt > 0) {
          st.dts.push(dt);
          let sum = st.dts.reduce((a, b) => a + b, 0);
          while (sum > FPS_WINDOW_S && st.dts.length > 1) sum -= st.dts.shift();
          st.avg = st.dts.length / sum;
          st.min = 1 / Math.max(...st.dts);
        }
        runRef.current = next;
        frames += 1;
        frameTime += dt;
        if (frameTime >= 5) {
          fpsRef.current?.(frames / frameTime);
          frames = 0;
          frameTime = 0;
        }
        setTick((n) => (n + 1) % 1000000);
        if (next.done) {
          const canPayTreats = Boolean(onPayContinueTreats && treatBalance >= continueTreatCost);
          if (canContinueRun(next) && (premiumRef.current || isRewardedReady('continue') || canPayTreats)) {
            pausedRef.current = true;
            count('continuesOffered');
            trackRef.current?.('continue_offered', { stage_id: next.stage?.id });
            setContinueTimer(CONTINUE_RING_SECONDS);
            setContinuePrompt(true);
          } else {
            emitFinish(next);
            return;
          }
        }
      } else {
        frames = 0;
        frameTime = 0;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const begin = () => {
    resetInputs();
    runStartedRef.current = true;
    setStarted(true);
    if (countdown !== null) {
      setPaused(false);
      pausedRef.current = true;
    } else {
      setPause(false);
    }
  };

  const acceptContinue = (method) => {
    count('continuesTaken');
    trackRef.current?.('continue_taken', { stage_id: stage.id, method });
    runRef.current = continueRun(runRef.current);
    resetInputs();
    setContinuePrompt(false);
    setPaused(false);
    pausedRef.current = true;
    setCountdown(reduceMotion ? 0 : 3);
    setTick((n) => (n + 1) % 1000000);
  };

  const handleDeclineContinue = (reason = 'declined') => {
    trackRef.current?.('continue_declined', { stage_id: stage.id, reason });
    setContinuePrompt(false);
    emitFinish(runRef.current);
  };

  const handleContinue = async () => {
    if (continueBusy) return;
    setContinueBusy(true);
    try {
      let granted = Boolean(premium);
      if (!granted) {
        const res = await showRewardedAd('continue');
        granted = Boolean(res?.rewarded);
      }
      if (granted) {
        acceptContinue(premium ? 'premium' : 'ad');
      } else {
        handleDeclineContinue('ad_dismissed');
      }
    } finally {
      setContinueBusy(false);
    }
  };

  const handleContinueTreats = () => {
    if (continueBusy || !onPayContinueTreats) return;
    if (onPayContinueTreats(continueTreatCost)) {
      acceptContinue('treats');
    }
  };

  useEffect(() => {
    if (!continuePrompt || continueBusy) return;
    const iv = setInterval(() => {
      setContinueTimer((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        if (next <= 0) {
          clearInterval(iv);
          handleDeclineContinue('timeout');
        }
        return next;
      });
    }, 100);
    return () => clearInterval(iv);
  }, [continuePrompt, continueBusy]);

  // Tap anywhere = jump/double-jump; swipe down = duck/fast-fall.
  const pan = useMemo(() => {
    let swiped = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        swiped = false;
      },
      onPanResponderMove: (_, g) => {
        if (swiped || pausedRef.current) return;
        const px = swipePxRef.current;
        if (Math.abs(g.dy) > px && Math.abs(g.dy) >= Math.abs(g.dx)) {
          swiped = true;
          if (g.dy > 0) input.current.swipeDuck = true;
          else input.current.jump = true;
        }
      },
      onPanResponderRelease: () => {
        if (!swiped && !pausedRef.current) input.current.jump = true;
      }
    });
  }, []);

  const run = runRef.current;
  const activePlace = run.stage.endless || run.stage.chase ? run.place || placeAtDist(run.dist) : run.stage.theme || 'home';
  if ((run.stage.endless || run.stage.chase) && activePlace !== placeFxRef.current.current) {
    const prevPlace = placeFxRef.current.current;
    placeFxRef.current = { current: activePlace, prev: prevPlace, fadeStartT: run.t, bannerUntilT: run.t + 2.0 };
    if (!reachedPlacesRef.current.has(activePlace)) {
      reachedPlacesRef.current.add(activePlace);
      trackRef.current?.('place_reached', { place: activePlace, mode: runModeFor(stage) });
    }
  }
  const PLACE_FADE_S = reduceMotion ? 0.01 : 1.2;
  const fadeElapsed = run.t - placeFxRef.current.fadeStartT;
  const fadingPlace = Boolean(placeFxRef.current.prev) && fadeElapsed < PLACE_FADE_S;
  const placeFadeAlpha = fadingPlace ? Math.max(0, Math.min(1, fadeElapsed / PLACE_FADE_S)) : 1;
  const showPlaceBanner = (run.stage.endless || run.stage.chase) && run.t < placeFxRef.current.bannerUntilT;

  const things = visible(run);
  const hurtFresh = run.invuln > HIT_INVULN_S - 0.25 && run.hits > 0;
  const nearMissFresh = (run.nearMissTimer || 0) > 0;
  const shake = !reduceMotion && (hurtFresh || nearMissFresh) ? Math.sin(run.t * 90) * (hurtFresh ? 3 : 2) : 0;
  const goalProg = runGoal ? runGoalProgress(runGoal, run) : null;
  const blink = run.invuln > 0 && (reduceMotion ? true : Math.floor(run.t * 12) % 2 === 0);
  const basePose = run.player.height > 0 ? 'jump' : run.player.ducking ? 'duck' : hurtFresh ? 'hurt' : 'run';
  const pose = countdown !== null ? 'wave' : basePose;
  const spinP = run.player.spinT != null && run.player.height > 0 ? Math.min(1, run.player.spinT / SPIN_S) : null;
  const isScoreMode = Boolean(run.stage.endless || run.stage.chase);
  const goalDx = run.stage.daily || isScoreMode ? null : run.length - run.dist;
  const progress = run.stage.chase
    ? Math.max(0, Math.min(1, (run.chaseGap ?? CHASE_GAP_MAX) / CHASE_GAP_MAX))
    : run.stage.daily
    ? Math.min(1, run.t / run.stage.seconds)
    : Math.min(1, run.dist / run.length);
  const showChaser = Boolean(run.stage.chase);
  const showProgressTrack = Boolean(run.stage.chase || !run.stage.endless);
  const lowGap = Boolean(run.stage.chase && progress < 0.3);
  const meterFlash = lowGap && !reduceMotion && Math.floor(run.t * 8) % 2 === 1;
  const chaserBounce = lowGap && !reduceMotion ? Math.abs(Math.sin(run.t * 14)) * 3.5 : 0;

  const { width, height } = size;
  const aspect = width > 0 && height > 0 ? Math.max(1.03, Math.min(2.4, height / width)) : 1.78;
  const totalViewH = Math.round(CAM_W * aspect);
  const bottomTrackMargin = Math.max(76, Math.round(totalViewH * 0.17));
  const viewMaxY = PLAYER_GROUND_Y + bottomTrackMargin;
  const viewMinY = viewMaxY - totalViewH;

  const activePowers = Object.keys(POWER_DURATION).filter((k) => run.power[k] > 0);
  if (run.power.shield) activePowers.unshift('shield');
  const shownBest = Math.max(bestScore || 0, run.score || 0);
  const happy = nearMissFresh || (run.treatStreak || 0) >= 3;
  const dashAlertItem = things.find((e) => (e.type === 'catDash' || e.type === 'dogDash') && e.x - run.dist > 140 && e.x - run.dist <= CAM_W - PLAYER_X + 60);
  const ringR = 22;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - Math.max(0, Math.min(1, continueTimer / CONTINUE_RING_SECONDS)));
  const pct = Math.round(progress * 100);
  const animPhase = run.dist / 10;

  const visibleThings = things
    .map((e) => ({ ...e, sx: e.x - run.dist + PLAYER_X }))
    .filter((e) => e.sx + e.w >= -40 && e.sx <= CAM_W + 40);

  const feel = reduceMotion ? null : { jumpT: run.player.justJumpedT, landT: run.player.justLandedT, fastFall: run.player.fastFall };
  const maxSpeedNow = (isScoreMode ? run.stage.maxSpeed || 410 : (run.stage.speed || 260) + (run.stage.ramp || 0)) * (run.speedScale || 1);
  const fast = !reduceMotion && countdown === null && (run.power.speed > 0 || currentSpeed(run) > maxSpeedNow * 0.85);
  const showGo = !reduceMotion && countdown === null && Date.now() < goUntilRef.current;
  if (isScoreMode && bestScore > 0 && run.score > bestScore && newBestAtRef.current == null) newBestAtRef.current = run.t;
  const newBestT = newBestAtRef.current == null ? null : run.t - newBestAtRef.current;
  const hintT = countdown === null && started ? run.t : 0;

  const playerY = PLAYER_GROUND_Y - run.player.height;
  const playerShadowRx = Math.max(10, 24 - run.player.height * 0.1);
  const chaserX = showChaser ? Math.max(-10, PLAYER_X - 58 - progress * 54) : -100;

  const renderWorldThing = (e) => {
    const shownY = e.kind === 'obstacle' && e.y > 0 ? Math.round(e.y * 1.55) : e.y;
    const bobOffset = e.type === 'bird' && !reduceMotion ? Math.sin(run.t * 8 + e.x * 0.05) * 4 : 0;
    const sy = PLAYER_GROUND_Y - shownY - e.h + bobOffset;
    return (
      <G key={e.id}>
        {e.kind === 'obstacle' && shownY > 0 && e.type !== 'sprinkler' ? (
          <Ellipse cx={e.sx + e.w / 2} cy={PLAYER_GROUND_Y} rx={Math.max(6, e.w * 0.34)} ry={2.8} fill="rgba(36,29,59,0.2)" />
        ) : null}
        <G transform={`translate(${e.sx} ${sy})`}>
          <Thing kind={e.kind} type={e.type} w={e.w} h={e.h} lift={shownY} t={run.t} />
        </G>
      </G>
    );
  };

  return (
    <View style={s.wrap}>
      <View
        style={s.stage}
        onLayout={(e) => {
          swipePxRef.current = swipeThreshold(e.nativeEvent.layout.width);
          setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
        }}
      >
        <View
          style={s.touchCanvas}
          {...(!paused && !continuePrompt ? pan.panHandlers : {})}
          accessible={!paused && countdown === null}
          accessibilityLabel={t('game.playAreaA11y')}
        >
          {width > 0 && (
            <Svg width={width} height={height} viewBox={`0 ${viewMinY} ${CAM_W} ${totalViewH}`} preserveAspectRatio="xMidYMax slice">
              <Defs>
                <ClipPath id="face">
                  <Circle cx={0} cy={0} r={9} />
                </ClipPath>
              </Defs>
              <G transform={shake ? `translate(${shake} 0)` : undefined}>
                {fadingPlace ? (
                  <>
                    <Backdrop theme={placeFxRef.current.prev} dist={run.dist} reduceMotion={reduceMotion} viewMinY={viewMinY} totalViewH={totalViewH} />
                    <Midground theme={placeFxRef.current.prev} dist={run.dist} reduceMotion={reduceMotion} />
                  </>
                ) : null}
                <Backdrop theme={activePlace} dist={run.dist} reduceMotion={reduceMotion} viewMinY={viewMinY} totalViewH={totalViewH} opacity={fadingPlace ? placeFadeAlpha : 1} />
                <Midground theme={activePlace} dist={run.dist} reduceMotion={reduceMotion} opacity={fadingPlace ? placeFadeAlpha : 1} />

                {goalDx != null && goalDx <= CAM_W - PLAYER_X + 60 && goalDx >= -90 ? (
                  <G transform={`translate(${goalDx + PLAYER_X + 26} ${PLAYER_GROUND_Y})`}>
                    <Goal theme={activePlace} />
                  </G>
                ) : null}

                {visibleThings.map(renderWorldThing)}

                {dashAlertItem ? (
                  <SvgImage
                    href={SPRITES.impactAlert}
                    x={CAM_W - 42}
                    y={PLAYER_GROUND_Y - 56}
                    width={32}
                    height={24}
                    preserveAspectRatio="xMidYMid meet"
                  />
                ) : null}

                {showChaser ? (
                  <G transform={`translate(${chaserX} ${PLAYER_GROUND_Y - 38 - chaserBounce})`}>
                    <Chaser chaser={stage.chaser} phase={animPhase} view="side" />
                  </G>
                ) : null}

                {run.player.height > 0 ? (
                  <Ellipse cx={PET_CX} cy={PLAYER_GROUND_Y} rx={playerShadowRx} ry={3.4} fill="rgba(36,29,59,0.22)" opacity={blink ? 0.5 : 1} />
                ) : null}

                <G transform={`translate(${PET_CX} ${playerY})`} opacity={blink ? 0.5 : 1}>
                  {run.power.magnet > 0 ? (
                    <SvgImage
                      href={Math.floor(run.t * 5) % 2 ? SPRITES.fxMagnet2 : SPRITES.fxMagnet1}
                      x={-42}
                      y={-76}
                      width={84}
                      height={84}
                      opacity={0.75}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : null}
                  <PetSprite
                    petId={activePetId}
                    species={pet.species}
                    pose={pose}
                    happy={happy}
                    rising={run.player.vy > 0}
                    spin={reduceMotion ? null : spinP}
                    feel={feel}
                    clock={run.t}
                    cx={0}
                    floor={0}
                    targetH={PET_DRAW_H}
                  />
                  {run.power.shield ? (
                    <SvgImage href={SPRITES.fxShield} x={-36} y={-70} width={72} height={72} opacity={0.45} preserveAspectRatio="xMidYMid meet" />
                  ) : null}
                  {run.power.double > 0 ? (
                    <SvgImage href={SPRITES.fxDouble} x={10} y={-76 + (reduceMotion ? 0 : Math.sin(run.t * 6) * 2)} width={22} height={16} preserveAspectRatio="xMidYMid meet" />
                  ) : null}
                  {faceUri ? <NameTag name={pet.name} faceUri={faceUri} /> : null}
                </G>

                {particlesRef.current.map((p) => {
                  const alpha = Math.max(0, 1 - p.age / p.life);
                  if (p.kind === 'streak') {
                    return <Line key={p.id} x1={p.x} y1={p.y} x2={p.x - p.r} y2={p.y} stroke={p.color} strokeWidth={2.5} strokeLinecap="round" opacity={alpha} />;
                  }
                  return <Circle key={p.id} cx={p.x} cy={p.y} r={p.r} fill={p.color} opacity={alpha} />;
                })}
                {fxRef.current.map((f) => {
                  const u = f.age / FX_LIFE[f.kind];
                  if (f.kind === 'plus') {
                    return (
                      <SvgText key={f.id} x={f.x} y={f.y - u * 14} fontSize={10} fontWeight="bold" fill={C.butter} stroke={C.ink} strokeWidth={0.8} opacity={1 - u} textAnchor="middle">
                        +1
                      </SvgText>
                    );
                  }
                  const frames = FX_ART[f.kind];
                  const href = frames[Math.min(frames.length - 1, Math.floor(u * frames.length))];
                  const sz = f.kind === 'pop' ? 26 + u * 14 : 34;
                  return <SvgImage key={f.id} href={href} x={f.x - sz / 2} y={f.y - sz / 2} width={sz} height={sz} opacity={f.kind === 'pop' ? 1 - u * 0.6 : 1} preserveAspectRatio="xMidYMid meet" />;
                })}
                {fast ? (
                  <G opacity={run.power.speed > 0 ? 0.5 : 0.25}>
                    <SvgImage href={Math.floor(run.t * 12) % 2 ? SPRITES.fxSpeed2 : SPRITES.fxSpeed1} x={-6} y={viewMinY + totalViewH * 0.25} width={54} height={totalViewH * 0.5} preserveAspectRatio="none" />
                  </G>
                ) : null}
              </G>
            </Svg>
          )}
        </View>

        {/* Overlaid Translucent Pill HUD */}
        <View style={s.hudOverlay} pointerEvents="box-none">
          <View style={s.hudTopRow}>
            <View style={s.avatarPill}>
              <View style={s.avatarRing}>
                {faceUri ? (
                  <Image source={{ uri: faceUri }} style={s.avatarImg} />
                ) : (
                  <PetPreview species={pet.species} wardrobe={wardrobe} size={28} />
                )}
              </View>
              <View>
                <Text style={s.hudMiniLabel} numberOfLines={1}>
                  {t(stage.nameKey)}
                </Text>
                <Text
                  style={s.hudBigNum}
                  numberOfLines={1}
                  onPress={() => {
                    const now = Date.now();
                    const tp = fpsTapsRef.current;
                    tp.n = now - tp.at < 800 ? tp.n + 1 : 1;
                    tp.at = now;
                    if (tp.n >= 5) {
                      tp.n = 0;
                      setFpsShown((v) => !v);
                    }
                  }}
                >
                  {isScoreMode ? run.score : `${pct}%`}
                </Text>
              </View>
            </View>

            {isScoreMode ? (
              <View style={s.scorePill}>
                <Text style={s.scoreLine} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {t('game.hud.score', { n: run.score })}
                </Text>
                <Text style={s.bestLine} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {t('game.hud.best', { n: shownBest })}
                </Text>
              </View>
            ) : (
              <View style={s.scorePill}>
                <Text style={s.heartsText} accessibilityLabel={t('game.heartsA11y', { n: run.hearts })} maxFontSizeMultiplier={1.3}>
                  {'❤️'.repeat(run.hearts)}
                  {'🤍'.repeat(Math.max(0, run.stage.hearts - run.hearts))}
                </Text>
              </View>
            )}

            <View style={s.hudRightCluster}>
              {run.stage.chase ? (
                <View style={s.gapPill}>
                  <Text style={s.gapLabel}>{t('game.chase.gapLabel')}</Text>
                  <View style={[s.gapPlus, lowGap && { backgroundColor: C.coral }]}>
                    <Text style={s.gapPlusText}>{lowGap ? '!' : '+'}</Text>
                  </View>
                </View>
              ) : isScoreMode ? (
                <View style={s.heartsPill}>
                  <Text style={s.heartsText} accessibilityLabel={t('game.heartsA11y', { n: run.hearts })} maxFontSizeMultiplier={1.3}>
                    {'❤️'.repeat(run.hearts)}
                    {'🤍'.repeat(Math.max(0, run.stage.hearts - run.hearts))}
                  </Text>
                </View>
              ) : null}
              <Pressable onPress={() => setPause(true)} style={s.pauseBtn} accessibilityRole="button" accessibilityLabel={t('game.pause')} hitSlop={8}>
                <View style={s.pauseHighlight} />
                <Text style={s.pauseIcon}>⏸</Text>
              </Pressable>
            </View>
          </View>

          <View style={s.hudSecondRow} pointerEvents="none">
            <View style={s.treatsPill} accessibilityLabel={t('game.treatsA11y', { n: run.treats })}>
              <Image source={pet.species === 'cat' ? SPRITES.iconFish : SPRITES.iconBone} style={s.treatIconImg} resizeMode="contain" />
              <Text style={s.treatsText}>{run.treats}</Text>
            </View>

            {showProgressTrack ? (
              <View style={s.progressBarWrap}>
                <View style={s.progressHeadBadge}>
                  <PetPreview species={pet.species} wardrobe={wardrobe} size={18} />
                </View>
                <View
                  style={[s.progressTrack, meterFlash && { borderColor: C.coral }]}
                  accessibilityLabel={run.stage.chase ? t('game.chase.gapA11y', { pct }) : t('game.progressA11y', { pct })}
                >
                  <View style={[s.progressFill, { width: `${pct}%`, backgroundColor: lowGap ? C.coral : C.lime }]} />
                  <Text style={s.flagText}>🏁</Text>
                </View>
              </View>
            ) : null}
          </View>

          {run.multiplier > 1 || goalProg ? (
            <View style={s.goalRow} pointerEvents="none">
              {run.multiplier > 1 ? (
                <Text style={s.multText} accessibilityLabel={t('game.multiplierA11y', { n: run.multiplier })}>
                  {t('game.multiplier', { n: run.multiplier })}
                </Text>
              ) : null}
              {goalProg ? (
                <View style={[s.goalChip, goalProg.done && s.goalChipDone]}>
                  <Text style={s.goalChipText} numberOfLines={1}>
                    {goalProg.done ? '✓ ' : ''}
                    {t(`game.goal.${runGoal.type}`, { n: goalProg.target })} ({goalProg.current}/{goalProg.target})
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {showPlaceBanner ? (
            <View style={s.placeBannerWrap} pointerEvents="none">
              <View style={s.placeBannerPill}>
                <Text style={s.placeBannerText}>
                  {t('game.placeBanner', {
                    emoji: PLACE_EMOJIS[activePlace] || '🐾',
                    place: t(`game.place.${activePlace}`)
                  })}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {activePowers.length > 0 && (
          <View style={s.powers} pointerEvents="none">
            {activePowers.map((k) => (
              <Svg key={k} width={26} height={26} viewBox="0 0 28 28">
                <PowerIcon type={k} />
              </Svg>
            ))}
          </View>
        )}

        {/* Jump & Duck Arcade Controls (no Left/Right arrows) */}
        {showJumpDuckButtons ? (
          <View style={s.controlsOverlay} pointerEvents="box-none">
            <Pressable
              style={[s.spriteCtrlBtn, duckPressed && s.circleBtnPressed]}
              onPressIn={() => {
                setDuckPressed(true);
                input.current.duck = true;
              }}
              onPressOut={() => {
                setDuckPressed(false);
                input.current.duck = false;
              }}
              accessibilityRole="button"
              accessibilityLabel={t('game.duck')}
            >
              <Image source={SPRITES.btnDown} style={s.btnSprite} resizeMode="contain" />
            </Pressable>

            <Pressable
              style={[s.spriteCtrlBtn, jumpPressed && s.circleBtnPressed]}
              onPressIn={() => {
                setJumpPressed(true);
                input.current.jump = true;
              }}
              onPressOut={() => setJumpPressed(false)}
              accessibilityRole="button"
              accessibilityLabel={t('game.jump')}
            >
              <Image source={SPRITES.btnUp} style={s.btnSprite} resizeMode="contain" />
            </Pressable>
          </View>
        ) : null}

        {!paused && countdown !== null && !reduceMotion && countdown > 0 && (
          <View style={s.countdownOverlay} pointerEvents="none" accessibilityLabel={String(countdown)}>
            <Image key={countdown} source={COUNTDOWN_ART[countdown] || SPRITES.cd1} style={s.countdownSign} resizeMode="contain" />
          </View>
        )}
        {!paused && showGo ? (
          <View style={s.countdownOverlay} pointerEvents="none">
            <Image source={SPRITES.cdGo} style={s.goSign} resizeMode="contain" />
          </View>
        ) : null}

        {newBestT != null && newBestT < 1.8 ? (
          <View style={s.newBestWrap} pointerEvents="none" accessibilityLabel={t('game.newBestBanner')}>
            <Image
              source={SPRITES.newBest}
              style={[
                s.newBestImg,
                !reduceMotion && { transform: [{ scale: Math.min(1, 0.6 + newBestT * 3) }] },
                { opacity: newBestT > 1.4 ? Math.max(0, (1.8 - newBestT) / 0.4) : 1 }
              ]}
              resizeMode="contain"
            />
          </View>
        ) : null}

        {showSwipeHint && hintT < SWIPE_HINT_S && !paused ? (
          <View style={s.swipeHintWrap} pointerEvents="none">
            <Text style={[s.swipeHint, { opacity: hintT > SWIPE_HINT_S - 1 ? SWIPE_HINT_S - hintT : 1 }]}>{t('game.swipeHint')}</Text>
          </View>
        ) : null}

        {__DEV__ || fpsShown ? (
          <View style={s.fpsBox} pointerEvents="none">
            <Text style={s.fpsText}>
              {Math.round(fpsStatRef.current.avg)} fps · min {Math.round(fpsStatRef.current.min)}
            </Text>
          </View>
        ) : null}

        {continuePrompt && (
          <View style={s.overlay}>
            <View style={{ alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
              <Svg width={58} height={58} viewBox="0 0 58 58">
                <Circle cx={29} cy={29} r={ringR} stroke={C.paper} strokeWidth={5} fill="none" />
                <Circle
                  cx={29}
                  cy={29}
                  r={ringR}
                  stroke={C.coral}
                  strokeWidth={5}
                  fill="none"
                  strokeDasharray={`${ringCirc} ${ringCirc}`}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 29 29)"
                />
                <SvgText x={29} y={35} fontSize={18} fontFamily={F.bold} fill={C.ink} textAnchor="middle">
                  {Math.ceil(continueTimer)}
                </SvgText>
              </Svg>
            </View>
            <Text style={s.overlayTitle}>
              {stage.chase ? t('game.end.caughtBy', { chaser: t(stage.chaser?.nameKey || 'game.chaser.vacuum') }) : t('game.end.endlessDone')}
            </Text>
            <Text style={s.overlaySub}>{stage.chase ? t('game.continueRun.chaseSub') : t('game.continueRun.endlessSub')}</Text>
            <View style={s.overlayButtons}>
              {premium || isRewardedReady('continue') ? (
                <StickerButton
                  label={premium ? t('game.continueRun.freeBtn') : t('game.continueRun.adBtn')}
                  emoji={premium ? '👑' : '🎬'}
                  color={C.butter}
                  disabled={continueBusy}
                  onPress={handleContinue}
                />
              ) : null}
              {onPayContinueTreats && treatBalance >= continueTreatCost ? (
                <StickerButton
                  label={t('game.continueRun.treatBtn', { n: continueTreatCost })}
                  emoji={pet.species === 'cat' ? '🐟' : '🦴'}
                  color={C.mint}
                  disabled={continueBusy}
                  onPress={handleContinueTreats}
                />
              ) : null}
              <StickerButton label={t('game.continueRun.endBtn')} color={C.paper} disabled={continueBusy} onPress={() => handleDeclineContinue('declined')} />
            </View>
          </View>
        )}

        {paused && !continuePrompt && (
          <View style={s.overlay}>
            <Text style={s.overlayTitle}>{started ? t('game.paused') : t(stage.nameKey)}</Text>
            {started ? (
              <Text style={s.overlaySub}>
                {pet.name} · {stage.chase ? t('game.end.score', { n: run.score }) : stage.endless ? t('game.end.score', { n: run.score }) : `${pct}%`}
              </Text>
            ) : (
              <Text style={s.overlaySub}>
                {stage.chase
                  ? t('game.chase.howTo', { chaser: t(stage.chaser?.nameKey || 'game.chaser.vacuum') })
                  : stage.endless
                  ? t('game.endless.howTo')
                  : t('game.howToHearts')}
              </Text>
            )}
            <View style={s.overlayButtons}>
              <StickerButton label={started ? t('game.resume') : t('game.go')} emoji="▶️" onPress={begin} />
              <StickerButton label={t('game.quit')} color={C.paper} onPress={() => emitQuit('pause')} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const NameTag = React.memo(function NameTag({ name, faceUri }) {
  const label = String(name || '').slice(0, 14);
  const w = Math.max(40, label.length * 7 + (faceUri ? 30 : 16));
  const x = -w / 2;
  return (
    <G transform={`translate(${x} -86)`}>
      <SvgText x={faceUri ? 22 : w / 2} y={12} textAnchor={faceUri ? 'start' : 'middle'} fontSize={11} fontFamily={F.semibold} fill={C.ink} stroke={C.paper} strokeWidth={2.5} paintOrder="stroke">
        {label}
      </SvgText>
      {faceUri ? (
        <G transform="translate(10 9)">
          <SvgImage href={{ uri: faceUri }} x={-8} y={-8} width={16} height={16} preserveAspectRatio="xMidYMid slice" clipPath="url(#face)" />
          <Circle cx={0} cy={0} r={8} fill="none" stroke={C.ink} strokeWidth={1.5} />
        </G>
      ) : null}
    </G>
  );
});

const s = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#BDE6F7'
  },
  stage: {
    flex: 1,
    width: '100%',
    backgroundColor: '#BDE6F7',
    overflow: 'hidden'
  },
  touchCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1
  },
  hudOverlay: {
    position: 'absolute',
    top: 10,
    left: SP.hudPadX,
    right: SP.hudPadX,
    zIndex: 6,
    gap: SP.hudGap
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5
  },
  avatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.hudPill,
    borderRadius: R.pill,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3
  },
  avatarRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.butter,
    backgroundColor: '#FDE8D0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  avatarImg: { width: 28, height: 28, borderRadius: 14 },
  hudMiniLabel: { fontFamily: F.semibold, fontSize: 10, color: '#E2EFF8', maxWidth: 74 },
  hudBigNum: { fontFamily: F.bold, fontSize: 13, color: C.paper, fontVariant: ['tabular-nums'] },
  scorePill: {
    backgroundColor: C.hudPill,
    borderRadius: R.hudPill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scoreLine: { fontFamily: F.bold, fontSize: 12, color: C.paper, fontVariant: ['tabular-nums'] },
  bestLine: { fontFamily: F.medium, fontSize: 11, color: '#D7EBF7', fontVariant: ['tabular-nums'] },
  heartsPill: {
    backgroundColor: C.hudPill,
    borderRadius: R.pill,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  heartsText: { fontSize: 13, letterSpacing: -1 },
  hudRightCluster: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  gapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.hudPill,
    borderRadius: R.pill,
    paddingLeft: 8,
    paddingRight: 3,
    paddingVertical: 3
  },
  gapLabel: { fontFamily: F.bold, fontSize: 11, color: C.paper },
  gapPlus: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: C.lime,
    borderWidth: 1.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center'
  },
  gapPlusText: { fontFamily: F.bold, fontSize: 12, color: C.paper, lineHeight: 14 },
  pauseBtn: {
    width: 34,
    height: 34,
    borderRadius: R.pauseBtn,
    borderWidth: 2,
    borderColor: C.ink,
    backgroundColor: C.arcadeBlue,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  pauseHighlight: {
    position: 'absolute',
    top: 2,
    left: 5,
    right: 5,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)'
  },
  pauseIcon: { fontSize: 14, color: C.paper },
  hudSecondRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  treatsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.hudPill,
    borderRadius: R.pill,
    paddingHorizontal: 9,
    paddingVertical: 2
  },
  treatIconImg: { width: 16, height: 14 },
  treatsText: { fontFamily: F.bold, fontSize: 12, color: C.paper, fontVariant: ['tabular-nums'] },
  progressBarWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center'
  },
  progressHeadBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFF8ED',
    borderWidth: 1.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
    zIndex: 2,
    overflow: 'hidden'
  },
  progressTrack: {
    flex: 1,
    height: 13,
    borderRadius: R.progress,
    borderWidth: 2,
    borderColor: C.ink,
    backgroundColor: C.hudTrack,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center'
  },
  progressFill: { height: '100%', backgroundColor: C.lime },
  flagText: { position: 'absolute', right: 3, fontSize: 10 },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  multText: { fontFamily: F.bold, fontSize: 15, color: C.amber },
  goalChip: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: R.pill,
    backgroundColor: C.hudPill
  },
  goalChipDone: { backgroundColor: C.limeDark },
  goalChipText: { fontFamily: F.semibold, fontSize: 11, color: C.paper },
  placeBannerWrap: { alignItems: 'center', marginTop: 4 },
  placeBannerPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: R.pill,
    backgroundColor: C.butter,
    borderWidth: 2,
    borderColor: C.ink
  },
  placeBannerText: { fontFamily: F.bold, fontSize: 13, color: C.ink },
  powers: { position: 'absolute', top: 96, right: 10, flexDirection: 'row', gap: 4, zIndex: 4 },
  controlsOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 6
  },
  spriteCtrlBtn: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  btnSprite: { width: 56, height: 56 },
  circleBtnPressed: { transform: [{ scale: 0.94 }] },
  countdownOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9, elevation: 9, alignItems: 'center', justifyContent: 'center' },
  countdownSign: { width: 96, height: 146 },
  goSign: { width: 190, height: 113 },
  newBestWrap: { position: 'absolute', top: 118, left: 0, right: 0, alignItems: 'center', zIndex: 8 },
  newBestImg: { width: 220, height: 90 },
  swipeHintWrap: { position: 'absolute', bottom: 28, left: 16, right: 16, alignItems: 'center', zIndex: 6 },
  swipeHint: { fontFamily: F.bold, fontSize: 15, color: C.paper, backgroundColor: 'rgba(36,29,59,0.62)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, overflow: 'hidden', textAlign: 'center' },
  fpsBox: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, zIndex: 20 },
  fpsText: { color: '#9CFF9C', fontSize: 11, fontFamily: F.bold },
  countdownBubble: { width: 84, height: 84, borderRadius: 42, borderWidth: INK_WIDTH, borderColor: C.ink, backgroundColor: C.butter, alignItems: 'center', justifyContent: 'center' },
  countdownText: { fontFamily: F.bold, fontSize: 44, color: C.ink },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, elevation: 10, backgroundColor: 'rgba(242,239,252,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  overlayTitle: { fontFamily: F.bold, fontSize: 26, color: C.ink, textAlign: 'center' },
  overlaySub: { fontFamily: F.regular, fontSize: 15, color: C.inkSoft, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  overlayButtons: { flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' }
});
