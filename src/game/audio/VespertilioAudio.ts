/** Procedural bat Foley. One existing DungeonAudio context only; no external samples.
 * Integrate into AudioMixer.creaturesInput / nearCreaturesInput; see docs. */
export interface BatAudioSource {
  id:string; gain:number; pan:number; occlusion:number;
  flying:boolean; large:boolean; calling:boolean;
}
interface WingVoice {
  noise:AudioBufferSourceNode; filter:BiquadFilterNode; pulse:GainNode;
  lfo:OscillatorNode; depth:GainNode; level:GainNode; pan:StereoPannerNode; nextCall:number;
}
export interface BatSelfMotion {flying:boolean;speed01:number;hanging:boolean}
const clamp=(x:number,lo=0,hi=1)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):lo;
export class VespertilioAudio {
  private voices=new Map<string,WingVoice>();
  private chirps=new Set<{osc:OscillatorNode;gain:GainNode;pan:StereoPannerNode}>();
  private noise:AudioBuffer; private self?:WingVoice; private nextSelfCall=0;
  private active=true;private muted=false;private disposed=false;
  constructor(private ctx:AudioContext,private creatureInput:AudioNode,private selfInput:AudioNode=creatureInput){
    this.noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*1.25),ctx.sampleRate);
    const data=this.noise.getChannelData(0);let seed=0x7e51b42d,low=0;
    for(let i=0;i<data.length;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const white=(seed>>>0)/4294967296*2-1;
      low=.83*low+.17*white;data[i]=low*.7+white*.12;
    }
  }
  private smooth(p:AudioParam,value:number,tc=.045){
    const t=this.ctx.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(value,t,tc);
  }
  private makeVoice(s:BatAudioSource,input:AudioNode):WingVoice{
    const c=this.ctx,noise=c.createBufferSource(),filter=c.createBiquadFilter(),
      pulse=c.createGain(),lfo=c.createOscillator(),depth=c.createGain(),level=c.createGain(),pan=c.createStereoPanner();
    noise.buffer=this.noise;noise.loop=true;filter.type='lowpass';filter.frequency.value=1800;filter.Q.value=.55;
    pulse.gain.value=.58;depth.gain.value=.34;lfo.type='sine';lfo.frequency.value=s.large?6.6:10.4;
    level.gain.value=0;pan.pan.value=clamp(s.pan,-1,1);
    noise.connect(filter);filter.connect(pulse);pulse.connect(level);level.connect(pan);pan.connect(input);
    lfo.connect(depth);depth.connect(pulse.gain);noise.start();lfo.start();
    return {noise,filter,pulse,lfo,depth,level,pan,nextCall:c.currentTime+.12};
  }
  private adjust(v:WingVoice,s:BatAudioSource,speed=.5,self=false){
    const occ=clamp(s.occlusion);
    this.smooth(v.lfo.frequency,(s.large?5.8:9.2)+(s.large?2.2:3.2)*clamp(speed));
    this.smooth(v.filter.frequency,Math.max(350,(s.large?1500:2400)*(1-.70*occ)));
    this.smooth(v.pan.pan,clamp(s.pan,-1,1));
    this.smooth(v.level.gain,s.flying?clamp(s.gain)*(self ? .055 : s.large ? .06 : .035)*(1-.5*occ):0);
  }
  private stopWing(v:WingVoice,immediate=false){
    const t=this.ctx.currentTime;
    this.smooth(v.level.gain,0,.025);
    const close=()=>{ for(const n of [v.noise,v.filter,v.pulse,v.lfo,v.depth,v.level,v.pan])try{n.disconnect()}catch{} };
    v.noise.onended=close;
    try{v.noise.stop(t+(immediate?0:.12));v.lfo.stop(t+(immediate?0:.12));}catch{close()}
    if(immediate)close();
  }
  private call(input:AudioNode,gain:number,pan:number,large:boolean,at:number,occ=0){
    if(this.disposed||!this.active||this.muted||this.ctx.state!=='running'||gain<=0||this.chirps.size>=16)return;
    const c=this.ctx,o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner();
    // Audibly pitch-shifted chirp, not actual ultrasound: gentle 1–5 kHz FM downsweep.
    const attenuation=1-.48*clamp(occ),start=(large?3900:5100)*attenuation,end=(large?1850:2600)*attenuation;
    const dur=large?.044:.032,t=Math.max(c.currentTime,at);
    o.type='sine';o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(clamp(gain,0,.045),t+.004);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    p.pan.value=clamp(pan,-1,1);o.connect(g);g.connect(p);p.connect(input);
    const h={osc:o,gain:g,pan:p};this.chirps.add(h);
    o.onended=()=>{this.chirps.delete(h);try{o.disconnect();g.disconnect();p.disconnect()}catch{}};
    o.start(t);o.stop(t+dur+.004);
  }
  /** Call from existing world/audio loop at 10–20 Hz. Exclude possessed actor from sources. */
  update(sources:readonly BatAudioSource[],selfMotion:BatSelfMotion|null){
    if(this.disposed)return;
    if(!this.active||this.muted||this.ctx.state!=='running'){this.clear();return}
    const now=this.ctx.currentTime,unique=new Map<string,BatAudioSource>();
    for(const s of sources)if(s.gain>.008&&!unique.has(s.id))unique.set(s.id,s);
    const wanted=[...unique.values()].sort((a,b)=>b.gain-a.gain).slice(0,6),ids=new Set(wanted.map(s=>s.id));
    for(const [id,v] of this.voices)if(!ids.has(id)){this.stopWing(v);this.voices.delete(id)}
    for(const s of wanted){
      let v=this.voices.get(s.id);if(!v){v=this.makeVoice(s,this.creatureInput);this.voices.set(s.id,v)}
      this.adjust(v,s);
      if(s.calling&&now>=v.nextCall){
        this.call(this.creatureInput,clamp(s.gain)*.030*(1-.45*clamp(s.occlusion)),s.pan,s.large,now,s.occlusion);
        v.nextCall=now+(s.flying?.40:.95)+(s.large?.13:0);
      }
    }
    if(selfMotion){
      const s:BatAudioSource={id:'self',gain:1,pan:0,occlusion:0,flying:selfMotion.flying&&!selfMotion.hanging,large:false,calling:!selfMotion.hanging};
      if(!this.self)this.self=this.makeVoice(s,this.selfInput);
      this.adjust(this.self,s,clamp(selfMotion.speed01),true);
      if(s.calling&&now>=this.nextSelfCall){this.call(this.selfInput,.016,0,false,now);this.nextSelfCall=now+.70}
    }else if(this.self){this.stopWing(this.self);this.self=undefined;this.nextSelfCall=0}
  }
  /** Successful explicit sonar action after cooldown. */
  echo(){this.call(this.selfInput,.031,0,false,this.ctx.currentTime)}
  /** Call once on actual provocation, not every AI tick. */
  alarm(gain:number,pan:number,large=true,occlusion=0){
    const t=this.ctx.currentTime;
    this.call(this.creatureInput,clamp(gain)*.04,pan,large,t,occlusion);
    this.call(this.creatureInput,clamp(gain)*.026,pan,large,t+.075,occlusion);
  }
  setMuted(muted:boolean){this.muted=muted;if(muted)this.clear()}
  setActive(active:boolean){this.active=active;if(!active)this.clear()}
  /** Use on scene/floor change, menu, hidden tab, game over. */
  clear(){
    for(const v of this.voices.values())this.stopWing(v,true);this.voices.clear();
    if(this.self){this.stopWing(this.self,true);this.self=undefined}
    this.nextSelfCall=0;
    for(const k of [...this.chirps]){
      try{k.osc.stop()}catch{};try{k.gain.disconnect();k.pan.disconnect();k.osc.disconnect()}catch{}
      this.chirps.delete(k);
    }
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.clear()}
}
