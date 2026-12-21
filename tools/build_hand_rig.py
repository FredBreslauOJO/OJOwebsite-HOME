"""Run from the project root with Blender 5.3 -b --factory-startup --python-exit-code 1 -P tools/build_hand_rig.py."""
import bpy,numpy as np
from mathutils import Vector,Matrix
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=str(Path('assets/3D_Objects/Character_Painter_23.fbx').resolve()))
import json,math
from mathutils import Quaternion
T=np.array([[1.244684,-.808311,10.148141],[-7.531405,-6.951863,.370014],[6.84953,-7.49704,-1.437252]])
offset=np.array([186.70024,388.15052,1135.78701])
def coords(side):
 o=bpy.data.objects['Hand_'+side]
 raw=np.array([v.co for v in o.data.vertices])
 xyz=raw.copy()
 if side=='L': xyz[:,0]=.0162-xyz[:,0]
 return o,raw,xyz@T.T+offset

from mathutils.bvhtree import BVHTree
# Coordinates measured in the right hand's wrist frame, millimetres.
# CMC, MCP, PIP, DIP, tip. The thumb has a single IP.
chains={
 'Index':[(12,28,4),(21,87,6),(22,120,16),(22,141,32),(22,158,45)],
 'Middle':[(0,26,4),(0,88,7),(0,123,17),(0,147,35),(0,168,49)],
 'Ring':[(-10,26,6),(-19,86,12),(-19,121,21),(-19,144,36),(-19,163,48)],
 'Little':[(-19,26,9),(-36,80,17),(-37,108,25),(-37,125,38),(-37,141,47)],
 'Thumb':[(17,31,6),(36,60,15),(45,82,29),(46,105,39)]}
# Excursions from the already flexed bind pose. Palm faces +Z.
angles={'Index':[0,43,43,21],'Middle':[0,46,46,24],'Ring':[5,44,44,23],
        'Little':[8,41,39,21],'Thumb':[34,20,13]}
def unit(v): return v/np.linalg.norm(v)
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)

def weights(xyz,mesh,side):
 # Label separate finger islands above the web. Propagate down edges,
 # never by nearest surface across a gap between two fingers.
 import heapq
 edges=[[] for _ in xyz]
 for edge in mesh.edges:
  a,b=edge.vertices
  d=np.linalg.norm(xyz[a]-xyz[b])
  edges[a].append((b,d));edges[b].append((a,d))
 queue=[]
 pending={i for i,(x,y,z) in enumerate(xyz) if y>107 or (x>36 and y>72)}
 while pending:
  island={pending.pop()}
  stack=list(island)
  while stack:
   for j,_ in edges[stack.pop()]:
    if j in pending:
     pending.remove(j);stack.append(j);island.add(j)
  x=xyz[list(island),0].mean()
  name=min(chains,key=lambda k:abs(x-chains[k][2][0]))
  for i in island:heapq.heappush(queue,(0,i,name))
 labels={}
 while queue:
  d,i,k=heapq.heappop(queue)
  if i in labels:continue
  labels[i]=k
  for j,l in edges[i]:
   if j not in labels:heapq.heappush(queue,(d+l,j,k))
 result=[]
 for i,v in enumerate(xyz):
  x,y,z=v
  name=labels.get(i,'Middle')
  pts=np.array(chains[name],float)
  thumb=name=='Thumb'
  level=0
  for k,pt in enumerate(pts[:-1]):
   direction=unit(pts[k+1]-pts[max(0,k-1)])
   width=([16,13,10] if thumb else [15,19,12,10])[k]
   level+=smooth(-width,width,(v-pt)@direction)
  # Palm is shared near the thumb saddle and ulnar arch.
  base=int(level)
  w={base:1-(level-base),base+1:level-base}
  blend=smooth(14,37,x) if thumb else 1
  if name=='Ring': blend=smooth(6,21,-x)
  blend=blend+(1-blend)*smooth(68,95,y)
  vals={0:1-blend}
  for k,value in w.items():
   if value<1e-8:continue
   idx=0 if k==0 else ids[name][k-1]
   vals[idx]=vals.get(idx,0)+value*blend
  result.append({j:w for j,w in vals.items() if w>1e-6})
 # Local diffusion only in webbing and around the thenar mound.
 W=np.zeros((len(xyz),20))
 for i,row in enumerate(result):
  for j,value in row.items():W[i,j]=value
 for _ in range(10):
  nxt=W.copy()
  for i,(x,y,z) in enumerate(xyz):
   if y>125 or y<12:continue
   adj=[j for j,_ in edges[i]]
   if adj:
    ws=np.array([1/max(.25,l)**2 for _,l in edges[i]])
    alpha=.56*(1-smooth(98,125,y))
    if side=="R":
     # Preserve shared web weights. Limit smoothing near thumb IP and index PIP.
     if labels.get(i)=="Thumb": alpha*=1-.22*smooth(76,94,y)
     elif x>0: alpha*=1-.55*smooth(105,119,y)*smooth(0,15,x)
    nxt[i]=(1-alpha)*W[i]+alpha*(ws@W[adj])/ws.sum()
  W=nxt
 for i,row in enumerate(W):
  keep=np.argsort(row)[-4:]
  result[i]={int(k):float(row[k]/row[keep].sum()) for k in keep if row[k]>1e-8}
 return result

rig=bpy.data.objects['Spine']
rig.animation_data_clear()
for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
edit=rig.data.edit_bones
# FBX importer puts bind pivots in centimetres at the origin.
toRig=rig.matrix_world.inverted()@bpy.data.objects['Hand_R'].matrix_world
fix=toRig@Matrix.Scale(100,4)@rig.matrix_world
for b in edit:b.use_connect=False
heads={b.name:(fix@b.head,fix@b.tail) for b in edit}
for b in edit:b.head,b.tail=heads[b.name]
data={}
for side in 'RL':
 o,raw,xyz=coords(side)
 mirror=np.diag([-1 if side=='L' else 1,1,1])
 def rawPoint(p):
  v=mirror@np.linalg.solve(T,np.array(p)-offset)
  if side=='L':v[0]+=.0162
  return Vector(v)
 wrist=edit[side+'_Wrist']
 wrist.head=toRig@rawPoint([0,0,0])
 wrist.tail=toRig@rawPoint([0,24,0])
 bones=[];ids={}
 for name,points in chains.items():
  parent=wrist;ids[name]=[]
  for k,(p,q) in enumerate(zip(points,points[1:])):
   joint=(['CMC','MCP','IP'] if name=='Thumb' else ['CMC','MCP','PIP','DIP'])[k]
   b=edit.new(side+'_'+name+'_'+joint)
   b.head=toRig@rawPoint(p);b.tail=toRig@rawPoint(q);b.parent=parent
   b.use_connect=k>0
   axis=unit(mirror@np.linalg.solve(T,[1,0,0]))
   if name=='Thumb':
    # Opposition combines palmar abduction, medial sweep and pronation.
    axis=unit(mirror@np.linalg.solve(T,([.95,-.26,.15] if k==0 else [.55,-.83,.08])))
   # Hinge axes must be perpendicular to the phalanx (no axial twist).
   if k>0:
    tangent=unit(np.array(rawPoint(q)-rawPoint(p)))
    axis=unit(axis-tangent*(axis@tangent))
   if side=='L':axis=-axis
   b.align_roll(Vector(toRig.to_3x3()@Vector(np.cross(axis, np.array(rawPoint(q)-rawPoint(p))))))
   ids[name].append(len(bones)+1)
   bones.append([b.name,ids[name][-2] if k else 0,list(rawPoint(p)),list(axis),angles[name][k]])
   parent=b
 w=weights(xyz,o.data,side)
 assert all(abs(sum(row.values())-1)<.00001 and len(row)<=4 for row in w)
 data[side]=(bones,w,raw)
bpy.ops.object.mode_set(mode='OBJECT')
output={}
for side,(bones,w,raw) in data.items():
 o=bpy.data.objects['Hand_'+side]
 groups=[o.vertex_groups[side+'_Wrist']]+[o.vertex_groups.new(name=b[0]) for b in bones]
 for i,weightsForVertex in enumerate(w):
  groups[0].remove([i])
  for j,value in weightsForVertex.items():groups[j].add([i],float(value),'REPLACE')
 output[side]=dict(bones=bones,weights=[[*(np.rint(v*10000).astype(int).tolist()),*[val for j,f in row.items() for val in (j,round(float(f),6))]] for v,row in zip(raw,w) if 0 not in row or len(row)>1])
 print(side,len(w),'weighted',len(output[side]['weights']))
def pose(t):
 for side,(bones,w,raw) in data.items():
  for name,parent,head,axis,angle in bones:
   pb=rig.pose.bones[name]
   local=pb.bone.matrix_local.to_3x3().inverted()@toRig.to_3x3()@Vector(axis)
   pb.rotation_mode='QUATERNION'
   pb.rotation_quaternion=Quaternion(local,math.radians(angle*t))
 bpy.context.view_layer.update()
def evaluate(side):
 o=bpy.data.objects['Hand_'+side]
 mesh=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
 v=np.array([p.co for p in mesh.vertices])
 faces=[list(f.vertices) for f in mesh.polygons]
 tree=BVHTree.FromPolygons(v.tolist(),faces)
 hits=[(i,j) for i,j in tree.overlap(tree) if i<j and not set(faces[i]).intersection(faces[j])]
 raw=data[side][2]
 edges=np.array([e.vertices[:] for e in mesh.edges])
 def lengths(a):return np.linalg.norm(a[edges[:,0]]-a[edges[:,1]],axis=1)
 ratios=lengths(v)/lengths(raw)
 return v,hits,ratios
def joint_angles(side):
 result={}
 for digit in chains:
  prev=None
  for name,_,_,_,_ in data[side][0]:
   if digit not in name: continue
   pb=rig.pose.bones[name]
   ray=(pb.tail-pb.head).normalized()
   if prev is not None:
    result[name]=math.degrees(ray.angle(prev))
   prev=ray
 return result
baseline={}
limits={'MCP':85,'PIP':100,'DIP':80,'IP':80}
peaks={}

for t in np.linspace(0,1,51):
 pose(t)
 for side in 'RL':
  v,h,r=evaluate(side)
  if not t:
   baseline[side]=set(h)
   assert np.max(abs(v-data[side][2]))<.0001
  for name,degrees in joint_angles(side).items():
   joint=name.split('_')[-1]
   limit=50 if 'Thumb_MCP' in name else limits[joint]
   assert degrees<=limit,(name,t,degrees)
   peaks[name]=max(peaks.get(name,0),degrees)
  added=set(h)-baseline[side]
  assert not added,(side,t,len(added))
  assert r.min()>.35 and r.max()<1.9,(side,t,r.min(),r.max())
  if t==1:
   print(side,len(h),'original intersections',len(baseline[side]))
   output[side]['samples']=[[*(np.rint(data[side][2][i]*10000).astype(int).tolist()),*v[i].tolist()] for i in range(0,len(v),21)]

print('Peak angles', {k:round(v,1) for k,v in peaks.items()})
# Production only needs the skin and bind transforms, not a second full FBX.
samples={s:d.pop('samples') for s,d in output.items()}
Path('core/fingerSkin.js').write_text('// Generated by tools/build_hand_rig.py. Coordinates in FBX mesh space.\nexport const fingerSkin = '+json.dumps(output,separators=(',',':'))+';\n')
import sys
if '--samples' in sys.argv:
 Path('tools/handSamples.json').write_text(json.dumps(samples,separators=(',',':')))
for frame,t in [(1,0),(21,1),(36,1),(56,0)]:
 pose(t)
 for side in 'RL':
  for bone in data[side][0]:
   rig.pose.bones[bone[0]].keyframe_insert(data_path='rotation_quaternion',frame=frame)
bpy.context.scene.frame_start=1
bpy.context.scene.frame_end=56
bpy.context.scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(Path('tools/Character_HandRig.blend').resolve()),compress=True)
