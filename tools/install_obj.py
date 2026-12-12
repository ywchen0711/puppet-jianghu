"""Trim generated map objects (tools/newobj2/*.png) to their visible pixels and copy them to assets/obj."""
import glob, os
from PIL import Image
for f in sorted(glob.glob('tools/newobj2/*.png')):
    im = Image.open(f).convert('RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    if not bb: print('EMPTY', f); continue
    im = im.crop(bb); n = os.path.basename(f)
    im.save('assets/obj/' + n); print(n, im.size)
