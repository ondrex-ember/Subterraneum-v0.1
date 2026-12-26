import {MUSICA_DURATION,MUSICA_NOTES,musicMovement,musicPosition,type Instrument,type MusicNote} from './musicaScore';

/** Original Web Audio instrument bank; no samples, downloads or copyrighted score. */
const hz=(m:number)=>440*Math.pow(2,(m-69)/12);
const waveHarmonics:Record<'lute'|'harp'|'viol'|'cello'|'flute'|'choir',number[]>={
 lute:[1,.62,.34,.15,.07,.17,.08,.04,.055,.022,.035,.02],
 harp:[1,.38,.20,.095,.075,.04,.033,.019,.012],
 viol:[1,.36,.25,.19,.12,.08,.095,.042,.044,.024,.021,.015],
 cello:[1,.64,.34,.19,.16,.095,.065,.045,.02,.018,.012],
 flute:[1,.16,.18,.065,.033,.021,.009],
 choir:[1,.23,.09,.19,.17,.051,.035,.016,.010,.008,.004],
};
type Tonal=keyof typeof waveHarmonics;
const isTonal=(i:Instrument):i is Tonal=>i!=='bell'&&i!=='drum';
type Voice={stop:()=>void};
function chapelImpulse(ctx:BaseAudioContext){
 const rate=ctx.sampleRate,n=Math.max(1,Math.floor(rate*2.7)),b=ctx.createBuffer(2,n,rate);
 let seed=873421;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 for(let ch=0;ch<2;ch++){
  const a=b.getChannelData(ch);let low=0;
  for(let i=0;i<n;i++){
   const t=i/rate;low=.76*low+.24*random();
   a[i]=t<.023?0:low*Math.min(1,(t-.023)*23)*Math.exp(-t*3.2)*.24;
  }
  for(const [i,t] of [.029,.046,.071,.104,.139,.191].entries()){
   const k=Math.round((t+ch*.003)*rate);if(k<n)a[k]+=(i%2?-1:1)*.27*Math.pow(.74,i);
  }
 }
 return b;
}
export class MusicaSynth {
 private readonly input:GainNode;
 private readonly exit:GainNode;
 private readonly nodes:AudioNode[];
 private readonly reverb:ConvolverNode;
 private readonly wet:GainNode;
 private readonly waves=new Map<Tonal,PeriodicWave>();
 private readonly voices=new Set<Voice>();
 private readonly noise:AudioBuffer;
 constructor(private readonly ctx:BaseAudioContext,destination:AudioNode){
  this.input=ctx.createGain();this.exit=ctx.createGain();
  const eq=ctx.createBiquadFilter();eq.type='highpass';eq.frequency.value=40;eq.Q.value=.55;
  const tone=ctx.createBiquadFilter();tone.type='highshelf';tone.frequency.value=4600;tone.gain.value=-2.5;
  this.reverb=ctx.createConvolver();this.reverb.buffer=chapelImpulse(ctx);
  this.wet=ctx.createGain();this.wet.gain.value=.29;
  const dry=ctx.createGain();dry.gain.value=.85;
  this.input.connect(eq);eq.connect(tone);tone.connect(dry);dry.connect(this.exit);
  tone.connect(this.reverb);this.reverb.connect(this.wet);this.wet.connect(this.exit);this.exit.connect(destination);
  this.exit.gain.value=.90;
  this.nodes=[this.input,this.exit,eq,tone,this.reverb,this.wet,dry];
  const n=Math.floor(ctx.sampleRate*.70);this.noise=ctx.createBuffer(1,n,ctx.sampleRate);
  const a=this.noise.getChannelData(0);let r=9185,low=0;
  for(let i=0;i<n;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;low=.38*low+.62*(r/4294967296*2-1);a[i]=low;}
  for(const key of Object.keys(waveHarmonics) as Tonal[]){
   const imag=new Float32Array(waveHarmonics[key].length+1);imag.set(waveHarmonics[key],1);
   this.waves.set(key,ctx.createPeriodicWave(new Float32Array(imag.length),imag));
  }
 }
 setLevel(level:number,seconds=.25){const t=this.ctx.currentTime;this.exit.gain.cancelScheduledValues(t);this.exit.gain.setTargetAtTime(level,t,Math.max(.009,seconds/3));}
 get voiceCount(){return this.voices.size;}
 play(note:MusicNote,when:number,elapsed=0){
  const ctx=this.ctx,inst=note.instrument,duration=note.duration-elapsed;
  if(duration<=.02)return;
  const t=Math.max(when,ctx.currentTime),f=hz(note.pitch),velocity=note.velocity;
  const gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
  pan.pan.value=note.pan;
  filter.type='lowpass';filter.Q.value=.55;
  gain.connect(filter);filter.connect(pan);pan.connect(this.input);
  const nodes:AudioNode[]=[gain,filter,pan],sources:AudioScheduledSourceNode[]=[];
  const osc=(freq:number,amplitude:number,type:OscillatorType='sine',periodic?:PeriodicWave,detune=0)=>{
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;if(periodic)o.setPeriodicWave(periodic);
    o.frequency.value=freq;o.detune.value=detune;g.gain.value=amplitude;o.connect(g);g.connect(gain);nodes.push(o,g);sources.push(o);return {o,g};
  };
  const amp=gain.gain;const peak=Math.max(.0001,velocity);amp.value=0;
  let release=.40;
  if(isTonal(inst)){
   const wav=this.waves.get(inst)!;
   if(inst==='lute'||inst==='harp'){
    const harp=inst==='harp';
    osc(f,.89,'sine',wav,-2);osc(f,.12,'sine',wav,4);
    // Initial finger/string impact is quickly damped; resonance gives it a wooden body.
    const bod=osc(f*2,.09,'sine');bod.g.gain.setValueAtTime(.09,t);bod.g.gain.exponentialRampToValueAtTime(.001,t+.09);
    filter.frequency.setValueAtTime(Math.min(7000,f*(harp?9:10)+800),t);
    filter.frequency.exponentialRampToValueAtTime(Math.min(4200,f*(harp?5.1:3.1)+350),t+.25);
    release=harp?.55:.26;
    amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+.008);
    const decay=Math.min(duration+.10,harp?1.6:.85);
    amp.exponentialRampToValueAtTime(Math.max(.0001,peak*.08),t+Math.max(.018,decay));
    amp.exponentialRampToValueAtTime(.0001,t+Math.max(decay+.025,duration+release));
   }else{
    const flute=inst==='flute',choir=inst==='choir',cello=inst==='cello';
    const a=osc(f,flute?1:.73,'sine',wav,-1.7);
    if(!flute)osc(f,.30,'sine',wav,choir?6.2:3.9);
    const vibrato=ctx.createOscillator(),depth=ctx.createGain();vibrato.frequency.value=flute?4.7:choir?3.8:5.15;
    depth.gain.setValueAtTime(0,t);depth.gain.setTargetAtTime(flute?7:choir?2.5:9,t+.18,.22);
    vibrato.connect(depth);depth.connect(a.o.detune);nodes.push(vibrato,depth);sources.push(vibrato);
    if(flute||cello){
     const n=ctx.createBufferSource(),bg=ctx.createGain(),bp=ctx.createBiquadFilter();n.buffer=this.noise;n.loop=true;
     bp.type='bandpass';bp.frequency.value=flute?1550:570;bp.Q.value=1.1;
     bg.gain.value=flute?.035:.016;n.connect(bp);bp.connect(bg);bg.connect(gain);nodes.push(n,bp,bg);sources.push(n);
    }
    const attack=Math.min(duration*.43,flute?.075:choir?.28:cello?.20:.13);
    release=flute?.24:choir?.66:cello?.5:.48;
    filter.frequency.value=flute?Math.min(3900,f*5+480):choir?1850:cello?1650:2850;
    amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+Math.max(.012,attack));
    amp.linearRampToValueAtTime(peak*(choir?.84:.74),t+Math.max(attack+.001,duration*.66));
    amp.linearRampToValueAtTime(peak*.70,t+duration);amp.exponentialRampToValueAtTime(.0001,t+duration+release);
   }
  }else if(inst==='bell'){
   filter.frequency.value=4200;release=.90;
   for(const [i,[ratio,weight]] of [[1,.66],[2.005,.19],[2.77,.075],[4.12,.05],[5.41,.026]].entries()){
    const s=osc(f*ratio,weight);
    s.g.gain.setValueAtTime(weight,t);s.g.gain.exponentialRampToValueAtTime(.0001,t+Math.min(duration+release,3.8/(1+i*.7)));
   }
   amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+.013);
   amp.exponentialRampToValueAtTime(.0001,t+duration+release);
  }else{
   filter.frequency.value=650;release=.12;
   const beat=osc(110,.85);beat.o.frequency.setValueAtTime(110,t);beat.o.frequency.exponentialRampToValueAtTime(45,t+.16);
   const n=ctx.createBufferSource(),ng=ctx.createGain();n.buffer=this.noise;n.loop=true;
   ng.gain.setValueAtTime(.16,t);ng.gain.exponentialRampToValueAtTime(.001,t+.095);n.connect(ng);ng.connect(gain);nodes.push(n,ng);sources.push(n);
   amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+.008);amp.exponentialRampToValueAtTime(.0001,t+Math.min(duration+release,.49));
  }
  const end=t+duration+release+.05;
  let ended=false;
  const cleanup=()=>{if(ended)return;ended=true;this.voices.delete(voice);for(const n of nodes){try{n.disconnect();}catch{}}};
  const voice:Voice={stop:()=>{
    if(ended)return;
    const now=ctx.currentTime;try{amp.cancelScheduledValues(now);amp.setTargetAtTime(.0001,now,.018);}catch{}
    for(const s of sources){try{s.stop(now+.08);}catch{}}
    this.voices.delete(voice);
  }};
  this.voices.add(voice);
  sources[0].onended=cleanup;
  for(const s of sources){try{s.start(t);s.stop(end);}catch{cleanup();}}
 }
 stopAll(){for(const v of [...this.voices])v.stop();}
 dispose(){this.stopAll();for(const n of this.nodes){try{n.disconnect();}catch{}}}
}
export interface MusicSnapshot {enabled:boolean;playing:boolean;position:number;duration:number;movement:string;unlocked:boolean}
export function scoreSnapshot(enabled:boolean,playing:boolean,position:number,unlocked:boolean):MusicSnapshot{
 return {enabled,playing,position:musicPosition(position),duration:MUSICA_DURATION,movement:musicMovement(musicPosition(position)),unlocked};
}
/** Clocked lookahead scheduler. Only the next 220 ms are queued, so mobile memory
 * stays bounded and gameplay never needs to decode a 10-minute stereo AudioBuffer. */
export class MusicaTransport{
 private readonly synth:MusicaSynth;
 private timer:ReturnType<typeof setInterval>|null=null;
 private anchor=0;
 private offset=0;
 private index=0;
 private cycle=0;
 private active=false;
 private level=.9;
 constructor(private readonly ctx:AudioContext,destination:AudioNode){
  this.synth=new MusicaSynth(ctx,destination);
 }
 get playing(){return this.active&&this.ctx.state==='running';}
 get position(){return this.active?musicPosition(Math.max(this.offset,this.ctx.currentTime-this.anchor)):this.offset;}
 get voices(){return this.synth.voiceCount;}
 setLevel(level:number){if(level===this.level)return;this.level=level;if(this.active)this.synth.setLevel(level);}
 setActive(active:boolean){
  if(active===this.active)return;
  if(active){
   if(this.ctx.state!=='running')return;
   this.active=true;this.begin();
  }else{
   this.offset=this.position;this.active=false;this.clear();
  }
 }
 seek(position:number){
  this.offset=musicPosition(position);
  if(this.active){this.clear();this.begin();}
 }
 private clear(){
  if(this.timer!==null)clearInterval(this.timer);this.timer=null;
  this.synth.setLevel(0,.06);this.synth.stopAll();
 }
 private begin(){
  const p=this.offset,lead=.08;this.anchor=this.ctx.currentTime+lead-p;
  this.cycle=0;
  let lo=0,hi=MUSICA_NOTES.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(MUSICA_NOTES[mid].time<p)lo=mid+1;else hi=mid;}
  this.index=lo;
  this.synth.setLevel(this.level,.15);
  // A seek into a sustained phrase resumes its currently sounding notes.
  for(let i=lo-1;i>=0&&MUSICA_NOTES[i].time>p-4;i--){
   const n=MUSICA_NOTES[i];if(n.time+n.duration>p&&n.instrument!=='drum')this.synth.play(n,this.ctx.currentTime+lead,p-n.time);
  }
  this.schedule();this.timer=setInterval(()=>this.schedule(),55);
 }
 private schedule(){
  if(!this.active||this.ctx.state!=='running')return;
  const now=this.ctx.currentTime,horizon=now+.22;
  // Recover from a throttled tab without attempting to play all missed notes.
  if(now-this.anchor-this.cycle*MUSICA_DURATION>MUSICA_DURATION+1.5){
   this.offset=musicPosition(now-this.anchor);this.clear();this.begin();return;
  }
  for(let guard=0;guard<256;guard++){
   if(this.index>=MUSICA_NOTES.length){this.index=0;this.cycle++;}
   const n=MUSICA_NOTES[this.index],at=this.anchor+this.cycle*MUSICA_DURATION+n.time;
   if(at>horizon)break;
   this.index++;
   const late=Math.max(0,now-at);
   if(late<.28)this.synth.play(n,Math.max(at,now+.004),late);
  }
 }
 dispose(){this.setActive(false);this.synth.dispose();}
}
