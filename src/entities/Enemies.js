import { GAME } from '../config.js';
import { sfx } from '../systems/sfx.js';
import { enemySpeedMul, fireIntervalMul } from '../systems/difficulty.js';
const E = GAME.enemies;

class EnemyBase {
  constructor(scene, sprite, hp) { this.scene = scene; this.sprite = sprite; this.hp = hp; this.dead = false; sprite.owner = this; }
  takeDamage(n, fromX) {
    if (this.dead) return false;
    this.hp -= n; this.sprite.setTintFill(0xffffff); this.scene.time.delayedCall(70, () => { if (this.sprite.active) this.sprite.clearTint(); });
    this.scene.burst(this.sprite.x, this.sprite.y, 0x8fe3ff, 10); sfx.play('hit');
    const dir = this.sprite.x >= fromX ? 1 : -1; if (this.sprite.body) this.sprite.body.setVelocityX(dir * 220);
    if (this.hp <= 0) { this.kill(); return true; }
    return false;
  }
  kill() { this.dead = true; this.scene.onEnemyKilled(this); this.scene.burst(this.sprite.x, this.sprite.y, this.deathTint, 22); sfx.play('kill'); this.destroy(); }
  destroy() { this.dead = true; this.scene.enemyList = this.scene.enemyList.filter((e) => e !== this); this.sprite.destroy(); }
}

export class Crawler extends EnemyBase {
  constructor(scene, x, y) {
    const sprite = scene.crawlerGroup.create(x, y - 21, 'crawler', 0).setDepth(8);
    super(scene, sprite, E.crawler.hp);
    sprite.body.setSize(54, 34).setOffset(6, 8); sprite.body.setCollideWorldBounds(false);
    this.dir = Math.random() < 0.5 ? -1 : 1; this.deathTint = 0xff7a4a; sprite.play('crawler-walk');
  }
  update(gt, player) {
    if (this.dead) return;
    const s = this.sprite, b = s.body; const d = this.scene.difficultyNow;
    const dx = player.sprite.x - s.x, dy = player.sprite.y - s.y;
    const chasing = !player.dead && Math.abs(dx) < 420 && Math.abs(dy) < 130;
    if (chasing) this.dir = dx >= 0 ? 1 : -1;
    const speed = (chasing ? E.crawler.chaseSpeed : E.crawler.speed) * enemySpeedMul(d);
    const grounded = b.blocked.down || b.touching.down;
    const edgeAhead = grounded && !this.scene.hasGroundAt(s.x + this.dir * 40, s.y + 21 + 10);
    if (edgeAhead || b.blocked.left || b.blocked.right) { if (chasing) b.setVelocityX(0); else this.dir *= -1; }
    else if (grounded) b.setVelocityX(this.dir * speed);
    s.setFlipX(this.dir < 0);
    if (s.y > GAME.killY) this.destroy();
  }
  touchPlayer(player) { player.hurt(E.crawler.contactDamage, this.sprite.x); }
}

export class Wisp extends EnemyBase {
  constructor(scene, x, y) {
    const sprite = scene.wispGroup.create(x, y, 'wisp', 0).setDepth(8);
    super(scene, sprite, E.wisp.hp);
    sprite.body.setAllowGravity(false).setSize(30, 36).setOffset(6, 6);
    this.baseX = x; this.baseY = y; this.phase = Math.random() * 6; this.nextFire = scene.gt + 1200 + Math.random() * 800; this.deathTint = 0xd24fe8;
    sprite.play('wisp-float');
  }
  update(gt, player) {
    if (this.dead) return;
    const s = this.sprite;
    s.x = this.baseX + Math.sin(gt / 900 + this.phase) * 40; s.y = this.baseY + Math.sin(gt / 520 + this.phase) * 16;
    s.setFlipX(player.sprite.x < s.x);
    const cam = this.scene.cameras.main; const inView = s.x > cam.scrollX + 40 && s.x < cam.scrollX + GAME.width - 40;
    const interval = E.wisp.fireEveryMs * fireIntervalMul(this.scene.difficultyNow);
    if (gt > this.nextFire - 280 && gt < this.nextFire) s.setTint(0xffb0ff); else s.clearTint();   // telegraph
    if (gt >= this.nextFire) {
      this.nextFire = gt + interval;
      if (inView && !player.dead && Math.abs(player.sprite.x - s.x) < E.wisp.range) this.shoot(player);
    }
  }
  shoot(player) {
    const s = this.sprite; const orb = this.scene.projectiles.create(s.x, s.y, 'orb').setDepth(9);
    orb.body.setAllowGravity(false).setCircle(6, 1, 1);
    const a = Math.atan2(player.sprite.y - 10 - s.y, player.sprite.x - s.x);
    orb.setVelocity(Math.cos(a) * E.wisp.projectileSpeed, Math.sin(a) * E.wisp.projectileSpeed);
    orb.bornAt = this.scene.gt; sfx.play('shoot');
  }
  touchPlayer(player) { player.hurt(1, this.sprite.x); }
}
