from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
out=Path(__file__).resolve().parent
rng=np.random.default_rng(1465)
def noise(w,h,x,y):
    a=Image.fromarray(np.uint8(rng.random((y,x))*255))
    return np.array(a.resize((w,h),Image.Resampling.BICUBIC),dtype=float)/255-.5
def save(name,base,height,rough,strength):
    base=np.clip(base,0,255).astype('uint8')
    Image.fromarray(base).save(out/(name+'_base.png'),optimize=True)
    gy,gx=np.gradient(height)
    n=np.stack((-gx*strength,gy*strength,np.ones_like(height)),axis=-1)
    n/=np.linalg.norm(n,axis=-1,keepdims=True)
    Image.fromarray(np.uint8(np.clip(n*.5+.5,0,1)*255)).save(out/(name+'_normal.png'),optimize=True)
    Image.fromarray(np.uint8(np.clip(rough,0,1)*255)).save(out/(name+'_rough.png'),optimize=True)
w=h=512
Y,X=np.mgrid[0:h,0:w]
warp=8*noise(w,h,5,4)+4*noise(w,h,12,5)+3*np.sin(Y/81)
fib=np.sin((X+warp)*.38)+.42*np.sin((X+warp)*1.47)+.25*np.sin((X+warp)*3.1)
pore=np.maximum(0,np.cos((X+warp)*2.65+.6*noise(w,h,32,8)))**12
grain=12*fib+31*noise(w,h,46,5)+24*noise(w,h,9,3)+10*noise(w,h,130,16)-20*pore
# elongated flame grain and irregular pits, no painted-on wide stripes
patina=14*noise(w,h,5,6)+7*noise(w,h,21,30)+rng.normal(0,1.8,(h,w))
wood=grain+patina
base=np.array([84,58,39])[None,None,:]+wood[:,:,None]*np.array([1,.84,.65])
save('oak',base,wood/30,.76+.12*noise(w,h,16,20)+.06*pore,1.1)
w=h=256;Y,X=np.mgrid[0:h,0:w]
scrape=noise(w,h,12,12)*20+noise(w,h,65,58)*14
leather=130+scrape+10*noise(w,h,3,4)+rng.normal(0,2,(h,w))
save('leather',np.stack([leather,leather*.91,leather*.79],axis=-1),scrape/36,.82+.12*noise(w,h,20,20),1.2)
line=(np.sin(X*2.9)+.5*np.sin(X*1.35+noise(w,h,5,17)*3))*5
page=15*noise(w,h,10,9)+7*noise(w,h,35,3)+line+rng.normal(0,1.8,(h,w))
save('pages',np.array([189,164,119])[None,None,:]+page[:,:,None]*[1,.9,.72],page/30,.89+.07*noise(w,h,24,16),.65)
# Spine atlas: hand-tooled late-medieval leather, muted natural dyes, blind-stamped borders.
T,U=128,256
A=np.empty((U*4,T*4,3),float);H=np.empty((U*4,T*4),float);R=np.empty((U*4,T*4),float)
colors=[(91,48,32),(118,83,53),(78,59,39),(101,65,42),(75,77,49),(137,110,78),(82,41,38),(91,84,66),(130,101,65),(65,60,48),(107,68,42),(148,125,94),(76,52,43),(106,92,55),(99,64,56),(129,94,58)]
y,x=np.mgrid[:U,:T]
for k,c in enumerate(colors):
    fine=noise(T,U,34,60)*12+noise(T,U,70,100)*9+rng.normal(0,1.5,(U,T))
    mott=20*noise(T,U,7,10)+15*noise(T,U,13,16)+fine
    edge=np.exp(-np.minimum(x,T-1-x)/7)*10+np.exp(-np.minimum(y,U-1-y)/7)*13
    shade=mott+edge*(.5+.7*noise(T,U,15,20))-11*(abs(x-T/2)/(T/2))**3
    rgb=np.array(c)[None,None,:]*.81+shade[:,:,None]*[1,.87,.69]
    depth=mott/48
    # raised sewing supports, dark groove and rubbed crest
    ribs=[.19,.47,.77] if k%4==0 else [.23,.76] if k%3==0 else [.16,.40,.65,.85]
    for f in ribs:
        yy=U*f
        rib=np.exp(-((y-yy)/3.3)**2)
        shadow=np.exp(-((y-yy-4.3)/2)**2)
        rgb+=(rib*34-shadow*24)[:,:,None]*[1,.81,.52]
        depth+=rib*1.05
    mask=Image.new('L',(T,U)); d=ImageDraw.Draw(mask)
    # double blind-ruled frame and small rosettes / lozenges, not modern title lettering.
    if k%4!=3:
        for i in [9,14] if k%3==0 else [10]:
            d.rounded_rectangle((i,9,T-i-1,U-10),radius=3,outline=190,width=3)
    if k%5 in [0,1,3]:
        for yy in [int(U*.33),int(U*.58)]:
            if k%2==0:
                d.polygon([(T/2,yy-12),(T/2+13,yy),(T/2,yy+12),(T/2-13,yy)],outline=235,width=3)
                d.ellipse((T/2-3,yy-3,T/2+3,yy+3),outline=250,width=3)
            else:
                d.ellipse((T/2-9,yy-9,T/2+9,yy+9),outline=220,width=3)
                for i in range(4):
                    a=i*np.pi/2
                    xx=T/2+6*np.cos(a); yy2=yy+6*np.sin(a)
                    d.ellipse((xx-2,yy2-2,xx+2,yy2+2),fill=160)
    # small faded pale shelf-mark tab on just a few codices
    if k in [3,9,15]:
        d.rectangle((39,110,89,133),fill=200)
        d.line((45,117,75,117),fill=50,width=2);d.line((49,124,80,124),fill=55,width=2)
    stamp=np.asarray(mask,dtype=float)/255
    stamp*=.65+.35*np.clip(noise(T,U,22,44)+.5,0,1)
    delta=66 if k in [0,5,8,11,14] else -38
    rgb+=stamp[:,:,None]*np.array([delta,delta*.82,delta*.55])
    depth+=stamp*(.25 if delta>0 else -.3)
    # variable worn edges
    scratch=noise(T,U,35,80); wear=np.maximum(0,scratch-.12)*edge*1.6
    rgb+=wear[:,:,None]*[1,.8,.55]
    a,b=(k//4)*U,(k%4)*T
    A[a:a+U,b:b+T]=rgb;H[a:a+U,b:b+T]=depth;R[a:a+U,b:b+T]=.80+.10*noise(T,U,9,15)-.05*stamp
save('spines',A,H,R,.85)
