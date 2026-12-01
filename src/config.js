// Single source of truth for tuning. Pure data - safe to import from Node tests too.
export const GAME = Object.freeze({
  width: 1280,
  height: 720,
  gravity: 1500,
  groundY: 560,            // top surface of the default ground
  killY: 860,              // falling below this = pit
  maxHearts: 5,
  invulnMs: 1200,
  player: {
    runSpeed: 360, groundAcceleration: 1800, airAcceleration: 1050, groundDrag: 2200, airDrag: 180,
    jumpVelocity: -690, jumpCutMultiplier: 0.45, coyoteMs: 90, jumpBufferMs: 110,
    frameW: 520, frameH: 224, displayScale: 0.58,
    bodyW: 70, bodyH: 170, bodyOffsetX: 225, bodyOffsetY: 50,   // in source pixels (before scale)
    attackCooldownMs: 420, attackDamage: 1, attackReach: 150, attackHeight: 100,
  },
  // Fairness margins used by the level validator (fraction of the theoretical jump envelope).
  reach: { horizontalSafety: 0.62, verticalSafety: 0.8 },
  score: { perMeter: 1, perCrystal: 25, perKill: 100, perBonus: 250, milestoneEvery: 500, milestoneBonus: 500, pxPerMeter: 10 },
  enemies: {
    crawler: { hp: 2, speed: 70, chaseSpeed: 120, contactDamage: 1, points: 100 },
    wisp: { hp: 1, fireEveryMs: 2300, projectileSpeed: 260, points: 150, range: 560 },
  },
});
