import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Alert, Share } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import Svg from 'react-native-svg';
import { C, F, R, SP } from '../../theme';
import { useI18n } from '../../i18n';
import { Sticker, StickerButton, ScreenTitle, useReduceMotion } from '../ui';
import useGame from '../../game/useGame';
import { shouldShowHowTo, recordModeRun, effectiveReduceMotion } from '../../game/gameStore';
import { recordStage, nextStageAfter, totalStars, suggestedStage, isUnlocked } from '../../game/progress';
import { stagesFor, dailyStage, milestonesReached, milestoneReward } from '../../game/stages';
import { hashString } from '../../game/random';
import { count, recordFps } from '../../game/counters';
import RunnerScreen from './RunnerScreen';
import PetPreview from './PetPreview';
import StageMap, { ModeCards } from './StageMap';
import StageEnd from './StageEnd';
import { PowerIcon } from './Things';
import TreatRound from './TreatRound';
import { pickQuestions, recordAnswer, petChangesFor, rememberAskedClip, usableAnswer } from '../../game/treatRound';
import { UNSURE } from '../../game/questions';
import { fileExists, keepMoment } from '../../storage/photos';
import { playFile } from '../../audio/sounds';
import PhotoChallenge from './PhotoChallenge';
import Moments from './Moments';
import useMoments from '../../game/useMoments';
import { challengeSituation, saveMoment, reencodeWithoutMetadata, shouldUploadPhoto, uploadMeta, PHOTO_REWARD } from '../../game/photoChallenge';
import { queuePhoto } from '../../contribute/contributions';
import {
  dayKey,
  dailySeed,
  updateStreak,
  streakShown,
  saverAvailable,
  streakRewardFor,
  nextStreakReward,
  updateWeeklyBest,
  challengeFor,
  advanceChallenge,
  CHALLENGE_REWARD
} from '../../game/daily';
import { giftStatus, claimDailyGift } from '../../game/dailyGift';
import DailyGiftModal from './DailyGiftModal';
import { unlockItem, selectSidePet, buySidePet, getSidePet, defaultSidePetForColour, freeSidePetFor } from '../../game/wardrobe';
import { characterNudge } from '../../game/characters';
import {
  shouldOfferReminderPrompt,
  syncStreakReminder,
  cancelStreakReminders,
  requestReminderPermission,
  computeUsualPlayHour,
  settleIgnoredReminder
} from '../../game/reminders';
import { startGameAudio, gameEvent, setGameSound, setGameVibration, gameNewBest } from '../../game/sfx';
import { pickRewardLine, pickCaughtLine } from '../../lines';
import Wardrobe from './Wardrobe';
import LivesSheet from './LivesSheet';
import PremiumSheet from './PremiumSheet';
import { livesNow, canStartRun, useLife, addLife, formatWait, firstDayRemainingMs, formatHoursLeft, MAX_LIVES } from '../../game/lives';
import { recordRunForInterstitial, shouldShowInterstitial, recordInterstitialShown } from '../../game/interstitial';
import { getAdsStatus, onAdsStatusChange, showRewardedAd, showInterstitialAd } from '../../game/ads';
import { onPurchaseEvent, confirmConsumableGranted } from '../../game/purchases';
import { canOfferDoubleTreats, recordDoubleTreats } from '../../game/doubleTreats';
import {
  PREMIUM_BONUS_TREATS,
  STARTER_PACK,
  grantConsumableOnce,
  shouldTriggerStarterOffer
} from '../../game/storeItems';
import { track, scoreBucket, distanceBucket, msBucket, runModeFor } from '../../game/analytics';
import { logMetaRunFinished } from '../../game/meta';
import ScoreShareCard from './ScoreShareCard';
import { canShareRunScore, buildScoreShareMessage } from '../../game/shareScore';
import {
  pickRunGoal,
  runGoalProgress,
  recordRecentRun,
  nearMissStatus
} from '../../game/runFeel';

const MAX_WAITING_POWER_UPS = 4;

// The Play tab: a little runner starring the active pet. Screens:
// hub (map and extras) -> run -> end card -> next stage / map.
export default function PlayTab({ pet, species, breed, history, onTeach, onUpdatePet, shareClips, settings, onUpdateSettings, onRunningChange, backRef, autoStart = false, onAutoStarted, openedFromReminder = false, onReminderSourceConsumed }) {
  const { t, lang } = useI18n();
  const systemReduceMotion = useReduceMotion();
  const {
    ready,
    game,
    lives,
    interstitial,
    doubleTreats,
    gift,
    extraSavers,
    store,
    premium,
    options,
    updateGame,
    updateLives,
    updateInterstitial,
    updateDoubleTreats,
    updateGift,
    updateExtraSavers,
    updateStore,
    setPremium,
    setGoldOwned,
    setOptions
  } = useGame(pet);
  const reduceMotion = effectiveReduceMotion(options, systemReduceMotion);
  const [screen, setScreen] = useState({ name: 'hub' });
  const [refundNotice, setRefundNotice] = useState(0);
  const [livesSheet, setLivesSheet] = useState({ open: false, pendingStage: null, pendingPowerUps: [], fromReplay: false });
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [adsStatus, setAdsStatus] = useState(() => getAdsStatus());
  const [now, setNow] = useState(() => Date.now());
  const scoreCardRef = useRef(null);
  const giftAutoShownRef = useRef(null);
  const moments = useMoments();
  const petMoments = moments.all.filter((m) => m.petId === pet.id);
  const faceUri = petMoments.find((m) => m.id === game?.faceMomentId)?.uri || null;
  const today = dayKey();
  const photosToday = game?.photoDay === today ? game.photosToday || 0 : 0;
  const situation = challengeSituation(today, pet.id, photosToday);

  useEffect(() => onAdsStatusChange(setAdsStatus), []);
  useEffect(
    () =>
      onPurchaseEvent((ev) => {
        if (ev?.type === 'granted' || ev?.type === 'restored') {
          setPremium(true);
          if (!store.premiumBonusGranted) {
            updateStore((st) => ({ ...st, premiumBonusGranted: true }));
            updateGame((g) => ({
              ...g,
              bank: g.bank + PREMIUM_BONUS_TREATS,
              lifetimeTreats: g.lifetimeTreats + PREMIUM_BONUS_TREATS
            }));
          }
        } else if (ev?.type === 'starter_granted' || ev?.type === 'starter_restored') {
          if (!store.starterBought) {
            updateStore((st) => ({ ...st, starterBought: true }));
            updateExtraSavers((n) => n + STARTER_PACK.extraSavers);
            updateGame((g) => ({
              ...g,
              wardrobe: unlockItem(g.wardrobe, STARTER_PACK.itemId),
              bank: g.bank + STARTER_PACK.treats,
              lifetimeTreats: g.lifetimeTreats + STARTER_PACK.treats
            }));
          }
        } else if (ev?.type === 'character_granted' || ev?.type === 'character_restored') {
          if (ev.type === 'character_granted') track('character_unlocked', { id: 'char-gold', method: 'paid' });
          setGoldOwned(true, { equipSpecies: ev.type === 'character_granted' ? pet.species : null });
        } else if (ev?.type === 'consumable_granted') {
          const { granted, tokens } = grantConsumableOnce(store.processedTokens, ev.token, ev.treats);
          if (granted > 0) {
            updateStore((st) => ({ ...st, processedTokens: tokens }));
            updateGame((g) => ({
              ...g,
              bank: g.bank + granted,
              lifetimeTreats: g.lifetimeTreats + granted
            }));
          }
          // Stored (or already stored earlier): now let Play consume the pack.
          confirmConsumableGranted(ev.token);
        }
      }),
    [setPremium, setGoldOwned, pet.species, store.premiumBonusGranted, store.starterBought, store.processedTokens, updateStore, updateExtraSavers, updateGame]
  );

  // Surface one-time treat refund banner after migrating retired 3.x outfits/boards.
  useEffect(() => {
    if (!ready || !game?.pendingRefundNotice || game.pendingRefundNotice <= 0) return;
    const amt = game.pendingRefundNotice;
    setRefundNotice(amt);
    updateGame((g) => ({ ...g, pendingRefundNotice: 0 }));
  }, [ready, game?.pendingRefundNotice, updateGame]);

  useEffect(() => {
    if (screen.name !== 'hub') return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [screen.name]);

  useEffect(() => {
    onRunningChange?.(screen.name === 'run');
    return () => onRunningChange?.(false);
  }, [screen.name, onRunningChange]);

  useEffect(() => {
    if (!ready || !game || !moments.ready) return;
    if (screen.name !== 'hub' || autoStart) return;
    if (giftAutoShownRef.current === today) return;
    const gStat = giftStatus(gift, today);
    if (!gStat.claimedToday) {
      giftAutoShownRef.current = today;
      setGiftModalOpen(true);
      track('gift_shown', { day: gStat.nextDay, ...(openedFromReminder ? { source: 'reminder' } : {}) });
    }
  }, [ready, game, moments.ready, screen.name, autoStart, gift, today, openedFromReminder]);

  useEffect(() => {
    if (!ready || !game) return;
    if (!options?.reminders) {
      cancelStreakReminders();
      return;
    }
    const ignored = settleIgnoredReminder({
      lastReminderDay: options.lastReminderDay,
      lastPlayedDay: game.streak?.lastDay,
      lastGiftClaimedDay: gift?.lastClaimedDay || null,
      today,
      ignoredCount: options.reminderIgnoredCount
    });
    if (ignored.changed) {
      setOptions({ reminderIgnoredCount: ignored.ignoredCount, lastReminderDay: null });
      return;
    }
    syncStreakReminder({
      enabled: Boolean(options.reminders),
      streak: game.streak,
      gift,
      species: pet.species,
      today,
      petName: pet.name,
      translateFn: t,
      runHours: options?.recentRunHours,
      livesEmptyAtClose: Boolean(options.livesEmptyAtClose),
      ignoredCount: options.reminderIgnoredCount || 0,
      lastScheduledDay: options.lastReminderDay,
      requestPermissionOnSchedule: false
    }).then((res) => {
      if (res?.scheduled && res.scheduledForDay && res.scheduledForDay !== options.lastReminderDay) {
        setOptions({ lastReminderDay: res.scheduledForDay });
      }
    });
  }, [
    ready,
    game?.streak?.count,
    game?.streak?.lastDay,
    gift?.day,
    gift?.lastClaimedDay,
    options?.reminders,
    options?.lastReminderDay,
    options?.recentRunHours,
    options?.livesEmptyAtClose,
    options?.reminderIgnoredCount,
    pet.name,
    pet.species,
    today,
    t,
    setOptions
  ]);

  const showNotice = useCallback(
    (message, action) =>
      Alert.alert(
        '',
        message,
        action ? [{ text: t('pets.cancel'), style: 'cancel' }, { text: action.label, onPress: action.onPress }] : undefined
      ),
    [t]
  );

  const openPremium = useCallback((source = 'hub') => {
    count('premiumScreenShown');
    track('store_open', { source: typeof source === 'string' ? source : 'hub' });
    setPremiumOpen(true);
  }, []);

  const openWardrobe = useCallback((source = 'hub', { packs = false } = {}) => {
    track('store_open', { source: typeof source === 'string' ? source : 'wardrobe' });
    setScreen({ name: 'wardrobe', packs });
  }, []);

  // Power-ups waiting from a treat round or photo challenge go into the
  // next stage played.
  const startStage = useCallback(
    (stage, extraPowerUps = [], { fromReplay = false, skipLifeCheck = false } = {}) => {
      const isEndlessOrChase = Boolean(stage.endless || stage.chase);
      if (isEndlessOrChase && !skipLifeCheck) {
        const ts = Date.now();
        if (!canStartRun(lives, ts, { premium })) {
          count('livesSheetShown');
          setLivesSheet({ open: true, pendingStage: stage, pendingPowerUps: extraPowerUps, fromReplay });
          return;
        }
        updateLives((l) => useLife(l, ts, { premium }));
      }
      if (stage.endless) count('endlessRuns');
      else if (stage.chase) count('chaseRuns');
      else count(stage.daily ? 'dailyRuns' : 'stagesPlayed');
      const mode = runModeFor(stage);
      track('run_start', { mode });
      const powerUps = [...(game?.powerUps || []), ...extraPowerUps].slice(-MAX_WAITING_POWER_UPS);
      const showHowTo = !fromReplay && shouldShowHowTo(game?.modeRuns, stage);
      const nextModeRuns = recordModeRun(game?.modeRuns, stage);
      const totalRunCount = Object.values(nextModeRuns).reduce((sum, n) => sum + (Number(n) || 0), 0);
      const runGoal = pickRunGoal({
        day: dayKey(),
        runCount: totalRunCount,
        mode,
        recentRuns: game?.recentRuns
      });
      track('run_goal_shown', { type: runGoal.type, mode });
      updateGame((g) => ({
        ...g,
        powerUps: g.powerUps?.length ? [] : g.powerUps,
        modeRuns: recordModeRun(g.modeRuns, stage)
      }));
      // The daily run is the same course for everyone with this pet type today.
      const seed = stage.daily ? dailySeed(dayKey(), stage.species) : hashString(`${stage.id}:${Date.now()}`);
      setScreen({
        name: 'run',
        stage,
        seed,
        powerUps,
        showHowTo,
        instantStart: Boolean(fromReplay),
        runGoal,
        runNumber: totalRunCount,
        key: Date.now()
      });
    },
    [game, lives, premium, updateGame, updateLives]
  );

  // First launch (QuickStart): go straight into the first run instead of the hub.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStarted.current || !ready || !game || !moments.ready) return;
    autoStarted.current = true;
    onAutoStarted?.();
    startStage(suggestedStage(game.progress, pet.species));
  }, [autoStart, ready, game, moments.ready, startStage, onAutoStarted, pet.species]);

  const finish = useCallback(
    (result) => {
      const isMode = Boolean(result.daily || result.endless || result.chase);
      const isEndlessOrChase = Boolean(result.endless || result.chase);
      if (!isMode && !result.failed) count('stagesFinished');
      if (result.failed) count('stagesLost');
      const day = dayKey();
      const prevBest = result.endless
        ? game.bestScores?.endless || 0
        : result.chase
        ? game.bestScores?.chase || 0
        : result.daily && game.daily.day === day
        ? game.daily.best || 0
        : 0;
      const newBest = isMode && prevBest > 0 && result.score > prevBest;
      if (newBest) gameNewBest();
      const bestScore = isMode ? Math.max(prevBest, result.score || 0) : 0;
      const reached = result.endless
        ? milestonesReached('endless', prevBest, result.score)
        : result.chase
        ? milestonesReached('chase', prevBest, result.score)
        : [];
      const tierBonus = milestoneReward(reached);
      const rewardLine = newBest ? pickRewardLine(pet, { lang }).text : null;
      const caughtLine = result.chase ? pickCaughtLine(pet, { lang }).text : null;
      const current = game.challenge?.day === day ? game.challenge : challengeFor(day, pet.species, game.progress);
      const { challenge, justDone } = advanceChallenge(current, result);
      const streakOut = updateStreak(game.streak, day, { extraSavers });
      if (streakOut.usedExtraSaver) {
        updateExtraSavers((n) => Math.max(0, n - 1));
      }
      const streakAdvanced =
        streakOut.event === 'start' || streakOut.event === 'up' || streakOut.event === 'saved';
      const sReward = streakAdvanced ? streakRewardFor(streakOut.streak.count) : { treats: 0, item: null };
      const modeKey = runModeFor(result);
      const wkOut = updateWeeklyBest(game.weeklyBest, day, modeKey, result.score);
      const activeGoal = screen.name === 'run' ? screen.runGoal : null;
      const goalProg = activeGoal ? runGoalProgress(activeGoal, result) : null;
      const goalCompleted = goalProg?.done ? activeGoal : null;
      const goalBonus = goalCompleted ? goalCompleted.bonus : 0;
      const nearMiss = isMode
        ? nearMissStatus({
            score: result.score,
            previousBest: prevBest,
            previousWeeklyBest: wkOut.previousWeeklyBest,
            newBest,
            newWeeklyBest: wkOut.isNewWeeklyBest
          })
        : { kind: 'none' };
      const activePetId = game.wardrobe?.activePet || defaultSidePetForColour(pet.species, game.wardrobe?.colour) || freeSidePetFor(pet.species);
      track('run_end', {
        mode: modeKey,
        stage_id: result.stageId || modeKey,
        place: result.place || screen.stage?.theme || 'home',
        pet: activePetId,
        score_bucket: scoreBucket(result.score),
        distance_bucket: distanceBucket(result.distanceMetres || 0),
        end_cause: result.endCause || (result.failed ? 'out_of_hearts' : 'finished'),
        continued: Boolean(result.continued),
        treats: result.treats || 0,
        seconds: result.seconds || 0,
        first_run: (screen.runNumber || 0) === 1,
        ended_by: result.failed || result.caught ? result.endCause || 'hit' : 'time'
      });
      const nowHour = new Date().getHours();
      const prevHours = Array.isArray(options?.recentRunHours) ? options.recentRunHours : [];
      const currentLives = livesNow(lives, Date.now(), { premium }).lives;
      setOptions({
        recentRunHours: [...prevHours, nowHour].slice(-5),
        reminderIgnoredCount: 0,
        livesEmptyAtClose: currentLives <= 0
      });
      if (newBest || wkOut.isNewWeeklyBest) {
        track('share_card_shown', { mode: modeKey, stage_id: result.stageId || modeKey, score_bucket: scoreBucket(result.score) });
      }
      logMetaRunFinished(modeKey);
      if (goalCompleted) {
        track('run_goal_done', { type: goalCompleted.type, mode: modeKey });
      }
      if (nearMiss.kind === 'near_miss' || nearMiss.kind === 'near_miss_weekly') {
        track('near_miss_shown', { mode: modeKey });
      }
      if (justDone) {
        track('daily_challenge_done', { type: challenge.type });
      }
      if (streakAdvanced) {
        track('streak_day', { length: streakOut.streak.count });
      }
      updateGame((g) => ({
        ...g,
        progress: isMode || result.failed ? g.progress : recordStage(g.progress, result),
        wardrobe: sReward.item ? unlockItem(g.wardrobe, sReward.item) : g.wardrobe,
        bank: g.bank + result.treats + (justDone ? CHALLENGE_REWARD : 0) + tierBonus + sReward.treats + goalBonus,
        lifetimeTreats: g.lifetimeTreats + result.treats + tierBonus + sReward.treats + goalBonus,
        streak: streakOut.streak,
        weeklyBest: wkOut.weeklyBest,
        recentRuns: recordRecentRun(g.recentRuns, result),
        challenge,
        bestScores: {
          endless: Math.max(g.bestScores?.endless || 0, result.endless ? result.score : 0),
          chase: Math.max(g.bestScores?.chase || 0, result.chase ? result.score : 0)
        },
        daily: result.daily
          ? { day, best: g.daily.day === day ? Math.max(g.daily.best, result.score) : result.score, plays: (g.daily.day === day ? g.daily.plays : 0) + 1 }
          : g.daily
      }));
      const nextBank = (game.bank || 0) + result.treats + (justDone ? CHALLENGE_REWARD : 0) + tierBonus + sReward.treats + goalBonus;
      const nextWardrobe = sReward.item ? unlockItem(game.wardrobe, sReward.item) : game.wardrobe;
      const charNudge = options?.lastCharacterNudgeDay !== day ? characterNudge(nextWardrobe, nextBank, pet.species) : null;
      if (charNudge) setOptions({ lastCharacterNudgeDay: day });
      // Questions for the optional treat round, worked out once per end card.
      const roundItems = pickQuestions({
        pet,
        history,
        roundIndex: game?.round.rounds || 0,
        askedClipIds: game?.round.askedClipIds || [],
        hasAudio: (e) => fileExists(e.audioUri)
      });
      if (roundItems.length) count('treatRoundsOffered');
      setScreen((sc) => ({
        name: 'end',
        result,
        stage: sc.stage,
        bestScore,
        previousBest: prevBest,
        newBest,
        weeklyBest: wkOut.best,
        previousWeeklyBest: wkOut.previousWeeklyBest,
        newWeeklyBest: wkOut.isNewWeeklyBest,
        streakReward: sReward,
        characterNudge: charNudge,
        autoShareOpen: Boolean(newBest || wkOut.isNewWeeklyBest),
        goalCompleted,
        deathAt: Date.now(),
        milestones: reached,
        rewardLine,
        caughtLine,
        roundItems,
        challengeDone: justDone
      }));
      const nextInter = recordRunForInterstitial(interstitial, { mode: modeKey });
      if (shouldTriggerStarterOffer(store, nextInter.totalRuns)) {
        updateStore((st) => ({ ...st, starterOfferedAt: Date.now() }));
      }
      if (isEndlessOrChase) {
        const ts = Date.now();
        updateInterstitial(() => nextInter);
        if (shouldShowInterstitial({ ...nextInter, mode: modeKey, newBest, premium }, ts)) {
          showInterstitialAd().then((shown) => {
            if (shown) {
              updateInterstitial((cur) => recordInterstitialShown(cur, Date.now()));
            }
          });
        }
      } else {
        updateInterstitial(() => nextInter);
      }
    },
    [updateGame, updateInterstitial, updateDoubleTreats, updateExtraSavers, updateStore, interstitial, doubleTreats, extraSavers, store, premium, pet, history, game, lang, screen.name, screen.runGoal, screen.runNumber]
  );

  // A treat-round answer. Recordings go through the same path as the
  // journal's "teach" sheet (this pet's learning, plus the shared model only
  // if the owner shares clips). "Not sure" teaches nothing.
  const answerRound = useCallback(
    (item, value) => {
      count('questionsAnswered');
      if (value === UNSURE) count('notSure');
      if (item.kind === 'clip') {
        if (value !== UNSURE) {
          count('clipsLabelled');
          onTeach(item.entry, { contextId: value });
        }
        updateGame((g) => ({ ...g, round: rememberAskedClip(g.round, item.entry.id) }));
        return;
      }
      const answers = recordAnswer(pet.answers || {}, item, value);
      const id = item.question.id;
      const usable = usableAnswer(answers, id);
      onUpdatePet(pet.id, { answers, ...(usable ? petChangesFor(id, usable) : {}) });
    },
    [onTeach, onUpdatePet, pet, updateGame]
  );

  const startRound = useCallback(() => {
    count('treatRoundsStarted');
    count('questionsAsked', screen.roundItems.length);
    updateGame((g) => ({ ...g, round: { ...g.round, rounds: g.round.rounds + 1 } }));
    setScreen((sc) => ({ ...sc, name: 'treat' }));
  }, [screen.roundItems, updateGame]);

  // "Play <next stage>" goes straight into it with the power-ups just earned;
  // "Back to the results" keeps them waiting for whatever is played next.
  const finishRound = useCallback(
    ({ powerUps, go }) => {
      const next = screen.stage && !screen.stage.daily ? nextStageAfter(pet.species, screen.stage.id) : null;
      if (go === 'next' && next) {
        startStage(next, powerUps);
        return;
      }
      if (powerUps.length) updateGame((g) => ({ ...g, powerUps: [...g.powerUps, ...powerUps].slice(-MAX_WAITING_POWER_UPS) }));
      setScreen((sc) => ({ ...sc, name: 'end', roundItems: [] }));
    },
    [updateGame, startStage, screen.stage, pet.species]
  );

  // Save a photo-challenge photo (EXIF stripped first), share it only with
  // both opt-ins, and put a speed boost on the next stage.
  const savePhoto = async ({ asset, labels, share }) => {
    let sharePhotos = settings.sharePhotos === true;
    if (share !== undefined) {
      sharePhotos = share;
      onUpdateSettings({ sharePhotos: share, photoShareAsked: true });
    }
    const canUpload = shouldUploadPhoto({ shareClips, sharePhotos });
    const moment = await saveMoment(
      { asset, pet, situation, labels },
      {
        reencode: reencodeWithoutMetadata,
        keep: keepMoment,
        canUpload,
        upload: (m) => queuePhoto({ photoId: m.id, uri: m.uri, meta: uploadMeta(m, pet) })
      }
    );
    if (!moment) return false;
    moments.add(moment);
    count('photoChallenges');
    if (canUpload) count('photosShared');
    updateGame((g) => ({
      ...g,
      powerUps: [...g.powerUps, PHOTO_REWARD].slice(-MAX_WAITING_POWER_UPS),
      photoDay: today,
      photosToday: (g.photoDay === today ? g.photosToday || 0 : 0) + 1,
      faceMomentId: g.faceMomentId || (labels.isPet === 'no' ? null : moment.id)
    }));
    setScreen({ name: 'hub', notice: t('game.photo.saved', { petName: pet.name }) });
    return true;
  };

  // Android back inside the Play tab (App.js calls this). Returns true when
  // handled. During a run, RunnerScreen handles back itself (pause).
  if (backRef) {
    backRef.current = () => {
      if (livesSheet.open || premiumOpen || giftModalOpen) return false; // their Modals close themselves
      if (screen.name === 'hub') return false;
      if (screen.name === 'run') return true;
      setScreen({ name: 'hub' });
      return true;
    };
  }

  // Every hook must run before the early returns below (rules of hooks).
  const handleWatchAdForLife = useCallback(async () => {
    const res = await showRewardedAd('life');
    if (res?.rewarded) {
      const ts = Date.now();
      updateLives((l) => addLife(l, ts, 1, { premium }));
      const pending = livesSheet.pendingStage;
      const pendingPowerUps = livesSheet.pendingPowerUps || [];
      const fromReplay = Boolean(livesSheet.fromReplay);
      setLivesSheet({ open: false, pendingStage: null, pendingPowerUps: [], fromReplay: false });
      if (pending) {
        updateLives((l) => useLife(l, Date.now(), { premium }));
        startStage(pending, pendingPowerUps, { fromReplay, skipLifeCheck: true });
      }
    }
  }, [livesSheet, premium, startStage, updateLives]);

  const handleShareScore = useCallback(async () => {
    if (screen.name !== 'end' || !screen.result) return;
    const mode = runModeFor(screen.result);
    track('share_score', { mode, score_bucket: scoreBucket(screen.result.score) });
    track('share_tapped', { mode, stage_id: screen.stage?.id || mode, score_bucket: scoreBucket(screen.result.score) });
    const chaserLabel = t(screen.stage?.chaser?.nameKey || 'game.chaser.vacuum');
    const activePet = getSidePet(game?.wardrobe?.activePet);
    const characterLabel = activePet && activePet.price !== 0 ? t(activePet.nameKey) : null;
    const place = placeName(t, screen.result.place || screen.stage?.theme || 'home');
    const message = buildScoreShareMessage({
      petName: pet.name,
      characterLabel,
      species: pet.species,
      distance: screen.result.distanceMetres || 0,
      place,
      score: screen.result.score,
      isChase: Boolean(screen.result.chase),
      chaserLabel,
      translateFn: t
    });
    try {
      if (scoreCardRef.current && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(scoreCardRef, { format: 'jpg', quality: 0.92, width: 1080, height: 1350 });
        await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: message });
        return;
      }
    } catch (_) {}
    try {
      await Share.share({ message });
    } catch (_) {}
  }, [screen, pet.name, pet.species, t]);

  const handleDoubleTreats = useCallback(async () => {
    if (screen.name !== 'end' || screen.doubleClaimed) return;
    const res = await showRewardedAd('double');
    if (res?.rewarded) {
      const bonus = Math.max(0, Math.floor(Number(screen.result?.treats) || 0));
      updateDoubleTreats((d) => recordDoubleTreats(d, dayKey()));
      updateGame((g) => ({
        ...g,
        bank: g.bank + bonus,
        lifetimeTreats: g.lifetimeTreats + bonus
      }));
      setScreen((sc) => (sc.name === 'end' ? { ...sc, doubleClaimed: true } : sc));
    }
  }, [screen, updateDoubleTreats, updateGame]);

  // Guards against a double tap (Collect, then the backdrop) before the new
  // gift state has rendered, which would add the treats twice.
  const giftClaimedDayRef = useRef(null);
  const handleCollectGift = useCallback(() => {
    if (giftClaimedDayRef.current === today) return;
    const res = claimDailyGift(gift, today);
    if (!res.claimed) return;
    giftClaimedDayRef.current = today;
    updateGift(() => res.gift);
    updateGame((g) => ({
      ...g,
      bank: (Number(g.bank) || 0) + res.treats,
      lifetimeTreats: (Number(g.lifetimeTreats) || 0) + res.treats
    }));
    if (res.extraSavers > 0) updateExtraSavers((n) => n + res.extraSavers);
    setOptions({ reminderIgnoredCount: 0, lastReminderDay: null });
    startGameAudio(options?.sound, options?.vibration !== false).then(() => gameEvent('collect'));
    track('gift_claimed', {
      day: res.day,
      amount: res.treats,
      after_gap: res.afterGap ? 1 : 0,
      ...(openedFromReminder ? { source: 'reminder' } : {})
    });
    if (openedFromReminder) onReminderSourceConsumed?.();
    const offerPrompt = shouldOfferReminderPrompt({
      giftClaimed: true,
      giftPromptV1: Boolean(options?.giftPromptV1),
      streakCount: streakShown(game?.streak || {}, today, extraSavers),
      promptShown: Boolean(options?.reminderPromptShown),
      promptCount: options?.reminderPromptCount ?? (options?.reminderPromptShown ? 1 : 0),
      promptDismissedAt: options?.reminderDismissedAt,
      remindersEnabled: Boolean(options?.reminders),
      nowMs: Date.now()
    });
    if (offerPrompt) {
      track('reminder_prompt_shown', { day: res.day });
    }
  }, [gift, today, updateGift, updateGame, updateExtraSavers, setOptions, options, openedFromReminder, onReminderSourceConsumed, game?.streak, extraSavers]);

  const handleAcceptReminder = useCallback(async () => {
    const granted = await requestReminderPermission();
    track('reminder_permission', { granted });
    const nextCount = (options?.reminderPromptCount || 0) + 1;
    if (granted) {
      const res = await syncStreakReminder({
        enabled: true,
        streak: game?.streak,
        gift,
        species: pet.species,
        today,
        petName: pet.name,
        translateFn: t,
        runHours: options?.recentRunHours,
        livesEmptyAtClose: Boolean(options?.livesEmptyAtClose),
        ignoredCount: 0,
        requestPermissionOnSchedule: false
      });
      setOptions({
        reminders: true,
        reminderPromptShown: true,
        reminderPromptCount: nextCount,
        giftPromptV1: true,
        reminderIgnoredCount: 0,
        lastReminderDay: res?.scheduledForDay || null
      });
      track('reminder_enabled', { hour: computeUsualPlayHour(options?.recentRunHours) });
    } else {
      setOptions({
        reminders: false,
        reminderPromptShown: true,
        reminderPromptCount: nextCount,
        reminderDismissedAt: Date.now(),
        giftPromptV1: true
      });
    }
  }, [options, game?.streak, gift, pet.species, pet.name, today, t, setOptions]);

  const handleDismissReminder = useCallback(() => {
    setOptions({
      reminderPromptShown: true,
      reminderPromptCount: (options?.reminderPromptCount || 0) + 1,
      reminderDismissedAt: Date.now(),
      giftPromptV1: true
    });
  }, [options?.reminderPromptCount, setOptions]);

  if (!ready || !game || !moments.ready) return <View style={s.container} />;

  if (screen.name === 'photo')
    return (
      <PhotoChallenge
        pet={pet}
        species={species}
        breed={breed}
        situation={situation}
        askShare={shareClips === true && !settings.photoShareAsked}
        onSave={savePhoto}
        onCancel={() => setScreen({ name: 'hub' })}
        onShowNotice={showNotice}
      />
    );

  if (screen.name === 'wardrobe')
    return (
      <Wardrobe
        pet={pet}
        species={species}
        wardrobe={game.wardrobe}
        bank={game.bank}
        storeState={store}
        onSelectPet={(id) => {
          track('character_equipped', { id });
          updateGame((g) => ({ ...g, wardrobe: selectSidePet(g.wardrobe, id) }));
        }}
        onBuyPet={(id) => {
          updateGame((g) => {
            const res = buySidePet(g.wardrobe, g.bank, id);
            if (res.bank !== g.bank) track('character_unlocked', { id, method: 'treats' });
            return { ...g, ...res };
          });
        }}
        onViewPet={(id) => track('character_viewed', { id })}
        onTryPet={(id) => track('character_tried', { id })}
        onBack={() => setScreen({ name: 'hub' })}
        focusPacks={Boolean(screen.packs)}
      />
    );

  if (screen.name === 'moments')
    return (
      <Moments
        pet={pet}
        moments={petMoments}
        faceMomentId={game.faceMomentId}
        onSetFace={(id) => updateGame((g) => ({ ...g, faceMomentId: id }))}
        onDelete={(m) => {
          moments.remove(m);
          if (game.faceMomentId === m.id) updateGame((g) => ({ ...g, faceMomentId: null }));
        }}
        onBack={() => setScreen({ name: 'hub' })}
        onChallenge={() => setScreen({ name: 'photo' })}
      />
    );

  if (screen.name === 'run')
    return (
      <RunnerScreen
        key={screen.key}
        stage={screen.stage}
        pet={pet}
        wardrobe={game.wardrobe}
        faceUri={faceUri}
        seed={screen.seed}
        startPowerUps={screen.powerUps}
        bestScore={
          screen.stage.endless
            ? game.bestScores?.endless || 0
            : screen.stage.chase
            ? game.bestScores?.chase || 0
            : game.daily.day === today
            ? game.daily.best || 0
            : 0
        }
        showHowTo={screen.showHowTo}
        instantStart={Boolean(screen.instantStart)}
        showJumpDuckButtons={Boolean(options?.showJumpDuckButtons)}
        runNumber={screen.runNumber || 0}
        treatBalance={game.bank}
        continueTreatCost={30}
        onPayContinueTreats={(cost) => {
          if (game.bank < cost) return false;
          updateGame((g) => ({ ...g, bank: Math.max(0, g.bank - cost) }));
          return true;
        }}
        onTrack={track}
        runGoal={screen.runGoal}
        reduceMotion={reduceMotion}
        soundOn={options.sound}
        vibrationOn={options.vibration !== false}
        premium={premium}
        onFinish={finish}
        onQuit={(r) => {
          track('run_quit', {
            mode: runModeFor(screen.stage),
            stage_id: screen.stage.id,
            place: r?.place || screen.stage?.theme || 'home',
            ms_bucket: msBucket(Math.round((r?.seconds || 0) * 1000)),
            distance_bucket: distanceBucket(r?.distanceMetres || 0)
          });
          setScreen({ name: 'hub' });
        }}
        onFps={recordFps}
      />
    );

  if (screen.name === 'treat')
    return (
      <TreatRound
        pet={pet}
        species={species}
        items={screen.roundItems}
        nextName={
          screen.stage && !screen.stage.daily && !screen.stage.endless && !screen.stage.chase && nextStageAfter(pet.species, screen.stage.id)
            ? t(nextStageAfter(pet.species, screen.stage.id).nameKey)
            : null
        }
        onPlayClip={(entry) => playFile(entry.audioUri)}
        onAnswer={answerRound}
        onFinish={finishRound}
      />
    );

  const giftStat = giftStatus(gift, today);
  const showGiftReminderPrompt = shouldOfferReminderPrompt({
    giftClaimed: giftStat.claimedToday,
    giftPromptV1: Boolean(options?.giftPromptV1),
    streakCount: game?.streak?.count || 0,
    promptShown: Boolean(options?.reminderPromptShown),
    promptCount: options?.reminderPromptCount ?? (options?.reminderPromptShown ? 1 : 0),
    promptDismissedAt: options?.reminderDismissedAt,
    nowMs: Date.now(),
    remindersEnabled: Boolean(options?.reminders)
  });

  const modals = (
    <>
      <LivesSheet
        visible={livesSheet.open}
        livesState={lives}
        premium={premium}
        adReady={adsStatus.rewardedLifeReady}
        onWatchAd={handleWatchAdForLife}
        onOpenPremium={() => {
          setLivesSheet((ls) => ({ ...ls, open: false }));
          openPremium('lives_sheet');
        }}
        onClose={() => setLivesSheet((ls) => ({ ...ls, open: false }))}
      />
      <PremiumSheet
        visible={premiumOpen}
        premium={premium}
        onGranted={(val) => setPremium(Boolean(val))}
        onClose={() => setPremiumOpen(false)}
      />
      <DailyGiftModal
        visible={giftModalOpen}
        day={giftStat.claimedToday ? giftStat.currentDay : giftStat.nextDay}
        reward={giftStat.reward}
        tomorrow={giftStat.tomorrow}
        daysToBigGift={giftStat.daysToBigGift}
        claimedToday={giftStat.claimedToday}
        treatEmoji={species.id === 'cat' ? '🐟' : '🦴'}
        showReminderPrompt={showGiftReminderPrompt}
        reduceMotion={reduceMotion}
        onCollect={handleCollectGift}
        onAcceptReminder={handleAcceptReminder}
        onDismissReminder={handleDismissReminder}
        onClose={() => setGiftModalOpen(false)}
      />
    </>
  );

  if (screen.name === 'end') {
    // After a daily run the next thing is the stage to continue with (the daily run is a bonus, not a stage).
    const isEndlessOrChase = Boolean(screen.stage.endless || screen.stage.chase);
    const after = isEndlessOrChase ? null : screen.stage.daily ? suggestedStage(game.progress, pet.species) : nextStageAfter(pet.species, screen.stage.id);
    const next = after && isUnlocked(game.progress, pet.species, after.id) ? after : null;
    const offerDouble =
      adsStatus.rewardedDoubleReady &&
      canOfferDoubleTreats(screen.result, doubleTreats, today, { alreadyClaimed: Boolean(screen.doubleClaimed) });
    return (
      <>
        <StageEnd
          pet={pet}
          species={species}
          wardrobe={game.wardrobe}
          bank={game.bank}
          faceUri={faceUri}
          result={screen.result}
          stage={screen.stage}
          next={next}
          bestScore={screen.bestScore}
          previousBest={screen.previousBest}
          newBest={screen.newBest}
          weeklyBest={screen.weeklyBest}
          previousWeeklyBest={screen.previousWeeklyBest}
          newWeeklyBest={screen.newWeeklyBest}
          streakReward={screen.streakReward}
          goalCompleted={screen.goalCompleted}
          milestones={screen.milestones}
          rewardLine={screen.rewardLine}
          caughtLine={screen.caughtLine}
          challengeDone={screen.challengeDone}
          treatRoundCount={screen.roundItems?.length || 0}
          onTreatRound={startRound}
          onPhotoChallenge={() => setScreen({ name: 'photo' })}
          photoSituation={situation}
          characterNudge={screen.characterNudge || null}
          onNext={() => startStage(next)}
          onReplay={() => {
            track('replay_tapped', { mode: runModeFor(screen.result), stage_id: screen.stage?.id || runModeFor(screen.result) });
            if (screen.deathAt) {
              track('play_again_tap', { ms_bucket: msBucket(Date.now() - screen.deathAt) });
            }
            startStage(screen.stage, [], { fromReplay: true });
          }}
          onOpenWardrobe={() => openWardrobe('end_unlock')}
          onShareScore={canShareRunScore(screen.result, { newBest: screen.newBest, newWeeklyBest: screen.newWeeklyBest }) ? handleShareScore : null}
          onDoubleTreats={offerDouble ? handleDoubleTreats : null}
          doubleTreatsAmount={offerDouble ? screen.result.treats : 0}
          onMap={() => setScreen({ name: 'hub' })}
        >
          {screen.autoShareOpen ? (
            <Sticker radius={22} color={C.butter} style={{ marginTop: 16 }} innerStyle={{ padding: 14, gap: 10 }}>
              <Text style={s.photoTitle}>🏆 {t('game.share.newBestTitle')}</Text>
              <Text style={s.photoSub}>
                {t('game.share.ranPlace', {
                  petName: pet.name,
                  distance: screen.result.distanceMetres || 0,
                  place: placeName(t, screen.result.place || screen.stage?.theme || 'home')
                })}
              </Text>
              <View style={s.row}>
                <StickerButton
                  color={C.mint}
                  label={t('game.share.whatsappBtn')}
                  emoji="💬"
                  onPress={async () => {
                    await handleShareScore();
                    setScreen((sc) => (sc.name === 'end' ? { ...sc, autoShareOpen: false } : sc));
                  }}
                />
                <StickerButton
                  small
                  color={C.paper}
                  label={t('game.photo.notNow')}
                  onPress={() => setScreen((sc) => (sc.name === 'end' ? { ...sc, autoShareOpen: false } : sc))}
                />
              </View>
            </Sticker>
          ) : null}
        </StageEnd>
        <ScoreShareCard
          ref={scoreCardRef}
          pet={pet}
          wardrobe={game.wardrobe}
          faceUri={faceUri}
          score={screen.result.score}
          distance={screen.result.distanceMetres || 0}
          place={placeName(t, screen.result.place || screen.stage?.theme || 'home')}
          theme={screen.result.place || screen.stage?.theme || 'home'}
          isChase={Boolean(screen.result.chase)}
          chaserLabel={t(screen.stage?.chaser?.nameKey || 'game.chaser.vacuum')}
        />
        {modals}
      </>
    );
  }

  const treatEmoji = species.id === 'cat' ? '🐟' : '🦴';
  const streak = streakShown(game.streak, today, extraSavers);
  const upcomingStreak = nextStreakReward(streak);
  const challenge = game.challenge?.day === today ? game.challenge : challengeFor(today, pet.species, game.progress);
  const dailyBest = game.daily.day === today ? game.daily.best : null;
  const continueStage = suggestedStage(game.progress, pet.species);
  const livesInfo = livesNow(lives, now, { premium });
  const livesStatus =
    livesInfo.unlimited && !premium
      ? t('game.lives.unlimitedToday', { time: formatHoursLeft(firstDayRemainingMs(lives, now)) })
      : livesInfo.unlimited
      ? '❤️ ∞'
      : livesInfo.lives < MAX_LIVES
      ? `❤️ ${livesInfo.lives}/${MAX_LIVES} · ${formatWait(livesInfo.msUntilNext)}`
      : `❤️ ${livesInfo.lives}/${MAX_LIVES}`;
  return (
    <>
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <ScreenTitle title={t('game.title', { petName: pet.name })} subtitle={t('game.subtitle', { petName: pet.name })} />
      <Sticker radius={R.viewport} innerStyle={s.hero}>
        <PetPreview species={pet.species} wardrobe={game.wardrobe} size={96} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={s.heroLine} accessibilityLabel={t('game.treatsA11y', { n: game.bank })}>
              {treatEmoji} {game.bank}
            </Text>
            <StickerButton
              small
              color={C.butter}
              label={`+ ${t('game.store.getMore')}`}
              onPress={() => openWardrobe('hub_get_treats', { packs: true })}
            />
          </View>
          <Text style={s.heroLine}>⭐ {totalStars(game.progress)}</Text>
          <Text style={s.heroSmall}>
            {streak > 0 ? t('game.streak.days', { n: streak }) : t('game.streak.none')}
            {streak > 0 && saverAvailable(game.streak, today, extraSavers) ? ` · ${t('game.streak.saverNote')}` : ''}
          </Text>
          <Pressable
            onPress={() => {
              setGiftModalOpen(true);
              if (!giftStat.claimedToday) track('gift_shown', { day: giftStat.nextDay });
            }}
            style={[s.giftChip, !giftStat.claimedToday && s.giftChipReady]}
            accessibilityRole="button"
          >
            <Text style={s.giftChipText}>
              {giftStat.claimedToday
                ? t('game.gift.chipCollected', { day: giftStat.currentDay })
                : t('game.gift.chipReady', { day: giftStat.nextDay })}
            </Text>
          </Pressable>
          {upcomingStreak && (
            <Text style={s.heroSmall}>
              {upcomingStreak.item
                ? t('game.streak.nextDay7', { day: upcomingStreak.day, n: upcomingStreak.treats, emoji: treatEmoji })
                : t('game.streak.nextReward', { day: upcomingStreak.day, n: upcomingStreak.treats, emoji: treatEmoji })}
            </Text>
          )}
          {game.powerUps.length > 0 && (
            <View style={s.ready}>
              <Text style={s.readyText}>{t('game.readyPowerUps')}</Text>
              {game.powerUps.map((p, i) => (
                <Svg key={`${p}${i}`} width={22} height={22} viewBox="0 0 28 28" accessibilityLabel={t(`game.power.${p}`)}>
                  <PowerIcon type={p} />
                </Svg>
              ))}
            </View>
          )}
        </View>
      </Sticker>

      <View style={{ marginTop: 14 }}>
        <ModeCards species={pet.species} bestScores={game.bestScores} livesStatus={livesStatus} onPlay={startStage} />
      </View>

      {!premium && (
        <Sticker radius={22} color={C.mint} style={{ marginTop: 14 }} innerStyle={s.photoCard}>
          <Text style={s.photoTitle}>👑 {t('game.premium.cardTitle')}</Text>
          <Text style={s.photoSub}>{t('game.premium.cardSub')}</Text>
          <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <StickerButton label={t('game.premium.cardBtn')} emoji="👑" small color={C.paper} onPress={() => openPremium('hub_card')} />
          </View>
        </Sticker>
      )}

      {refundNotice > 0 ? (
        <Pressable onPress={() => setRefundNotice(0)} accessibilityRole="button" style={{ marginTop: 12 }}>
          <Sticker radius={18} color={C.mint} innerStyle={s.notice}>
            <Text style={s.noticeText}>
              {t('game.wardrobe.refundNotice', { n: refundNotice, emoji: treatEmoji })}
            </Text>
          </Sticker>
        </Pressable>
      ) : null}

      {screen.notice ? (
        <Sticker radius={18} color={C.mint} style={{ marginTop: 12 }} innerStyle={s.notice}>
          <Text style={s.noticeText}>{screen.notice}</Text>
        </Sticker>
      ) : null}

      <Sticker radius={22} color={C.butter} style={{ marginTop: 14 }} innerStyle={s.photoCard}>
        <Text style={s.photoTitle}>
          🏁 {t('game.continue.title', { n: stagesFor(pet.species).findIndex((x) => x.id === continueStage.id) + 1, stage: t(continueStage.nameKey) })}
        </Text>
        <Text style={s.photoSub}>{t('game.continue.sub')}</Text>
        <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
          <StickerButton label={t('game.continue.play', { stage: t(continueStage.nameKey) })} emoji="▶️" color={C.paper} onPress={() => startStage(continueStage)} />
        </View>
      </Sticker>

      <Sticker radius={22} color={C.sky} style={{ marginTop: 14 }} innerStyle={s.photoCard}>
        <Text style={s.photoTitle}>🌅 {t('game.daily.title')}</Text>
        <Text style={s.photoSub}>
          {dailyBest != null ? t('game.daily.best', { n: dailyBest }) : t('game.daily.sub', { seconds: dailyStage(pet.species).seconds })}
        </Text>
        <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
          <StickerButton label={t('game.daily.play')} emoji="▶️" small onPress={() => startStage(dailyStage(pet.species))} />
        </View>
      </Sticker>

      <Sticker radius={22} color={challenge.done ? C.mint : C.paper} style={{ marginTop: 14 }} innerStyle={s.photoCard}>
        <Text style={s.photoTitle}>
          🎯 {t('game.challenge.title')}
          {challenge.done ? ' ✅' : ''}
        </Text>
        <Text style={s.photoSub}>
          {t(`game.challenge.${challenge.type}`, {
            n: challenge.target,
            stage: challenge.stageId ? t(`game.place.${challenge.stageId.split('-')[1]}`) : '',
            emoji: treatEmoji
          })}
        </Text>
        <Text style={s.photoSub}>
          {challenge.done ? t('game.challenge.done') : t('game.challenge.progress', { n: challenge.count, total: challenge.target, bonus: CHALLENGE_REWARD })}
        </Text>
      </Sticker>

      <PhotoCard pet={pet} situation={situation} onPress={() => setScreen({ name: 'photo' })} />
      <View style={s.row}>
        <StickerButton label={t('game.wardrobe.button')} emoji="🎀" small color={C.butter} onPress={() => openWardrobe('hub')} />
        <StickerButton
          label={t('game.moments.button', { petName: pet.name, n: petMoments.length })}
          emoji="🖼️"
          small
          color={C.paper}
          onPress={() => setScreen({ name: 'moments' })}
        />
      </View>

      <Text style={s.section}>{t('game.map.title')}</Text>
      <StageMap
        species={pet.species}
        progress={game.progress}
        onPlay={startStage}
        onLocked={(stage, before) => showNotice(t('game.map.lockedNotice', { stage: t(stage.nameKey), before: t(before.nameKey) }))}
      />

      <View style={[s.row, { marginTop: 18 }]}>
        <StickerButton
          small
          color={C.paper}
          emoji={options.sound ? '🔊' : '🔇'}
          label={options.sound ? t('game.sound.on') : t('game.sound.off')}
          onPress={() => {
            setGameSound(!options.sound);
            setOptions({ sound: !options.sound });
          }}
        />
        <StickerButton
          small
          color={C.paper}
          emoji={options.vibration !== false ? '📳' : '📴'}
          label={options.vibration !== false ? t('game.vibration.on') : t('game.vibration.off')}
          onPress={() => {
            const nextVib = !(options.vibration !== false);
            setGameVibration(nextVib);
            setOptions({ vibration: nextVib });
          }}
        />
      </View>
    </ScrollView>
    {modals}
    </>
  );
}

// The day's photo challenge, offered on the hub and after a stage. Optional.
// The translated name of a stage's place ("Garden", "Park" ...), falling back to Garden.
const PLACE_IDS = ['home', 'park', 'garden', 'beach', 'braai', 'vet'];
function placeName(t, theme) {
  return t(`game.place.${PLACE_IDS.includes(theme) ? theme : 'home'}`);
}

function PhotoCard({ pet, situation, onPress }) {
  const { t } = useI18n();
  return (
    <Sticker radius={22} style={{ marginTop: 14 }} innerStyle={s.photoCard}>
      <Text style={s.photoTitle}>📸 {t('game.photo.challenge', { situation: t(`game.photo.sit.${situation}`, { petName: pet.name }) })}</Text>
      <Text style={s.photoSub}>{t('game.photo.reward')}</Text>
      <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
        <StickerButton label={t('game.photo.start')} emoji="📸" small color={C.pink} onPress={onPress} />
      </View>
    </Sticker>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: SP.screenX, paddingTop: 16, paddingBottom: 36 },
  hero: { padding: SP.cardPad, flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroLine: { fontFamily: F.bold, fontSize: 20, color: C.ink, fontVariant: ['tabular-nums'] },
  heroSmall: { fontFamily: F.medium, fontSize: 13, color: C.ink, lineHeight: 18 },
  giftChip: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.ink,
    backgroundColor: C.bg
  },
  giftChipReady: {
    backgroundColor: C.butter
  },
  giftChipText: { fontFamily: F.bold, fontSize: 12, color: C.ink },
  footnote: { fontFamily: F.regular, fontSize: 12, color: C.inkSoft, marginTop: 12, lineHeight: 17 },
  ready: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  readyText: { fontFamily: F.medium, fontSize: 13, color: C.inkSoft },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  notice: { padding: 12 },
  noticeText: { fontFamily: F.semibold, fontSize: 15, color: C.ink },
  photoCard: { padding: SP.cardPad },
  photoTitle: { fontFamily: F.bold, fontSize: 17, color: C.ink, lineHeight: 23 },
  photoSub: { fontFamily: F.regular, fontSize: 13, color: C.inkSoft, marginTop: 2 },
  section: { fontFamily: F.bold, fontSize: 20, color: C.ink, marginTop: 18, marginBottom: 10 }
});
