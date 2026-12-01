"""1:1 crop sheet, before | after (v4 sharpness gate).
   python crops.py out.jpg --a stills/base --b stills/p1 --crops f0560:540,760 f0040:700,930 [--size 300] [--zoom 2] [--labels before after]
   Each crop is `size` px square around x,y of the 1080x1920 frame, enlarged `zoom` x with nearest-neighbour (no smoothing),
   A on the left and B on the right, one row per crop."""
import sys, argparse, pathlib
from PIL import Image, ImageDraw
ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--a', required=True); ap.add_argument('--b', required=True)
ap.add_argument('--crops', nargs='+', required=True); ap.add_argument('--size', type=int, default=300); ap.add_argument('--zoom', type=int, default=2)
ap.add_argument('--labels', nargs=2, default=['before', 'after']); ap.add_argument('--cols', type=int, default=2)
a = ap.parse_args(); S, Z = a.size, a.zoom; cell = S * Z; pad = 6
rows = [a.crops[i:i + a.cols] for i in range(0, len(a.crops), a.cols)]
sheet = Image.new('RGB', (a.cols * (2 * cell + 3 * pad), len(rows) * (cell + pad) + 26), (24, 24, 28)); d = ImageDraw.Draw(sheet)
for r, row in enumerate(rows):
    for c, spec in enumerate(row):
        name, xy = spec.split(':'); x, y = [int(v) for v in xy.split(',')]
        for k, folder in enumerate((a.a, a.b)):
            p = pathlib.Path(folder) / (name + '.jpg')
            if not p.exists(): continue
            im = Image.open(p).convert('RGB'); sx = im.width / 1080.0   # crops are given in 1080-wide coordinates
            box = [int((x - S / 2) * sx), int((y - S / 2) * sx), int((x + S / 2) * sx), int((y + S / 2) * sx)]
            cr = im.crop(box).resize((cell, cell), Image.NEAREST if sx == 1 else Image.LANCZOS)
            ox = c * (2 * cell + 3 * pad) + pad + k * (cell + pad); oy = 26 + r * (cell + pad)
            sheet.paste(cr, (ox, oy)); d.text((ox + 6, oy + 4), f'{a.labels[k]} {name} @{x},{y}', fill=(255, 235, 120))
d.text((pad, 6), f'{a.labels[0]} | {a.labels[1]}   ({S}px crops x{Z}, nearest)', fill=(230, 230, 230))
sheet.save(a.out, quality=95); print(a.out, sheet.size)
