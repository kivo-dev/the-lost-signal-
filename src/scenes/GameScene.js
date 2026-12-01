import { GAME } from '../config.js';
import { Player } from '../entities/Player.js';
import { Crawler, Wisp } from '../entities/Enemies.js';
import { WorldGenerator } from '../systems/worldgen.js';
import { difficulty } from '../systems/difficulty.js';
import { computeScore } from '../systems/score.js';
import { sfx } from '../systems/sfx.js';
import { store } from '../services/storage.js';
import { touch, setInGame } from '../services/touch.js';
import { startSession, submitScore } from '../services/edge-api.js';
import { makeButton } from './MenuScene.js';

const aabb = (r, b) => r.x < b.x + b.width && r.x + r.width > b.x && r.y < b.y + b.height && r.y + r.height > b.y;
const FONT = 'monospace';

export class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    setInGame(true);
    // Scene objects are REUSED by scene.restart(): every field that survives a death must be reset here,
    // otherwise a stale deadFor (> 750) makes the next death jump straight to Game Over with no death animation.
    this.state = 'playing'; this.gt = 0; this.difficultyNow = 0;
    this.deadFor = 0; this.overAt = 0; this.exiting = false; this.overlay = null; this.score = 0;
    this.seed = (Math.random() * 4294967296) >>> 0;
    this.gen = new WorldGenerator(this.seed);
    this.stats = { distance: 0, crystals: 0, kills: 0, bonusItems: 0 };
    this.best = store.get('best', 0);
    this.chunks = []; this.solidRects = []; this.hazardRects = []; this.enemyList = []; this.moverList = []; this.ridden = null;
    this.prevJump = false; this.prevAttack = false; this.lastSafe = null; this.lastSafeAt = 0; touch.left = touch.right = touch.jump = touch.attack = false;

    this.bg = this.add.tileSprite(0, 0, GAME.width, GAME.height, 'bg').setOrigin(0).setScrollFactor(0).setDepth(-20);
    this.add.rectangle(GAME.width / 2, GAME.height / 2, GAME.width, GAME.height, 0x120826, 0.18).setScrollFactor(0).setDepth(-19);

    const phys = this.physics;
    this.platforms = phys.add.staticGroup(); this.hazards = phys.add.staticGroup();
    this.crawlerGroup = phys.add.group(); this.wispGroup = phys.add.group();
    this.projectiles = phys.add.group({ allowGravity: false }); this.sawGroup = phys.add.group({ allowGravity: false, immovable: true });
    this.movers = phys.add.group({ allowGravity: false, immovable: true }); this.pickups = phys.add.group({ allowGravity: false, immovable: true });

    this.player = new Player(this, 220, GAME.groundY - 120);
    const ps = this.player.sprite;
    phys.add.collider(ps, this.platforms);
    phys.add.collider(this.crawlerGroup, this.platforms);
    phys.add.collider(ps, this.movers, (p, m) => { if (p.body.touching.down) this.ridden = m; });
    phys.add.collider(this.projectiles, this.platforms, (o) => o.destroy());
    phys.add.overlap(ps, this.crawlerGroup, (p, e) => e.owner && e.owner.touchPlayer(this.player));
    phys.add.overlap(ps, this.wispGroup, (p, e) => e.owner && e.owner.touchPlayer(this.player));
    phys.add.overlap(ps, this.projectiles, (p, o) => { this.player.hurt(1, o.x); this.burst(o.x, o.y, 0xff9cff, 8); o.destroy(); });
    phys.add.overlap(ps, this.hazards, (p, hz) => { if (this.player.hurt(1, hz.x)) ps.setVelocityY(-470); });
    phys.add.overlap(ps, this.sawGroup, (p, sw) => { this.player.hurt(1, sw.x); });
    phys.add.overlap(ps, this.pickups, (p, it) => this.collect(it));

    const cam = this.cameras.main; cam.setBounds(0, 0, 1e9, GAME.height); cam.scrollX = 0; cam.scrollY = 0;
    this.startX = ps.x;
    this.ensureWorld();

    const k = this.input.keyboard;
    this.keys = k.addKeys({ left: 'A', right: 'D', left2: 'LEFT', right2: 'RIGHT', jump: 'SPACE', jump2: 'W', jump3: 'UP', atk: 'J', atk2: 'X', esc: 'ESC', enter: 'ENTER', mute: 'M' });
    k.on('keydown', () => sfx.unlock()); this.input.on('pointerdown', () => sfx.unlock());
    this.buildHud();
    startSession();
    this.events.once('shutdown', () => { setInGame(false); this.overlay = null; this.input.keyboard.removeAllListeners(); this.tweens.killAll(); });
    window.__lostSignal = { scene: this, game: this.game };
  }

  // ---------------- world streaming ----------------
  ensureWorld() {
    const cam = this.cameras.main;
    while (this.gen.cursor < cam.scrollX + GAME.width + 1600) this.spawnChunk(this.gen.next(this.stats.distance));
    for (const inst of this.chunks) {
      if (inst.x1 < cam.scrollX - 700 && !inst.gone) {
        inst.gone = true;
        for (const o of inst.objs) if (o && o.destroy) o.destroy();
        this.solidRects = this.solidRects.filter((r) => !inst.rects.includes(r));
        this.hazardRects = this.hazardRects.filter((r) => !inst.rects.includes(r));
        this.moverList = this.moverList.filter((m) => !inst.movers.includes(m));
      }
    }
    this.chunks = this.chunks.filter((c) => !c.gone);
    for (const e of [...this.enemyList]) if (e.sprite.x < cam.scrollX - 700) e.destroy();
  }
  spawnChunk(c) {
    const inst = { c, x1: c.x1, objs: [], rects: [], movers: [], gone: false };
    for (const p of c.platforms) this.addPlatform(p, inst);
    for (const s of c.spikes) this.addSpikes(s, inst);
    for (const s of c.saws) this.addSaw(s, inst);
    for (const m of c.movers) this.addMover(m, inst);
    for (const e of c.enemies) { const en = e.type === 'wisp' ? new Wisp(this, e.x, e.y) : new Crawler(this, e.x, e.y); this.enemyList.push(en); }
    for (const p of c.crystals) this.addPickup(p, 'crystal', inst);
    for (const p of c.hearts) this.addPickup(p, 'heart', inst);
    for (const p of c.bonuses) this.addPickup(p, 'bonus', inst);
    this.chunks.push(inst);
  }
  addPlatform(p, inst) {
    const h = p.kind === 'ground' ? 240 : 48, cx = p.x + p.w / 2;
    inst.objs.push(this.add.tileSprite(cx, p.y + 16, p.w, 32, 'tile-top').setDepth(5));
    inst.objs.push(this.add.tileSprite(cx, p.y + 32 + (h - 32) / 2, p.w, h - 32, 'tile-fill').setDepth(4).setTint(0xcfc6ee));
    inst.objs.push(this.platforms.create(cx, p.y + h / 2, 'px').setDisplaySize(p.w, h).setVisible(false).refreshBody());
    const r = { x0: p.x, x1: p.x + p.w, y0: p.y, y1: p.y + h }; this.solidRects.push(r); inst.rects.push(r);
  }
  addSpikes(s, inst) {
    inst.objs.push(this.add.tileSprite(s.x + s.w / 2, s.y - 10, s.w, 20, 'spike').setDepth(6));
    inst.objs.push(this.hazards.create(s.x + s.w / 2, s.y - 8, 'px').setDisplaySize(Math.max(8, s.w - 8), 14).setVisible(false).refreshBody());
    const r = { x0: s.x, x1: s.x + s.w }; this.hazardRects.push(r); inst.rects.push(r);
  }
  addSaw(s, inst) {
    const saw = this.sawGroup.create(s.x, s.y, 'saw').setDepth(7); saw.body.setCircle(16, 4, 4); inst.objs.push(saw);
    const r = { x0: s.x - 20, x1: s.x + 20 }; this.hazardRects.push(r); inst.rects.push(r);
  }
  addMover(m, inst) {
    const ts = this.add.tileSprite(m.x + m.w / 2, m.y + 16, m.w, 32, 'tile-top').setDepth(5);
    this.physics.add.existing(ts); this.movers.add(ts);
    ts.body.setAllowGravity(false).setImmovable(true).setVelocityX(m.speed);
    const rec = { obj: ts, left: m.x + m.w / 2, right: m.x + m.w / 2 + m.range, speed: m.speed };
    this.moverList.push(rec); inst.movers.push(rec); inst.objs.push(ts);
  }
  addPickup(p, type, inst) {
    const it = this.pickups.create(p.x, p.y, type).setDepth(7); it.setData('type', type); it.baseY = p.y; it.phase = p.x * 0.01;
    if (type === 'crystal') it.body.setSize(18, 24); inst.objs.push(it);
  }
  hasGroundAt(x, y) { return this.solidRects.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 - 4 && y <= r.y1); }
  isSafeSpot(x) { return !this.hazardRects.some((h) => x > h.x0 - 120 && x < h.x1 + 120); }

  // ---------------- gameplay events ----------------
  collect(it) {
    if (!it.active || this.player.dead || this.state !== 'playing') return;   // collect once, never while dead/paused
    const type = it.getData('type'); const x = it.x, y = it.y; it.destroy();
    if (type === 'crystal') { this.stats.crystals++; sfx.play('crystal'); this.burst(x, y, 0x8fe3ff, 6); }
    else if (type === 'heart') {
      if (this.player.heal(1)) { sfx.play('heart'); this.burst(x, y, 0xff6a96, 10); this.popup(x, y - 20, '+1 HEART', '#ff9cb8'); }
      else { this.stats.bonusItems++; sfx.play('bonus'); this.popup(x, y - 20, '+' + GAME.score.perBonus, '#ffd76a'); }
    } else { this.stats.bonusItems++; sfx.play('bonus'); this.burst(x, y, 0xe27cff, 14); this.popup(x, y - 20, '+' + GAME.score.perBonus, '#ffd76a'); }
  }
  onEnemyKilled(e) { this.stats.kills++; this.popup(e.sprite.x, e.sprite.y - 30, '+' + GAME.score.perKill, '#ffd76a'); }
  burst(x, y, tint, n) {
    const em = this.add.particles(x, y, 'px', { speed: { min: 60, max: 230 }, lifespan: 380, scale: { start: 1.8, end: 0 }, tint, emitting: false }).setDepth(30);
    em.explode(n); this.time.delayedCall(600, () => em.destroy());
  }
  popup(x, y, str, color) {
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: '22px', color, stroke: '#1a0b3a', strokeThickness: 4 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }
  flashRed() { this.cameras.main.flash(120, 255, 60, 80, false); }
  // Picks a guaranteed-valid recovery spot: a real platform top inside the visible area, away from hazards and enemies.
  findRespawn() {
    const cam = this.cameras.main, ref = this.lastSafe || { x: cam.scrollX + 300, top: GAME.groundY };
    const tryWindow = (minX, maxX, strict) => {
      let best = null, bestCost = Infinity;
      for (const r of this.solidRects) {
        const lo = Math.max(r.x0 + 40, minX), hi = Math.min(r.x1 - 40, maxX);
        if (lo > hi) continue;
        for (let x = lo; x <= hi; x += 20) {
          if (strict && (!this.isSafeSpot(x) || this.enemyList.some((e) => Math.abs(e.sprite.x - x) < 140 && Math.abs(e.sprite.y - (r.y0 - 30)) < 160))) continue;
          const cost = Math.abs(x - ref.x) + 0.5 * Math.abs(r.y0 - ref.top);
          if (cost < bestCost) { bestCost = cost; best = { x, top: r.y0 }; }
        }
      }
      return best;
    };
    const L = cam.scrollX + 120, R = cam.scrollX + GAME.width - 200;
    return tryWindow(L, R, true) || tryWindow(L, R, false) || tryWindow(cam.scrollX + 100, cam.scrollX + GAME.width + 1200, false) || { x: cam.scrollX + 300, top: GAME.groundY };
  }
  fall() {
    const p = this.player;
    if (this.state !== 'playing' || p.dead) return;
    p.hurt(1, p.sprite.x);                       // invulnerable -> no damage, but we still recover below
    if (p.dead) return;                          // last heart lost: Game Over path
    const r = this.findRespawn();
    p.respawnAt(r.x, r.top, this.gt);
    this.lastSafe = { x: r.x, top: r.top }; this.lastSafeAt = this.gt; this.ridden = null;
    this.cameras.main.scrollY = 0;
  }

  // ---------------- main loop ----------------
  readInput() {
    const k = this.keys, JD = Phaser.Input.Keyboard.JustDown;
    const jumpHeld = k.jump.isDown || k.jump2.isDown || k.jump3.isDown || touch.jump;
    const atkHeld = k.atk.isDown || k.atk2.isDown || touch.attack;
    const input = {
      left: k.left.isDown || k.left2.isDown || touch.left, right: k.right.isDown || k.right2.isDown || touch.right,
      jumpHeld, jumpPressed: jumpHeld && !this.prevJump, attackPressed: (JD(k.atk) || JD(k.atk2) || (touch.attack && !this.prevAttack)),
    };
    this.prevJump = jumpHeld; this.prevAttack = atkHeld; return input;
  }
  update(time, delta) {
    const JD = Phaser.Input.Keyboard.JustDown;
    if (JD(this.keys.mute)) sfx.toggle();
    if (this.state === 'over') { if ((JD(this.keys.enter) || JD(this.keys.jump)) && this.time.now - this.overAt > 700) this.restartGame(); return; }
    if (JD(this.keys.esc)) { this.togglePause(); return; }
    if (this.state !== 'playing') { if (JD(this.keys.enter)) this.togglePause(); return; }

    delta = Math.min(delta, 50); this.gt += delta;
    if (this.player.dead) {            // let the death animation play, then show Game Over
      this.deadFor = (this.deadFor || 0) + delta;
      this.updateHud();
      if (this.deadFor > 750) this.showGameOver();
      return;
    }
    const cam = this.cameras.main, p = this.player, s = p.sprite;
    this.difficultyNow = difficulty(this.stats.distance);
    p.update(this.gt, delta, this.readInput());

    if (this.ridden) { if (p.onGround) s.x += this.ridden.body.deltaX(); this.ridden = null; }
    for (const m of this.moverList) { const o = m.obj; if (!o.active) continue; if (o.x >= m.right) o.body.setVelocityX(-m.speed); else if (o.x <= m.left) o.body.setVelocityX(m.speed); }
    // left wall = camera edge (the world behind is recycled)
    if (s.x < cam.scrollX + 60) { s.x = cam.scrollX + 60; if (s.body.velocity.x < 0) s.setVelocityX(0); }

    // sword hits
    const rect = p.attackRect;
    if (rect) {
      for (const e of [...this.enemyList]) { if (p.hitSet.has(e) || e.dead) continue; const b = e.sprite.body; if (aabb(rect, { x: b.x, y: b.y, width: b.width, height: b.height })) { p.hitSet.add(e); e.takeDamage(GAME.player.attackDamage, s.x); } }
      for (const o of this.projectiles.getChildren()) { const b = o.body; if (b && aabb(rect, { x: b.x, y: b.y, width: b.width, height: b.height })) { this.burst(o.x, o.y, 0x8fe3ff, 6); sfx.play('hit'); o.destroy(); } }
    }
    for (const e of this.enemyList) e.update(this.gt, p);
    for (const o of this.projectiles.getChildren()) if (this.gt - o.bornAt > 3400 || o.x < cam.scrollX - 100 || o.x > cam.scrollX + GAME.width + 200) o.destroy();
    for (const sw of this.sawGroup.getChildren()) sw.angle += 9;
    for (const it of this.pickups.getChildren()) it.y = it.baseY + Math.sin(this.gt / 300 + it.phase) * 4;

    // remember a safe respawn point
    if (p.onGround && !this.ridden && this.gt - (p.lastHurt || -1e9) > 700 && this.gt - this.lastSafeAt > 150 && this.isSafeSpot(s.x) && s.x > cam.scrollX + 120 && this.hasGroundAt(s.x, s.y + 70)) { this.lastSafe = { x: s.x, top: s.y + p.footOffset }; this.lastSafeAt = this.gt; }
    if (s.y > GAME.killY) this.fall();

    // distance + camera
    const metres = Math.max(this.stats.distance, Math.floor((s.x - this.startX) / GAME.score.pxPerMeter));
    this.stats.distance = Math.max(0, metres);
    const target = Math.max(cam.scrollX, s.x - 470); cam.scrollX = Math.round(cam.scrollX + (target - cam.scrollX) * 0.12); cam.scrollY = 0;
    this.bg.tilePositionX = cam.scrollX * 0.12;
    this.ensureWorld();
    this.updateHud();
  }

  // ---------------- HUD & overlays ----------------
  buildHud() {
    this.heartImgs = []; for (let i = 0; i < GAME.maxHearts; i++) this.heartImgs.push(this.add.image(40 + i * 38, 40, 'heart').setScrollFactor(0).setDepth(100));
    const t = (x, y, size, color, origin = [0, 0]) => this.add.text(x, y, '', { fontFamily: FONT, fontSize: size + 'px', color, stroke: '#140a2e', strokeThickness: 5 }).setScrollFactor(0).setDepth(100).setOrigin(origin[0], origin[1]);
    this.scoreText = t(GAME.width / 2, 22, 40, '#ffffff', [0.5, 0]);
    this.distText = t(GAME.width / 2, 68, 20, '#cfd6f5', [0.5, 0]);
    this.add.image(30, 84, 'crystal').setScrollFactor(0).setDepth(100).setScale(0.9);
    this.crystalText = t(50, 72, 24, '#8fe3ff');
    this.bestText = t(GAME.width - 100, 70, 18, '#ffd76a', [1, 0]);
    this.pauseBtn = this.add.text(GAME.width - 28, 28, 'II', { fontFamily: FONT, fontSize: '30px', color: '#e8fbff', backgroundColor: '#1d1146', padding: { x: 14, y: 6 } }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerdown', () => { sfx.unlock(); this.togglePause(); });
    this.muteBtn = this.add.text(GAME.width - 82, 28, sfx.muted ? '♪×' : '♪', { fontFamily: FONT, fontSize: '28px', color: '#e8fbff', backgroundColor: '#1d1146', padding: { x: 12, y: 6 } }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', () => { sfx.unlock(); sfx.toggle(); this.muteBtn.setText(sfx.muted ? '♪×' : '♪'); });
    this.hudCache = {};
  }
  updateHud() {
    const c = this.hudCache, score = computeScore(this.stats);
    this.score = score;
    for (let i = 0; i < this.heartImgs.length; i++) { const full = i < this.player.hearts; if (c['h' + i] !== full) { c['h' + i] = full; this.heartImgs[i].setTexture(full ? 'heart' : 'heart-empty'); } }
    if (c.score !== score) { c.score = score; this.scoreText.setText(String(score)); }
    if (c.dist !== this.stats.distance) { c.dist = this.stats.distance; this.distText.setText(this.stats.distance + ' m'); }
    if (c.cr !== this.stats.crystals) { c.cr = this.stats.crystals; this.crystalText.setText('x ' + this.stats.crystals); }
    if (c.best !== this.best) { c.best = this.best; this.bestText.setText('BEST ' + this.best); }
  }
  restartGame() { if (this.exiting) return; this.exiting = true; this.scene.restart(); }
  toMenu() { if (this.exiting) return; this.exiting = true; this.scene.start('MenuScene'); }
  togglePause() {
    if (this.exiting) return;
    if (this.state === 'playing') {
      this.state = 'paused'; this.physics.pause(); this.player.sprite.anims.pause(); this.input.keyboard.resetKeys();
      const w = GAME.width, h = GAME.height; const objs = [this.add.rectangle(w / 2, h / 2, w, h, 0x0a0420, 0.72)];
      objs.push(this.add.text(w / 2, 190, 'PAUSED', { fontFamily: FONT, fontSize: '72px', color: '#bff0ff' }).setOrigin(0.5));
      objs.push(makeButton(this, w / 2, 320, 320, 64, 'RESUME', () => this.togglePause()));
      objs.push(makeButton(this, w / 2, 400, 320, 64, 'RESTART', () => this.restartGame()));
      objs.push(makeButton(this, w / 2, 480, 320, 64, 'MAIN MENU', () => this.toMenu()));
      objs.forEach((o) => o.setScrollFactor(0).setDepth(200)); this.overlay = objs;
    } else if (this.state === 'paused') {
      this.state = 'playing'; this.physics.resume(); this.player.sprite.anims.resume(); this.input.keyboard.resetKeys(); this.prevJump = this.prevAttack = true;
      this.overlay.forEach((o) => o.destroy()); this.overlay = null;
    }
  }
}

GameScene.prototype.showGameOver = function () {
  this.state = 'over'; this.overAt = this.time.now; this.physics.pause(); sfx.play('gameover');
  const stats = { ...this.stats }, score = computeScore(stats), w = GAME.width, h = GAME.height;
  const newBest = score > this.best; if (newBest) { this.best = score; store.set('best', score); }
  const objs = [this.add.rectangle(w / 2, h / 2, w, h, 0x0a0420, 0.8)];
  objs.push(this.add.text(w / 2, 120, 'SIGNAL LOST', { fontFamily: FONT, fontSize: '76px', color: '#ff8aa8', stroke: '#3a0a22', strokeThickness: 8 }).setOrigin(0.5));
  objs.push(this.add.text(w / 2, 215, 'SCORE ' + score, { fontFamily: FONT, fontSize: '56px', color: '#ffffff' }).setOrigin(0.5));
  objs.push(this.add.text(w / 2, 272, newBest ? 'NEW RECORD!' : 'BEST ' + this.best, { fontFamily: FONT, fontSize: '28px', color: '#ffd76a' }).setOrigin(0.5));
  objs.push(this.add.text(w / 2, 335, `Distance ${stats.distance} m     Crystals ${stats.crystals}     Enemies ${stats.kills}`, { fontFamily: FONT, fontSize: '26px', color: '#cfe9ff' }).setOrigin(0.5));
  const status = this.add.text(w / 2, 385, 'Verifying score on the Edge...', { fontFamily: FONT, fontSize: '20px', color: '#9aa3c8' }).setOrigin(0.5); objs.push(status);
  objs.push(makeButton(this, w / 2 - 190, 480, 330, 70, 'RESTART', () => this.restartGame(), 32));
  objs.push(makeButton(this, w / 2 + 190, 480, 330, 70, 'MAIN MENU', () => this.toMenu(), 28));
  objs.push(this.add.text(w / 2, 560, 'Press Enter or Space to restart', { fontFamily: FONT, fontSize: '18px', color: '#8a86b0' }).setOrigin(0.5));
  objs.forEach((o) => o.setScrollFactor(0).setDepth(200)); this.overlay = objs;
  submitScore(stats, score).then((r) => {
    if (!status.active) return;
    if (r.status === 'verified') status.setText('Score verified by ArvanCloud Edge').setColor('#7dffb0');
    else if (r.status === 'rejected') status.setText('Score could not be verified (' + r.error + ')').setColor('#ff9a9a');
    else status.setText('Offline - score saved on this device only').setColor('#9aa3c8');
  });
};
