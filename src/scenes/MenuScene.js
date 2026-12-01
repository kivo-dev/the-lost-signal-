import { GAME } from '../config.js';
import { store } from '../services/storage.js';
import { sfx } from '../systems/sfx.js';
import { setInGame } from '../services/touch.js';

export function makeButton(scene, x, y, w, h, label, onClick, fontSize = 26) {
  const box = scene.add.rectangle(0, 0, w, h, 0x1d1146, 0.92).setStrokeStyle(3, 0x5bbcff);
  const text = scene.add.text(0, 0, label, { fontFamily: 'monospace', fontSize: fontSize + 'px', color: '#e8fbff' }).setOrigin(0.5);
  const c = scene.add.container(x, y, [box, text]).setSize(w, h).setScrollFactor(0);
  // The hit area must live on the Container itself. Its scrollFactor is 0 (screen-fixed), but an interactive
  // child keeps scrollFactor 1, so once the camera has scrolled the click was tested against the wrong
  // place and Pause/Game Over buttons silently stopped working (worked only at camera x = 0, i.e. the main menu).
  c.setInteractive({ useHandCursor: true });
  c.on('pointerover', () => box.setFillStyle(0x2c1d6e, 1));
  c.on('pointerout', () => box.setFillStyle(0x1d1146, 0.92));
  c.on('pointerdown', (pointer, lx, ly, event) => { if (event && event.stopPropagation) event.stopPropagation(); sfx.unlock(); sfx.play('ui'); onClick(); });
  c.setLabel = (t) => text.setText(t);
  return c;
}

export class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }
  create() {
    setInGame(false);
    const w = GAME.width, h = GAME.height;
    this.bg = this.add.tileSprite(0, 0, w, h, 'bg').setOrigin(0);
    this.add.rectangle(w / 2, h / 2, w, h, 0x0e0626, 0.45);
    const title = this.add.text(w / 2, 150, 'THE LOST SIGNAL', { fontFamily: 'monospace', fontSize: '84px', color: '#bff0ff', stroke: '#1b4a8a', strokeThickness: 10 }).setOrigin(0.5);
    this.tweens.add({ targets: title, y: 158, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.text(w / 2, 226, 'Follow the signal through the ancient ruins. Survive as far as you can.', { fontFamily: 'monospace', fontSize: '22px', color: '#e7c8ff' }).setOrigin(0.5);
    this.add.sprite(w / 2 - 330, 470, 'hero', 0).setScale(0.9).play('hero-idle');
    this.add.sprite(w / 2 + 330, 520, 'crawler', 0).setScale(1.6).play('crawler-walk');
    makeButton(this, w / 2, 340, 340, 74, 'PLAY', () => this.start(), 38);
    this.muteBtn = makeButton(this, w / 2, 430, 340, 56, sfx.muted ? 'SOUND: OFF' : 'SOUND: ON', () => { sfx.toggle(); this.muteBtn.setLabel(sfx.muted ? 'SOUND: OFF' : 'SOUND: ON'); }, 22);
    const best = store.get('best', 0);
    this.add.text(w / 2, 500, 'BEST SCORE: ' + best, { fontFamily: 'monospace', fontSize: '26px', color: '#ffd76a' }).setOrigin(0.5);
    this.add.text(w / 2, 590, 'A / D or arrows: move     W / Space / Up: jump     J or X: sword     Esc: pause     M: sound', { fontFamily: 'monospace', fontSize: '18px', color: '#cfd6f5' }).setOrigin(0.5);
    this.add.text(w / 2, 620, 'Touch: use the on-screen buttons (landscape)', { fontFamily: 'monospace', fontSize: '18px', color: '#cfd6f5' }).setOrigin(0.5);
    this.add.text(w / 2, 690, 'Hosted on ArvanCloud Edge', { fontFamily: 'monospace', fontSize: '16px', color: '#8a86b0' }).setOrigin(0.5);
    const k = this.input.keyboard;
    this.keys = k.addKeys({ enter: 'ENTER', space: 'SPACE', mute: 'M' });
    k.on('keydown', () => sfx.unlock());
    this.input.on('pointerdown', () => sfx.unlock());
  }
  start() { this.scene.start('GameScene'); }
  update(t, dt) {
    this.bg.tilePositionX += dt * 0.02;
    if (Phaser.Input.Keyboard.JustDown(this.keys.enter) || Phaser.Input.Keyboard.JustDown(this.keys.space)) { sfx.unlock(); this.start(); }
    if (Phaser.Input.Keyboard.JustDown(this.keys.mute)) { sfx.toggle(); this.muteBtn.setLabel(sfx.muted ? 'SOUND: OFF' : 'SOUND: ON'); }
  }
}
