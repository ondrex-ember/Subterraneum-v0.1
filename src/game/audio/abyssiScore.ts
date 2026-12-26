/** OPUS II: Vox abyssi. Original retro-FM fantasy suite, composed for Subterra.
 * Handwritten melodies and voiced harmonies; no source MIDI, samples or game RNG.
 * 224 four-beat measures at 80 BPM = 11:12. Seven 32-bar chapters. */
import type {Instrument,MusicNote} from './musicaScore';

export const ABYSSI_TITLE='Vox abyssi';
export const ABYSSI_BEAT=.75;
export const ABYSSI_BAR=4*ABYSSI_BEAT;
export const ABYSSI_BARS=224;
export const ABYSSI_DURATION=ABYSSI_BAR*ABYSSI_BARS;
export const ABYSSI_MOVEMENTS=[
 'I · Vestigium — První stopy',
 'II · Aqua — Podzemní řeka',
 'III · Specus — Síně ozvěn',
 'IV · Sacellum — Zapomenutá svatyně',
 'V · Nox — Za hranou světla',
 'VI · Astra — Záře v hlubinách',
 'VII · Reditus — Cesta zpět',
] as const;

type Harmony={bass:number;tones:readonly [number,number,number,number]};
const H={
 Em:{bass:40,tones:[55,59,64,67]}, Em9:{bass:40,tones:[55,59,66,71]}, Eopen:{bass:40,tones:[52,59,64,71]},
 'Em/G':{bass:43,tones:[52,59,64,67]}, 'Em/B':{bass:47,tones:[52,55,64,71]},
 C:{bass:36,tones:[55,60,64,67]}, CM7:{bass:36,tones:[55,59,64,67]}, 'C/G':{bass:43,tones:[52,60,64,67]},
 D:{bass:38,tones:[54,57,62,69]}, Dsus:{bass:38,tones:[55,57,62,67]}, 'D/F#':{bass:42,tones:[57,62,66,69]},
 G:{bass:43,tones:[55,59,62,67]}, GM7:{bass:43,tones:[54,59,62,67]}, 'G/B':{bass:47,tones:[55,59,62,67]},
 F:{bass:41,tones:[53,57,60,65]}, FM7:{bass:41,tones:[52,57,60,65]},
 Am:{bass:45,tones:[52,57,60,64]}, Am9:{bass:45,tones:[55,59,60,64]}, 'Am/C':{bass:36,tones:[52,57,60,69]},
 A:{bass:45,tones:[52,57,61,64]}, A7:{bass:45,tones:[55,57,61,64]},
 Bm:{bass:47,tones:[54,59,62,66]}, 'Bm/D':{bass:38,tones:[54,59,62,71]}, Bsus:{bass:47,tones:[54,59,64,71]},
 B7:{bass:47,tones:[54,57,63,71]}, 'B7/D#':{bass:39,tones:[54,57,59,63]},
 Fsm:{bass:42,tones:[54,57,61,66]}, Fsdim:{bass:42,tones:[54,57,60,66]},
 Fsharp7:{bass:42,tones:[54,58,61,64]}, Bb:{bass:46,tones:[53,58,62,65]},
 Eb:{bass:39,tones:[55,58,63,67]}, 'Gm/D':{bass:38,tones:[55,58,62,67]},
} satisfies Record<string,Harmony>;
type Chord=keyof typeof H;
type Phrase={chords:readonly Chord[];line:readonly string[]};
// Each line is a separate four-beat bar. Motifs unfold, breathe and answer each other.
const P={
 a:{chords:['Em9','C','F','Em','Am','Dsus','CM7','B7'],line:[
  'r:.5 B4:.5 E5:1 F#5:.5 G5:1 F#5:.5','E5:1.5 B4:.5 C5:1 r:1','A4:1 F5:1 E5:.5 C5:1.5','B4:2 G4:1 E4:1',
  'r:1 A4:.5 C5:.5 B4:1 E5:1','D5:2 A4:1 G4:1','B4:1 C5:.5 E5:1.5 G5:1','F#5:1.5 D#5:.5 B4:1 r:1',
 ]},
 b:{chords:['Em','G/B','Am9','CM7','Bm','Am','B7','Eopen'],line:[
  'E5:1 B4:1 G4:1 B4:1','D5:1.5 E5:.5 F#5:2','E5:1 C5:.5 B4:.5 A4:1 E5:1','G5:2 E5:1 B4:1',
  'D5:.5 F#5:1.5 B4:1 A4:1','C5:1 B4:.5 A4:.5 E4:2','F#4:1 A4:1 D#5:1 B4:1','E5:2 B4:1 r:1',
 ]},
 a2:{chords:['Em','CM7','FM7','Em/G','Am9','D','C','B7'],line:[
  'E4:1.5 G4:.5 B4:1 F#4:1','G4:1 E4:.5 C4:.5 G4:2','A4:1 E5:1 C5:1 F4:1','B4:3 G4:.5 F#4:.5',
  'E4:1 A4:.5 C5:.5 E5:1 B4:1','F#5:1 E5:1 D5:1 A4:1','G4:.5 C5:1.5 E5:1 G5:1','F#5:1 D#5:2 r:1',
 ]},
 c:{chords:['Am','Em/G','D','Am/C','F','CM7','B7','Em'],line:[
  'C5:.75 E5:.75 A5:.5 G5:1 E5:1','B4:1.5 E5:.5 G5:1 F#5:1','D5:1 F#5:.5 A5:.5 E5:2','E5:1 C5:1 A4:1 E5:1',
  'F5:1.5 C5:.5 A4:1 C5:1','G5:1 E5:1 C5:.5 B4:1.5','D#5:.75 F#5:.75 B4:.5 A4:1 F#4:1','E4:2 G4:1 B4:1',
 ]},
 d:{chords:['Em9','D/F#','G','Am','C/G','Fsdim','B7/D#','Em'],line:[
  'r:.5 G4:1 B4:.5 F#5:1 E5:1','D5:1 A4:1 F#4:1 A4:1','B4:1.5 D5:.5 G5:2','E5:2 C5:.75 B4:.75 A4:.5',
  'G4:1 C5:1 B4:1 E5:1','F#5:.5 E5:.5 C5:1 A4:2','B4:1 D#5:1 F#5:1 A5:1','G5:1 E5:1 B4:1 r:1',
 ]},
 c2:{chords:['Am9','Em/B','CM7','G/B','FM7','Am/C','Bsus','B7'],line:[
  'r:1 E4:.75 A4:.75 C5:.5 B4:1','G4:1 B4:1 E5:1 G5:1','E5:2 G5:.5 A5:.5 B5:1','D5:1.5 B4:.5 G4:2',
  'A4:.75 C5:.75 E5:.5 F5:1 E5:1','C5:2 A4:1 E4:1','F#4:.5 B4:1.5 E5:1 F#5:1','D#5:2 B4:1 r:1',
 ]},
 e:{chords:['Bm','Fsm','A','Em','G','D/F#','Fsharp7','Bm'],line:[
  'B3:2 D4:.5 F#4:.5 B4:1','A4:1 F#4:1 C#4:2','E4:1.5 C#4:.5 A3:1 E4:1','G4:2 B4:1 r:1',
  'D5:1.5 B4:.5 G4:1 B4:1','A4:1 F#4:.5 E4:.5 D4:2','C#4:1 E4:1 A#4:1 F#4:1','B4:2 F#4:1 D4:1',
 ]},
 f:{chords:['Bm','G','Em','A7','D','G/B','Fsharp7','Bm'],line:[
  'F#4:1 B4:1 C#5:.5 D5:1.5','B4:2 G4:1 D4:1','E4:1 B4:1 G5:1 F#5:1','E5:1.5 C#5:.5 G4:1 A4:1',
  'F#4:1 A4:1 D5:2','B4:1 D5:.5 E5:.5 G5:1 B4:1','A#4:1.5 C#5:.5 F#5:1 E5:1','D5:2 B4:1 r:1',
 ]},
 e2:{chords:['Bm/D','Em','Bb','Gm/D','D','Em','Fsharp7','Bsus'],line:[
  'r:1 F#4:.5 B4:.5 D5:1 F#5:1','G5:1.5 E5:.5 B4:2','Bb4:1 D5:1 F5:1 E5:1','D5:2 Bb4:1 G4:1',
  'A4:1 D5:1 F#5:2','E5:.5 G5:1.5 B4:2','A#4:1 F#4:1 C#5:1 E5:1','B4:3 r:1',
 ]},
 g:{chords:['G','GM7','Em9','C','Am','D','G/B','G'],line:[
  'D5:1 B4:.5 A4:.5 G4:1 D5:1','F#5:2 E5:1 B4:1','G4:1 B4:1 E5:2','E5:1 D5:.5 C5:.5 G4:2',
  'A4:1 C5:1 E5:1 G5:1','F#5:1.5 D5:.5 A4:1 C5:1','B4:.5 D5:1.5 G5:1 A5:1','G5:3 r:1',
 ]},
 h:{chords:['CM7','G/B','Am9','Em/G','D/F#','G','Am','B7'],line:[
  'E5:2 B4:1 G4:1','D5:1 B4:1 G4:.5 A4:1.5','C5:1 E5:1 A5:1 G5:1','E5:2 B4:1 G4:1',
  'A4:1 F#4:1 D5:1 A4:1','B4:2 D5:1 G5:1','C5:1.5 E5:.5 A4:2','D#5:1 F#5:1 B4:1 r:1',
 ]},
 g2:{chords:['G','Em9','C','Am','D','G/B','CM7','Dsus'],line:[
  'G4:1.5 B4:.5 D5:1 A4:1','B4:2 E5:1 F#5:1','G5:1 E5:1 D5:1 B4:1','A4:1 C5:1 E5:2',
  'F#5:1 A5:1 D5:1 E5:1','B4:1.5 D5:.5 G5:2','E5:1 C5:.5 B4:.5 G4:2','D5:2 A4:1 r:1',
 ]},
 n:{chords:['Em','F','Em/B','Bb','Am','Eb','B7','Em'],line:[
  'E4:1 r:.5 B4:.5 F5:1 E5:1','C5:1 F4:1 A4:1 C5:1','B4:2 G4:1 F#4:1','F4:1 Bb4:1 D5:1 F5:1',
  'E5:.5 C5:1.5 A4:2','Eb5:1 G4:1 Bb4:1 Eb4:1','F#4:1 A4:.5 B4:.5 D#5:2','E5:2 B4:1 r:1',
 ]},
 o:{chords:['Em9','CM7','Fsdim','B7','Am','Bb','Bsus','B7'],line:[
  'G4:.75 B4:.75 E5:.5 F#5:1 E5:1','C5:1 G4:.5 E4:1.5 G4:1','A4:1 C5:1 F#5:2','D#5:1 F#5:.5 A5:.5 B4:2',
  'C5:1 A4:1 E5:1 C5:1','Bb4:1.5 F5:.5 D5:1 Bb4:1','E5:1 B4:1 F#4:1 B4:1','D#5:2 A4:1 r:1',
 ]},
 n2:{chords:['Em','Gm/D','F','Em/G','Am','Eb','B7/D#','Eopen'],line:[
  'r:.5 B3:.5 E4:1 G4:1 B4:1','Bb4:1 G4:1 D4:2','F4:1 A4:.5 C5:.5 F5:2','E5:1 B4:1 G4:1 E4:1',
  'A4:1 C5:1 B4:1 A4:1','G4:2 Bb4:1 Eb5:1','D#5:1 B4:1 F#4:1 D#4:1','E4:3 r:1',
 ]},
 s:{chords:['D','A','Bm','G','Em','A7','D/F#','G'],line:[
  'A4:.5 D5:1.5 E5:.5 F#5:1.5','E5:1 C#5:1 A4:1 E5:1','F#5:1.5 D5:.5 B4:1 F#5:1','G5:2 D5:1 B4:1',
  'G4:1 B4:1 E5:1 G5:1','A5:1.5 G5:.5 E5:1 C#5:1','D5:2 A4:1 F#4:1','B4:1 D5:1 G5:2',
 ]},
 t:{chords:['G','D/F#','Em9','A','Bm','G','A7','D'],line:[
  'D5:1 G5:1 A5:1 B5:1','A5:2 F#5:1 D5:1','G5:1 E5:.5 F#5:.5 B4:2','C#5:1.5 E5:.5 A5:1 G5:1',
  'F#5:1 D5:1 B4:1 D5:1','G5:2 E5:1 D5:1','C#5:.5 E5:1.5 G5:1 A5:1','F#5:2 D5:1 r:1',
 ]},
 s2:{chords:['D','Fsm','G','Em','A','G/B','Am','B7'],line:[
  'r:.5 F#4:.5 A4:1 D5:2','C#5:1 A4:1 F#4:1 A4:1','B4:1 D5:1 G5:1 E5:1','E5:1 B4:1 G4:1 B4:1',
  'C#5:2 A5:1 E5:1','D5:1 B4:.5 G4:.5 D5:2','C5:1 E5:1 A5:1 G5:1','F#5:1.5 D#5:.5 B4:2',
 ]},
 r:{chords:['Em9','CM7','F','Em/B','Am9','D','CM7','B7'],line:[
  'B4:2 E5:1 G5:.5 F#5:.5','E5:2 B4:1 r:1','A4:1 C5:1 F5:1 E5:1','B4:2 G4:1 E4:1',
  'A4:1.5 C5:.5 E5:1 B4:1','D5:1 A4:1 F#4:2','G4:1 B4:1 E5:2','D#5:1 B4:2 r:1',
 ]},
 z:{chords:['Em','G/B','Am','CM7','F','B7','Em','Eopen'],line:[
  'E5:2 B4:1 G4:1','D5:1 B4:1 G4:2','A4:1 C5:1 E5:2','G5:1.5 E5:.5 C5:1 B4:1',
  'A4:2 F4:1 C5:1','B4:1 D#5:1 F#5:1 A4:1','G4:1.5 F#4:.5 E4:2','B3:1 E4:2 r:1',
 ]},
} satisfies Record<string,Phrase>;
type PhraseId=keyof typeof P;
type Lead='reed'|'horn'|'glass'|'fmKeys'|'viol'|'flute';
type Pattern='sparse'|'water'|'march'|'hymn'|'pulse'|'ascend';
type Block={phrases:readonly [PhraseId,PhraseId];lead:Lead;answer:Lead;pattern:Pattern;intensity:number;pad:number;octave?:number};
const blocks:readonly Block[]=[
 {phrases:['a','b'],lead:'glass',answer:'reed',pattern:'sparse',intensity:.89,pad:.65},
 {phrases:['a2','b'],lead:'reed',answer:'fmKeys',pattern:'water',intensity:.94,pad:.8},
 {phrases:['c','d'],lead:'flute',answer:'glass',pattern:'water',intensity:.89,pad:.55},
 {phrases:['c2','d'],lead:'reed',answer:'fmKeys',pattern:'water',intensity:1,pad:.69},
 {phrases:['e','f'],lead:'horn',answer:'reed',pattern:'march',intensity:1,pad:.70},
 {phrases:['e2','f'],lead:'reed',answer:'horn',pattern:'march',intensity:1.07,pad:.85},
 {phrases:['g','h'],lead:'fmKeys',answer:'flute',pattern:'hymn',intensity:.93,pad:.85},
 {phrases:['g2','h'],lead:'viol',answer:'reed',pattern:'hymn',intensity:1.02,pad:.9},
 {phrases:['n','o'],lead:'reed',answer:'glass',pattern:'pulse',intensity:.94,pad:.50},
 {phrases:['n2','o'],lead:'horn',answer:'reed',pattern:'pulse',intensity:1.10,pad:.64},
 {phrases:['s','t'],lead:'horn',answer:'flute',pattern:'ascend',intensity:1.02,pad:.84},
 {phrases:['s2','t'],lead:'viol',answer:'horn',pattern:'ascend',intensity:1.10,pad:1},
 {phrases:['r','b'],lead:'reed',answer:'glass',pattern:'water',intensity:.87,pad:.65},
 {phrases:['r','z'],lead:'fmKeys',answer:'reed',pattern:'sparse',intensity:.80,pad:.55},
];

const noteNumber:Record<string,number>={C:0,'C#':1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,Bb:10,B:11};
function decode(s:string){
 const [name,value]=s.split(':');const beats=Number(value);
 if(name==='r')return {pitch:null,beats};
 const m=/^([A-G][#b]?)(\d)$/.exec(name);
 if(!m||noteNumber[m[1]]===undefined||!Number.isFinite(beats)||beats<=0)throw new Error('Bad Opus II note '+s);
 return {pitch:(Number(m[2])+1)*12+noteNumber[m[1]],beats};
}
const jitter=(n:number)=>{let x=Math.imul(n+312,1597334677)>>>0;x^=x>>>15;x=Math.imul(x,2246822519)>>>0;return x/4294967296;};
type Hit=readonly [number,number,number,number]; // beat, chord tone, duration, amplitude
const patterns:Record<Pattern,readonly Hit[][]>={
 sparse:[[[0,0,1.3,1],[1.5,2,1.1,.7],[3,1,.75,.66]],[[.5,1,1.4,.9],[2,3,1.4,.8]]],
 water:[[[0,0,.9,1],[.75,2,.75,.76],[1.5,1,.9,.81],[2.25,3,.75,.72],[3,2,.9,.83]],[[0,1,.8,.93],[.5,2,.65,.68],[1.5,3,.9,.94],[2.25,1,.7,.76],[3,0,.9,.78]]],
 march:[[[0,0,.6,1],[1,2,.6,.87],[2.5,1,.5,.75],[3.25,3,.7,.87]],[[.5,0,.5,.9],[1.5,1,.6,.8],[2,3,.7,1],[3,2,.6,.76]]],
 hymn:[[[0,0,1.75,1],[2,2,1.65,.85]],[[0,1,1.5,.9],[2,3,1.45,.8],[3.5,2,.5,.5]]],
 pulse:[[[0,0,.42,1],[.75,1,.42,.66],[1.5,2,.44,.74],[2,0,.43,.88],[2.75,3,.5,.73],[3.5,1,.4,.58]],[[0,1,.5,1],[1,2,.44,.72],[1.5,0,.42,.78],[2.25,3,.52,.86],[3,2,.5,.68]]],
 ascend:[[[0,0,.7,1],[.5,1,.65,.74],[1.5,2,.8,.93],[2,3,.7,.78],[3,1,.65,.82],[3.5,2,.45,.65]],[[0,1,.65,1],[.75,2,.78,.85],[1.5,3,.6,.84],[2.5,2,.65,.78],[3,0,.8,.87]]],
};
function arrange():MusicNote[]{
 const notes:MusicNote[]=[];let serial=0;
 const add=(instrument:Instrument,beat:number,length:number,pitch:number,velocity:number,pan:number,strict=false)=>{
  const n=serial++,time=Math.max(0,beat*ABYSSI_BEAT+(strict?0:(jitter(n)-.5)*.021));
  if(time>=ABYSSI_DURATION)return;
  notes.push({instrument,time,duration:Math.min(length*ABYSSI_BEAT,ABYSSI_DURATION-time),pitch,velocity:velocity*(.95+.10*jitter(n+572)),pan});
 };
 blocks.forEach((block,bi)=>{
  block.phrases.forEach((id,pi)=>{
   const phrase=P[id];
   for(let b=0;b<8;b++){
    const bar=bi*16+pi*8+b,t=bar*4,h=H[phrase.chords[b]],u=h.tones;
    const ending=bi===13&&pi===1&&b>=5;
    const lift=(bar<4?.70+bar*.1:ending?1-(b-5)*.19:1)*block.intensity*(1+.07*Math.sin((b+pi*8)/15*Math.PI));
    const active=block.pattern==='pulse'||block.pattern==='march'||block.pattern==='ascend';
    // Rounded bass, with punctuated fifths / octaves only in the more mobile chapters.
    const bass=h.bass-(h.bass>=45?12:0);
    if(active&&!ending){
     add('pulseBass',t,1.46,bass,.10*lift,-.06,true);
     add('pulseBass',t+2,1.05,bass+(b%2===0?12:0),.075*lift,-.06,true);
     if(block.pattern==='pulse')add('pulseBass',t+3.45,.43,bass+12,.044*lift,-.06,true);
    }else{
     add('pulseBass',t,3.54,bass,.084*lift,-.06,true);
    }
    // Voices are separated in register and stereo field, with breathing room between notes.
    for(let i=0;i<3;i++){
     if(block.pattern==='pulse'&&i===1)continue;
     const pitch=u[i]+(i===2?12:0);
     add('mist',t+i*.085,ending?3.5:3.72,pitch,.034*block.pad*lift,[-.37,.19,.38][i],true);
    }
    const p=patterns[block.pattern][(b+pi)%2];
    for(let k=0;k<p.length;k++){
     if(ending&&k>=1)break;
     const [offset,tone,duration,gain]=p[k];
     const inst=block.pattern==='march'||block.pattern==='pulse'?'pizz':'fmKeys';
     const pitch=u[tone]+(inst==='fmKeys'&&block.pattern==='water'?12:0);
     add(inst,t+offset,duration,pitch,.073*gain*lift,-.40);
    }
    // Lead and answer trade the phrase, not simultaneous doubled melody.
    const lead=pi===1?block.answer:block.lead;
    let c=0;
    for(const token of phrase.line[b].split(' ')){
     const {pitch,beats}=decode(token);
     if(pitch!==null){
      const adjusted=lead==='horn'&&pitch>79?pitch-12:pitch;
      const vel=lead==='glass'?.147:lead==='fmKeys'?.140:lead==='reed'?.144:lead==='horn'?.132:.137;
      const len=beats*(lead==='glass'||lead==='fmKeys'?.88:beats<.75?.84:.93);
      add(lead,t+c,len,adjusted,vel*lift*(1+.075*Math.cos(c*.8)),.10);
      // A restrained high answer in the brighter movement, after long notes only.
      if(bi>=10&&bi<=11&&beats>=1.5&&c+beats<=4&&adjusted>=65)
        add('glass',t+c+beats*.65,.75,adjusted+12,.034*lift,.42);
     }
     c+=beats;
    }
    if(Math.abs(c-4)>1e-8)throw new Error('Opus II: authored bar length '+id+'/'+b+' = '+c);
    // Secondary voice: a distant answer in gaps / cadences, or a changing harmony inside.
    if(!ending&&((b%4===3)||(block.pattern==='hymn'&&b%2===0))){
     add('reed',t+1.5,2.1,u[(b+1)%3],.043*lift,.31);
    }
    if((b===0||b===4)&&!ending){
     add('glass',t+.16,2.2,u[2]+12,.043*lift,.42);
    }
    if(active&&!ending){
     if(bi>=4&&bi<=5||bi>=8&&bi<=11){
      add('drum',t,.83,36,.036*lift,.01,true);
      if(b%2===1)add('drum',t+2.55,.65,36,.026*lift,.01,true);
      if(block.pattern!=='march'){
       add('shaker',t+1.5,.35,60,.030*lift,.43);
       add('shaker',t+3.5,.28,60,.023*lift,.43);
      }
     }
    }
   }
  });
 });
 return notes.sort((a,b)=>a.time-b.time);
}
export const ABYSSI_NOTES:readonly MusicNote[]=arrange();
