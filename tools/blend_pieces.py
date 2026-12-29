import bpy, collections
from mathutils import Vector
SKIP=('Grass','Leaf','Flower','Herb','Twigs','Old linden','Clay','Repo • green soil')
def load(path):
    bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False, load_ui=False)
def parts():
    """every separate piece of every object: (object, verts in world, faces, centre, size)"""
    out=[]
    for o in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        if o.type!='MESH' or o.name.startswith(SKIP): continue
        me=o.data; par=list(range(len(me.vertices)))
        def f(a):
            while par[a]!=a: par[a]=par[par[a]]; a=par[a]
            return a
        for e in me.edges:
            a,b=map(f,e.vertices)
            if a!=b: par[a]=b
        verts=collections.defaultdict(list); faces=collections.defaultdict(list)
        for v in me.vertices: verts[f(v.index)].append(v.index)
        for p in me.polygons: faces[f(p.vertices[0])].append(list(p.vertices))
        M=o.matrix_world
        for k,vs in verts.items():
            ix={v:i for i,v in enumerate(vs)}
            co=[M@me.vertices[v].co for v in vs]
            lo=Vector([min(p[i] for p in co) for i in range(3)]); hi=Vector([max(p[i] for p in co) for i in range(3)])
            out.append(dict(o=o.name,v=co,f=[[ix[v] for v in fc] for fc in faces[k]],lo=lo,hi=hi,c=(lo+hi)/2,s=hi-lo))
    return out
def tris(ps): return sum(sum(len(f)-2 for f in p['f']) for p in ps)
