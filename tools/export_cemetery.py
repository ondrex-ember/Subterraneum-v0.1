"""Cut the churchyard model (Coemeterium_3D) into the pieces the game sets down square by square: two metres of low wall,
a gate post, eight graves, the ossuary chapel and the high cross. The ground, the paths and the trees are the game's own.
Game piece space: x east, y up, z south, metres. Every piece stands on y = 0 around its own middle.

Run with the Blender module (pip install bpy):
    python3 tools/export_cemetery.py Coemeterium_3D_test.blend src/assets/subterraneum/cemetery/kit.json
"""
import sys, collections, math, json, base64, struct, random
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from blend_pieces import *
from mathutils.bvhtree import BVHTree
load(sys.argv[-2]); out_path=sys.argv[-1]
ps=[p for p in parts() if not p['o'].startswith(('Terrain','Repo • woodland','Repo • worn','Birch'))]

MAT={'Hewn weathered stone':'wall','Repo • damp ashlar':'wall','Repo • ashlar':'wall','Integrated mossy coping':'base',
     'Repo • old dark oak':'wood','Repo • weathered oak':'wood','Deep shadow':'dark','Black forged iron':'iron',
     'Weathered portal limestone':'trim','Warm lit glazing':'glass','Lantern flame':'flame','Repo • earth & autumn leaves':'soil'}
ROOF=[1.0,0.88,0.80,0.94]
def mat(p):
    if p['o'].startswith('Weathered roof'): return 'roof'
    return MAT.get(p['o'].split('.0')[0])
def near(x,y,dx,dy): return [p for p in ps if abs(p['c'].x-x)<=dx and abs(p['c'].y-y)<=dy]
def base_of(plist): return min(p['lo'].z for p in plist)

# name -> (pieces, middle x, middle y, height of the ground under it, stretch along x)
modules={}
for name,x in (('wall',-26.94),('wall2',-25.83)):
    s=near(x,0.3,0.5,0.6); modules[name]=(s,x,0.3,base_of(s),1.0/1.11)
s=near(10.45,0.3,0.05,0.6); modules['post']=(s,10.45,0.3,base_of(s),1.0)
graves=[(-31.9,14.4),(-6.0,8.2),(-17.1,7.5),(-28.2,14.4),(-24.8,14.9),(16.8,3.6),(-13.3,14.9),(12.9,7.8)]
chapel=lambda p: -3.3<p['c'].x<3.3 and 10.2<p['c'].y<17.8 and not p['o'].startswith('Repo • earth')
for i,(x,y) in enumerate(graves):
    s=[p for p in near(x,y,1.0,1.35) if not chapel(p)]
    mound=[p for p in s if p['o'].startswith('Repo • earth')]
    assert len(mound)==1, (i,len(mound))
    c=mound[0]['c']; modules['grave%d'%i]=(s,c.x,c.y,mound[0]['lo'].z+0.03,1.0)
s=[p for p in ps if chapel(p)]
modules['chapel']=(s,0.0,(min(p['lo'].y for p in s)+max(p['hi'].y for p in s))/2,base_of([p for p in s if p['o']=='Repo • damp ashlar']),1.0)
s=[p for p in near(6.8,14.5,1.0,1.0) if not p['o'].startswith('Repo • earth')]; modules['cross']=(s,6.8,14.4,base_of(s),1.0)

def cut(t,out):
    e=[(t[(i+1)%3]-t[i]).length for i in range(3)]; i=max(range(3),key=lambda k:e[k])
    area=(t[1]-t[0]).cross(t[2]-t[0]).length
    if e[i]<=1.7 or area/e[i]<0.45: out.append(t); return
    a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; m=(a+b)/2
    cut([a,m,c],out); cut([m,b,c],out)
turned_out=collections.Counter(); both_sides=collections.Counter()
def triangles(plist,ox,oy,oz,sx):
    res=collections.defaultdict(list)
    for p in plist:
        m=mat(p)
        if not m: continue
        v=[Vector(((q.x-ox)*sx, q.z-oz, q.y-oy)) for q in p['v']]
        # the swap of axes mirrors, so the winding turns round
        own=[[v[f[0]],v[f[k+1]],v[f[k]]] for f in p['f'] for k in range(1,len(f)-1)]
        edges=collections.Counter(tuple(sorted((f[i],f[(i+1)%len(f)]))) for f in p['f'] for i in range(len(f)))
        if all(n==2 for n in edges.values()):
            mid=sum(v,Vector((0,0,0)))/len(v)
            if sum((t[0]-mid).dot((t[1]-mid).cross(t[2]-mid)) for t in own)<0:
                own=[[t[0],t[2],t[1]] for t in own]; turned_out[p['o']]+=1
        else:
            own=own+[[t[0],t[2],t[1]] for t in own]; both_sides[p['o']]+=1
        tone=ROOF[int(p['o'].split('.0')[0][-1])] if m=='roof' else 1.0
        for t in own:
            n=(t[1]-t[0]).cross(t[2]-t[0])
            if n.length<1e-7: continue
            n.normalize()
            if n.y<-0.9 and max(q.y for q in t)<0.05: continue   # underside lying on the ground
            small=[]; cut(t,small)
            for s in small: res[m].append((s,tone))
    return res

random.seed(7)
def dirs(n,count=28):
    t=Vector((1,0,0)) if abs(n.x)<0.9 else Vector((0,1,0))
    u=n.cross(t).normalized(); w=n.cross(u)
    for i in range(count):
        r=math.sqrt((i+.5)/count); phi=i*2.399963
        yield u*(r*math.cos(phi))+w*(r*math.sin(phi))+n*math.sqrt(max(0,1-r*r))

result={}; total=0
for name,(plist,ox,oy,oz,sx) in modules.items():
    tri=triangles(plist,ox,oy,oz,sx)
    # each piece is shaded by itself and the ground it stands on; a length of wall also by its neighbours
    world=[t for lst in tri.values() for t,_ in lst]
    if name.startswith('wall'):
        world+=[[q+Vector((d,0,0)) for q in t] for d in (-1.0,1.0) for t in world]
    world+=[[Vector((-12,0,-12)),Vector((12,0,-12)),Vector((12,0,12))],[Vector((-12,0,-12)),Vector((12,0,12)),Vector((-12,0,12))]]
    verts=[q for t in world for q in t]
    tree=BVHTree.FromPolygons(verts,[(i,i+1,i+2) for i in range(0,len(verts),3)],epsilon=0.0)
    result[name]={}
    for m,lst in tri.items():
        seen={}; pos=bytearray(); col=bytearray(); ix=[]
        for t,tone in lst:
            n=(t[1]-t[0]).cross(t[2]-t[0]).normalized()
            centre=(t[0]+t[1]+t[2])/3
            for q in t:
                o=q+(centre-q)*0.12+n*0.02; hit=0.0
                for d in dirs(n):
                    h=tree.ray_cast(o,d,1.6)
                    if h[0] is not None: hit+=1-0.5*h[3]/1.6
                light=1.0 if m in ('glass','flame') else (0.55+0.45*max(0.0,1-hit/28))*tone
                c=int(round(max(0,min(1,light))*31))*255//31
                at=tuple(int(round(v*500)) for v in q)
                key=(at,c,round(n.x,2),round(n.y,2),round(n.z,2))
                i=seen.get(key)
                if i is None:
                    i=seen[key]=len(seen); pos+=struct.pack('<3h',*at); col.append(c)
                ix.append(i)
        total+=len(lst)
        assert len(seen)<65536
        result[name][m]={'p':base64.b64encode(bytes(pos)).decode(),'s':base64.b64encode(bytes(col)).decode(),'i':base64.b64encode(struct.pack('<%dH'%len(ix),*ix)).decode()}
    hi=[max(q[i] for t in world[:-2] for q in t) for i in range(3)]; lo=[min(q[i] for t in world[:-2] for q in t) for i in range(3)]
    print(name,{m:len(l) for m,l in tri.items()},'size',[round(hi[i]-lo[i],2) for i in range(3)],'low',round(lo[1],2))
print('turned out',sum(turned_out.values()),'both sides',dict(both_sides))
json.dump(result,open(out_path,'w'),separators=(',',':'))
print('unique triangles',total)
