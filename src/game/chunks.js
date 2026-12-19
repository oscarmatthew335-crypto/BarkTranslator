// Hand-made obstacle patterns for the side-scroller (v4.0), used after warm-up.
//
// Positions are in jump distances (`at` x jumpDistance(speed)), so every pattern
// keeps its timing at any speed. Single track (no lanes) — obstacles and treats
// sit at heights along one continuous horizontal path.
//
// Slots:
//   low      something low to jump over
//   high     something overhead to duck under
//   grind    long low prop (bench, sofa, coffeeTable) to grind along
//   bigJump  low hazard (puddle, cucumber, aloe) with a tall treat arc
//   line     3 treats along the ground
//   arc      3 treats arcing over a jump
//   bigArc   5 treats in a higher double-jump/peak arc

export const SET_PIECE_IDS = ['grind-line', 'duck-tunnel', 'big-jump', 'double-hop'];

export const PATTERNS = [
  { id: 'breather', difficulty: 1, len: 1.6, items: [{ at: 0, slot: 'line' }, { at: 0.85, slot: 'line' }, { at: 1.6, slot: 'line' }] },
  { id: 'hop', difficulty: 1, len: 1.0, items: [{ at: 0, slot: 'low' }, { at: 0, slot: 'arc' }] },
  { id: 'underpass', difficulty: 1, len: 1.0, items: [{ at: 0, slot: 'high' }, { at: 0, slot: 'line' }] },
  { id: 'stagger', difficulty: 2, len: 2.2, items: [{ at: 0, slot: 'low' }, { at: 0, slot: 'arc' }, { at: 1.5, slot: 'low' }, { at: 1.5, slot: 'arc' }] },
  { id: 'double-hop', setPiece: true, difficulty: 2, len: 2.3, items: [{ at: 0, slot: 'low' }, { at: 1.45, slot: 'low' }, { at: 0.72, slot: 'line' }] },
  { id: 'grind-line', setPiece: true, difficulty: 2, len: 2.5, items: [
    { at: 0, slot: 'grind' }, { at: 1.25, slot: 'grind' },
    { at: 0, slot: 'arc' }, { at: 1.25, slot: 'arc' }
  ] },
  { id: 'duck-tunnel', setPiece: true, difficulty: 2, len: 2.4, items: [
    { at: 0, slot: 'high' }, { at: 1.0, slot: 'high' }, { at: 2.0, slot: 'high' },
    { at: 0, slot: 'line' }, { at: 1.0, slot: 'line' }, { at: 2.0, slot: 'line' }
  ] },
  { id: 'big-jump', setPiece: true, difficulty: 2, len: 1.3, items: [
    { at: 0.25, slot: 'bigJump' },
    { at: 0.25, slot: 'bigArc' }
  ] },
  { id: 'jump-duck', difficulty: 3, len: 2.2, items: [{ at: 0, slot: 'low' }, { at: 1.9, slot: 'high' }, { at: 0, slot: 'arc' }, { at: 1.9, slot: 'line' }] },
  { id: 'duck-jump', difficulty: 3, len: 2.0, items: [{ at: 0, slot: 'high' }, { at: 1.3, slot: 'low' }, { at: 0, slot: 'line' }, { at: 1.3, slot: 'arc' }] },
  { id: 'grind-to-duck', difficulty: 4, len: 2.6, items: [{ at: 0, slot: 'grind' }, { at: 2.2, slot: 'high' }, { at: 0, slot: 'arc' }, { at: 2.2, slot: 'line' }] },
  { id: 'gauntlet', difficulty: 5, len: 4.0, items: [
    { at: 0, slot: 'low' }, { at: 0, slot: 'arc' },
    { at: 1.7, slot: 'high' }, { at: 1.7, slot: 'line' },
    { at: 3.1, slot: 'low' }, { at: 3.1, slot: 'arc' }
  ] }
];

const OBSTACLE_SLOTS = new Set(['low', 'high', 'grind', 'bigJump']);

export function difficultyFor(speed, startSpeed, maxSpeed) {
  if (!(maxSpeed > startSpeed)) return 1;
  const u = Math.max(0, Math.min(1, (speed - startSpeed) / (maxSpeed - startSpeed)));
  return 1 + Math.round(u * 4);
}

export function patternsFor(difficulty) {
  return PATTERNS.filter((p) => p.difficulty <= difficulty && p.difficulty >= difficulty - 2);
}

// Single-track clear path check: walks obstacle events in order, verifying the
// pet can land in time to take off or duck under every hazard cleanly.
export function hasClearPath(pattern, { jd, speed, w = 58 } = {}) {
  const obs = pattern.items
    .filter((it) => OBSTACLE_SLOTS.has(it.slot))
    .slice()
    .sort((a, b) => a.at - b.at);
  let landX = -Infinity;
  for (const it of obs) {
    const x = it.at * jd;
    const itemW = it.slot === 'grind' ? Math.max(w, 84) : w;
    if (it.slot === 'high') {
      if (landX > x) return false;
      landX = Math.max(landX, x + itemW * 0.25);
    } else if (it.slot === 'grind') {
      const takeOff = x + itemW * 0.45 - jd / 2;
      if (takeOff >= landX) {
        landX = x + itemW + jd * 0.35;
      } else if (landX - jd <= x - itemW * 0.15 && landX >= x + itemW * 0.9) {
        landX = Math.max(landX, x + itemW * 0.9);
      } else {
        return false;
      }
    } else {
      const takeOff = x + itemW / 2 - jd / 2;
      if (takeOff >= landX) {
        landX = takeOff + jd;
      } else if (landX - jd <= x - itemW * 0.2 && landX >= x + itemW * 1.15) {
        // Already airborne clearing it
      } else {
        return false;
      }
    }
  }
  return true;
}
