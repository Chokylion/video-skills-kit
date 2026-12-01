"""consecutive-frame strip (v4 gates): python strip.py out.jpg <first> <n> <x> <y> <size> <zoom> <dir> [<dir2> ...]
   One row per folder: n consecutive frames, each a size-px crop around x,y (1080-wide coordinates), enlarged zoom x (nearest)."""
import sys, pathlib
from PIL import Image, ImageDraw
out, f0, n, x, y, S, Z = sys.argv[1], *[int(v) for v in sys.argv[2:8]]; dirs = sys.argv[8:]; c = S * Z
sheet = Image.new('RGB', (n * (c + 4) + 4, len(dirs) * (c + 22) + 4), (24, 24, 28)); d = ImageDraw.Draw(sheet)
for r, dr in enumerate(dirs):
    d.text((6, r * (c + 22) + 4), f'{dr}  f{f0}..{f0 + n - 1}  @{x},{y}', fill=(255, 235, 120))
    for i in range(n):
        p = pathlib.Path(dr) / f'f{f0 + i:04d}.jpg'
        if not p.exists(): continue
        im = Image.open(p).convert('RGB'); k = im.width / 1080.0
        cr = im.crop((int((x - S / 2) * k), int((y - S / 2) * k), int((x + S / 2) * k), int((y + S / 2) * k))).resize((c, c), Image.NEAREST)
        sheet.paste(cr, (4 + i * (c + 4), r * (c + 22) + 20))
sheet.save(out, quality=95); print(out, sheet.size)
