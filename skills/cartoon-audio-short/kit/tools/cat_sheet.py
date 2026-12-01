"""catalog sheet: python cat_sheet.py <dir> <out.jpg> <first> <last> [step=2] [cols=7]  (frames first..last every step)"""
import sys
from PIL import Image
d, out, a, b = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); step = int(sys.argv[5]) if len(sys.argv) > 5 else 2; cols = int(sys.argv[6]) if len(sys.argv) > 6 else 7
fs = list(range(a, b + 1, step)); W, H = 270, 480; rows = (len(fs) + cols - 1) // cols; S = Image.new('RGB', (W * cols, H * rows), (20, 20, 24))
for i, f in enumerate(fs):
    try: S.paste(Image.open(f'{d}/f{f:04d}.jpg').resize((W, H), Image.LANCZOS), ((i % cols) * W, (i // cols) * H))
    except Exception as e: print('missing', f)
S.save(out, quality=90); print(out, S.size)
