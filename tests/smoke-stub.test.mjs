// NOT a Phaser test. It runs our scene code against a permissive stub engine purely to catch
// JS-level mistakes (typos, undefined variables, bad imports, exceptions in create/update paths).
import test from 'node:test'; import assert from 'node:assert/strict';
const mk = (over = {}) => new Proxy(function () {}, {
  get(t, p) { if (p in over) return over[p]; if (p === Symbol.toPrimitive) return () => 0; if (p === 'then') return undefined; if (p === 'isDown') return false; if (p === 'active') return true; if (p === 'length') return 0; if (p === Symbol.iterator) return function* () {}; return mk(); },
  set() { return true; }, apply() { return mk(); }, construct() { return mk(); },
});
class Scene { constructor(key) { this.sceneKey = key; } }
const cam = { scrollX: 0, scrollY: 0, setBounds() {}, shake() {}, flash() {} };
globalThis.Phaser = { Scene, Input: { Keyboard: { JustDown: () => false } }, AUTO: 0, Scale: {} };
globalThis.document = { body: { classList: { toggle() {}, add() {} } }, querySelectorAll: () => [], getElementById: () => null };
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.location = { search: '' };
globalThis.fetch = async () => { throw new Error('offline'); };

const { GameScene } = await import('../src/scenes/GameScene.js');
const { MenuScene } = await import('../src/scenes/MenuScene.js');
const { BootScene } = await import('../src/scenes/BootScene.js');

function wire(scene) {
  const stub = (extra) => mk(extra);
  scene.add = mk(); scene.physics = mk(); scene.tweens = mk(); scene.load = mk(); scene.anims = mk(); scene.events = mk(); scene.sound = mk();
  scene.input = mk({ keyboard: mk() }); scene.scene = mk(); scene.cameras = { main: cam }; scene.time = { now: 0, delayedCall() {} }; scene.game = mk();
  return scene;
}
test('BootScene / MenuScene create() run without throwing', () => {
  const b = wire(new BootScene()); b.preload(); b.create();
  const m = wire(new MenuScene()); m.create(); m.update(0, 16);
});
test('GameScene create() + 600 frames of update() run without throwing and stream the world', () => {
  const g = wire(new GameScene()); g.create();
  assert.ok(g.chunks.length >= 3, 'initial chunks streamed: ' + g.chunks.length);
  const spawned0 = g.gen.index;
  for (let i = 0; i < 600; i++) { cam.scrollX += 6; g.player.sprite = g.player.sprite; g.update(i * 16, 16); }
  assert.ok(g.gen.index > spawned0, 'new chunks were generated as the camera advanced');
  assert.ok(g.chunks.length < 20, 'old chunks are recycled (' + g.chunks.length + ' alive)');
});
test('game-over path runs (death -> overlay -> submit)', () => {
  const g = wire(new GameScene()); g.create(); g.player.dead = true;
  for (let i = 0; i < 60; i++) g.update(i * 16, 16);
  assert.equal(g.state, 'over');
});
