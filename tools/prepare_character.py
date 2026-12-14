"""Run Blender in background mode with -P tools/prepare_character.py after
exporting glTF PBR Metal Roughness into CharacterTexture/PainterSource.
Only valid for the approved 23-piece FBX with disjoint island rectangles.
"""
from pathlib import Path
import bpy
import numpy as np
from bpy_extras.mesh_utils import mesh_linked_uv_islands

assets = Path(__file__).resolve().parents[1] / 'assets' / '3D_Objects'
output = assets / 'CharacterTexture'
source = output / 'PainterSource'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=str(assets / 'Character_Painter_23.fbx'))
parts = {}
owners = np.zeros((4096,4096), dtype=np.uint8)
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH':
        continue
    mesh = obj.data
    uv = np.array([p.uv[:] for p in mesh.uv_layers.active.data])
    tile = int(uv[0,0])
    assert 0 <= tile < 4 and (uv > [tile,0]).all() and (uv < [tile+1,1]).all()
    ox, oy = (tile % 2)*2048, (tile // 2)*2048
    boxes = []
    for island in mesh_linked_uv_islands(mesh):
        pts = (uv[[i for f in island for i in mesh.polygons[f].loop_indices]] - [tile,0])*2048
        x,y = np.floor(pts.min(0)).astype(int)-7
        r,t = np.ceil(pts.max(0)).astype(int)+7
        assert 0 <= x < r <= 2048 and 0 <= y < t <= 2048
        rect = np.s_[oy+y:oy+t, ox+x:ox+r]
        assert not owners[rect].any(), obj.name
        owners[rect] = len(parts)+1
        boxes.append((rect,np.s_[2*y:2*t,2*x:2*r]))
    parts[obj.name] = (tile+1001,boxes)
assert len(parts)==23 and sum(len(b) for _,b in parts.values())==167

for channel, suffix, default in [('baseColor','BaseColor',[0,0,0]),('normal','Normal',[.5,.5,1]),('occlusionRoughnessMetallic','ORM',[1,1,0])]:
    atlas = np.ones((4096,4096,4),np.float32)
    atlas[:,:,:3] = default
    for name,(tile,boxes) in parts.items():
        image = bpy.data.images.load(str(source / f'{name}_{channel}_{tile}.png'))
        image.colorspace_settings.name='Non-Color'
        image.alpha_mode='NONE'
        assert tuple(image.size)==(4096,4096), (name,channel,image.size[:])
        pixels = np.empty_like(atlas)
        image.pixels.foreach_get(pixels.ravel())
        bpy.data.images.remove(image)
        for dest, src in boxes:
            rgb=pixels[src][:,:,:3]
            if channel=='baseColor':
                rgb=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
            rgb=(rgb[::2,::2]+rgb[1::2,::2]+rgb[::2,1::2]+rgb[1::2,1::2])*.25
            if channel=='normal':
                rgb-=.5
                rgb*=.5/np.maximum(np.linalg.norm(rgb,axis=2,keepdims=True),1e-6)
                rgb+=.5
            if channel=='baseColor':
                rgb=np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
            atlas[dest][:,:,:3]=rgb
    print(channel,atlas[:,:,:3].min((0,1)),atlas[:,:,:3].max((0,1)),flush=True)
    out=bpy.data.images.new(suffix,4096,4096,alpha=False)
    out.colorspace_settings.name='Non-Color'
    out.pixels.foreach_set(atlas.ravel())
    out.file_format='PNG'
    out.filepath_raw=str(output / f'character_{suffix}.png')
    out.save()
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Raw'
    scene.render.dither_intensity = 0
    settings = scene.render.image_settings
    settings.file_format = 'WEBP'
    settings.color_mode = 'RGB'
    settings.quality = 92 if suffix=='BaseColor' else 96
    dest = output / f'character_{suffix}.webp'
    out.save_render(str(dest), scene=scene)
    bpy.data.images.remove(out)
    decoded=bpy.data.images.load(str(dest))
    decoded.colorspace_settings.name='Non-Color'
    check=np.empty_like(atlas)
    decoded.pixels.foreach_get(check.ravel())
    diff=np.abs(check[:,:,:3]-atlas[:,:,:3])[owners>0]*255
    print(suffix,dest.stat().st_size,diff.mean(0),np.percentile(diff,99),flush=True)
    assert diff.mean()<4
    bpy.data.images.remove(decoded)
