"""Writes src/render/textureMeans.ts: what the game shows for a texture that is still on its way.

  BASISU=<basisu> python art/textures/means.py [folder with rooms_0.png and rooms_1.png]

MEANS is the average of each packed picture, read from its smallest mip level. ROOMS is a very small copy of the shop interiors, so a shop has its colours before the real picture is there. BYTES are the sizes of the files that are loaded before play, for the progress bar. Run it again after a texture was packed anew. Without the folder ROOMS stays as it is.
"""
import base64, glob, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); T = os.path.join(HERE, '../../public/assets/textures'); OUT = os.path.join(HERE, '../../src/render/textureMeans.ts'); SMALL = 32


def mean(f):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([os.environ['BASISU'], '-unpack', '-no_ktx', '-file', os.path.abspath(f)], cwd=d, check=True, stdout=subprocess.DEVNULL); px = lambda k: np.asarray(Image.open(max(glob.glob(f'{d}/*_unpacked_{k}_ASTC_RGBA_*_0_0000.png'), key=lambda p: int(re.search(r'RGBA_(\d+)_', p).group(1)))).convert('RGB')).reshape(-1, 3).mean(0)
        a = glob.glob(f'{d}/*_unpacked_a_ASTC_RGBA_*'); return [round(float(v)) for v in px('rgb')] + [round(float(px('a')[0])) if a else 255]


def main():
    rows = {os.path.basename(f)[:-5]: mean(f) for f in sorted(glob.glob(f'{T}/512/*.ktx2'))}; size = {}
    for f in sorted(glob.glob(f'{T}/512/*.ktx2') + glob.glob(f'{T}/1024/facade_*.ktx2') + glob.glob(f'{T}/shopsigns_2048.webp') + glob.glob(f'{T}/basis/*.wasm')): size[os.path.relpath(f, T)] = os.path.getsize(f)
    if len(sys.argv) > 1: rooms = base64.b64encode(b''.join(np.asarray(Image.open(os.path.join(sys.argv[1], f'rooms_{i}.png')).convert('RGBA').resize((SMALL, SMALL), Image.BOX)).tobytes() for i in (0, 1))).decode()
    else: rooms = re.search(r"ROOMS = '([^']*)'", open(OUT).read()).group(1)
    with open(OUT, 'w') as o:
        o.write('// Written by art/textures/means.py. Do not edit.\n/** Average of each texture: red, green, blue, alpha as they are stored. */\nexport const MEANS: Record<string, readonly [number, number, number, number]> = {\n' + ''.join(f"  {k}: [{', '.join(map(str, v))}],\n" for k, v in rows.items()) + '};\n')
        o.write('/** Bytes of the files that are loaded before play. */\nexport const BYTES: Record<string, number> = {\n' + ''.join(f"  '{k}': {v},\n" for k, v in size.items()) + '};\n'); o.write(f"/** The 64 shop interiors in two layers of {SMALL} by {SMALL} pixels, four bytes each. */\nexport const ROOMS_SIZE = {SMALL}, ROOMS = '{rooms}';\n")


main()
