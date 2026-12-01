// Usage: node tools/build.mjs [--allow-missing-phaser]
// Packs index.html, src/, assets/, vendor/phaser.min.js into one dist/worker.js
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const allowMissing = process.argv.includes('--allow-missing-phaser')
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2',
}
const files = {}
function add(rel) {
  const ext = path.extname(rel).toLowerCase()
  if (!TYPES[ext]) throw new Error('Unknown file type: ' + rel)
  files['/' + rel.split(path.sep).join('/')] = [TYPES[ext], fs.readFileSync(path.join(root, rel)).toString('base64')]
}
function walk(dir) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name)
    if (e.isDirectory()) walk(rel)
    else add(rel)
  }
}
add('index.html')
walk('src'); walk('assets')
const phaser = path.join(root, 'vendor', 'phaser.min.js')
if (fs.existsSync(phaser)) add('vendor/phaser.min.js')
else if (!allowMissing) { console.error('vendor/phaser.min.js is missing (use --allow-missing-phaser only for tests)'); process.exit(1) }
else console.warn('WARNING: building WITHOUT Phaser (test only)')

const tpl = fs.readFileSync(path.join(root, 'worker', 'worker.template.js'), 'utf8')
const secret = process.env.LOSTSIGNAL_SECRET || crypto.randomBytes(24).toString('hex')
const out = tpl.replace('/*__FILES__*/ {}', JSON.stringify(files)).replace("/*__SECRET__*/ 'dev-secret-change-me'", JSON.stringify(secret))
if (out.includes('dev-secret-change-me')) throw new Error('secret injection failed')
fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
fs.writeFileSync(path.join(root, 'dist', 'worker.js'), out)
console.log('files:', Object.keys(files).length, '| worker.js:', (Buffer.byteLength(out) / 1048576).toFixed(2), 'MB')
