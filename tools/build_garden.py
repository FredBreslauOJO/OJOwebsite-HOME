"""Build the opaque shoreline in OJO Shoreline coordinates. Run from repo root with numpy."""
import gzip
import json
import struct
from pathlib import Path
import numpy as np

folder = Path('assets/3D_Objects')
buf = gzip.decompress((folder / 'OJO_Garden.spz').read_bytes())
magic, version, n, degree, bits = struct.unpack_from('<4sIIBB', buf)
assert (magic, version, degree) == (b'NGSP', 3, 0)
raw = np.frombuffer(buf, 'u1', 9*n, 16).reshape(n, 3, 3)
xyz = raw @ np.array([1, 256, 65536], dtype=np.int32)
xyz = ((xyz << 8) >> 8) / 2**bits
opacity = np.frombuffer(buf, 'u1', n, 16+9*n)
rgb = np.frombuffer(buf, 'u1', 3*n, 16+10*n).reshape(n, 3)
rgb = np.clip((rgb / 255 - .5)*1.880632 + .5, 0, 1)

# Same local YXZ rotation and scale as stageSplats.js, before bank.scale.
x, y, z = xyz.T * 4.4
c, s = np.cos(.023), np.sin(.023)
x, y = c*x-s*y, s*x+c*y
c, s = np.cos(np.pi-.184), np.sin(np.pi-.184)
y, z = c*y-s*z, s*y+c*z
c, s = np.cos(.415), np.sin(.415)
x, z = c*x+s*z, -s*x+c*z
y += 1.71
step, size = .16, 201
ix, iz = np.rint(x/step).astype(int)+100, np.rint(z/step).astype(int)+100
keep = (opacity>50)&(ix>=0)&(ix<size)&(iz>=0)&(iz<size)&(y<2.2)
cell = (iz*size+ix)[keep]
order = np.lexsort((y[keep], cell))
ids, first, counts = np.unique(cell[order], return_index=True, return_counts=True)
# Lower quantile excludes taller grass. Smooth across sparse samples.
h = np.zeros(size*size)
color = np.zeros((size*size, 3))
weight = np.zeros(size*size)
h[ids] = y[keep][order[first+np.floor(.33*counts).astype(int)]]
color[ids] = np.add.reduceat(rgb[keep][order], first, axis=0)/counts[:, None]
weight[ids] = np.minimum(1, counts/5)
def blur(a):
    a = a.reshape(size, size, -1)
    for axis in (0, 1):
        a = (2*a + np.roll(a,1,axis) + np.roll(a,-1,axis))*.25
    return a.reshape(size*size, -1)
w = blur(weight)
height = (blur(h*weight)/np.maximum(w,.01)).ravel()-.055
height[w.ravel()<.09] = -.18
# Suppress the four peaks wrapped from the opposite shore by np.roll.
height.reshape(size, size)[-1, 125:149] = -.18
color = blur(color*weight[:,None])/np.maximum(w,.01)
color = np.clip((color*.67)**2.2, .003, .23)
i = np.arange(size*size).reshape(size,size)[:-1,:-1].ravel()
faces = np.stack([i,i+size,i+1,i+1,i+size,i+size+1],1).reshape(-1,3)
faces = faces[height[faces].max(axis=1)>0]
used, indices = np.unique(faces.ravel(),return_inverse=True)
pos = np.column_stack(((used%size-100)*step,height[used],(used//size-100)*step)).astype('<f4')
rgba = np.column_stack((np.rint(color[used]*255),np.full(len(used),255))).astype('u1')
assert len(used)<65536
arrays = [pos,rgba,indices.astype('<u2')]
binary = b''
views = []
for a in arrays:
    views.append(dict(buffer=0,byteOffset=len(binary),byteLength=a.nbytes))
    binary += a.tobytes()
    binary += bytes(-len(binary)%4)
doc = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0])],
    nodes=[dict(mesh=0,name='GardenBed')], meshes=[dict(primitives=[
    dict(attributes=dict(POSITION=0,COLOR_0=1),indices=2)])],
    buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=[
    dict(bufferView=0,componentType=5126,count=len(pos),type='VEC3',min=pos.min(0).tolist(),max=pos.max(0).tolist()),
    dict(bufferView=1,componentType=5121,count=len(pos),type='VEC4',normalized=True),
    dict(bufferView=2,componentType=5123,count=indices.size,type='SCALAR')])
js = json.dumps(doc,separators=(',',':')).encode()
js += b' '*(-len(js)%4)
out = struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(binary),len(js),b'JSON')+js
out += struct.pack('<I4s',len(binary),b'BIN\0')+binary
(folder/'GardenBed.glb').write_bytes(out)
print(len(pos),'vertices',len(faces),'faces',len(out),'bytes')
