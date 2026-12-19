import React, { memo } from 'react';
import { G, Ellipse, Path, Rect, Line, Circle, Image as SvgImage } from 'react-native-svg';
import { C } from '../../theme';
import { SPRITES } from './sprites';
import { SIDE_PROPS } from './sideArt';

const INK = C.ink;
const SW = 2.2;

// Obstacles, treats and power-ups drawn in their hitbox coordinate box (w x h)
// with bottom on the ground (y=h) in side-scroller view.
function Thing({ kind, type, w, h, t = 0 }) {
  if (kind === 'treat') return <Treat type={type} />;
  if (kind === 'power') return <PowerBox type={type} />;
  const Art = OBSTACLE_ART[type];
  return Art ? <Art w={w} h={h} t={t} /> : <Rect width={w} height={h} rx={6} fill={C.tomato} stroke={INK} strokeWidth={SW} />;
}

function propSprite(key, padW = 8, padH = 10) {
  return function SidePropObs({ w, h }) {
    const href = SIDE_PROPS[key];
    return (
      <G>
        <Ellipse cx={w / 2} cy={h - 1} rx={w * 0.48} ry={3} fill="rgba(36,29,59,0.22)" />
        <SvgImage href={href} x={-padW / 2} y={-padH} width={w + padW} height={h + padH} preserveAspectRatio="xMidYMax meet" />
      </G>
    );
  };
}

function puddleArt({ w, h }) {
  return <SvgImage href={SPRITES.obPuddle} x={-8} y={h - 15} width={w + 16} height={22} preserveAspectRatio="xMidYMid meet" />;
}

function cucumberArt({ w, h }) {
  return (
    <G>
      <Ellipse cx={w / 2} cy={h - 1} rx={w * 0.48} ry={3} fill="rgba(36,29,59,0.2)" />
      <SvgImage href={SPRITES.obCucumber} x={-6} y={-8} width={w + 12} height={h + 10} preserveAspectRatio="xMidYMax meet" />
    </G>
  );
}

function sprinklerArt({ w, h }) {
  // Reaches down to ground (h + 30 since high obstacles sit y=30 above ground)
  return <SvgImage href={SPRITES.obSprinkler} x={-10} y={-6} width={w + 22} height={h + 36} preserveAspectRatio="none" />;
}

function sprayArt({ w, h }) {
  const ah = (w + 18) * (242 / 512);
  return <SvgImage href={SPRITES.obSpray} x={-9} y={h / 2 - ah / 2 - 2} width={w + 18} height={ah} preserveAspectRatio="xMidYMid meet" />;
}

// Overhead ceiling pendant lamp to duck under in the Lounge.
function pendantLampArt({ w, h }) {
  const cx = w / 2;
  return (
    <G>
      <Line x1={cx} y1={-90} x2={cx} y2={6} stroke={INK} strokeWidth={2.4} />
      <Path d={`M${cx - 17} ${h - 4} L${cx - 9} 4 L${cx + 9} 4 L${cx + 17} ${h - 4} Z`} fill="#FFE29A" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <Circle cx={cx} cy={h - 2} r={4.5} fill="#FFF7D6" stroke={INK} strokeWidth={1.5} />
    </G>
  );
}

// Overhead hanging indoor planter to duck under in the Lounge.
function hangingPlantArt({ w, h }) {
  const cx = w / 2;
  return (
    <G>
      <Line x1={cx} y1={-90} x2={cx} y2={4} stroke={INK} strokeWidth={2.2} />
      <Line x1={cx} y1={4} x2={cx - 10} y2={14} stroke={INK} strokeWidth={1.6} />
      <Line x1={cx} y1={4} x2={cx + 10} y2={14} stroke={INK} strokeWidth={1.6} />
      <Path d={`M${cx - 12} 14 L${cx + 12} 14 L${cx + 9} ${h - 3} L${cx - 9} ${h - 3} Z`} fill="#D87D56" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      <Ellipse cx={cx - 12} cy={16} rx={7} ry={4} fill="#5DA84E" stroke={INK} strokeWidth={1.5} />
      <Ellipse cx={cx + 12} cy={16} rx={7} ry={4} fill="#5DA84E" stroke={INK} strokeWidth={1.5} />
      <Ellipse cx={cx} cy={11} rx={9} ry={5} fill="#72BE5B" stroke={INK} strokeWidth={1.5} />
    </G>
  );
}

function vacuumArt({ w, h, t = 0 }) {
  const href = Math.floor(t * 10) % 2 ? SPRITES.obVacuum2 : SPRITES.obVacuum1;
  const aw = w + 12;
  const ah = aw * 0.6;
  return (
    <G>
      <Ellipse cx={w / 2} cy={h - 1} rx={w * 0.48} ry={3} fill="rgba(36,29,59,0.22)" />
      <SvgImage href={href} x={-6} y={h - ah} width={aw} height={ah} preserveAspectRatio="xMidYMax meet" />
    </G>
  );
}

function birdArt({ w, h, t = 0 }) {
  const href = Math.floor(t * 6) % 2 ? SPRITES.obBird2 : SPRITES.obBird1;
  const aw = w + 20;
  const ah = aw * 0.756;
  return <SvgImage href={href} x={-10} y={h / 2 - ah / 2} width={aw} height={ah} preserveAspectRatio="xMidYMid meet" />;
}

const OBSTACLE_ART = {
  petBed: propSprite('home_bed', 12, 8),
  basket: propSprite('home_basket', 8, 12),
  pouffe: propSprite('home_heater', 8, 10),
  sofa: propSprite('home_sofa_table', 20, 28),
  coffeeTable: propSprite('home_armchair', 12, 16),
  bin: propSprite('park_bin_wood', 6, 14),
  trash: propSprite('park_bin_green', 8, 16),
  birdbath: propSprite('park_birdbath', 8, 22),
  aloe: propSprite('park_aloe', 10, 16),
  bench: propSprite('park_bench_flat', 14, 16),
  puddle: puddleArt,
  cucumber: cucumberArt,
  sprinkler: sprinklerArt,
  spray: sprayArt,
  lamp: pendantLampArt,
  hangingPlant: hangingPlantArt,
  vacuum: vacuumArt,
  bird: birdArt
};

function Treat({ type }) {
  if (type === 'bone') return <SvgImage href={SPRITES.treatBone} x={-1} y={-1} width={24} height={24} preserveAspectRatio="xMidYMid meet" />;
  if (type === 'ball') return <SvgImage href={SPRITES.treatBall} x={0} y={0} width={22} height={22} preserveAspectRatio="xMidYMid meet" />;
  if (type === 'yarn') return <SvgImage href={SPRITES.treatYarn} x={-1} y={-1} width={24} height={24} preserveAspectRatio="xMidYMid meet" />;
  if (type === 'fish') return <SvgImage href={SPRITES.fishTreat} x={-3} y={-1} width={28} height={23} preserveAspectRatio="xMidYMid meet" />;
  return <SvgImage href={SPRITES.coinGold} x={0} y={0} width={22} height={22} preserveAspectRatio="xMidYMid meet" />;
}

const POWER_ART = { speed: SPRITES.pwSpeed, shield: SPRITES.pwShield, magnet: SPRITES.pwMagnet, double: SPRITES.pwDouble };

export function PowerIcon({ type, size = 28 }) {
  const s = size / 28;
  return (
    <G transform={`scale(${s})`}>
      <SvgImage href={POWER_ART[type] || POWER_ART.shield} x={-1} y={-1} width={30} height={30} preserveAspectRatio="xMidYMid meet" />
    </G>
  );
}

function PowerBox({ type }) {
  return <PowerIcon type={type} />;
}

// Chaser drawn behind the pet on the left in Chase mode: the runaway robot vacuum.
export function Chaser({ phase = 0 }) {
  const idx = Math.floor((Number(phase) || 0) * 1.6) % 2;
  const href = idx ? SPRITES.obVacuum2 : SPRITES.obVacuum1;
  const wobble = idx ? -1.5 : 1.5;
  return (
    <G>
      <Ellipse cx={26} cy={38} rx={22} ry={3.5} fill="rgba(36,29,59,0.24)" />
      <G transform={`translate(0 ${wobble.toFixed(1)})`}>
        <SvgImage href={href} x={-2} y={8} width={56} height={34} preserveAspectRatio="xMidYMax meet" />
      </G>
    </G>
  );
}

export default memo(Thing);
