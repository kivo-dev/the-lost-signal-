// Jump-envelope maths. Used by the chunk validator AND the generator, so "reachable" means one thing everywhere.
import { GAME } from '../config.js';
const P = GAME.player;
export const JUMP_APEX = (P.jumpVelocity ** 2) / (2 * GAME.gravity);           // ~158 px
export const MAX_UP = JUMP_APEX * GAME.reach.verticalSafety;                    // highest ledge we ever ask for
// Max horizontal gap between two surfaces where dy = (fromY - toY) (positive means going UP), with safety margin.
export function maxGap(dy) {
  if (dy > JUMP_APEX) return -1;
  const g = GAME.gravity, v = -P.jumpVelocity;
  const t = (v + Math.sqrt(Math.max(0, v * v - 2 * g * dy))) / g;               // time until we are back at height dy (descending)
  return P.runSpeed * t * GAME.reach.horizontalSafety;
}
// Can a player standing on surface A (x0..x1 at yA) reach surface B (x0..x1 at yB)?
export function canJump(a, b) {
  const dy = a.y - b.y;
  if (dy > MAX_UP) return false;
  const gap = b.x0 > a.x1 ? b.x0 - a.x1 : (a.x0 > b.x1 ? a.x0 - b.x1 : 0);
  return gap <= maxGap(dy) + 1e-6;
}
// Surfaces for the reachability graph. Movers count over their whole travel range (player can wait for them).
export function surfacesOf(layout) {
  const s = layout.platforms.map((p) => ({ x0: p.x, x1: p.x + p.w, y: p.y, kind: p.kind, id: p }));
  for (const m of layout.movers || []) s.push({ x0: m.x, x1: m.x + m.range + m.w, y: m.y, kind: 'mover', id: m });
  return s;
}
// Is there a chain of safe jumps from `start` surface to `goal` surface (BFS over the surface graph)?
export function pathExists(surfaces, startIdx, goalIdx) {
  const seen = new Set([startIdx]); const q = [startIdx];
  while (q.length) {
    const i = q.shift(); if (i === goalIdx) return true;
    for (let j = 0; j < surfaces.length; j++) if (!seen.has(j) && (canJump(surfaces[i], surfaces[j]) || (surfaces[i].x1 >= surfaces[j].x0 - 1 && surfaces[i].x0 <= surfaces[j].x1 + 1 && surfaces[i].y === surfaces[j].y))) { seen.add(j); q.push(j); }
  }
  return false;
}
