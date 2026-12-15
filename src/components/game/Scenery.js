import React, { memo } from 'react';
import { G, Rect, Line, Image as SvgImage } from 'react-native-svg';
import { parallaxOffsets } from '../../game/parallax';
import { GROUND, VIEW_W, VIEW_H } from '../../game/engine';
import { SIDE_BACKGROUNDS, SIDE_PROPS, SCENERY_PROPS_BY_PLACE, PROP_META } from './sideArt';
import { SPRITES } from './sprites';

export { parallaxOffsets };

export const CAM_W = VIEW_W;
export const PLAYER_GROUND_Y = GROUND;
export const SKY_BASE_COLOR = '#CBEBFA';

export const THEMES = {
  home: {
    sky: '#E6CFAF',
    ground: '#C7925B',
    edge: '#8C5B32',
    arch: 'finishArchHome'
  },
  park: {
    sky: '#BDE6F7',
    ground: '#7BB642',
    edge: '#4B7D21',
    arch: 'finishArch'
  },
  garden: { sky: '#B2E5FA', ground: '#6EB83B', edge: '#447A1E', arch: 'finishArch' },
  beach: { sky: '#BFEAFF', ground: '#FFE1AD', edge: '#C99A62', arch: 'finishArch' },
  braai: { sky: '#FFE2C2', ground: '#D3A357', edge: '#8E4E3A', arch: 'finishArch' },
  vet: { sky: '#EEE7FF', ground: '#DCDEDB', edge: '#A9B4BE', arch: 'finishArch' }
};

const wrapMod = (v, m) => (m > 0 ? ((v % m) + m) % m : 0);

// Far parallax layer (wall windows in the lounge, sky + distant hills/trees in the park).
export const Backdrop = memo(function Backdrop({ theme = 'home', dist = 0, reduceMotion = false, opacity = 1, viewMinY = 0, totalViewH = VIEW_H }) {
  const place = theme === 'park' ? 'park' : 'home';
  const th = THEMES[place] || THEMES.home;
  const bg = SIDE_BACKGROUNDS[place];
  const off = parallaxOffsets(dist, reduceMotion);
  const targetH = 192;
  const aspect = bg.backSize.w / Math.max(1, bg.backSize.h);
  const tileW = Math.round(targetH * aspect);
  const shift = wrapMod(off.sky, tileW);
  const yTop = PLAYER_GROUND_Y - targetH + 14;
  const tilesNeeded = Math.ceil((CAM_W + tileW) / tileW) + 1;

  return (
    <G opacity={opacity}>
      <Rect x={-40} y={viewMinY - 40} width={CAM_W + 80} height={totalViewH + 80} fill={th.sky} />
      {place === 'park' ? (
        <Rect x={-40} y={PLAYER_GROUND_Y - 18} width={CAM_W + 80} height={120} fill={th.ground} />
      ) : null}
      {Array.from({ length: tilesNeeded }).map((_, i) => (
        <SvgImage
          key={i}
          href={bg.back}
          x={i * tileW - shift}
          y={yTop}
          width={tileW + 1}
          height={targetH}
          preserveAspectRatio="none"
        />
      ))}
    </G>
  );
});

const PROP_GAP = 250;
const PROP_SCALE = 0.56;

// Midground prop cutouts (medium parallax speed) + foreground floor strip (full speed).
export function Midground({ theme = 'home', dist = 0, reduceMotion = false, opacity = 1 }) {
  const place = theme === 'park' ? 'park' : 'home';
  const th = THEMES[place] || THEMES.home;
  const bg = SIDE_BACKGROUNDS[place];
  const off = parallaxOffsets(dist, reduceMotion);

  // Foreground seamless floor tile scrolling at 1x speed
  const floorH = 62;
  const floorTileW = Math.round(floorH * (bg.floorSize.w / Math.max(1, bg.floorSize.h)));
  const floorShift = wrapMod(off.ground, floorTileW);
  const floorTiles = Math.ceil((CAM_W + floorTileW) / floorTileW) + 1;
  // Grass/skirting meets feet cleanly a few px above GROUND
  const floorTop = PLAYER_GROUND_Y - 22;

  // Individual non-tiled props scrolling at medium speed (0.6x or 0 when reduced motion)
  const propList = SCENERY_PROPS_BY_PLACE[place] || [];
  const propScroll = off.props;
  const firstSlot = Math.floor((propScroll - 160) / PROP_GAP);
  const propsOnScreen = [];
  if (propList.length) {
    for (let s = firstSlot; s <= firstSlot + 4; s++) {
      const idx = ((s % propList.length) + propList.length) % propList.length;
      const pid = propList[idx];
      const meta = PROP_META[pid];
      const href = SIDE_PROPS[pid];
      if (!meta || !href) continue;
      const pw = Math.round(meta.w * PROP_SCALE);
      const ph = Math.round(meta.h * PROP_SCALE);
      const x = s * PROP_GAP - propScroll + 40;
      if (x + pw < -40 || x > CAM_W + 40) continue;
      propsOnScreen.push({ key: `${s}-${pid}`, href, x, y: PLAYER_GROUND_Y - ph + 2, w: pw, h: ph });
    }
  }

  return (
    <G opacity={opacity}>
      {/* Skirting / grass horizon base beneath midground props */}
      <Rect x={-40} y={PLAYER_GROUND_Y - 6} width={CAM_W + 80} height={110} fill={th.ground} />

      {/* Midground individual furniture / park props (never tiled bands) */}
      {propsOnScreen.map((p) => (
        <SvgImage key={p.key} href={p.href} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="xMidYMax meet" opacity={0.94} />
      ))}

      {/* Foreground seamless floor / brick path */}
      {Array.from({ length: floorTiles }).map((_, i) => (
        <SvgImage
          key={`fl-${i}`}
          href={bg.floor}
          x={i * floorTileW - floorShift}
          y={floorTop}
          width={floorTileW + 1}
          height={floorH}
          preserveAspectRatio="none"
        />
      ))}
      <Line x1={-40} y1={PLAYER_GROUND_Y + 38} x2={CAM_W + 40} y2={PLAYER_GROUND_Y + 38} stroke={th.edge} strokeWidth={2} opacity={0.3} />
    </G>
  );
}

// Finish arch rendered at the stage goal line on the floor.
export const Goal = memo(function Goal({ theme = 'park' }) {
  const w = 136;
  const h = 92;
  const href = SPRITES[THEMES[theme]?.arch] || SPRITES.finishArch;
  return <SvgImage href={href} x={-w / 2} y={-h + 6} width={w} height={h} preserveAspectRatio="xMidYMax meet" />;
});
