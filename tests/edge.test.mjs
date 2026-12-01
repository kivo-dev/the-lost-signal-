import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { GAME } from '../src/config.js'; import { computeScore } from '../src/systems/score.js';
execFileSync('node', ['tools/build.mjs', '--allow-missing-phaser'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' });
const code = fs.readFileSync(new URL('../dist/worker.js', import.meta.url), 'utf8');
let handler; let clock = 1_800_000_000_000;
const DateStub = { now: () => clock };
const ctx = vm.createContext({ addEventListener: (_, h) => { handler = h }, Response, URL, atob, btoa, Uint8Array, Object, JSON, Math, Number, String, Date: DateStub, Error, parseInt });
vm.runInContext(code, ctx);
const call = async (method, path, body) => { let r; await handler({ request: new Request('http://x' + path, { method, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) }), respondWith: (x) => { r = x } }); r = await r; return { status: r.status, json: r.headers.get('content-type')?.includes('json') ? await r.json() : null, res: r }; };
const stats = (o = {}) => ({ distance: 200, crystals: 6, kills: 2, bonusItems: 1, ...o });
const withScore = (s) => ({ stats: s, score: computeScore(s) });

test('edge RULES mirror src/config.js', () => {
  const R = vm.runInContext('RULES', ctx), S = GAME.score;
  assert.equal(R.perMeter, S.perMeter); assert.equal(R.perCrystal, S.perCrystal); assert.equal(R.perKill, S.perKill);
  assert.equal(R.perBonus, S.perBonus); assert.equal(R.milestoneEvery, S.milestoneEvery); assert.equal(R.milestoneBonus, S.milestoneBonus);
  // plausibility ceilings must not be stricter than what the game physically allows (run speed in m/s)
  assert.ok(R.maxDistancePerSec >= GAME.player.runSpeed / S.pxPerMeter);
});
test('pure-JS HMAC-SHA256 equals Node crypto', () => {
  const h = vm.runInContext('(k, m) => b64url(hmac(k, strBytes(m)))', ctx);
  for (const [k, m] of [['k', 'abc'], ['a'.repeat(100), 'x'.repeat(200)], ['', ''], ['secret', 'eyJzaWQiOiJhIn0']]) {
    assert.equal(h(k, m), crypto.createHmac('sha256', k).update(m).digest('base64url'));
  }
});
test('full happy path: start -> play 30 s -> score verified', async () => {
  const s = await call('POST', '/api/start'); assert.equal(s.status, 200); assert.ok(s.json.token);
  clock += 30_000;
  const r = await call('POST', '/api/score', { token: s.json.token, ...withScore(stats()) });
  assert.equal(r.status, 200); assert.equal(r.json.verified, true); assert.equal(r.json.score, computeScore(stats()));
});
test('rejects tampering, forgery, replay-after-expiry and impossible runs', async () => {
  const { json: { token } } = await call('POST', '/api/start'); clock += 30_000;
  assert.equal((await call('POST', '/api/score', { token, stats: stats(), score: 999999 })).json.error, 'score_mismatch');
  assert.equal((await call('POST', '/api/score', { token: token.slice(0, -2) + 'xx', ...withScore(stats()) })).status, 401);
  assert.equal((await call('POST', '/api/score', { token: 'garbage', ...withScore(stats()) })).status, 401);
  assert.equal((await call('POST', '/api/score', { token: [token.split('.')[0], 'AAAA'].join('.'), ...withScore(stats()) })).status, 401);
  assert.equal((await call('POST', '/api/score', { token, ...withScore(stats({ distance: 50000 })) })).json.error, 'too_fast');
  assert.equal((await call('POST', '/api/score', { token, ...withScore(stats({ crystals: 5000 })) })).json.error, 'too_many_crystals');
  assert.equal((await call('POST', '/api/score', { token, ...withScore(stats({ kills: 900 })) })).json.error, 'too_many_kills');
  assert.equal((await call('POST', '/api/score', { token, stats: { distance: -1, crystals: 0, kills: 0, bonusItems: 0 }, score: 0 })).json.error, 'bad_stats');
  assert.equal((await call('POST', '/api/score', { token, stats: { distance: 1.5, crystals: 0, kills: 0, bonusItems: 0 }, score: 1 })).json.error, 'bad_stats');
  assert.equal((await call('POST', '/api/score', 'not json')).status, 400);
  assert.equal((await call('POST', '/api/score', 'x'.repeat(5000))).status, 400);
  assert.equal((await call('GET', '/api/score')).status, 405);
  clock += 3 * 3600 * 1000;
  assert.equal((await call('POST', '/api/score', { token, ...withScore(stats()) })).status, 401);
});
test('a run that is physically possible near the limit is accepted', async () => {
  const { json: { token } } = await call('POST', '/api/start'); clock += 60_000;
  const s = stats({ distance: 36 * 60 - 100, crystals: 120, kills: 40, bonusItems: 10 });
  assert.equal((await call('POST', '/api/score', { token, ...withScore(s) })).status, 200);
});
test('static files + health + unknown routes', async () => {
  const idx = await call('GET', '/'); assert.equal(idx.status, 200); assert.match(idx.res.headers.get('content-type'), /text\/html/);
  assert.equal((await call('GET', '/health')).json.ok, true);
  assert.equal((await call('GET', '/src/main.js')).status, 200);
  assert.equal((await call('GET', '/api/nope')).status, 404);
  assert.equal((await call('GET', '/nope')).status, 404);
  assert.equal((await call('OPTIONS', '/api/score')).status, 204);
});
