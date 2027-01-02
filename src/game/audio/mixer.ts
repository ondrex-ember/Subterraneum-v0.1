import { AudioBus, AudioSettings, normalizeSettings } from './catalog';
import type { SoundPosition } from './events';
import type { Direction, LocationId } from '../types';
import type {AcousticRoom} from './acoustics';

export interface VoiceOptions {
  bus:AudioBus; gain:number; delay?:number; rate?:number; pan?:number;
  position?:SoundPosition; loop?:boolean; loopStart?:number; loopEnd?:number;
  fadeIn?:number;near?:boolean;priority?:number;lowpass?:number;loopPhase?:number;
}
export interface Voice {
  setGain(gain:number,seconds?:number):void;
  setRate(rate:number):void;
  setPan(pan:number):void;
  setLowpass(hz:number):void;
  stop(fade?:number):void;
  readonly loop:boolean;
  readonly priority:number;
}
const finite=(v:number|undefined,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?v:fallback;
const floorClamp=(n:number)=>Math.max(0,Math.min(1.8,n));
export function directionVector(dir:Direction):{x:number;z:number} {
  return [{x:0,z:-1},{x:1,z:0},{x:0,z:1},{x:-1,z:0}][dir];
}
export const ROOM_PROFILES={
  [-1]:{cellar:.14,crypt:.09,lowpass:17500},
  0:{cellar:0,crypt:0,lowpass:19000},
  1:{cellar:.19,crypt:0,lowpass:16500},
  2:{cellar:0,crypt:.26,lowpass:14000},
  3:{cellar:.1,crypt:.32,lowpass:12800},
  5:{cellar:0,crypt:.26,lowpass:14000},
} as const;

/** Original synthetic impulse response models early wall reflections + diffuse decaying air.
 * Not a recording or a music source. Stable seed and no game RNG coupling. */
export function createStoneImpulse(ctx:BaseAudioContext,seconds:number,decay:number,seed=918):AudioBuffer {
  const count=Math.floor(ctx.sampleRate*seconds), out=ctx.createBuffer(2,count,ctx.sampleRate);
  let rng=seed>>>0;
  const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296*2-1;};
  for(let ch=0;ch<2;ch++){
    const a=out.getChannelData(ch);let low=0;
    const early=[.008,.019,.033,.049,.067].map((t,i)=>({n:Math.round((t+ch*.0017)*ctx.sampleRate),v:(i%2?-1:1)*.39*Math.pow(.68,i)}));
    for(let i=0;i<count;i++){
      const t=i/ctx.sampleRate;
      low=low*.78+rand()*.22;
      const tail=t>.019?Math.exp(-(t-.019)*decay)*Math.min(1,(t-.019)*32):0;
      a[i]=low*tail*.10;
    }
    for(const e of early)if(e.n<count)a[e.n]+=e.v;
  }
  return out;
}

/** One context, four independently adjustable buses. Foley and creatures feed a shared
 * pair of room convolution sends; environment beds and score deliberately stay dry. */
const OPEN_AIR=19500,UNDER_WATER=520;
export class AudioMixer {
  private readonly master:GainNode;
  private readonly audibleGate:GainNode;
  private readonly buses:Record<AudioBus,GainNode>;
  private readonly roomSend:Record<'cellar'|'crypt',GainNode>;
  private readonly nearBuses:Record<'foley'|'creatures',GainNode>;
  private readonly nearRoom:GainNode;
  private readonly ambienceFilter:BiquadFilterNode;
  private roomCutoff=19000;
  private stress=0;
  private readonly rooms:ConvolverNode[];
  private readonly limiter:DynamicsCompressorNode;
  private readonly analyser:AnalyserNode;
  private readonly voices=new Set<Voice>();
  private readonly owned:AudioNode[];
  private settings:AudioSettings;
  private disposed=false;
  private combat=false;
  private readonly sample:Float32Array<ArrayBuffer>;
  private readonly water:BiquadFilterNode;

  constructor(readonly ctx:AudioContext,settings:AudioSettings) {
    this.settings=normalizeSettings(settings);
    this.master=ctx.createGain();
    this.audibleGate=ctx.createGain();this.audibleGate.gain.value=0;
    this.limiter=ctx.createDynamicsCompressor();
    this.limiter.threshold.value=-6;this.limiter.knee.value=5;this.limiter.ratio.value=5;
    this.limiter.attack.value=.002;this.limiter.release.value=.10;
    // Transparent below 0.85; only catches accidental summed peaks.
    const safety=ctx.createWaveShaper();
    const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){
      const x=i/(curve.length-1)*2-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.85?a:.85+.14*Math.tanh((a-.85)/.14));
    }
    safety.curve=curve;safety.oversample='2x';
    this.analyser=ctx.createAnalyser();this.analyser.fftSize=1024;
    this.sample=new Float32Array(this.analyser.fftSize);
    // Under water everything, the effects and the music alike, comes through this one filter
    this.water=ctx.createBiquadFilter();this.water.type='lowpass';this.water.frequency.value=OPEN_AIR;this.water.Q.value=.6;
    this.master.connect(this.water);this.water.connect(this.audibleGate);this.audibleGate.connect(this.limiter);this.limiter.connect(safety);safety.connect(this.analyser);this.analyser.connect(ctx.destination);
    this.buses={foley:ctx.createGain(),ambience:ctx.createGain(),creatures:ctx.createGain(),music:ctx.createGain()};
    this.ambienceFilter=ctx.createBiquadFilter();this.ambienceFilter.type="lowpass";this.ambienceFilter.frequency.value=19000;this.ambienceFilter.Q.value=.55;
    for(const [bus,node] of Object.entries(this.buses))node.connect(bus==="ambience"?this.ambienceFilter:this.master);
    this.ambienceFilter.connect(this.master);
    // Ear-level combat Foley stays direct, not attenuated by an HRTF source 3 m
    // away and not washed out by the room. It still obeys the corresponding slider.
    this.nearBuses={foley:ctx.createGain(),creatures:ctx.createGain()};
    this.nearRoom=ctx.createGain();this.nearRoom.gain.value=.18;
    Object.values(this.nearBuses).forEach(n=>{n.connect(this.master);n.connect(this.nearRoom);});
    this.roomSend={cellar:ctx.createGain(),crypt:ctx.createGain()};
    this.roomSend.cellar.gain.value=0;this.roomSend.crypt.gain.value=0;
    const cellar=ctx.createConvolver();cellar.buffer=createStoneImpulse(ctx,1.05,6.1,19);
    const crypt=ctx.createConvolver();crypt.buffer=createStoneImpulse(ctx,1.9,3.8,53);
    this.rooms=[cellar,crypt];
    this.roomSend.cellar.connect(cellar);this.roomSend.crypt.connect(crypt);
    this.nearRoom.connect(this.roomSend.cellar);this.nearRoom.connect(this.roomSend.crypt);
    cellar.connect(this.master);crypt.connect(this.master);
    for(const bus of [this.buses.foley,this.buses.creatures]){
      bus.connect(this.roomSend.cellar);bus.connect(this.roomSend.crypt);
    }
    this.owned=[this.water,this.master,this.audibleGate,this.limiter,safety,this.analyser,...Object.values(this.buses),this.ambienceFilter,...Object.values(this.nearBuses),this.nearRoom,...Object.values(this.roomSend),...this.rooms];
    this.applySettings(this.settings,true);
  }
  /** The original soundtrack has its own stereo graph, sharing the existing music fader and limiter. */
  get musicInput():AudioNode{return this.buses.music;}
  applySettings(settings:AudioSettings,immediate=false):void {
    this.settings=normalizeSettings(settings);
    const t=this.ctx.currentTime;
    const set=(p:AudioParam,v:number)=>{p.cancelScheduledValues(t);if(immediate)p.setValueAtTime(v,t);else p.setTargetAtTime(v,t,.035);};
    set(this.master.gain,this.settings.muted?0:this.settings.master);
    for(const key of Object.keys(this.buses) as AudioBus[]) set(this.buses[key].gain,this.settings[key]*(key==='ambience'&&this.combat ? .48 : 1));
    set(this.nearBuses.foley.gain,this.settings.foley);set(this.nearBuses.creatures.gain,this.settings.creatures);
  }
  setCombat(active:boolean):void {
    if(this.combat===active)return;this.combat=active;
    this.buses.ambience.gain.setTargetAtTime(this.settings.ambience*(active ? .48 : 1),this.ctx.currentTime,.11);
  }
  setAudible(active:boolean):void {
    const t=this.ctx.currentTime;this.audibleGate.gain.setTargetAtTime(active?1:0,t,.018);
  }
  setRoom(floor:LocationId,profile?:AcousticRoom):void {
    const p=profile??(ROOM_PROFILES as Record<number,{cellar:number;crypt:number;lowpass:number}>)[floor]??ROOM_PROFILES[2],t=this.ctx.currentTime;
    this.roomSend.cellar.gain.setTargetAtTime(p.cellar,t,.22);
    this.roomSend.crypt.gain.setTargetAtTime(p.crypt,t,.22);
    this.nearRoom.gain.setTargetAtTime(.15+p.crypt*.40,t,.22);
    this.roomCutoff=p.lowpass;this.updateAmbienceFilter();
  }
  setSomatic(stress:number):void{
    this.stress=Math.max(0,Math.min(1,stress));this.updateAmbienceFilter();
  }
  private updateAmbienceFilter():void{
    this.ambienceFilter.frequency.setTargetAtTime(this.roomCutoff*(1-this.stress*.72),this.ctx.currentTime,.30);
  }
  setListener(x:number,y:number,dir:Direction):void {
    const l=this.ctx.listener, v=directionVector(dir),t=this.ctx.currentTime;
    if(l.positionX&&l.forwardX){
      l.positionX.setTargetAtTime((x+.5)*3,t,.055); l.positionY.setTargetAtTime(1.46,t,.055);
      l.positionZ.setTargetAtTime((y+.5)*3,t,.055);
      l.forwardX.setTargetAtTime(v.x,t,.055);l.forwardY.setTargetAtTime(0,t,.055);l.forwardZ.setTargetAtTime(v.z,t,.055);
      l.upX.setTargetAtTime(0,t,.055);l.upY.setTargetAtTime(1,t,.055);l.upZ.setTargetAtTime(0,t,.055);
    }else{
      l.setPosition((x+.5)*3,1.46,(y+.5)*3);l.setOrientation(v.x,0,v.z,0,1,0);
    }
  }
  play(buffer:AudioBuffer,opt:VoiceOptions):Voice|null {
    if(this.disposed||this.ctx.state==='closed'||buffer.length===0)return null;
    // Bound polyphony and never evict beds or music to fit a footstep.
    const shots=[...this.voices].filter(v=>!v.loop);
    const priority=finite(opt.priority,1);
    if(!opt.loop&&shots.length>=30){
      const weakest=shots.reduce((a,b)=>a.priority<=b.priority?a:b);
      if(weakest.priority>priority)return null;
      weakest.stop(.012);
    }
    const ctx=this.ctx, src=ctx.createBufferSource(), gain=ctx.createGain();
    src.buffer=buffer;src.loop=!!opt.loop;
    src.playbackRate.value=Math.max(.5,Math.min(2,finite(opt.rate,1)));
    if(src.loop){
      const start=Math.max(0,Math.min(buffer.duration-.01,finite(opt.loopStart,0)));
      const end=Math.min(buffer.duration,finite(opt.loopEnd,buffer.duration));
      src.loopStart=start;src.loopEnd=end>start+.01?end:buffer.duration;
    }
    const nodes:AudioNode[]=[src,gain]; let route:AudioNode=gain;
    let voiceFilter:BiquadFilterNode|undefined;let stereo:StereoPannerNode|undefined;
    if(!opt.near&&opt.lowpass&&Number.isFinite(opt.lowpass)){
      const filter=voiceFilter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=Math.max(350,Math.min(20000,opt.lowpass));filter.Q.value=.5;
      route.connect(filter);route=filter;nodes.push(filter);
    }
    // World position in tile units; 3 m per tile, positive map Y = positive world Z.
    if(opt.position&&!opt.near){
      const p=ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';
      p.refDistance=3.0;p.maxDistance=30;p.rolloffFactor=.70;
      const {x,y,z}=opt.position;
      if(p.positionX){p.positionX.value=(x+.5)*3;p.positionY.value=z??1.05;p.positionZ.value=(y+.5)*3;}
      else p.setPosition((x+.5)*3,z??1.05,(y+.5)*3);
      route.connect(p);route=p;nodes.push(p);
    }else if(typeof ctx.createStereoPanner==='function'&&opt.pan!==undefined){
      const p=stereo=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,opt.pan));route.connect(p);route=p;nodes.push(p);
    }
    src.connect(gain);
    route.connect(opt.near&&(opt.bus==='foley'||opt.bus==='creatures')?this.nearBuses[opt.bus]:this.buses[opt.bus]);
    const now=ctx.currentTime,when=now+Math.max(0,Math.min(3,finite(opt.delay,0)));
    const dest=floorClamp(opt.gain),fade=Math.max(.001,finite(opt.fadeIn,opt.loop ? .012 : .003));
    gain.gain.value=0;gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(dest,when+fade);
    let stopped=false;let ended=false;
    const cleanup=()=>{if(ended)return;ended=true;this.voices.delete(voice);src.onended=null;nodes.forEach(n=>{try{n.disconnect();}catch{/* already disconnected */}});};
    const voice:Voice={
      loop:!!opt.loop,priority,
      setGain:(value,seconds=.08)=>{
        if(stopped||ended)return;
        const t=ctx.currentTime;
        gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(floorClamp(value),t,Math.max(.01,seconds/3));
      },
      setPan:(value)=>{if(!stopped&&!ended&&stereo)stereo.pan.setTargetAtTime(Math.max(-1,Math.min(1,finite(value,0))),ctx.currentTime,.075);},
      setRate:(value)=>{if(!stopped&&!ended)src.playbackRate.setTargetAtTime(Math.max(.5,Math.min(2,finite(value,1))),ctx.currentTime,.12);},
      setLowpass:(value)=>{if(!stopped&&!ended&&voiceFilter)voiceFilter.frequency.setTargetAtTime(Math.max(350,Math.min(20000,finite(value,2800))),ctx.currentTime,.12);},
      stop:(seconds=.035)=>{
        if(stopped||ended)return;stopped=true;
        const t=ctx.currentTime,fadeTime=Math.max(.004,seconds);
        gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,Math.max(.002,fadeTime/4));
        try{src.stop(t+fadeTime);}catch{cleanup();}
        // Immediately remove from active registry; onended still disconnects graph.
        this.voices.delete(voice);
      }
    };
    this.voices.add(voice);src.onended=cleanup;
    try{src.start(when,src.loop?src.loopStart+(src.loopEnd-src.loopStart)*Math.max(0,Math.min(.999,finite(opt.loopPhase,0))):0);}catch{cleanup();return null;}
    return voice;
  }
  get creaturesInput():AudioNode{return this.buses.creatures;}
  get nearCreaturesInput():AudioNode{return this.nearBuses.creatures;}
  get ambienceInput(): AudioNode { return this.buses.ambience; }
  /** The ears go under the surface and come out again. */
  setUnderwater(on:boolean):void {this.water.frequency.setTargetAtTime(on?UNDER_WATER:OPEN_AIR,this.ctx.currentTime,.06);}
  stopShots(fade=.035):void {for(const v of [...this.voices])if(!v.loop)v.stop(fade);}
  stopAll(fade=.035):void {for(const v of [...this.voices])v.stop(fade);}
  diagnostics(){
    this.analyser.getFloatTimeDomainData(this.sample);
    let peak=0,sum=0;
    for(const a of this.sample){const n=Math.abs(a);peak=Math.max(peak,n);sum+=a*a;}
    return {voices:[...this.voices].filter(v=>!v.loop).length,loops:[...this.voices].filter(v=>v.loop).length,peak,rms:Math.sqrt(sum/this.sample.length),
      buses:{...this.settings},combat:this.combat,ambienceGain:this.buses.ambience.gain.value,ambienceCutoff:this.ambienceFilter.frequency.value,room:{cellar:this.roomSend.cellar.gain.value,crypt:this.roomSend.crypt.gain.value,near:this.nearRoom.gain.value}};
  }
  dispose():void {
    if(this.disposed)return;this.disposed=true;this.stopAll(.005);
    this.owned.forEach(n=>{try{n.disconnect();}catch{/* already disconnected */}});
  }
}
