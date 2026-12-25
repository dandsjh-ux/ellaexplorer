# contact sheet: python tools/sheet.py <folder> <out.jpg> [start] [count] [cols]
import sys, glob, os
from PIL import Image
d, out = sys.argv[1:3]; st, n, c = [int(x) for x in (sys.argv[3:] + ['0', '12', '3'][len(sys.argv[3:]):])][:3]
f = sorted(glob.glob(os.path.join(d, '*.png')))[st:st + n]; W = 1920 // c; H = W * 9 // 16
s = Image.new('RGB', (W * c, H * ((len(f) + c - 1) // c)))
for i, p in enumerate(f): s.paste(Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS), (i % c * W, i // c * H))
s.save(out, quality=88); print([os.path.basename(x)[:3] for x in f])
