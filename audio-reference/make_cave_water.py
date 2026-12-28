"""Synthesizes the two water sounds of the pool hall: the spring's steady fall and the plunge of a body.
Unlike the other samples these are not cut from recordings; they are computed, reproducibly (fixed seeds).
Run from any folder with Python + NumPy + SciPy. The game itself needs neither."""
from pathlib import Path
import wave
import numpy as np
from scipy.signal import butter,sosfilt
out=Path(__file__).resolve().parent.parent/'src/assets/subterraneum/audio'

def band(x,sr,lo,hi):return sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),x,axis=0)
def bubble(sr,f,length,rise):
    t=np.arange(int(length*sr))/sr
    phase=2*np.pi*f*(t+rise*t*t/2)
    env=np.minimum(1,t/.002)*np.exp(-t/(length/4.5))
    return np.sin(phase)*env
def level(a,target_db,peak):
    g=min(10**(target_db/20)/np.sqrt(np.mean(a*a)),peak/np.max(np.abs(a)))
    return a*g
def write(name,a,sr):
    with wave.open(str(out/f'{name}.wav'),'wb') as f:
        f.setnchannels(1 if a.ndim==1 else a.shape[1]);f.setsampwidth(2);f.setframerate(sr)
        f.writeframes(np.rint(a*32767).astype('<i2').tobytes())

def spring():
    sr=24000;seconds=9.0;fade=.6;n=int((seconds+fade)*sr)
    rng=np.random.default_rng(1465)
    a=np.zeros((n,2))
    for ch in range(2):
        noise=rng.standard_normal(n)
        # the sheet of water, breathing slowly, and the deeper churn where it lands
        t=np.arange(n)/sr
        swell=1+.16*np.sin(2*np.pi*.73*t+ch)+.10*np.sin(2*np.pi*2.31*t+2*ch)+.07*np.sin(2*np.pi*5.9*t)
        a[:,ch]=band(noise,sr,900,5200)*.16*swell+band(rng.standard_normal(n),sr,180,620)*.20
    for _ in range(int(seconds*46)):
        f=float(np.exp(rng.uniform(np.log(420),np.log(2400))))
        b=bubble(sr,f,rng.uniform(.012,.055),rng.uniform(4,16))*rng.uniform(.10,.55)**1.4
        at=int(rng.integers(0,n-len(b)));pan=rng.uniform(.25,.75)
        a[at:at+len(b),0]+=b*(1-pan);a[at:at+len(b),1]+=b*pan
    k=int(fade*sr);w=(.5-.5*np.cos(np.linspace(0,np.pi,k)))[:,None]
    a=np.concatenate([a[k:-k],a[-k:]*(1-w)+a[:k]*w],axis=0)
    write('amb-spring',level(a,-27,.68),sr)

def plunge():
    sr=32000;n=int(1.55*sr);rng=np.random.default_rng(570334)
    t=np.arange(n)/sr
    a=band(rng.standard_normal(n),sr,160,5200)*np.minimum(1,t/.006)*np.exp(-t/.17)*.9
    a+=np.sin(2*np.pi*(84*t-30*t*t))*np.exp(-t/.14)*np.minimum(1,t/.004)*1.1
    # the spray coming down again
    a+=band(rng.standard_normal(n),sr,1400,6800)*np.exp(-((t-.42)/.19)**2)*.22
    for _ in range(90):
        at=rng.uniform(.05,1.2);f=float(np.exp(rng.uniform(np.log(220),np.log(1500))))
        b=bubble(sr,f,rng.uniform(.02,.09),rng.uniform(3,12))*rng.uniform(.06,.34)*(1-at/1.5)
        i=int(at*sr);j=min(n,i+len(b));a[i:j]+=b[:j-i]
    a[-int(.2*sr):]*=np.linspace(1,0,int(.2*sr))
    write('splash-dive',level(a,-19,.76),sr)

spring();plunge()
