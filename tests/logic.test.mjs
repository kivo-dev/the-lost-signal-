import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNKS, REST_CHUNK, START_CHUNK, validateChunk } from '../src/systems/chunks.js';
import { WorldGenerator } from '../src/systems/worldgen.js';
import { canJump, maxGap, surfacesOf, pathExists, MAX_UP } from '../src/systems/reach.js';
import { difficulty, maxTier } from '../src/systems/difficulty.js';
import { computeScore } from '../src/systems/score.js';
import { GAME } from '../src/config.js';

test('every hand-authored chunk is valid and passable', () => {
  for (const c of [...CHUNKS, REST_CHUNK, START_CHUNK]) assert.deepEqual(validateChunk(c), [], c.id);
});

test('analytic gap envelope is conservative vs a frame-by-frame jump simulation', () => {
  // adversarial: player leaves the edge at only 70% of run speed and air-accelerates toward full speed
  const P = GAME.player, dt = 1 / 60;
  for (let dy = -300; dy <= MAX_UP; dy += 20) {
    let x = 0, y = 0, vx = P.runSpeed * 0.7, vy = P.jumpVelocity, reached = null, t = 0;
    while (t < 3) {
      vx = Math.min(P.runSpeed, vx + P.airAcceleration * dt); vy += GAME.gravity * dt; x += vx * dt; y += vy * dt; t += dt;
      if (vy > 0 && -y <= dy) { reached = x; break; }          // descending through the target height
    }
    assert.ok(reached !== null, 'lands at dy=' + dy);
    assert.ok(reached >= maxGap(dy), `dy=${dy}: simulated reach ${reached.toFixed(0)} < allowed gap ${maxGap(dy).toFixed(0)}`);
  }
});

test('generator: 300 seeds x 6000 m produce only passable, fair worlds', () => {
  let chunksTotal = 0, rests = 0, maxGapSeen = 0, enemies = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const g = new WorldGenerator(seed); const placed = []; let dist = 0;
    while (g.cursor < 6000 * 10) { const c = g.next(dist); placed.push(c); dist = Math.max(dist, c.x0 / 10 - 50); }
    // 1. every consecutive join is jumpable
    for (let i = 1; i < placed.length; i++) {
      const a = placed[i - 1], b = placed[i];
      const ea = a.platforms.reduce((m, p) => (p.x + p.w > m.x + m.w ? p : m)), eb = b.platforms.reduce((m, p) => (p.x < m.x ? p : m));
      const A = { x0: ea.x, x1: ea.x + ea.w, y: ea.y }, B = { x0: eb.x, x1: eb.x + eb.w, y: eb.y };
      assert.ok(canJump(A, B), `seed ${seed} join ${a.id}->${b.id} gap=${b.x0 - a.x1} dy=${A.y - B.y}`);
      maxGapSeen = Math.max(maxGapSeen, b.x0 - a.x1);
    }
    // 2. global reachability over the whole run (first surface -> last surface)
    const all = { platforms: placed.flatMap((c) => c.platforms), movers: placed.flatMap((c) => c.movers) };
    const S = surfacesOf(all); const first = S.reduce((b, s, i) => (s.x0 < S[b].x0 ? i : b), 0), last = S.reduce((b, s, i) => (s.x1 > S[b].x1 ? i : b), 0);
    assert.ok(pathExists(S, first, last), 'seed ' + seed + ' has no path start->end');
    // 3. nothing spawns on a hazard; recovery chunks appear; every chunk id is known
    for (const c of placed) {
      chunksTotal++; if (c.id === 'rest') rests++;
      for (const e of c.enemies) { enemies++; if (e.type === 'crawler') assert.ok(!c.spikes.some((s) => Math.abs(e.x - (s.x + s.w / 2)) < s.w / 2 + 40), 'crawler on spikes seed ' + seed); }
      for (const h of c.hearts) assert.ok(!c.spikes.some((s) => h.x >= s.x && h.x <= s.x + s.w && h.y > GAME.groundY - 40), 'heart inside spikes');
    }
  }
  assert.ok(rests > 100, 'recovery chunks inserted (' + rests + ')');
  assert.ok(maxGapSeen < 250, 'gaps stay bounded: ' + maxGapSeen);
  console.log(`  ${chunksTotal} chunks, ${rests} recovery chunks, ${enemies} enemies, widest gap ${maxGapSeen}px`);
});

test('generator is deterministic per seed and differs across seeds', () => {
  const run = (s) => { const g = new WorldGenerator(s); for (let i = 0; i < 40; i++) g.next(i * 20); return g.log.join(','); };
  assert.equal(run(42), run(42)); assert.notEqual(run(42), run(43));
});

test('difficulty ramps smoothly and stays bounded', () => {
  let prev = difficulty(0); assert.equal(prev, 0);
  for (let m = 1; m <= 3000; m++) { const d = difficulty(m); assert.ok(d >= prev && d - prev < 0.01, 'smooth at ' + m); prev = d; }
  assert.equal(difficulty(1e6), 1); assert.equal(maxTier(0), 1); assert.equal(maxTier(1), 3);
});

test('tier-3 chunks do not appear in the first 150 m', () => {
  for (let seed = 1; seed <= 100; seed++) { const g = new WorldGenerator(seed); for (let i = 0; i < 8; i++) { const c = g.next(0); assert.ok(c.src.tier <= 1, c.id); } }
});

test('score formula', () => {
  assert.equal(computeScore({ distance: 0, crystals: 0, kills: 0, bonusItems: 0 }), 0);
  assert.equal(computeScore({ distance: 100, crystals: 4, kills: 2, bonusItems: 1 }), 100 + 100 + 200 + 250);
  assert.equal(computeScore({ distance: 1000, crystals: 0, kills: 0, bonusItems: 0 }), 1000 + 1000);
});
