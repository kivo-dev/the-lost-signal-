import { GAME } from './config.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { bindTouchControls } from './services/touch.js';

const fail = (msg) => { const el = document.getElementById('boot-error'); if (el) { el.hidden = false; el.textContent = msg; } };
if (typeof Phaser === 'undefined') {
  fail('Game engine failed to load (vendor/phaser.min.js missing).');
} else {
  bindTouchControls();
  const debug = new URLSearchParams(location.search).has('debug');
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: GAME.width, height: GAME.height, backgroundColor: '#140a2e', pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: GAME.gravity }, debug, fps: 60 } },
    input: { activePointers: 4 },
    scene: [BootScene, MenuScene, GameScene],
  });
  window.addEventListener('error', (e) => fail('Error: ' + e.message));
  window.__lostSignalGame = game;
}
