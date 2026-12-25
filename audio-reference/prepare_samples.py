"""Reproducible extraction of original Sound Foley reels; no new music synthesis.
Run from any folder with Python + NumPy + SciPy. All five WAV originals are in raw/.
Runtime game does not require either Python dependencies or raw recordings.
"""
from pathlib import Path
import math, json, wave
import numpy as np
from scipy.signal import butter,sosfiltfilt,resample_poly,welch
root=Path(__file__).resolve().parent
out=root.parent/'src/assets/subterraneum/audio';out.mkdir(parents=True,exist_ok=True)
report={}
def read(key):
    with wave.open(str(root/'raw'/f'{key}.wav'),'rb') as f:
        sr=f.getframerate();n=f.getnchannels()
        if f.getsampwidth()!=2:raise ValueError('Expected PCM16 original')
        a=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float64).reshape(-1,n)/32768
    return a,sr
def process(a,sr,target_sr,mono):
    if mono:a=a.mean(1,keepdims=True)
    a=sosfiltfilt(butter(2,45,fs=sr,btype='highpass',output='sos'),a,axis=0)
    g=math.gcd(sr,target_sr)
    return resample_poly(a,target_sr//g,sr//g,axis=0)
def rms(a):return float(np.sqrt(np.mean(a*a)))
def db(x):return round(20*math.log10(max(1e-10,x)),2)
def write(name,a,sr,notes):
    p=out/f'{name}.wav';peak=float(np.max(abs(a)))
    if not np.all(np.isfinite(a)) or peak>.96 or rms(a)<1e-6:raise ValueError(f'Bad audio {name}')
    with wave.open(str(p),'wb') as f:
        f.setnchannels(a.shape[1]);f.setsampwidth(2);f.setframerate(sr)
        f.writeframes(np.rint(a*32767).astype('<i2').tobytes())
    report[name]={'seconds':round(len(a)/sr,3),'sample_rate':sr,'channels':a.shape[1],'peak_dbfs':db(peak),'rms_dbfs':db(rms(a)),**notes}
def one(name,source,span,target=-25):
    a,sr=source;start,end=span;a=a[round(start*sr):round(end*sr)]
    a=process(a,sr,32000,True);sr=32000
    # Find actual transient with 10ms RMS, including quiet tails and breath.
    n=sr//100;count=len(a)//n;power=np.sqrt(np.mean(a[:count*n].reshape(count,n,-1)**2,axis=(1,2)))
    threshold=max(10**(-82/20),float(np.max(power))*10**(-38/20))
    indices=np.flatnonzero(power>=threshold)
    if not len(indices):raise ValueError(f'No event in {name}')
    lo=max(0,int(indices[0]*n)-int(.028*sr));hi=min(len(a),int((indices[-1]+1)*n)+int(.10*sr))
    a=a[lo:hi].copy()
    # Level the loudest active part, not the intentionally silent gaps. Retain the transient.
    active_rms=float(np.quantile(power[indices],.72))
    gain=min(10**(target/20)/max(active_rms,1e-7),.76/max(np.max(abs(a)),1e-7),10**(43/20))
    a*=gain
    f=min(int(.009*sr),len(a)//4);tail=min(int(.045*sr),len(a)//4)
    if f:a[:f]*=np.linspace(0,1,f)[:,None]
    if tail:a[-tail:]*=np.linspace(1,0,tail)[:,None]
    write(name,a,sr,{'source_span':span,'active_rms_before_dbfs':db(active_rms),'gain_db':db(gain)})
def loop(name,source,span,target=-29):
    a,sr=source;start,end=span;a=a[round(start*sr):round(end*sr)]
    a=process(a,sr,24000,False);sr=24000
    # Equal-slope overlap seam. Retain a continuous buffer and no deliberate silence.
    n=round(.55*sr);w=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
    a=np.concatenate([a[n:-n],a[-n:]*(1-w)+a[:n]*w],axis=0)
    g=min(10**(target/20)/rms(a),.68/np.max(abs(a)),10**(46/20));a*=g
    seam=float(np.max(abs(a[0]-a[-1])))
    f,p=welch(a.mean(axis=1),sr,nperseg=4096)
    peak_bins=np.argsort(p)[-4:][::-1]
    write(name,a,sr,{'source_span':span,'gain_db':db(g),'seam_difference':round(seam,6),'top_frequency_bins_hz':[round(float(f[i]),1) for i in peak_bins]})
s=read('steps')
for i,name in enumerate([f'step-{kind}-{n}' for kind in ['stone','soil','water'] for n in [1,2,3]]):
    one(name,s,(max(0,i*2-.12),i*2+1.30),-23)
s=read('mechanisms')
for name,span,target in [
 ('gate-open',(0,2.4),-21),('stone-slide',(2.55,4.7),-22),('rummage',(5.8,8.48),-29),
 ('pivot-stone',(8.6,10.2),-25),('chalk',(11.7,14.4),-29),('bandage',(14.55,16.3),-28),
 ('torch-ignite',(17.6,19.5),-25),('hatch',(20.5,22.2),-22),('gate-locked',(23.45,25.3),-24)]:
    one(name,s,span,target)
s=read('combat')
for i,(name,target) in enumerate([
    ('flail-swing',-24),('dagger-swing',-25),('flail-impact',-20),('dagger-impact',-22),
    ('shield-raise',-24),('shield-impact',-20),('wolf-growl',-23),('breath',-27)]):
    one(name,s,(max(0,i*3-.40),min(24,i*3+2.35)),target)
s=read('extras')
for i,(name,target) in enumerate([('smoke-fizz',-25),('cough',-24),('torch-out',-30),('body-fall',-22),('boot-bump',-27),('cloth-shift',-29)]):
    one(name,s,(max(0,i*3-.16),i*3+2.15),target)
s=read('ambience')
for name,span,target in [('amb-cellar',(1.0,11.6),-29),('amb-crypt',(12.4,23.5),-29),
                         ('amb-grove',(24.4,35.6),-28),('amb-torch',(36.4,47.65),-29)]:
    loop(name,s,span,target)
(root/'sample-analysis.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(f'{len(report)} clips, total {sum(x.stat().st_size for x in out.glob("*.wav"))/1e6:.2f} MB')
for name,d in report.items():print(f"{name:16s} {d['seconds']:5.2f}s  peak {d['peak_dbfs']:6.1f} dBFS  RMS {d['rms_dbfs']:6.1f} dBFS"+(f"  seam {d['seam_difference']:.6f}" if 'seam_difference' in d else ''))
