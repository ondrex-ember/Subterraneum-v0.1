/** MUSICA · Lumen sub terra. Original, hand-authored fantasy suite.
 * No external music, MIDI, samples, or game RNG. 192 bars at 72 BPM.
 * Musical phrases are composed here; the arrangement develops over six movements. */
export const MUSICA_TITLE='Lumen sub terra';
export const BEAT=60/72;
export const BAR=4*BEAT;
export const MUSICA_BARS=192;
export const MUSICA_DURATION=MUSICA_BARS*BAR; // 10:40
export const MOVEMENTS=[
  'I · Praeambulum — Světlo v kameni',
  'II · Memoria — Ztracené kroky',
  'III · Foculus — Teplo ohně',
  'IV · Umbra — Pod kořeny',
  'V · Lux — Světlo v dálce',
  'VI · Requies — Návrat',
] as const;
export type Instrument='lute'|'harp'|'viol'|'cello'|'flute'|'choir'|'bell'|'drum'
  |'fmKeys'|'glass'|'reed'|'horn'|'pulseBass'|'mist'|'pizz'|'shaker';
export type MusicNote={time:number;duration:number;pitch:number;velocity:number;instrument:Instrument;pan:number};
type Harmony={bass:number;voicing:readonly number[]};
const harmonies={
 Dm:{bass:38,voicing:[53,57,62,65]},
 'Dm/F':{bass:41,voicing:[50,57,62,65]},
 'Dm/A':{bass:45,voicing:[50,53,62,69]},
 'Gm/D':{bass:38,voicing:[55,58,62,67]},
 Bb:{bass:34,voicing:[53,58,62,65]},
 BbM7:{bass:34,voicing:[53,57,62,65]},
 F:{bass:41,voicing:[53,57,60,65]},
 'F/A':{bass:45,voicing:[53,60,65,69]},
 C:{bass:36,voicing:[52,55,60,64]},
 'C/G':{bass:43,voicing:[52,60,64,67]},
 'C/E':{bass:40,voicing:[48,55,60,64]},
 Gm:{bass:43,voicing:[50,55,58,62]},
 'Gm/Bb':{bass:46,voicing:[50,55,62,67]},
 Eb:{bass:39,voicing:[51,55,58,63]},
 'Bb/D':{bass:38,voicing:[53,58,62,65]},
 Cm:{bass:36,voicing:[51,55,60,63]},
 Am:{bass:45,voicing:[52,57,60,64]},
 Asus:{bass:45,voicing:[52,57,62,69]},
 A7:{bass:45,voicing:[52,55,61,69]},
 Dopen:{bass:38,voicing:[50,57,62,69]},
} satisfies Record<string,Harmony>;
type Chord=keyof typeof harmonies;
type Phrase={chords:readonly Chord[];melody:readonly string[]};
// A phrase box holds 8 handwritten bars, each exactly 4 beats (r = rest).
const phrases={
 A:{chords:['Dm','BbM7','F/A','C/G','Gm','Dm/F','Asus','A7'],melody:[
  'F4:1.5 A4:.5 Bb4:1 A4:1','G4:1 F4:1 D4:2','C5:1.5 A4:.5 G4:1 F4:1','E4:2 G4:1 A4:1',
  'Bb4:1.5 A4:.5 G4:2','F4:1 A4:1 D5:1.5 C5:.5','A4:2 G4:1 E4:1','C#4:1.5 E4:.5 G4:1 A4:1',
 ]},
 B:{chords:['Dm','Gm/D','Bb','F/A','Gm','C','Dm/A','Dm'],melody:[
  'D5:2 C5:1 A4:1','Bb4:1 G4:1 A4:1 Bb4:1','F5:1.5 D5:.5 C5:1 Bb4:1','A4:3 G4:.5 F4:.5',
  'G4:1.5 Bb4:.5 D5:1 A4:1','G4:2 E4:1 G4:1','F4:1.5 E4:.5 D4:2','D4:3 r:1',
 ]},
 A2:{chords:['Dm','Bb','F/A','C','Gm','Dm/F','Asus','A7'],melody:[
  'r:.5 F4:1 A4:.5 D5:1 C5:1','Bb4:2 A4:.5 G4:.5 F4:1','A4:1 C5:2 D5:1','E5:1.5 D5:.5 C5:1 G4:1',
  'Bb4:1 D5:1 F5:1.5 D5:.5','C5:1 A4:1 F4:2','E4:1 A4:1 D5:1 C5:1','C#5:2 Bb4:.5 A4:1 r:.5',
 ]},
 M:{chords:['Dm','C/E','Bb','F','Gm','Eb','A7','Dm'],melody:[
  'D4:1.5 E4:.5 F4:1 A4:1','G4:2 E4:1 C4:1','D4:1 F4:1 Bb4:1 A4:1','C5:3 A4:1',
  'Bb4:1.5 G4:.5 D4:2','Eb4:1 G4:1 Bb4:2','A4:1.5 G4:.5 E4:1 C#4:1','D4:2 F4:1 r:1',
 ]},
 M2:{chords:['Gm','Dm/F','Eb','Bb/D','Cm','Gm/Bb','A7','Dm'],melody:[
  'G4:1 A4:1 Bb4:2','A4:1 F4:1 D4:2','G4:1.5 Bb4:.5 Eb5:1 D5:1','Bb4:2 F4:1 D4:1',
  'C4:1 Eb4:1 G4:1 Bb4:1','D5:2 C5:1 Bb4:1','C#5:1.5 A4:.5 E4:1 G4:1','F4:1 E4:1 D4:2',
 ]},
 F:{chords:['F','C/E','Dm','Bb','Gm','F/A','C','F'],melody:[
  'A4:1.5 C5:.5 D5:1 C5:1','G4:2 E4:1 G4:1','F4:1 A4:1 D5:2','C5:1 Bb4:2 A4:1',
  'Bb4:1.5 A4:.5 G4:1 D5:1','C5:2 A4:1 F4:1','G4:1 E4:1 G4:1 Bb4:1','A4:2 F4:1 r:1',
 ]},
 F2:{chords:['Bb','F/A','Gm','Dm/F','C/E','Bb','Asus','A7'],melody:[
  'D5:2 F5:1 E5:1','C5:1 A4:1 C5:2','Bb4:1.5 D5:.5 G5:1 F5:1','E5:1 D5:1 A4:2',
  'G4:1 C5:1 E5:1 D5:1','C5:2 Bb4:1 F4:1','A4:1 D5:2 E5:1','C#5:2 A4:1 r:1',
 ]},
 U:{chords:['Gm','Dm/F','Eb','Bb/D','Cm','Gm/Bb','A7','Dm'],melody:[
  'G3:2 D4:1 Eb4:1','F4:1 D4:1 A3:2','Bb3:1 Eb4:2 D4:1','Bb3:3 r:1',
  'C4:1 D4:1 Eb4:1 G4:1','F4:1 D4:2 Bb3:1','A3:1 C#4:1 E4:1 G4:1','F4:2 D4:2',
 ]},
 U2:{chords:['Dm','Eb','Gm','Dm/F','Bb','Gm','Asus','A7'],melody:[
  'A3:1 D4:1 E4:.5 F4:1.5','G4:1 Eb4:2 Bb3:1','D4:1 G4:1 Bb4:1 A4:1','F4:2 A4:1 D5:1',
  'Bb4:1.5 F4:.5 D4:2','G4:1 Bb4:1 D5:1 C5:1','A4:1 D5:1 E5:2','C#5:1 Bb4:1 A4:2',
 ]},
 L:{chords:['F','Gm','Dm','Bb','F/A','C','Gm','A7'],melody:[
  'C5:1.5 A4:.5 F4:1 A4:1','Bb4:1 D5:2 C5:1','A4:1 F4:1 D5:2','F5:2 E5:.5 D5:.5 C5:1',
  'C5:1 A4:1 F5:2','G5:1 E5:1 D5:1 C5:1','Bb4:1 D5:1 F5:2','E5:1.5 C#5:.5 A4:2',
 ]},
 L2:{chords:['Dm','Bb','F','C','Gm','Eb','A7','Dm'],melody:[
  'D5:2 A4:1 F4:1','Bb4:1 D5:1 F5:2','E5:1 C5:1 A4:1 C5:1','G5:1.5 E5:.5 D5:1 C5:1',
  'D5:2 Bb4:1 G4:1','Bb4:1 Eb5:1 G5:1 F5:1','E5:2 C#5:1 A4:1','D5:3 A4:1',
 ]},
 R:{chords:['Dm','BbM7','F/A','Gm','Dm/F','C/E','Asus','A7'],melody:[
  'F4:2 A4:1 Bb4:1','A4:1 F4:1 D4:2','A4:2 C5:1 A4:1','Bb4:1 G4:1 D4:2',
  'F4:1.5 A4:.5 D5:2','C5:2 G4:1 E4:1','A4:1 G4:1 E4:2','C#4:1.5 E4:.5 A4:2',
 ]},
 Z:{chords:['Dm','Gm/D','Bb','F/A','Gm','Dm/F','Dm/A','Dopen'],melody:[
  'D5:2 C5:1 A4:1','Bb4:1 G4:1 D4:2','F4:2 D4:1 F4:1','A4:2 F4:1 r:1',
  'G4:2 Bb4:1 A4:1','F4:2 E4:1 D4:1','A3:2 D4:2','D4:3 r:1',
 ]},
} satisfies Record<string,Phrase>;
type PhraseId=keyof typeof phrases;
type Block={phrases:readonly [PhraseId,PhraseId];lead:Instrument;pluck:'harp'|'lute';density:number;pad:number;counter:boolean;drums:boolean};
const blocks:readonly Block[]=[
 {phrases:['A','B'],lead:'flute',pluck:'harp',density:0,pad:.46,counter:false,drums:false},
 {phrases:['A2','B'],lead:'viol',pluck:'lute',density:1,pad:.65,counter:true,drums:false},
 {phrases:['M','M2'],lead:'cello',pluck:'lute',density:1,pad:.52,counter:true,drums:false},
 {phrases:['M2','A2'],lead:'flute',pluck:'lute',density:2,pad:.64,counter:true,drums:true},
 {phrases:['F','F2'],lead:'flute',pluck:'harp',density:1,pad:.60,counter:false,drums:false},
 {phrases:['F','A2'],lead:'viol',pluck:'harp',density:2,pad:.72,counter:true,drums:false},
 {phrases:['U','U2'],lead:'cello',pluck:'lute',density:1,pad:.65,counter:true,drums:true},
 {phrases:['U2','M2'],lead:'viol',pluck:'lute',density:3,pad:.82,counter:true,drums:true},
 {phrases:['L','L2'],lead:'viol',pluck:'harp',density:2,pad:.85,counter:true,drums:false},
 {phrases:['L2','B'],lead:'viol',pluck:'harp',density:3,pad:.95,counter:true,drums:true},
 {phrases:['A','R'],lead:'flute',pluck:'lute',density:1,pad:.54,counter:true,drums:false},
 {phrases:['R','Z'],lead:'flute',pluck:'harp',density:0,pad:.40,counter:false,drums:false},
];
const noteIndex:Record<string,number>={C:0,'C#':1,D:2,Eb:3,E:4,F:5,G:7,A:9,Bb:10,B:11};
function decode(token:string):{pitch:number|null;beats:number}{
 const [name,length]=token.split(':');const beats=Number(length);
 if(name==='r')return {pitch:null,beats};
 const m=/^([A-G][#b]?)(\d)$/.exec(name);
 if(!m||noteIndex[m[1]]===undefined||!Number.isFinite(beats))throw new Error('Bad authored note '+token);
 return {pitch:(Number(m[2])+1)*12+noteIndex[m[1]],beats};
}
const hash=(n:number)=>{let x=(Math.imul(n+97,2654435761)>>>0);x^=x>>>15;x=Math.imul(x,2246822519)>>>0;return x/4294967296;};
function arrange():MusicNote[]{
 const notes:MusicNote[]=[];let serial=0;
 const add=(instrument:Instrument,beat:number,length:number,pitch:number,velocity:number,pan:number,express=true)=>{
   const n=serial++,j=express?(hash(n)-.5)*.032:0;
   const time=Math.max(0,beat*BEAT+j);
   if(time>=MUSICA_DURATION)return;
   notes.push({instrument,time,duration:Math.min(length*BEAT,MUSICA_DURATION-time),pitch,velocity:velocity*(.94+.12*hash(n+1301)),pan});
 };
 blocks.forEach((block,bi)=>{
  for(let pi=0;pi<2;pi++){
   const phrase=phrases[block.phrases[pi]];
   for(let b=0;b<8;b++){
    const bar=bi*16+pi*8+b,t=bar*4,h=harmonies[phrase.chords[b]];
    const intens=1+.09*Math.sin((b+pi*8)/15*Math.PI);
    const closing=bi===11&&pi===1&&b>=5;
    const rise=bi===0&&bar<4?.70+.09*bar:closing?1-(b-5)*.15:1;
    const v=intens*rise,upper=h.voicing;
    // The bass line and harmonies are voiced explicitly, not randomly chosen.
    add('cello',t,3.8,h.bass,.090*v,-.24,false);
    if(block.density>=2&&!closing){
      add('cello',t+2.55,1.1,h.bass+12,.054*v,-.25);
    }
    for(let i=0;i<3;i++){
      add('choir',t+i*.025,3.95,upper[i],.043*block.pad*v,[-.34,.08,.36][i],false);
    }
    // A slowly breathing high inner voice at phrase boundaries.
    if(block.counter&&b%2===0)add('viol',t+.75,2.9,upper[3],.038*v,.27);
    const patterns=block.density===0?[0,1.5,2.75]:block.density===1?[0,.75,1.5,2.5,3.25]:block.density===2?[0,.5,1.5,2,2.75,3.5]:[0,.5,1,1.5,2,2.5,3,3.5];
    const indexes=block.density===0?[0,2,1]:[0,2,1,3,1,2,0,3];
    for(let k=0;k<patterns.length;k++){
     if(closing&&k>1)continue;
     const pitch=upper[indexes[(k+b%2)%indexes.length]%upper.length]+(block.pluck==='harp'?12:0);
     add(block.pluck,t+patterns[k],block.pluck==='harp'?1.5:.85,pitch,(k===0?.080:.054)*v,-.38);
    }
    // The solo line is hand-written; alternating lead instruments create answers.
    let cursor=0;
    for(const token of phrase.melody[b].split(' ')){
      const {pitch,beats}=decode(token);
      if(pitch!==null){
        const lead=bi===0&&b<2&&pi===0?'viol':block.lead;
        const p=lead==='cello'&&pitch>64?pitch-12:pitch;
        const expressive=1+.12*Math.sin((cursor+1)*.7);
        add(lead,t+cursor,beats*(beats>=2?.96:.92),p,(lead==='flute'?.125:lead==='viol'?.136:.121)*v*expressive,.10);
        if((bi===8||bi===9)&&beats>=1.5&&p>=65){
          add('flute',t+cursor+.045,beats*.86,p+12,.041*v,.38);
        }
      }
      cursor+=beats;
    }
    if(Math.abs(cursor-4)>1e-8)throw new Error('Authored phrase is not a four-beat bar');
    if(block.drums&&!closing){
      add('drum',t,1,36,.045*v,.02,false);
      if(b%2===1&&block.density>=2)add('drum',t+2.5,.65,36,.026*v,.02);
    }
    if((b===0&&pi===1)||(bi===4&&b===6&&pi===0)||(bi===9&&b===7&&pi===0)){
      add('bell',t+.04,3.4,upper[2]+12,.028*v,.39);
    }
   }
  }
 });
 return notes.sort((a,b)=>a.time-b.time);
}
export const MUSICA_NOTES:readonly MusicNote[]=arrange();
export const musicMovement=(seconds:number)=>MOVEMENTS[Math.min(5,Math.max(0,Math.floor(seconds/(MUSICA_DURATION/6))))];
export const musicPosition=(seconds:number)=>Number.isFinite(seconds)?((seconds%MUSICA_DURATION)+MUSICA_DURATION)%MUSICA_DURATION:0;
