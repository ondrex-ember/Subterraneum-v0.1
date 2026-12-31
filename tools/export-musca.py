import bpy, math, sys
from mathutils import Vector
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
lo=Vector([min(p[i] for p in pts) for i in range(3)])
hi=Vector([max(p[i] for p in pts) for i in range(3)])
def smooth(a,b,v):
 t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)
# Meshy sculpt is one welded mesh. Soft, local wing morphs avoid moving the legs or abdomen.
# World coordinates are the original source: X spans the wings, -Y faces forward.
for o in objs:
 if o.data.shape_keys:raise RuntimeError('Expected the original unrigged Meshy source')
 basis=o.shape_key_add(name='Basis',from_mix=False)
 matrix=o.matrix_world.copy();inv=matrix.inverted();weighted=0
 for name,angle in [('WingLift',.52),('WingDown',-.46)]:
  key=o.shape_key_add(name=name,from_mix=False)
  for i,v in enumerate(basis.data):
   p=matrix@v.co;side=1 if p.x>=0 else -1
   # Only upper lateral wing surface, with smooth attenuation at the wing root.
   weight=smooth(.14,.28,abs(p.x))*smooth(.015,.095,p.z)*smooth(-.15,-.04,p.y)
   if weight<.001:continue
   weighted+=1
   hx=side*.105;hz=.072;dx=p.x-hx;dz=p.z-hz
   a=angle*side*weight
   # Bend outwards around the thorax in an approximately flapping arc.
   q=Vector((hx+dx*math.cos(a)-dz*math.sin(a),p.y,hz+dx*math.sin(a)+dz*math.cos(a)))
   key.data[i].co=inv@q
 print(o.name,'wing target vertices (both keys):',weighted)
 o.location+=Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z))
bpy.ops.object.select_all(action='DESELECT')
for o in objs:o.select_set(True)
out=sys.argv[sys.argv.index('--')+1]
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_yup=True,export_morph=True)
