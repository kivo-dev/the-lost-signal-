# Generates the original pixel-art props (tiles, pickups, traps, enemies) and the seamless parallax backdrop.
from PIL import Image, ImageDraw
import random, os
A = 'assets'; os.makedirs(A + '/props', exist_ok=True); os.makedirs(A + '/enemies', exist_ok=True); os.makedirs(A + '/backgrounds', exist_ok=True)
def up(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def C(h, a=255): h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
random.seed(7)

# --- ground tiles (16x16 art -> 32x32) ---
def tile(top):
    im = Image.new('RGBA', (16, 16), C('#3a3552')); d = ImageDraw.Draw(im)
    for y in (0, 5, 10): d.line([(0, y), (15, y)], fill=C('#2a2540'))
    for y, off in ((0, 0), (5, 8), (10, 3)):
        for x in range(off, 16, 8): d.line([(x, y), (x, y + 4)], fill=C('#2a2540'))
    for _ in range(14): im.putpixel((random.randrange(16), random.randrange(16)), C('#4b4668'))
    for _ in range(8): im.putpixel((random.randrange(16), random.randrange(16)), C('#2f2a48'))
    if top:
        d.rectangle([0, 0, 15, 3], fill=C('#5f9a3f'))
        for x in range(16):
            h = random.choice([3, 4, 5, 5, 6]); d.line([(x, 0), (x, h)], fill=C('#79b84c' if x % 3 else '#5f9a3f'))
        for x in range(0, 16, 4): d.point((x, 7), fill=C('#4a8a38'))
        d.line([(0, 0), (15, 0)], fill=C('#9be06a'))
    return up(im, 2)
tile(True).save(A + '/props/tile-top.png'); tile(False).save(A + '/props/tile-fill.png')

# --- blue crystal pickup (11x14 -> 22x28) ---
im = Image.new('RGBA', (11, 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.polygon([(5, 0), (9, 4), (8, 12), (5, 13), (2, 12), (1, 4)], fill=C('#2f8fe8'))
d.polygon([(5, 0), (9, 4), (5, 6)], fill=C('#8fd8ff')); d.polygon([(5, 0), (1, 4), (5, 6)], fill=C('#5bbcff'))
d.polygon([(5, 6), (8, 12), (5, 13)], fill=C('#1c64b8')); d.line([(3, 3), (3, 6)], fill=C('#e8fbff'))
up(im, 2).save(A + '/props/crystal.png')

# --- heart (10x9 -> 20x18) ---
HEART = ["0110011000", "1221122110", "1222222210", "1222222210", "0122222100", "0012222000", "0001221000", "0000110000"]
im = Image.new('RGBA', (10, 8), (0, 0, 0, 0))
pal = {'1': C('#a3123f'), '2': C('#ff4d7a')}
for y, row in enumerate(HEART):
    for x, ch in enumerate(row):
        if ch in pal: im.putpixel((x, y), pal[ch])
im.putpixel((2, 1), C('#ffc2d4')); im.putpixel((2, 2), C('#ffc2d4'))
up(im, 2).save(A + '/props/heart.png')
# empty heart for the HUD
im2 = Image.new('RGBA', (10, 8), (0, 0, 0, 0))
for y, row in enumerate(HEART):
    for x, ch in enumerate(row):
        if ch != '0': im2.putpixel((x, y), C('#2c2347') if ch == '2' else C('#4b3f78'))
up(im2, 2).save(A + '/props/heart-empty.png')

# --- bonus rune (magenta crystal cluster 12x13 -> 24x26) ---
im = Image.new('RGBA', (12, 13), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.polygon([(6, 0), (9, 4), (8, 12), (4, 12), (3, 4)], fill=C('#c13fd0')); d.polygon([(6, 0), (9, 4), (6, 6)], fill=C('#f59bff'))
d.polygon([(2, 6), (4, 8), (3, 12), (0, 12)], fill=C('#8d2aa6')); d.polygon([(10, 6), (12, 12), (9, 12)], fill=C('#8d2aa6'))
d.line([(5, 3), (5, 7)], fill=C('#ffe6ff'))
up(im, 2).save(A + '/props/bonus.png')

# --- spikes (16x10 -> 32x20 tile) ---
im = Image.new('RGBA', (16, 10), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
for x0 in (0, 8):
    d.polygon([(x0, 9), (x0 + 4, 0), (x0 + 8, 9)], fill=C('#aab4d6'))
    d.polygon([(x0 + 4, 0), (x0 + 8, 9), (x0 + 4, 9)], fill=C('#6d7396'))
    d.point((x0 + 3, 3), fill=C('#ffffff'))
up(im, 2).save(A + '/props/spike.png')

# --- saw blade (20x20 -> 40x40) ---
im = Image.new('RGBA', (20, 20), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
import math
pts = []
for i in range(16):
    r = 9.5 if i % 2 == 0 else 6.5; ang = math.pi * 2 * i / 16
    pts.append((9.5 + r * math.cos(ang), 9.5 + r * math.sin(ang)))
d.polygon(pts, fill=C('#9aa3c8')); d.ellipse([4, 4, 15, 15], fill=C('#5d648a')); d.ellipse([8, 8, 11, 11], fill=C('#cfd6f5'))
d.line([(9.5, 1), (9.5, 4)], fill=C('#e9edff'))
up(im, 2).save(A + '/props/saw.png')

# --- crawler (2 frames, 22x14 each -> x3 = 66x42, sheet 132x42) ---
def crawler(f):
    im = Image.new('RGBA', (22, 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([2, 1, 19, 11], fill=C('#4a2f78')); d.ellipse([3, 1, 18, 7], fill=C('#6b46a6'))
    d.polygon([(3, 4), (1, 0), (6, 2)], fill=C('#2b1b4d')); d.polygon([(18, 4), (20, 0), (15, 2)], fill=C('#2b1b4d'))
    for x in (6, 12): d.rectangle([x, 5, x + 2, 7], fill=C('#ff5a3c')); im.putpixel((x + 1, 5), C('#ffd2a8'))
    leg = [(3, 11), (8, 11), (13, 11), (17, 11)]
    for i, (x, y) in enumerate(leg):
        o = 1 if (i + f) % 2 else 0
        d.line([(x, y), (x - 1 + o, 13)], fill=C('#2b1b4d'))
        d.line([(x + 1, y), (x + 1 + o, 13)], fill=C('#2b1b4d'))
    return up(im, 3)
s = Image.new('RGBA', (132, 42)); s.paste(crawler(0), (0, 0)); s.paste(crawler(1), (66, 0)); s.save(A + '/enemies/crawler.png')

# --- wisp caster (2 frames, 14x16 -> x3 = 42x48, sheet 84x48) ---
def wisp(f):
    im = Image.new('RGBA', (14, 16), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([1, 0, 12, 10], fill=C('#8a2fb8')); d.ellipse([2, 1, 11, 6], fill=C('#b24fe0'))
    for i, x in enumerate(range(2, 12, 3)):
        h = 14 if (i + f) % 2 else 12
        d.polygon([(x, 8), (x + 3, 8), (x + 1, h)], fill=C('#8a2fb8' if i % 2 else '#6a1f98'))
    d.rectangle([3, 4, 5, 6], fill=C('#ffe6ff')); d.rectangle([8, 4, 10, 6], fill=C('#ffe6ff'))
    im.putpixel((4, 5), C('#5a0f80')); im.putpixel((9, 5), C('#5a0f80'))
    return up(im, 3)
s = Image.new('RGBA', (84, 48)); s.paste(wisp(0), (0, 0)); s.paste(wisp(1), (42, 0)); s.save(A + '/enemies/wisp.png')

# --- projectile orb (7x7 -> 14x14), 1px white ---
im = Image.new('RGBA', (7, 7), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.ellipse([0, 0, 6, 6], fill=C('#d24fe8')); d.ellipse([1, 1, 5, 5], fill=C('#ff9cff')); d.point((3, 3), fill=C('#ffffff'))
up(im, 2).save(A + '/enemies/orb.png')
Image.new('RGBA', (4, 4), (255, 255, 255, 255)).save(A + '/props/px.png')

# --- seamless parallax backdrop 2560x720 (image + mirrored copy so the loop has no seam) ---
src = Image.open('/mnt/user-data/uploads/5361.webp').convert('RGB').resize((1280, 720), Image.LANCZOS)
bg = Image.new('RGB', (2560, 720)); bg.paste(src, (0, 0)); bg.paste(src.transpose(Image.FLIP_LEFT_RIGHT), (1280, 0))
bg.save(A + '/backgrounds/ruins-loop.webp', quality=82, method=6)
for root, _, fs in os.walk(A):
    for f in fs: print(os.path.join(root, f), os.path.getsize(os.path.join(root, f)))
