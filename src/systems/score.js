import { GAME } from '../config.js';
const S = GAME.score;
export const milestones = (distanceM) => Math.floor(distanceM / S.milestoneEvery);
export function computeScore({ distance, crystals, kills, bonusItems }) {
  return Math.floor(distance) * S.perMeter + crystals * S.perCrystal + kills * S.perKill + bonusItems * S.perBonus + milestones(distance) * S.milestoneBonus;
}
