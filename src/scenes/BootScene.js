import { GAME } from '../config.js';
const P = GAME.player;
export class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }
  preload() {
    const w = GAME.width, h = GAME.height;
    this.add.rectangle(w / 2, h / 2, w, h, 0x140a2e);
    this.add.text(w / 2, h / 2 - 60, 'THE LOST SIGNAL', { fontFamily: 'monospace', fontSize: '40px', color: '#8fe3ff' }).setOrigin(0.5);
    this.add.rectangle(w / 2, h / 2 + 10, 404, 24).setStrokeStyle(2, 0x5bbcff);
    const bar = this.add.rectangle(w / 2 - 200, h / 2 + 10, 0, 16, 0x8fe3ff).setOrigin(0, 0.5);
    this.load.on('progress', (v) => { bar.width = 400 * v; });
    this.load.on('loaderror', (f) => { this.add.text(w / 2, h / 2 + 60, 'Missing file: ' + f.key, { fontFamily: 'monospace', fontSize: '18px', color: '#ff7a7a' }).setOrigin(0.5); });
    this.load.setPath('assets/');
    this.load.spritesheet('hero', 'characters/hero-sheet.png', { frameWidth: P.frameW, frameHeight: P.frameH });
    this.load.spritesheet('crawler', 'enemies/crawler.png', { frameWidth: 66, frameHeight: 42 });
    this.load.spritesheet('wisp', 'enemies/wisp.png', { frameWidth: 42, frameHeight: 48 });
    this.load.image('orb', 'enemies/orb.png');
    this.load.image('bg', 'backgrounds/ruins-loop.webp');
    for (const k of ['tile-top', 'tile-fill', 'crystal', 'heart', 'heart-empty', 'bonus', 'spike', 'saw', 'px']) this.load.image(k, `props/${k}.png`);
  }
  create() {
    const a = this.anims;
    a.create({ key: 'hero-idle', frames: a.generateFrameNumbers('hero', { frames: [0, 1] }), frameRate: 3, repeat: -1 });
    a.create({ key: 'hero-walk', frames: a.generateFrameNumbers('hero', { frames: [5, 6, 7, 8, 9] }), frameRate: 10, repeat: -1 });
    a.create({ key: 'hero-run', frames: a.generateFrameNumbers('hero', { frames: [10, 11, 12, 13, 14] }), frameRate: 14, repeat: -1 });
    a.create({ key: 'hero-attack', frames: a.generateFrameNumbers('hero', { frames: [15, 16, 17, 18, 19] }), frameRate: 16, repeat: 0 });
    a.create({ key: 'crawler-walk', frames: a.generateFrameNumbers('crawler', { frames: [0, 1] }), frameRate: 6, repeat: -1 });
    a.create({ key: 'wisp-float', frames: a.generateFrameNumbers('wisp', { frames: [0, 1] }), frameRate: 4, repeat: -1 });
    document.body.classList.add('loaded');
    this.scene.start('MenuScene');
  }
}
