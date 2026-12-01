// Hand-authored level chunks. Coordinates are local (x from 0, y absolute; ground top = 560).
// kind: 'ground' = thick block with fill, 'ledge' = thin floating slab.  Hazards sit ON a platform's top edge.
const G = 560;
const ground = (x, w) => ({ x, y: G, w, kind: 'ground' });
const ledge = (x, y, w) => ({ x, y, w, kind: 'ledge' });
const spikes = (x, y, w) => ({ x, y, w });
const crystals = (...pts) => pts.map(([x, y]) => ({ x, y }));

export const CHUNKS = [
  // ---- tier 1: learn the verbs ----
  { id: 'flat-run', tier: 1, risk: 0, width: 800, platforms: [ground(0, 800)], spikes: [], saws: [], movers: [],
    enemies: [{ type: 'crawler', x: 520, y: G }], crystals: crystals([200, 500], [260, 500], [320, 500], [620, 500], [680, 500]), hearts: [], bonuses: [] },
  { id: 'small-steps', tier: 1, risk: 1, width: 900, platforms: [ground(0, 300), ledge(350, 490, 160), ledge(560, 430, 140), ground(740, 160)], spikes: [], saws: [], movers: [],
    enemies: [], crystals: crystals([400, 440], [450, 440], [610, 380], [660, 380]), hearts: [], bonuses: [] },
  { id: 'spike-patch', tier: 1, risk: 1, width: 900, platforms: [ground(0, 900)], spikes: [spikes(380, G, 100)], saws: [], movers: [],
    enemies: [], crystals: crystals([340, 470], [430, 430], [520, 470]), hearts: [{ x: 600, y: 500 }], bonuses: [] },
  { id: 'first-gap', tier: 1, risk: 1, width: 800, platforms: [ground(0, 300), ground(470, 330)], spikes: [], saws: [], movers: [],
    enemies: [], crystals: crystals([330, 470], [385, 440], [440, 470]), hearts: [], bonuses: [] },
  // ---- tier 2: enemies with different behaviour, moving platforms ----
  { id: 'caster-ledges', tier: 2, risk: 2, width: 900, platforms: [ground(0, 260), ledge(330, 480, 200), ground(600, 300)], spikes: [], saws: [], movers: [],
    enemies: [{ type: 'wisp', x: 480, y: 380 }], crystals: crystals([380, 430], [430, 430], [480, 430]), hearts: [], bonuses: [] },
  { id: 'blade-corridor', tier: 2, risk: 2, width: 1000, platforms: [ground(0, 1000)], spikes: [], saws: [{ x: 320, y: G - 20 }, { x: 680, y: G - 20 }], movers: [],
    enemies: [], crystals: crystals([300, 470], [320, 440], [340, 470], [660, 470], [680, 440], [700, 470]), hearts: [], bonuses: [] },
  { id: 'mover-bridge', tier: 2, risk: 2, width: 900, platforms: [ground(0, 240), ground(620, 280)], spikes: [], saws: [],
    movers: [{ x: 300, y: G, w: 120, range: 160, speed: 70 }], enemies: [], crystals: crystals([360, 500], [440, 500]), hearts: [], bonuses: [] },
  { id: 'staircase', tier: 2, risk: 1, width: 1130, platforms: [ground(0, 200), ledge(260, 500, 130), ledge(450, 440, 130), ledge(640, 380, 130), ground(830, 300)], spikes: [], saws: [], movers: [],
    enemies: [{ type: 'crawler', x: 980, y: G }], crystals: crystals([300, 450], [490, 390], [680, 330]), hearts: [], bonuses: [] },
  // ---- tier 3: combinations ----
  { id: 'double-pit', tier: 3, risk: 3, width: 980, platforms: [ground(0, 260), ledge(360, 500, 100), ledge(520, 500, 100), ground(720, 260)], spikes: [spikes(820, G, 70)], saws: [], movers: [],
    enemies: [], crystals: crystals([400, 450], [560, 450], [660, 480]), hearts: [], bonuses: [] },
  { id: 'gauntlet', tier: 3, risk: 4, width: 1100, platforms: [ground(0, 1100)], spikes: [spikes(300, G, 80), spikes(700, G, 80)], saws: [], movers: [],
    enemies: [{ type: 'crawler', x: 520, y: G }, { type: 'wisp', x: 880, y: 400 }], crystals: crystals([330, 440], [740, 440]), hearts: [{ x: 560, y: 470 }], bonuses: [{ x: 820, y: 500 }] },
  { id: 'high-road', tier: 3, risk: 3, width: 1240, platforms: [ground(0, 200), ledge(250, 470, 120), ledge(440, 390, 110), ledge(620, 330, 110), ledge(800, 400, 120), ground(980, 260)], spikes: [], saws: [], movers: [],
    enemies: [{ type: 'wisp', x: 520, y: 300 }], crystals: crystals([290, 420], [480, 340], [660, 280], [840, 350]), hearts: [], bonuses: [{ x: 660, y: 270 }] },
  { id: 'saw-and-gap', tier: 3, risk: 3, width: 900, platforms: [ground(0, 300), ground(500, 400)], spikes: [], saws: [{ x: 220, y: G - 20 }, { x: 650, y: G - 20 }], movers: [],
    enemies: [], crystals: crystals([360, 470], [400, 440], [440, 470]), hearts: [], bonuses: [] },
];
// Safe recovery chunk, inserted after risky stretches.
export const REST_CHUNK = { id: 'rest', tier: 0, risk: 0, width: 520, platforms: [ground(0, 520)], spikes: [], saws: [], movers: [], enemies: [], crystals: crystals([160, 500], [220, 500], [280, 500]), hearts: [{ x: 360, y: 500 }], bonuses: [] };
export const START_CHUNK = { id: 'start', tier: 0, risk: 0, width: 900, platforms: [ground(0, 900)], spikes: [], saws: [], movers: [], enemies: [], crystals: crystals([420, 500], [480, 500], [540, 500]), hearts: [], bonuses: [] };

// ---- static validation of one chunk ----
import { surfacesOf, pathExists, canJump } from './reach.js';
export function validateChunk(c) {
  const errs = []; const L = c;
  if (!c.platforms.length) return ['no platforms'];
  const surfaces = surfacesOf(L);
  const first = surfaces.reduce((b, s, i) => (s.x0 < surfaces[b].x0 ? i : b), 0);
  const last = surfaces.reduce((b, s, i) => (s.x1 > surfaces[b].x1 ? i : b), 0);
  if (surfaces[first].x0 !== 0) errs.push('first platform must start at x=0');
  if (!pathExists(surfaces, first, last)) errs.push('exit not reachable from entry');
  for (const p of c.platforms) if (p.w < 80) errs.push('platform too narrow: ' + p.x);
  for (const s of c.spikes) {
    const host = c.platforms.find((p) => s.y === p.y && s.x >= p.x && s.x + s.w <= p.x + p.w);
    if (!host) errs.push('spikes not on a platform at x=' + s.x);
    else if (host.w - c.spikes.filter((q) => q.y === host.y && q.x >= host.x && q.x < host.x + host.w).reduce((a, q) => a + q.w, 0) < 120) errs.push('no safe landing room on platform ' + host.x);
    if (s.w > 130) errs.push('spike run too wide to jump: ' + s.w);
  }
  for (const s of c.saws) if (!c.platforms.some((p) => s.x - 20 >= p.x + 10 && s.x + 20 <= p.x + p.w - 10)) errs.push('saw not over a platform at x=' + s.x);
  for (let i = 0; i < c.saws.length; i++) for (let j = i + 1; j < c.saws.length; j++) if (Math.abs(c.saws[i].x - c.saws[j].x) < 220) errs.push('saws too close');
  for (const m of c.movers) if (m.range > 200 || m.speed > 90) errs.push('mover too wild');
  for (const e of c.enemies) {
    if (e.type === 'crawler' && !c.platforms.some((p) => e.y === p.y && e.x >= p.x + 40 && e.x <= p.x + p.w - 40)) errs.push('crawler not on platform at ' + e.x);
    if (e.type === 'crawler' && c.spikes.some((s) => Math.abs(e.x - (s.x + s.w / 2)) < s.w / 2 + 70)) errs.push('crawler overlaps spikes');
  }
  return errs;
}
