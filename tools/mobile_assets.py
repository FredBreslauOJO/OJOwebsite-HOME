"""Run with Blender -b -t 4 -P tools/mobile_assets.py from the project root."""
from pathlib import Path
import gzip
import bpy
import numpy as np

root = Path('assets').resolve()
out = root / 'optimized'
scene = bpy.context.scene
scene.view_settings.view_transform = 'Raw'
scene.render.dither_intensity = 0
settings = scene.render.image_settings
for channel, width in [('studio', 768), ('normal', 2048), ('orm', 2048)]:
    src = next(out.glob(channel + '.*.*'))
    image = bpy.data.images.load(str(src))
    image.colorspace_settings.name = 'Non-Color'
    image.scale(width, round(width * image.size[1] / image.size[0]))
    settings.file_format = 'OPEN_EXR' if channel == 'studio' else 'WEBP'
    settings.color_mode = 'RGB'
    if channel == 'studio':
        settings.color_depth = '16'
        settings.exr_codec = 'ZIP'
    else:
        settings.quality = 92
    image.save_render(str(out / ('mobile-' + channel + src.suffix)), scene=scene)
    bpy.data.images.remove(image)

# SPZ v3, degree zero. Rank by opacity and projected area, keeping
# a spatially distributed sample of finer detail in the remaining budget.
data = gzip.decompress((root / '3D_Objects/OJO_Garden.spz').read_bytes())
n = int.from_bytes(data[8:12], 'little')
assert data[:8] == b'NGSP\x03\x00\x00\x00' and data[12] == 0 and len(data) == 16 + 20*n
fields = []
offset = 16
for stride in (9, 1, 3, 3, 4):
    fields.append(np.frombuffer(data, 'u1', n*stride, offset).reshape(n, stride))
    offset += n*stride
pos, alpha, rgb, scale, rot = fields
xyz = pos.reshape(n,3,3).astype(np.int32) @ [1,256,65536]
xyz = ((xyz ^ 8388608) - 8388608) / (2 ** data[13])
area = np.exp(np.sort(scale, axis=1)[:,1:].sum(axis=1)/16.)
score = area * alpha[:,0] / (1 + (xyz**2).sum(axis=1))
count = int(n * .42)
score *= np.random.default_rng(42).uniform(.3, 1.7, n)
ids = np.sort(np.argpartition(score, -count)[-count:])
header = data[:8] + count.to_bytes(4, 'little') + data[12:16]
payload = header + b''.join(field[ids].tobytes() for field in fields)
(out / 'mobile-garden.spz').write_bytes(gzip.compress(payload, compresslevel=6, mtime=0))
print(n, count)
