# Rebuilds assets/characters/hero-sheet.png from the ORIGINAL sprite sheet:
# removes the baked checkerboard, isolates each of the 20 poses as a connected blob
# (so nothing leaks between cells), and aligns every pose on a shared foot anchor.
import sys, json
from PIL import Image
import numpy as np
from scipy import ndimage as ndi

SRC, OUT = sys.argv[1], sys.argv[2]
FW, FH = 520, 224          # frame size (native pixels, no resampling)
FOOT_Y, CX = FH - 6, FW // 2
im = Image.open(SRC).convert('RGB'); a = np.array(im).astype(int)
mx, mn = a.max(2), a.min(2)
checker = (mx - mn < 28) & (mx > 150)
mask = ndi.binary_opening(~checker, iterations=1)
lab, n = ndi.label(mask, structure=np.ones((3, 3)))
idx = np.arange(1, n + 1)
areas = ndi.sum(mask, lab, idx)
objs = ndi.find_objects(lab)
big = [i for i in idx if areas[i - 1] > 1500]
assert len(big) == 20, len(big)
cent = {i: ndi.center_of_mass(lab == i) for i in big}
# group into grid: 4 rows by y, 5 cols by x
order = sorted(big, key=lambda i: cent[i][0])
rows = [sorted(order[r * 5:(r + 1) * 5], key=lambda i: cent[i][1]) for r in range(4)]
frames_ids = [i for r in rows for i in r]
# distance transform to attach small sparks to nearest big blob (within 40px)
bigmask = np.isin(lab, big)
dist, (iy, ix) = ndi.distance_transform_edt(~bigmask, return_indices=True)
owner = np.zeros_like(lab)
small = mask & ~bigmask & (dist < 40)
owner[bigmask] = lab[bigmask]
owner[small] = lab[iy[small], ix[small]]
sheet = Image.new('RGBA', (FW * 5, FH * 4), (0, 0, 0, 0))
meta = []
rgba = np.dstack([a.astype(np.uint8), (owner > 0).astype(np.uint8) * 255])
for k, fid in enumerate(frames_ids):
    m = owner == fid
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop = rgba[y0:y1, x0:x1].copy()
    crop[~m[y0:y1, x0:x1]] = 0
    # anchor: head x-centroid -> frame centre (so flipX mirrors around the body); feet on a shared baseline
    h = y1 - y0
    top = np.where(m[y0:y0 + 40])          # hood/head rows: stable anchor across all poses
    bx = top[1].mean() - x0               # absolute column -> relative to the crop
    px = int(round(CX - bx)); py = int(FOOT_Y - h)
    c = Image.fromarray(crop, 'RGBA')
    # paste into a padded canvas, then crop the frame (trims tips that exceed the cell, keeps the anchor)
    pad = 200
    tmp = Image.new('RGBA', (FW + 2 * pad, FH + 2 * pad), (0, 0, 0, 0)); tmp.alpha_composite(c, (px + pad, py + pad))
    cell = tmp.crop((pad, pad, pad + FW, pad + FH))
    r, cidx = divmod(k, 5)
    sheet.alpha_composite(cell, (cidx * FW, r * FH))
    meta.append({'frame': k, 'w': int(x1 - x0), 'h': int(h), 'clipped': bool(px < 0 or px + (x1 - x0) > FW or py < 0), 'cx': cidx, 'r': r})
# palette-reduce (keeps alpha) to stay small
q = sheet.quantize(colors=160, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
q.save(OUT, optimize=True)
print(json.dumps({'frame': [FW, FH], 'clipped': [m['frame'] for m in meta if m['clipped']],
                  'cells': [(m['r'], m['cx']) for m in meta][:6]}))
