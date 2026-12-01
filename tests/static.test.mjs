import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const srcFiles = walk('src').filter((f) => f.endsWith('.js'));

test('every relative import resolves to a real file', () => {
  for (const f of srcFiles) for (const m of read(f).matchAll(/from\s+'(\.[^']+)'/g)) assert.ok(fs.existsSync(path.join(root, path.dirname(f), m[1])), `${f} imports missing ${m[1]}`);
});
test('index.html references only files that exist (except the user-supplied Phaser build)', () => {
  const html = read('index.html');
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) { if (m[1] === 'vendor/phaser.min.js') continue; assert.ok(fs.existsSync(path.join(root, m[1])), 'missing ' + m[1]); }
});
test('no external network dependency (no CDN / http(s) URLs) in html, css or code', () => {
  for (const f of ['index.html', 'src/styles.css', ...srcFiles]) assert.ok(!/https?:\/\//.test(read(f)), f + ' contains an external URL');
});
test('every asset key loaded by BootScene exists on disk', () => {
  const boot = read('src/scenes/BootScene.js'); const files = [];
  for (const m of boot.matchAll(/load\.(?:spritesheet|image)\('[^']+',\s*'([^']+)'/g)) files.push(m[1]);
  for (const m of boot.matchAll(/\['([^\]]+)'\]\) this\.load\.image\(k,\s*`props\/\$\{k\}\.png`\)/g)) for (const k of m[1].split(/'\s*,\s*'/)) files.push(`props/${k}.png`);
  assert.ok(files.length >= 14, 'found ' + files.length + ' assets');
  for (const f of files) assert.ok(fs.existsSync(path.join(root, 'assets', f)), 'missing asset ' + f);
});
test('every texture key used in scenes/entities is loaded', () => {
  const loaded = new Set(['hero', 'crawler', 'wisp', 'orb', 'bg', 'tile-top', 'tile-fill', 'crystal', 'heart', 'heart-empty', 'bonus', 'spike', 'saw', 'px']);
  const used = new Set();
  for (const f of srcFiles.filter((x) => /scenes|entities/.test(x))) for (const m of read(f).matchAll(/(?:\.create|\.image|\.sprite|\.tileSprite|setTexture|physics\.add\.sprite)\([^'`]*?'([a-z-]+)'/g)) used.add(m[1]);
  for (const u of used) if (u !== 'type' && !/^(hero|crawler|wisp)-/.test(u)) assert.ok(loaded.has(u), 'unknown texture key: ' + u);
});
test('sprite sheet geometry matches the config (5x4 frames of 520x224)', async () => {
  const { GAME } = await import('../src/config.js'); const P = GAME.player;
  const buf = fs.readFileSync(path.join(root, 'assets/characters/hero-sheet.png'));   // PNG IHDR: width @16, height @20
  assert.equal(buf.readUInt32BE(16), P.frameW * 5); assert.equal(buf.readUInt32BE(20), P.frameH * 4);
});
