# Approved architecture

- Engine: Phaser 3.90.0 (pin version; do not silently migrate to Phaser 4)
- Physics: Arcade Physics for platformer movement and simple hitboxes
- Camera: follow player with a forward-looking offset and dead zone
- World: hand-authored, validated chunks generated procedurally; never unrestricted random gaps
- Gameplay runs client-side; Edge is for static delivery and later score/session APIs
- No database until a public leaderboard is implemented
- Landscape-first responsive viewport; keyboard + touch controls

## Planned modules

- `scenes/`: boot, menu, gameplay, HUD, game-over
- `entities/`: player, enemy, trap, collectible
- `systems/`: world generator, combat, health, score, difficulty
- `services/`: optional Edge API client (later phase)

## World-generation invariants

1. Every chunk declares an entry surface and exit surface.
2. A chunk declares its minimum required jump distance and maximum vertical delta.
3. The generator selects only chunks compatible with the previous exit.
4. A safe recovery platform is inserted after a high-risk sequence.
5. The random seed is retained per run so a run can be reproduced for debugging.
