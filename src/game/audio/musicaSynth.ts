import {MUSICA_DURATION,musicMovement,musicPosition,type Instrument,type MusicNote} from './musicaScore';
import {makeQueue,locate,queueOffset,wrap,movementAt,trackById,type MusicQueue,type TrackId,type RepeatMode} from './musicaPlaylist';

/** Original Web Audio instrument bank; no samples, downloads or copyrighted score. */
const hz=(m:number)=>440*Math.pow(2,(m-69)/12);
const waveHarmonics={
 lute:[1,.62,.34,.15,.07,.17,.08,.04,.055,.022,.035,.02],
 harp:[1,.38,.20,.095,.075,.04,.033,.019,.012],
 viol:[1,.36,.25,.19,.12,.08,.095,.042,.044,.024,.021,.015],
 cello:[1,.64,.34,.19,.16,.095,.065,.045,.02,.018,.012],
 flute:[1,.16,.18,.065,.033,.021,.009],
 choir:[1,.23,.09,.19,.17,.051,.035,.016,.010,.008,.004],
 // A small original wavetable/FM-style palette, mellow instead of harsh bit-crushing.
 reed:[1,.10,.46,.07,.17,.04,.055,.018,.025],
 horn:[1,.43,.20,.10,.045,.02,.01],
 mist:[1,.12,.19,.065,.09,.022,.035,.010],
 pulseBass:[1,.24,.14,.075,.035,.016],
 pizz:[1,.52,.33,.16,.12,.055,.04,.02,.015],
};
type Tonal=keyof typeof waveHarmonics;
const isTonal=(i:Instrument):i is Tonal=>Object.prototype.hasOwnProperty.call(waveHarmonics,i);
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
  if(inst==='fmKeys'||inst==='glass'){
   const glass=inst==='glass';
   // Two operators with a decaying modulation index. The glass voice is deliberately
   // inharmonic only at the attack, while the key voice has a clear pitched body.
   const car=osc(f,glass?.78:.86);
   const mod=ctx.createOscillator(),index=ctx.createGain();
   const ratio=glass?3.002:2;
   mod.frequency.value=f*ratio;
   const deviation=Math.min(glass?980:1300,f*ratio*(glass?.64:.80));
   index.gain.setValueAtTime(deviation,t);
   index.gain.exponentialRampToValueAtTime(Math.max(.01,f*(glass?.018:.075)),t+(glass?.45:.31));
   mod.connect(index);index.connect(car.o.frequency);nodes.push(mod,index);sources.push(mod);
   const partial=osc(f*(glass?2.004:1),glass?.13:.10,'sine',undefined,glass?0:-4);
   partial.g.gain.setValueAtTime(glass?.13:.10,t);
   partial.g.gain.exponentialRampToValueAtTime(.001,t+(glass?.85:.22));
   release=glass?.68:.33;
   filter.frequency.setValueAtTime(Math.min(6600,f*(glass?8:7)+1250),t);
   filter.frequency.exponentialRampToValueAtTime(Math.min(4300,f*3+1050),t+.21);
   amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+.008);
   const decay=Math.min(duration+.10,glass?1.40:1.04);
   amp.exponentialRampToValueAtTime(Math.max(.0001,peak*(glass?.15:.19)),t+Math.max(.018,decay));
   amp.exponentialRampToValueAtTime(.0001,t+Math.max(decay+.025,duration+release));
  }else if(inst==='reed'||inst==='horn'||inst==='mist'||inst==='pulseBass'||inst==='pizz'){
   const wav=this.waves.get(inst)!;
   const bass=inst==='pulseBass',pizz=inst==='pizz',mist=inst==='mist',reed=inst==='reed';
   const a=osc(f,mist?.59:reed?.87:.87,'sine',wav,mist?-3:0);
   if(mist)osc(f,.41,'sine',wav,4.2);
   else if(inst==='horn')osc(f,.13,'sine',wav,3);
   else if(pizz){const attack=osc(f*2,.10);attack.g.gain.setValueAtTime(.10,t);attack.g.gain.exponentialRampToValueAtTime(.001,t+.11);}
   if(reed||inst==='horn'){
    const lfo=ctx.createOscillator(),depth=ctx.createGain();
    lfo.frequency.value=reed?4.8:4.15;depth.gain.setValueAtTime(0,t);
    depth.gain.setTargetAtTime(reed?6.6:4.5,t+.15,.17);
    lfo.connect(depth);depth.connect(a.o.detune);nodes.push(lfo,depth);sources.push(lfo);
   }
   filter.frequency.value=bass?620:mist?1950:reed?Math.min(3900,1050+f*4):pizz?3200:Math.min(3200,850+f*3.1);
   if(pizz)filter.frequency.exponentialRampToValueAtTime(950,t+.20);
   release=mist?.63:bass?.16:pizz?.24:reed?.20:.36;
   const attack=Math.max(.006,Math.min(duration*.35,mist?.32:bass?.035:pizz?.009:reed?.055:.12));
   amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+attack);
   if(pizz){
    const decay=Math.max(attack+.001,Math.min(duration,.35));
    amp.exponentialRampToValueAtTime(Math.max(.0001,peak*.16),t+decay);
   }else{
    amp.linearRampToValueAtTime(peak*(mist?.81:bass?.72:.80),t+Math.max(attack+.002,duration*.66));
    amp.linearRampToValueAtTime(peak*(mist?.70:bass?.63:.73),t+duration);
   }
   amp.exponentialRampToValueAtTime(.0001,t+duration+release);
  }else if(inst==='shaker'){
   release=.12;filter.frequency.value=8000;
   const n=ctx.createBufferSource(),bp=ctx.createBiquadFilter();n.buffer=this.noise;n.loop=true;
   bp.type='bandpass';bp.frequency.value=4600;bp.Q.value=.8;
   n.connect(bp);bp.connect(gain);nodes.push(n,bp);sources.push(n);
   amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(peak,t+.012);
   amp.exponentialRampToValueAtTime(.0001,t+Math.max(.024,Math.min(.24,duration+release)));
  }else if(isTonal(inst)){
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
export interface PlaylistSnapshot extends MusicSnapshot {id:TrackId;title:string;repeat:RepeatMode}
export function playlistSnapshot(enabled:boolean,playing:boolean,id:TrackId,position:number,repeat:RepeatMode,unlocked:boolean):PlaylistSnapshot{
 const track=trackById(id),p=wrap(position,track.duration);
 return {enabled,playing,id:track.id,title:track.title,position:p,duration:track.duration,movement:movementAt(track,p),repeat,unlocked};
}
/** Clocked lookahead scheduler. The queue is a lightweight list of note events, not PCM.
 * Seamless whole-album and individual-track loops share one clock/reverb graph. */
export class MusicaTransport{
 private readonly synth:MusicaSynth;
 private queue:MusicQueue;
 private repeatMode:RepeatMode;
 private timer:ReturnType<typeof setInterval>|null=null;
 private anchor=0;
 private offset=0;
 private index=0;
 private cycle=0;
 private active=false;
 private level=.9;
 constructor(private readonly ctx:AudioContext,destination:AudioNode,id:TrackId='lumen',repeat:RepeatMode='all'){
  this.synth=new MusicaSynth(ctx,destination);
  this.repeatMode=repeat;this.queue=makeQueue(repeat,id);this.offset=queueOffset(this.queue,id,0);
 }
 get playing(){return this.active&&this.ctx.state==='running';}
 private get clock(){return this.active?wrap(Math.max(this.offset,this.ctx.currentTime-this.anchor),this.queue.duration):this.offset;}
 get current(){return locate(this.queue,this.clock);}
 get position(){return this.current.position;}
 get voices(){return this.synth.voiceCount;}
 setLevel(level:number){if(level===this.level)return;this.level=level;if(this.active)this.synth.setLevel(level);}
 setActive(active:boolean){
  if(active===this.active)return;
  if(active){
   if(this.ctx.state!=='running')return;
   this.active=true;this.begin();
  }else{
   this.offset=this.clock;this.active=false;this.clear();
  }
 }
 select(id:TrackId,position=0){
  if(this.active)this.clear();
  if(this.repeatMode==='one')this.queue=makeQueue('one',id);
  this.offset=queueOffset(this.queue,id,position);
  if(this.active)this.begin();
 }
 seek(position:number){this.select(this.current.track.id,position);}
 setRepeat(mode:RepeatMode){
  if(mode===this.repeatMode)return;
  const {track,position}=this.current;
  if(this.active)this.clear();
  this.repeatMode=mode;this.queue=makeQueue(mode,track.id);
  this.offset=queueOffset(this.queue,track.id,position);
  if(this.active)this.begin();
 }
 private clear(){
  if(this.timer!==null)clearInterval(this.timer);this.timer=null;
  this.synth.setLevel(0,.06);this.synth.stopAll();
 }
 private begin(){
  const p=this.offset,lead=.08;this.anchor=this.ctx.currentTime+lead-p;
  this.cycle=0;
  let lo=0,hi=this.queue.notes.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(this.queue.notes[mid].time<p)lo=mid+1;else hi=mid;}
  this.index=lo;
  this.synth.setLevel(this.level,.15);
  for(let i=lo-1;i>=0&&this.queue.notes[i].time>p-4;i--){
   const n=this.queue.notes[i];if(n.time+n.duration>p&&n.instrument!=='drum'&&n.instrument!=='shaker')this.synth.play(n,this.ctx.currentTime+lead,p-n.time);
  }
  this.schedule();this.timer=setInterval(()=>this.schedule(),55);
 }
 private schedule(){
  if(!this.active||this.ctx.state!=='running')return;
  const now=this.ctx.currentTime,horizon=now+.22;
  const {duration,notes}=this.queue;
  if(now-this.anchor-this.cycle*duration>duration+1.5){
   this.offset=wrap(now-this.anchor,duration);this.clear();this.begin();return;
  }
  for(let guard=0;guard<256;guard++){
   if(this.index>=notes.length){this.index=0;this.cycle++;}
   const n=notes[this.index],at=this.anchor+this.cycle*duration+n.time;
   if(at>horizon)break;
   this.index++;
   const late=Math.max(0,now-at);
   if(late<.28)this.synth.play(n,Math.max(at,now+.004),late);
  }
 }
 dispose(){this.setActive(false);this.synth.dispose();}
}
