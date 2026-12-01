// Local smoke test of dist/worker.js without Arvan: fakes addEventListener
import fs from 'node:fs'; import vm from 'node:vm'
let handler
const ctx = { addEventListener: (_, h) => { handler = h }, Response, URL, atob, Uint8Array, Object, JSON, Date }
vm.runInNewContext(fs.readFileSync(new URL('../dist/worker.js', import.meta.url), 'utf8'), ctx)
const call = async (m, p) => { let r; await handler({ request: new Request('http://x' + p, { method: m }), respondWith: (x) => { r = x } }); return r }
let fail = 0
const check = async (m, p, status, type) => {
  const r = await call(m, p); const ok = r.status === status && (!type || (r.headers.get('content-type') || '').startsWith(type))
  if (!ok) fail++
  console.log(ok ? 'PASS' : 'FAIL', m, p, r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength + 'B')
}
await check('GET', '/', 200, 'text/html')
await check('GET', '/src/main.js', 200, 'text/javascript')
await check('GET', '/src/scenes/GameScene.js', 200, 'text/javascript')
await check('GET', '/assets/characters/hero-sheet.png', 200, 'image/png')
await check('GET', '/assets/backgrounds/ruins-loop.webp', 200, 'image/webp')
await check('GET', '/health', 200, 'application/json')
await check('OPTIONS', '/api/x', 204)
await check('GET', '/nope', 404, 'application/json')
await check('GET', '/vendor/phaser.min.js', Object.keys(JSON.parse('{}')).length ? 200 : (fs.existsSync(new URL('../vendor/phaser.min.js', import.meta.url)) ? 200 : 404))
process.exit(fail ? 1 : 0)
