# one contact sheet per scene: python tools/sheets.py <chapter> [columns]  -> .shots/<chapter>-s<n>.jpg
import sys, glob
from PIL import Image
ch = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 5; W = 384 if cols > 4 else 1920 // cols; H = W * 9 // 16
for k in range(6):
    f = sorted(glob.glob(f'.shots/{ch}/{k}-*.png'))
    if not f: continue
    im = Image.new('RGB', (W * cols, H * -(-len(f) // cols)))
    for i, p in enumerate(f): im.paste(Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS), (i % cols * W, i // cols * H))
    im.save(f'.shots/{ch}-s{k}.jpg', quality=88)
