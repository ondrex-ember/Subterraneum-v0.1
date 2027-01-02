/**
 * Dry, spatial jackdaw Foley. Inject the existing DungeonAudio AudioContext and
 * creature buses. No context, timers, background music or extra renderer.
 * Sample bank is optional; procedural Foley is the fallback for absent files.
 */
export const MONEDULA_SAMPLE_FILES = {
  contactA: 'monedula-contact-a.wav',
  contactB: 'monedula-contact-b.wav',
  warning: 'monedula-warning.wav',
  alarm: 'monedula-alarm.wav',
  wing: 'monedula-wing.wav',
  wingB: 'monedula-wing-b.wav',
  wingC: 'monedula-wing-c.wav',
  takeoff: 'monedula-takeoff.wav',
  landing: 'monedula-landing.wav',
  peck: 'monedula-peck.wav',
  pickup: 'monedula-pickup.wav',
} as const;
export type MonedulaCue = keyof typeof MONEDULA_SAMPLE_FILES;
export type MonedulaSampleBank = Partial<Record<MonedulaCue, AudioBuffer>>;
export type BirdFlight = 'flapping' | 'gliding' | 'perched' | 'grounded';
export interface BirdSpatial {
  gain:number; pan:number; occlusion:number; large:boolean;
}
export interface MonedulaAudioSource extends BirdSpatial {
  id:string; flight:BirdFlight; speed01:number; calling:boolean;
}
export interface MonedulaSelfMotion {
  id:string; flight:BirdFlight; speed01:number; calling?:boolean;
}
type Voice = { source:AudioBufferSourceNode; lowpass:BiquadFilterNode; gain:GainNode; pan:StereoPannerNode; end:number; id?:string; wing:boolean };
type Schedule = { wingAt:number; callAt:number; flight:BirdFlight };
const clamp = (x:number,lo=0,hi=1) => Number.isFinite(x) ? Math.min(hi,Math.max(lo,x)) : lo;
const selfSpatial:BirdSpatial = {gain:1,pan:0,occlusion:0,large:false};

/** Resolve URLs with the project's asset resolver. Existing context, optional files. */
export async function loadMonedulaSamples(
  ctx:AudioContext, resolve:(file:string)=>string, signal?:AbortSignal
):Promise<{bank:MonedulaSampleBank; missing:MonedulaCue[]}> {
  const bank:MonedulaSampleBank={}, missing:MonedulaCue[]=[];
  await Promise.all((Object.keys(MONEDULA_SAMPLE_FILES) as MonedulaCue[]).map(async cue=>{
    try {
      const r=await fetch(resolve(MONEDULA_SAMPLE_FILES[cue]),{signal});
      if(!r.ok)throw Error(String(r.status));
      bank[cue]=await ctx.decodeAudioData(await r.arrayBuffer());
    } catch { missing.push(cue); }
  }));
  return {bank,missing};
}

/** Generate intentionally quiet dry Foley only when the corresponding clip is absent. */
function synth(ctx:AudioContext, cue:MonedulaCue):AudioBuffer {
  const lengths:Record<MonedulaCue,number>={contactA:.27,contactB:.21,warning:.27,alarm:.55,wing:.16,wingB:.15,wingC:.14,takeoff:.48,landing:.32,peck:.085,pickup:.13};
  const dur=lengths[cue], rate=ctx.sampleRate;
  const b=ctx.createBuffer(1,Math.ceil(dur*rate),rate), data=b.getChannelData(0);
  let seed=(0x25bcfea4+Math.floor(dur*1000))|0, slow=0,fast=0, phase=0;
  let peak=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,q=t/dur;
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    const w=(seed>>>0)/4294967296*2-1;
    slow+=.075*(w-slow);fast+=.42*(w-fast);
    const tail=Math.min(1,(dur-t)/.018), head=Math.min(1,t/.004);
    let s=0;
    if(cue==='contactA'||cue==='contactB'||cue==='warning'||cue==='alarm'){
      const second=cue==='alarm'&&t>.29;
      const local=second?t-.29:t;
      const length=cue==='alarm'?.235:dur;
      const x=local/length;
      const env=x>=1?0:Math.pow(Math.max(0,Math.sin(Math.PI*x)),.7)*(1-.38*x);
      const f=(cue==='contactB'?1240:cue==='alarm'?910:cue==='warning'?970:1030)*(1.12-.32*clamp(x))+
        Math.sin(local*2*Math.PI*37)*38+slow*80;
      phase+=2*Math.PI*f/rate;
      // Irregular reed-like noisy call, not a pure oscillator beep.
      s=env*(.39*Math.sin(phase)+.23*Math.sin(2*phase+.3)+.09*Math.sin(3*phase)+.26*(fast-slow)+.08*w);
    }else if(cue==='wing'||cue==='wingB'||cue==='wingC'||cue==='takeoff'||cue==='landing'){
      const count=cue==='takeoff'?2:cue==='landing'?2:1;
      const z=q*count-Math.floor(q*count);
      const env=Math.pow(Math.max(0,Math.sin(Math.PI*z)),1.6);
      s=env*(.65*slow+.35*fast-.08*w)*(1-.35*q);
      if(cue==='landing'&&t>dur*.70){
        const p=t-dur*.70;
        s+=(.35*fast+.2*Math.sin(p*2*Math.PI*950))*Math.exp(-p*70);
      }
    }else{
      const k=cue==='pickup'?1:.86;
      s=k*Math.exp(-t*48)*(.65*(fast-slow)+.24*Math.sin(t*2*Math.PI*1890)+.11*Math.sin(t*2*Math.PI*720));
    }
    data[i]=s*head*tail;peak=Math.max(peak,Math.abs(data[i]));
  }
  if(peak>0)for(let i=0;i<data.length;i++)data[i]*=.72/peak;
  return b;
}

export class MonedulaAudio {
  private bank:MonedulaSampleBank={};
  private fallback:MonedulaSampleBank={};
  private schedules=new Map<string,Schedule>();
  private voices=new Set<Voice>();
  private active=true;private muted=false;private disposed=false;
  private alternate=false;private wingVariant=0;
  constructor(private ctx:AudioContext,private creatureInput:AudioNode,private selfInput:AudioNode=creatureInput,bank:MonedulaSampleBank={}){
    this.bank={...bank};
  }
  setSampleBank(bank:MonedulaSampleBank){if(!this.disposed)this.bank={...bank};}
  private ready(){return !this.disposed&&this.active&&!this.muted&&this.ctx.state==='running';}
  private buffer(cue:MonedulaCue){
    return this.bank[cue]??(this.fallback[cue]??=synth(this.ctx,cue));
  }
  private release(v:Voice){
    this.voices.delete(v);
    for(const n of [v.source,v.lowpass,v.gain,v.pan])try{n.disconnect()}catch{}
  }
  private stop(v:Voice, immediate=false){
    if(!this.voices.has(v))return;
    if(immediate){try{v.source.stop()}catch{};this.release(v);return}
    const now=this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(0,now,.008);
    try{v.source.stop(now+.035)}catch{this.release(v)}
  }
  private play(cue:MonedulaCue,at:BirdSpatial,self=false,id?:string,rateMul=1){
    if(!this.ready()||clamp(at.gain)<=.005||this.voices.size>=32)return;
    const c=this.ctx, now=c.currentTime, src=c.createBufferSource(), low=c.createBiquadFilter(),
      g=c.createGain(),p=c.createStereoPanner();
    const occ=clamp(at.occlusion), pitch=(at.large?.80:1)*(rateMul)*(.93+Math.random()*.14);
    src.buffer=this.buffer(cue);
    src.playbackRate.value=clamp(pitch,.55,1.55);
    low.type='lowpass';low.frequency.value=Math.max(420,8300*(1-.88*occ));low.Q.value=.55;
    const vol:Record<MonedulaCue,number>={contactA:.18,contactB:.18,warning:.21,alarm:.24,wing:.065,wingB:.065,wingC:.065,takeoff:.10,landing:.11,peck:.13,pickup:.10};
    g.gain.value=clamp(at.gain)*vol[cue]*(1-.62*occ)*(self?.68:1);
    p.pan.value=self?0:clamp(at.pan,-1,1);
    src.connect(low);low.connect(g);g.connect(p);p.connect(self?this.selfInput:this.creatureInput);
    const v:Voice={source:src,lowpass:low,gain:g,pan:p,end:now+src.buffer.duration/src.playbackRate.value,id,wing:cue==='wing'||cue==='wingB'||cue==='wingC'};
    this.voices.add(v);src.onended=()=>this.release(v);
    src.start(now);
  }
  private contact(spatial:BirdSpatial,self=false,id?:string){
    this.alternate=!this.alternate;
    this.play(this.alternate?'contactA':'contactB',spatial,self,id);
  }
  /** One source per actor; held player body is never mixed twice. */
  update(sources:readonly MonedulaAudioSource[], self:MonedulaSelfMotion|null){
    if(!this.ready()){this.clear();return}
    const now=this.ctx.currentTime;
    const unique=new Map<string,MonedulaAudioSource>();
    for(const s of sources)if(s.id!==self?.id&&s.gain>.008&&!unique.has(s.id))unique.set(s.id,s);
    const wanted=[...unique.values()].sort((a,b)=>b.gain-a.gain).slice(0,6);
    const ids=new Set(wanted.map(s=>s.id));
    if(self)ids.add('@self');
    for(const id of this.schedules.keys())if(!ids.has(id)){
      this.schedules.delete(id);
      for(const v of [...this.voices])if(v.id===id)this.stop(v,true);
    }
    const step=(s:MonedulaAudioSource, own:boolean)=>{
      let schedule=this.schedules.get(s.id);
      if(!schedule){schedule={wingAt:now,callAt:now+1.6+Math.random()*1.7,flight:s.flight};this.schedules.set(s.id,schedule);}
      if(schedule.flight==='flapping'&&s.flight!=='flapping'){
        for(const v of [...this.voices])if(v.id===s.id&&v.wing)this.stop(v);
      }
      schedule.flight=s.flight;
      if(s.flight==='flapping'&&now>=schedule.wingAt){
        const speed=clamp(s.speed01), hz=s.large?3.1+1.5*speed:4.1+1.6*speed;
        const wingCues=['wing','wingB','wingC'] as const;
        this.play(wingCues[this.wingVariant++%wingCues.length],s,own,s.id,.92+.16*speed);
        schedule.wingAt=now+1/hz; // Never catch up a backlog after pause.
      }else if(s.flight!=='flapping')schedule.wingAt=now;
      // Calling is an explicit ecological behavior, not a permanent noise loop.
      if(s.calling&&now>=schedule.callAt){
        this.contact(s,own,s.id);schedule.callAt=now+4+Math.random()*3;
      }
    };
    for(const s of wanted)step(s,false);
    if(self)step({...selfSpatial,id:'@self',flight:self.flight,speed01:self.speed01,calling:!!self.calling},true);
    for(const v of [...this.voices])if(now>v.end+.5)this.release(v);
  }
  /** The following hooks are fired once on real simulation events, not every frame. */
  warning(at:BirdSpatial){this.play('warning',at)}
  alarm(at:BirdSpatial){this.play('alarm',at)}
  call(at:BirdSpatial=selfSpatial,self=true){this.contact(at,self)}
  takeoff(at:BirdSpatial=selfSpatial,self=true){this.play('takeoff',at,self,self?'@self':undefined)}
  landing(at:BirdSpatial=selfSpatial,self=true){this.play('landing',at,self,self?'@self':undefined)}
  peck(at:BirdSpatial=selfSpatial,self=true){this.play('peck',at,self,self?'@self':undefined)}
  pickup(at:BirdSpatial=selfSpatial,self=true){this.play('pickup',at,self,self?'@self':undefined)}
  drop(at:BirdSpatial=selfSpatial,self=true){this.play('pickup',{...at,gain:at.gain*.65},self,self?'@self':undefined,.88)}
  setMuted(muted:boolean){this.muted=muted;if(muted)this.clear()}
  setActive(active:boolean){this.active=active;if(!active)this.clear()}
  clear(){for(const v of [...this.voices])this.stop(v,true);this.schedules.clear()}
  dispose(){if(this.disposed)return;this.disposed=true;this.clear();this.bank={};this.fallback={}}
}
