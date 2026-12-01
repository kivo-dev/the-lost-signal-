// Endless generator: picks validated chunks that are compatible with the previous exit,
// inserts recovery chunks after risky stretches, and keeps joins inside the safe jump envelope.
import { makeRng } from './rng.js';
import { CHUNKS, REST_CHUNK, START_CHUNK } from './chunks.js';
import { difficulty, maxTier, gapFraction, extraEnemyChance } from './difficulty.js';
import { maxGap, MAX_UP } from './reach.js';
import { GAME } from '../config.js';

const exitSurface = (c) => c.platforms.reduce((b, p) => (p.x + p.w > b.x + b.w ? p : b), c.platforms[0]);
const entrySurface = (c) => c.platforms.reduce((b, p) => (p.x < b.x ? p : b), c.platforms[0]);
const shift = (o, dx) => ({ ...o, x: o.x + dx });

export class WorldGenerator {
  constructor(seed) {
    this.seed = seed >>> 0; this.rng = makeRng(this.seed);
    this.cursor = 0; this.prev = null; this.riskSinceRest = 0; this.index = 0; this.log = [];
  }
  next(distanceM = 0) {
    const d = difficulty(distanceM);
    let base; let gap = 0;
    if (!this.prev) base = START_CHUNK;
    else if (this.riskSinceRest >= 5) { base = REST_CHUNK; this.riskSinceRest = 0; }
    else {
      const pe = exitSurface(this.prev.src);
      const pool = CHUNKS.filter((c) => c.tier <= maxTier(d) && c.id !== this.prev.src.id && (pe.y - entrySurface(c).y) <= MAX_UP);
      base = this.rng.pick(pool.length ? pool : [REST_CHUNK]);
    }
    if (this.prev) {
      const pe = exitSurface(this.prev.src), en = entrySurface(base);
      const dy = pe.y - en.y;                         // positive = next entry is higher
      const room = Math.max(0, maxGap(dy));
      gap = Math.floor(room * gapFraction(d) * (0.6 + 0.4 * this.rng.next()));
      if (this.prev.src === REST_CHUNK || base === REST_CHUNK) gap = 0;   // never gamble around a recovery chunk
    }
    if (base !== REST_CHUNK && base !== START_CHUNK) this.riskSinceRest += base.risk;
    const x0 = this.cursor + gap;
    const placed = {
      index: this.index++, id: base.id, src: base, x0, x1: x0 + base.width, gap,
      platforms: base.platforms.map((p) => shift(p, x0)), spikes: base.spikes.map((s) => shift(s, x0)),
      saws: base.saws.map((s) => shift(s, x0)), movers: base.movers.map((m) => shift(m, x0)),
      enemies: base.enemies.map((e) => shift(e, x0)), crystals: base.crystals.map((c) => shift(c, x0)),
      hearts: base.hearts.map((h) => shift(h, x0)), bonuses: base.bonuses.map((b) => shift(b, x0)),
    };
    // density: extra crawlers on long clear ground, scaled by difficulty
    for (const p of placed.platforms) {
      if (p.kind !== 'ground' || p.w < 420 || base.tier === 0) continue;
      const cx = p.x + p.w / 2;
      const blocked = placed.spikes.some((s) => Math.abs(s.x + s.w / 2 - cx) < 180) || placed.saws.some((s) => Math.abs(s.x - cx) < 180) || placed.enemies.some((e) => Math.abs(e.x - cx) < 200);
      if (!blocked && this.rng.chance(extraEnemyChance(d))) placed.enemies.push({ type: 'crawler', x: Math.round(cx), y: p.y });
    }
    this.prev = placed; this.cursor = placed.x1; this.log.push(placed.id);
    return placed;
  }
}
export { GAME };
