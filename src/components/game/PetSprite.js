import React, { memo } from 'react';
import { G, Ellipse, Image as SvgImage } from 'react-native-svg';
import { SPRITES } from './sprites';
import { SIDE_PET_FRAMES, SIDE_ANCHORS } from './sideArt';
import { freeSidePetFor } from '../../game/wardrobe';

export const SPIN_S = 0.45; // seconds for a double-jump kickflip spin
const PUSH_EVERY = 2.4; // seconds between pushes while riding
const PUSH_S = 0.55;
const DUST = [SPRITES.fxDust1, SPRITES.fxDust2, SPRITES.fxDust3];

export function squashStretch(feel, pose, rising) {
  if (!feel) return null;
  const { jumpT, landT, fastFall } = feel;
  if (landT != null && landT < 0.08) {
    const k = 1 - landT / 0.08;
    return [1 + 0.1 * k, 1 - 0.14 * k];
  }
  if (jumpT != null && jumpT < 0.06) {
    const k = 1 - jumpT / 0.06;
    return [1 + 0.08 * k, 1 - 0.12 * k];
  }
  if (pose === 'jump' && rising && jumpT != null && jumpT < 0.3) {
    const k = 1 - (jumpT - 0.06) / 0.24;
    return [1 - 0.06 * k, 1 + 0.08 * k];
  }
  if (pose === 'jump' && fastFall) return [0.95, 1.06];
  return null;
}

// Side-view skating pet drawn in a local box with its wheel baseline at (cx, floor).
// Poses map cleanly to the 6 cut-out sheet poses:
//   run -> ride/push cycle, jump -> ollie, duck -> duck, hurt -> bonked, sit/wave -> wave.
function PetSprite({
  petId = null,
  species = 'dog',
  pose = 'run',
  clock = 0,
  happy = false,
  rising = true,
  spin = null,
  feel = null,
  cx = 28,
  floor = 44,
  targetH = 62
}) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  const id = petId && SIDE_PET_FRAMES[petId] ? petId : freeSidePetFor(sp);
  const frames = SIDE_PET_FRAMES[id];
  const petAnchors = SIDE_ANCHORS[id] || {};

  const t = Number(clock) || 0;
  let frameKey = 'ride';
  let pushAmt = 0;
  let bobY = 0;

  if (pose === 'jump' || pose === 'ollie') {
    frameKey = 'ollie';
  } else if (pose === 'duck') {
    frameKey = 'duck';
  } else if (pose === 'hurt' || pose === 'bonked') {
    frameKey = 'bonked';
    bobY = Math.sin(t * 28) * 1.4;
  } else if (pose === 'wave' || pose === 'sit') {
    frameKey = 'wave';
  } else {
    const cycleU = t % PUSH_EVERY;
    if (cycleU < PUSH_S) {
      frameKey = 'push';
      pushAmt = Math.sin((cycleU / PUSH_S) * Math.PI);
    } else {
      frameKey = 'ride';
      bobY = Math.sin(t * 3.2) * 0.7;
    }
  }

  const href = frames[frameKey] || frames.ride;
  const rideAnchor = petAnchors.ride || { h: 172, w: 190, cx: 95, baselineY: 168 };
  const anchor = petAnchors[frameKey] || rideAnchor;
  const pxScale = targetH / Math.max(1, rideAnchor.h);
  const drawW = anchor.w * pxScale;
  const drawH = anchor.h * pxScale;
  const drawX = cx - anchor.cx * pxScale;
  const drawY = floor - anchor.baselineY * pxScale + bobY;

  const transforms = [];
  if (spin != null && pose === 'jump') {
    const deg = ((Math.max(0, Math.min(1, spin)) - 0.05) / 0.9) * 360;
    const pivotY = floor - drawH * 0.46;
    if (deg > 0 && deg < 360) transforms.push(`rotate(${deg.toFixed(1)} ${cx} ${pivotY.toFixed(1)})`);
  }
  const sq = squashStretch(feel, pose, rising);
  if (sq) {
    transforms.push(`translate(${cx} ${floor}) scale(${sq[0].toFixed(3)} ${sq[1].toFixed(3)}) translate(${-cx} ${-floor})`);
  }

  const shadowRx = pose === 'duck' ? 28 : 22;
  return (
    <G>
      {pose !== 'jump' ? (
        <Ellipse cx={cx} cy={floor + 1} rx={shadowRx} ry={3.5} fill="rgba(36,29,59,0.22)" />
      ) : null}
      {frameKey === 'push' && pushAmt > 0.2 ? (
        <SvgImage
          href={SPRITES.fxDust1}
          x={cx - drawW * 0.56}
          y={floor - 13}
          width={24 + pushAmt * 8}
          height={13}
          opacity={Math.min(1, pushAmt * 1.4)}
          preserveAspectRatio="none"
        />
      ) : null}
      {feel?.landT != null && feel.landT < 0.3 ? (
        <SvgImage
          href={DUST[Math.min(2, Math.floor(feel.landT / 0.1))]}
          x={cx - 32 - feel.landT * 28}
          y={floor - 14 - feel.landT * 8}
          width={64 + feel.landT * 52}
          height={24 + feel.landT * 16}
          preserveAspectRatio="none"
          opacity={Math.max(0, 0.85 - feel.landT * 2.5)}
        />
      ) : null}
      <G transform={transforms.join(' ') || undefined}>
        <SvgImage href={href} x={drawX} y={drawY} width={drawW} height={drawH} preserveAspectRatio="none" />
      </G>
      {happy && pose !== 'hurt' ? (
        <SvgImage href={SPRITES.sparkles} x={cx - drawW * 0.5} y={drawY - 12} width={30} height={24} preserveAspectRatio="xMidYMid meet" />
      ) : null}
    </G>
  );
}

export default memo(PetSprite);
