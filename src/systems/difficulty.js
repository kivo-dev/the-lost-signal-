// Smooth, bounded difficulty curve driven by distance (metres). Never jumps suddenly.
const smooth = (t) => t * t * (3 - 2 * t);
export function difficulty(distanceM) { return smooth(Math.min(1, Math.max(0, distanceM / 1800))); }
export const maxTier = (d) => (d >= 0.38 ? 3 : d >= 0.1 ? 2 : 1);
export const gapFraction = (d) => 0.12 + 0.5 * d;           // share of the safe jump envelope used for gaps between chunks
export const enemySpeedMul = (d) => 1 + 0.45 * d;
export const fireIntervalMul = (d) => 1 - 0.35 * d;
export const extraEnemyChance = (d) => 0.05 + 0.5 * d;
