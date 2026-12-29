"""Cut the cloister model (Rajsky_Dvur_3D) into the pieces the game puts together.
Game piece space: x east, y up, z south, metres. The model has +y to the south already.

Run with the Blender module (pip install bpy):
    python3 tools/export_cloister.py Rajsky_Dvur_3D_v0_1.blend src/assets/subterraneum/cloister/kit.json
"""
import sys, collections, math, json, base64, struct, random
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from blend_pieces import *
from mathutils.bvhtree import BVHTree
load(sys.argv[-2]); out_path=sys.argv[-1]; ps=parts()

MAT={'Repo • limestone / voussoirs':'trim','Repo • aged carved limestone':'trim','Repo • dark exterior masonry':'wall',
     'Repo • weathered vault masonry':'base','Repo • irregular stone pavement':'base','Repo • aged oak':'wood','Wrought iron':'iron',
     'Amber glass, lighted':'glass','Oil flame':'flame','Repo • forest soil':'soil','Old mossy limestone':'base',
     'Deep window and carving shadow':'dark','Lavabo • still natural water':'water'}
def mat(p):
    name=p['o'].split('.0')[0]
    return MAT.get(name)
# The walk of the model is 4.4 m deep, the game's is one square: the outer ring is pressed to the edge of that square.
def press(c):
    a=abs(c); s=1 if c>=0 else -1
    if a<=16.74: return c
    if a<=21.09: return s*(16.74+(a-16.74)*(19.55-16.74)/(21.09-16.74))
    if a<=21.91: return s*(19.55+(a-21.09)*(21.91-19.55)/(21.91-21.09))
    return c
def game(v): return Vector((press(v.x), v.z, press(v.y)))

lantern_names=('Amber glass, lighted','Oil flame','Wrought iron.001')
short=[p for p in ps if max(p['s'].x,p['s'].y)<=6.5 and mat(p)]
long=[p for p in ps if max(p['s'].x,p['s'].y)>6.5 and mat(p)]
north=lambda p: -23<p['c'].y<-14.5
def bay(a): return [p for p in short if north(p) and p['c'].z<5.6 and a-0.01<=p['c'].x<a+3-0.01]
plain=lambda s:[p for p in s if p['o'] not in lantern_names and max(p['s'])>=0.14]
modules={
 'first':(plain(bay(-16.5)),-15.0),
 'bay':(plain(bay(-10.5)),-9.0),
 'gate':(plain(bay(-1.5)),0.0),
 'last':(plain(bay(13.5)),15.0),
 'lantern':([p for p in bay(4.5) if p['o'] in lantern_names],6.0),
 'upper':([p for p in short+long if north(p) and p['c'].z>=5.6 and p['c'].y<-14.5],0.0),
}
garth=[p for p in short if max(abs(p['c'].x),abs(p['c'].y))<=14.5 and p['o']!='Lavabo • falling water']
modules['ground']=([p for p in long if p['c'].z<5.6]+garth,0.0)

# ---- triangles with outward winding in game space, big ones cut up so that the shading has somewhere to go
def cut(t,out):
    e=[(t[(i+1)%3]-t[i]).length for i in range(3)]; i=max(range(3),key=lambda k:e[k])
    area=(t[1]-t[0]).cross(t[2]-t[0]).length
    if e[i]<=1.7 or area/e[i]<0.45: out.append(t); return
    a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; m=(a+b)/2
    cut([a,m,c],out); cut([m,b,c],out)
def triangles(plist, shift):
    res=collections.defaultdict(list)
    for p in plist:
        v=[game(q) for q in p['v']]
        # the swap of axes mirrors, so the winding turns round
        own=[[v[f[0]],v[f[k+1]],v[f[k]]] for f in p['f'] for k in range(1,len(f)-1)]
        edges=collections.Counter(tuple(sorted((f[i],f[(i+1)%len(f)]))) for f in p['f'] for i in range(len(f)))
        if all(n==2 for n in edges.values()):
            # a closed stone: turn it outward if it was modelled inside out
            if sum(t[0].dot(t[1].cross(t[2])) for t in own)<0: own=[[t[0],t[2],t[1]] for t in own]; turned_out[p['o']]+=1
        elif 'vault' in p['o']:
            # a sheet seen from below only
            own=[[t[0],t[2],t[1]] if (t[1]-t[0]).cross(t[2]-t[0]).y>0 else t for t in own]
        else:
            own=own+[[t[0],t[2],t[1]] for t in own]; both_sides[p['o']]+=1
        for t in own:
            if True:
                n=(t[1]-t[0]).cross(t[2]-t[0])
                if n.length<1e-7: continue
                n.normalize()
                if n.y<-0.9 and max(q.y for q in t)<0.02: continue   # underside lying on the ground
                small=[]; cut(t,small)
                for s in small: res[mat(p)].append(s)
    return res

turned_out=collections.Counter(); both_sides=collections.Counter()
tri={k:triangles(v,x) for k,(v,x) in modules.items()}
print('turned out',dict(turned_out)); print('both sides',dict(both_sides))

# ---- ambient occlusion against the whole cloister put together
def turn(q,side):
    a=[0,-math.pi/2,math.pi,math.pi/2][side]; c,s=math.cos(a),math.sin(a)
    return Vector((q.x*c+q.z*s, q.y, -q.x*s+q.z*c))
world=[]; 
def add(name,dx,side):
    for lst in tri[name].values():
        for t in lst: world.append([turn(Vector((q.x-dx,q.y,q.z)),side) for q in t])
for side in range(4):
    for j in range(11):
        x=-15+3*j
        name='first' if j==0 else 'last' if j==10 else 'gate' if j==5 and side!=2 else 'bay'
        src=modules[name][1]
        add(name, src-x, side)
add('upper',0,0); add('ground',0,0)
def quad(a,b,c,d): world.append([a,b,c]); world.append([a,c,d])
V=lambda x,y,z:Vector((x,y,z))
quad(V(-60,0,-60),V(60,0,-60),V(60,0,60),V(-60,0,60))
for side in range(4):
    quad(*[turn(q,side) for q in (V(-16.2,4.8,-16.2),V(16.2,4.8,-16.2),V(22.3,6.15,-22.3),V(-22.3,6.15,-22.3))])
verts=[q for t in world for q in t]
tree=BVHTree.FromPolygons(verts,[(i,i+1,i+2) for i in range(0,len(verts),3)],epsilon=0.0)
random.seed(7)
def dirs(n,count=28):
    t=Vector((1,0,0)) if abs(n.x)<0.9 else Vector((0,1,0))
    u=n.cross(t).normalized(); w=n.cross(u)
    for i in range(count):
        r=math.sqrt((i+.5)/count); phi=i*2.399963
        yield u*(r*math.cos(phi))+w*(r*math.sin(phi))+n*math.sqrt(max(0,1-r*r))
def shade(t,n,corner,offset):
    centre=(t[0]+t[1]+t[2])/3
    o=corner+(centre-corner)*0.12+n*0.02+offset
    hit=0.0
    for d in dirs(n):
        h=tree.ray_cast(o,d,2.6)
        if h[0] is not None: hit+=1-0.5*h[3]/2.6
    return max(0.0,1-hit/28)

result={}; total=0
for name,(plist,x) in modules.items():
    result[name]={}
    for m,lst in tri[name].items():
        seen={}; pos=bytearray(); col=bytearray(); ix=[]
        for t in lst:
            n=(t[1]-t[0]).cross(t[2]-t[0]).normalized()
            for q in t:
                ao=shade(t,n,q,Vector((0,0,0)))
                light=1.0 if m in ('glass','flame','water') else 0.52+0.48*ao
                c=int(round(max(0,min(1,light))*31))*255//31
                at=tuple(int(round(v*500)) for v in (q.x-x,q.y,q.z))
                key=(at,c,round(n.x,2),round(n.y,2),round(n.z,2))
                i=seen.get(key)
                if i is None:
                    i=seen[key]=len(seen); pos+=struct.pack('<3h',*at); col.append(c)
                ix.append(i)
        total+=len(lst)
        assert len(seen)<65536
        result[name][m]={'p':base64.b64encode(bytes(pos)).decode(),'s':base64.b64encode(bytes(col)).decode(),'i':base64.b64encode(struct.pack('<%dH'%len(ix),*ix)).decode()}
    print(name,{m:len(l) for m,l in tri[name].items()})
json.dump(result,open(out_path,'w'),separators=(',',':'))
print('unique triangles',total)
