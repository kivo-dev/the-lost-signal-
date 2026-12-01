import { GAME } from '../config.js';
import { sfx } from '../systems/sfx.js';
const P = GAME.player;
const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));

export class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.sprite = scene.physics.add.sprite(x, y, 'hero', 0).setScale(P.displayScale).setDepth(10);
    this.sprite.setCollideWorldBounds(false);
    this.sprite.body.setSize(P.bodyW, P.bodyH).setOffset(P.bodyOffsetX, P.bodyOffsetY);
    this.sprite.setMaxVelocity(P.runSpeed, 1100);
    this.hearts = GAME.maxHearts; this.facing = 1; this.dead = false;
    this.lastGroundTime = -1e9; this.jumpBufferUntil = 0; this.jumpCut = false;
    this.invulnUntil = 0; this.stunUntil = 0; this.attackUntil = 0; this.nextAttackAt = 0; this.hitSet = new Set(); this.attacking = false;
    this.sprite.on('animationcomplete-hero-attack', () => { this.attacking = false; });
    this.sprite.play('hero-idle');
  }
  get onGround() { const b = this.sprite.body; return b.blocked.down || b.touching.down; }
  // distance from the sprite centre down to the bottom of the physics body (world px) - used to stand exactly on a platform top
  get footOffset() { return (P.bodyOffsetY + P.bodyH - P.frameH / 2) * P.displayScale; }
  // Safe teleport: places the feet on `top`, clears every transient state so nothing from before the fall leaks through.
  respawnAt(x, top, gt) {
    const s = this.sprite, y = top - this.footOffset - 1;
    s.setPosition(x, y); s.body.reset(x, y); s.body.setAcceleration(0, 0); s.body.setVelocity(0, 0);
    s.setAngle(0).setAlpha(1).clearTint(); s.anims.stop();
    this.attacking = false; this.attackUntil = 0; this.nextAttackAt = 0; this.hitSet.clear();
    this.jumpBufferUntil = 0; this.jumpCut = false; this.stunUntil = 0; this.lastGroundTime = gt;
    this.invulnUntil = gt + 1600;
    s.play('hero-idle', true);
  }
  get invulnerable() { return this.scene.gt < this.invulnUntil; }

  update(gt, delta, input) {
    if (this.dead) return;
    const s = this.sprite, b = s.body, dt = Math.min(delta, 34) / 1000;
    const ground = this.onGround;
    if (this.attacking && gt > this.attackStart + 400) this.attacking = false;   // safety net if 'animationcomplete' never arrives
    if (ground) { this.lastGroundTime = gt; this.jumpCut = false; }
    const stunned = gt < this.stunUntil;
    const dir = stunned ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);

    if (stunned) { b.setAccelerationX(0); }
    else if (dir !== 0) { this.facing = dir; s.setFlipX(dir < 0); b.setAccelerationX(dir * (ground ? P.groundAcceleration : P.airAcceleration)); }
    else { b.setAccelerationX(0); b.setVelocityX(approach(b.velocity.x, 0, (ground ? P.groundDrag : P.airDrag) * dt)); }

    if (input.jumpPressed) this.jumpBufferUntil = gt + P.jumpBufferMs;
    if (!stunned && this.jumpBufferUntil > gt && gt - this.lastGroundTime <= P.coyoteMs) {
      s.setVelocityY(P.jumpVelocity); this.jumpBufferUntil = 0; this.lastGroundTime = -1e9; this.jumpCut = false; sfx.play('jump');
    }
    if (!input.jumpHeld && b.velocity.y < -180 && !this.jumpCut) { s.setVelocityY(b.velocity.y * P.jumpCutMultiplier); this.jumpCut = true; }

    if (!stunned && input.attackPressed && gt >= this.nextAttackAt) this.startAttack(gt);

    // animation
    if (!this.attacking) {
      if (!ground) { s.anims.stop(); s.setFrame(b.velocity.y < 0 ? 11 : 13); }
      else if (Math.abs(b.velocity.x) > 230) s.play('hero-run', true);
      else if (Math.abs(b.velocity.x) > 30) s.play('hero-walk', true);
      else s.play('hero-idle', true);
    }
    // invulnerability blink
    s.setAlpha(this.invulnerable ? (Math.floor(gt / 90) % 2 ? 0.35 : 0.9) : 1);
  }
  startAttack(gt) {
    this.attacking = true; this.attackStart = gt; this.attackUntil = gt + 250; this.nextAttackAt = gt + P.attackCooldownMs; this.hitSet.clear();
    this.sprite.play('hero-attack', true); sfx.play('attack');
  }
  // Active window of the swing: frames 16-18 of the sheet (~60-250 ms after the start).
  get attackRect() {
    if (!this.attacking || this.scene.gt < this.attackStart + 60 || this.scene.gt > this.attackUntil) return null;
    const s = this.sprite, w = P.attackReach, h = P.attackHeight;
    return { x: this.facing > 0 ? s.x + 6 : s.x - 6 - w, y: s.y - 56, width: w, height: h };
  }
  hurt(dmg, fromX) {
    const gt = this.scene.gt;
    if (this.dead || gt < this.invulnUntil) return false;
    this.hearts = Math.max(0, this.hearts - dmg); this.invulnUntil = gt + GAME.invulnMs; this.stunUntil = gt + 260; this.lastHurt = gt;
    const dirAway = this.sprite.x >= fromX ? 1 : -1;
    this.sprite.setVelocity(dirAway * 280, -340); this.attacking = false; this.attackUntil = 0; this.hitSet.clear();
    sfx.play('hurt'); this.scene.cameras.main.shake(140, 0.006); this.scene.flashRed();
    if (this.hearts <= 0) this.die();
    return true;
  }
  heal(n) { if (this.hearts >= GAME.maxHearts) return false; this.hearts = Math.min(GAME.maxHearts, this.hearts + n); return true; }
  die() {
    this.dead = true; this.sprite.setAlpha(1).setTint(0x6a5a9a); this.sprite.anims.stop(); this.sprite.setFrame(13);
    this.sprite.body.setAccelerationX(0).setVelocity(0, -260);
    this.scene.tweens.add({ targets: this.sprite, angle: this.facing * 80, alpha: 0.5, duration: 600 });
  }
}
