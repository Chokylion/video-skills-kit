"""temporal flicker metric (v4 gates):  python flick.py <dirA> <dirB> <first> <last> [x0 y0 x1 y1]
   Mean |second difference in time| of the luma (cancels smooth camera motion; what is left is shimmer / popping), per folder."""
import sys, numpy as np
from PIL import Image
a, b, f0, f1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); box = [int(v) for v in sys.argv[5:9]] if len(sys.argv) >= 9 else None
def lum(d, f):
    im = Image.open(f'{d}/f{f:04d}.jpg').convert('L'); im = im.crop(box) if box else im; return np.asarray(im, dtype=np.float32)
for d in (a, b):
    L = [lum(d, f) for f in range(f0, f1 + 1)]; s = [np.abs(L[i + 1] - 2 * L[i] + L[i - 1]) for i in range(1, len(L) - 1)]
    m = np.mean(s); p = np.mean([np.mean(x > 24) for x in s]) * 100
    print(f'{d}: mean |d2| {m:.3f}   pixels popping (>24/255) {p:.3f} %')
