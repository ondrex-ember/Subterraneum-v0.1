"""Original repeatable woven wool, quilted linen and leather materials."""
import numpy as np
from PIL import Image
from pathlib import Path
out=Path(__file__).resolve().parent
rng=np.random.default_rng(1465)
W=H=512
Y,X=np.mgrid[:H,:W]
def noise(x,y):
 a=Image.fromarray(np.uint8(rng.random((y,x))*255))
 return np.array(a.resize((W,H),Image.Resampling.BICUBIC),float)/255-.5
def save(name,base,relief,rough,strength):
 base=np.asarray(base,dtype=float);base=np.clip(base,0,255).astype('uint8')
 Image.fromarray(base).save(out/(name+'_base.png'),optimize=True)
 gy,gx=np.gradient(relief);n=np.stack([-gx*strength,gy*strength,np.ones_like(relief)],axis=-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
 Image.fromarray(np.uint8((n*.5+.5)*255)).save(out/(name+'_normal.png'),optimize=True)
 Image.fromarray(np.uint8(np.clip(rough,0,1)*255)).save(out/(name+'_rough.png'),optimize=True)
# Directional cloth thread pattern, visible at the game's nearest-filter distance.
warp=np.sin(2*np.pi*X/5);weft=np.sin(2*np.pi*Y/5)
weave=(warp+weft)*.5+(warp*weft)*.45
fiber=weave*4+noise(90,95)*13+noise(28,38)*9+rng.normal(0,1.8,(H,W))
mott=20*noise(13,11)+12*noise(5,6)
wool=fiber+mott
# Neutral grey-brown wool allows dye colours to be applied by the material.
save('wool',np.array([152,145,131])[None,None,:]+wool[:,:,None]*[1,.98,.90],fiber/17,.91+.07*noise(30,40),1.2)
# Linen quilt: padded narrow channels and individual dark seam stitches. Texture of ivory-flax / natural ecru, not white.
pitch=64;period=128
edge=np.minimum(X%pitch,pitch-X%pitch)
channel=1-np.exp(-(edge/9.3)**2)
rowedge=np.minimum(Y%period,period-Y%period)
cross=1-np.exp(-(rowedge/10)**2)
puff=.72*channel+.28*cross
stitch=(np.exp(-(edge/2.5)**2)*(.48+.52*(np.cos(Y*np.pi/5)>0))+.5*np.exp(-(rowedge/2.0)**2)*(.4+.6*(np.cos(X*np.pi/5)>0)))
wear=noise(12,13)*26+noise(22,28)*13
q=30*puff-37*stitch+wear+fiber*.8
save('quilt',np.array([145,129,100])[None,None,:]+q[:,:,None]*[1,.95,.8],puff*1.7-stitch*.21+fiber/26,.86+.10*noise(31,35),1.55)
leather=12*noise(38,42)+15*noise(11,14)+8*noise(75,84)+rng.normal(0,1.1,(H,W))
save('leather',np.array([105,70,43])[None,None,:]+leather[:,:,None]*[1,.86,.68],leather/31,.82+.12*noise(21,23),1.15)
