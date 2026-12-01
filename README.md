# THE LOST SIGNAL — build & deploy on ArvanCloud Edge

## 1. Put Phaser in the project (required, not included)
Copy `phaser.min.js` (Phaser 3.90.0) to `vendor/phaser.min.js`. The game never loads anything from a CDN.

## 2. Run locally
    python3 -m http.server 8080      # then open http://localhost:8080  (add ?debug=1 for physics boxes)
(The score API is only available on the Edge Worker; locally the game shows "Offline" on Game Over — that is expected.)

## 3. Build the Edge Worker (needs Node 18+)
    node tools/build.mjs             # writes dist/worker.js  (index.html + src + assets + Phaser + score API in ONE file)
    node --test tests/               # optional: logic, edge-API and packaging tests

## 4. Publish
Panel: Edge Computing -> your project -> upload `dist/worker.js` ("بارگذاری فایل"),
or CLI: `arvan ec deploy -f dist/worker.js lostsignal-edge`  (run `arvan ec list` first to see existing projects).
Always test the final link on a phone WITHOUT a VPN. Watch errors with `arvan ec log -f`.
