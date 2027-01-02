import {VespertilioAudio,type BatSelfMotion} from "./audio/VespertilioAudio";
import {MonedulaAudio,loadMonedulaSamples,type MonedulaSelfMotion} from "./audio/MonedulaAudio";
import type {WingedSpell} from "./winged";
import {aliveFly,gridFlyField,type FlyField} from './audio/flyField';
import type {flyAcoustic} from './muscaMotion';
import {MusicaTransport,playlistSnapshot,type PlaylistSnapshot} from './audio/musicaSynth';
import {trackById,wrap,type TrackId,type RepeatMode} from './audio/musicaPlaylist';
import {getTile} from './world/worldStore';
import {silvaWeather} from './silvaData';
import {nearbyLitFire} from './caveFire';
import {stoveLit} from './stove';
import {cellaHas} from './cellaFeatures';
import {CAVE_SPRING} from './world/caveRelief';
import {springsNear} from './world/caveSprings';
import {VECTORS} from './world/coords';
import {acousticObstruction,occlusionProfile} from './audio/acoustics';
import type {CaveFire} from './types';
/** Sonus v0.7: sample-based, diegetic Web Audio orchestration.
 * Pure event mapping is in audio/events.ts; mixer, bank and score extension are independent.
 * MUSICA adds a separate original soundtrack on the existing music bus. */
import type { GameState } from './types';
import { AudioSettings, AudioBus, MusicScene, MusicScore, MusicStem, SOUND_CATALOG, SoundId, normalizeSettings } from './audio/catalog';
import type { SoundCue, SoundPosition } from './audio/events';
import { SampleBank } from './audio/bank';
import { AudioMixer, Voice } from './audio/mixer';
import {cueVoiceOptions} from './audio/renderCue';
import {estimateRoomAcoustics,somaticStress,audioVariation,type AcousticRoom} from './audio/acoustics';
import {heartbeatSamples,hurtLevel} from './hurt';
import {TitleWeatherAudio} from './audio/titleWeatherAudio';

type Scene=Pick<GameState,'floor'|'x'|'y'|'dir'|'torchFuel'|'mode'|'activeEnemyId'|'seed'|'monastery'>&{builtFire?:CaveFire;silva?:boolean;silvaMist?:boolean;heart?:boolean;under?:boolean;noStove?:boolean;spring?:number;font?:{x:number;y:number;gain:number}};
type LoopRequest={signature:string;bus:AudioBus;gain:number;load:()=>Promise<AudioBuffer|null>;pan?:number;position?:SoundPosition;fade:number;loopStart?:number;loopEnd?:number;rate?:number;lowpass?:number;phase?:number};
type LoopSlot={signature:string;gain:number;voice:Voice|null;token:number;pan?:number;rate?:number;lowpass?:number};
/** The spring's landing in squares, and how loud it comes through from where the party stands. */
const SPRING_AT={x:CAVE_SPRING.landing[0]/3-.5,y:CAVE_SPRING.landing[2]/3-.5};
const springHeard=(s:GameState):number=>{
  if(s.floor!==3||s.mode==='title'||Math.hypot(s.x-SPRING_AT.x,s.y-SPRING_AT.y)>16)return 0;
  return occlusionProfile(acousticObstruction(s,{x:Math.round(SPRING_AT.x),y:Math.round(SPRING_AT.y)})).gain;
};
/** The running water of the nearest wall spring; the dripping ones are heard drop by drop instead. */
const fontHeard=(s:GameState):{x:number;y:number;gain:number}|undefined=>{
  if(s.floor!==3||s.mode==='title')return;
  const f=springsNear(s,7).find(f=>f.kind!=='drip');if(!f)return;
  const [dx,dy]=VECTORS[f.dir],gain=(f.kind==='stream'?.62:.4)*(1-Math.hypot(f.x-s.x,f.y-s.y)/8)*occlusionProfile(acousticObstruction(s,{x:f.x,y:f.y})).gain;
  return gain>.02?{x:f.x+dx*.4,y:f.y+dy*.4,gain:Math.round(gain*50)/50}:undefined;
};
const bedIds:Record<Scene['floor'],SoundId>={[-2]:'groveBed',[-1]:'groveBed',0:'groveBed',1:'cellarBed',2:'cryptBed',3:'subterraBed',4:'cryptBed',5:'cryptBed'};
const MUSIC_PREF='scriptorium.subterraneum.musica.v1';
const TRACK_PREF='scriptorium.subterraneum.musica.track';
const REPEAT_PREF='scriptorium.subterraneum.musica.repeat';
function readPref(key:string){try{return localStorage.getItem(key);}catch{return null;}}
function writePref(key:string,value:string){try{localStorage.setItem(key,value);}catch{}}
function readMusicEnabled(){try{return localStorage.getItem(MUSIC_PREF)!=='off';}catch{return true;}}
const scoreScenes:Record<Scene['floor'],MusicScene>={[-2]:'grove',[-1]:'monastery',0:'grove',1:'cellar',2:'crypt',3:'crypt',5:'crypt'};

const birdSamples:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/audio/monedula/*.wav',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
export class DungeonAudio {
  private batAudio?:VespertilioAudio;
  private birdAudio?:MonedulaAudio;
  private batSelf:BatSelfMotion|null=null;
  private birdSelf:MonedulaSelfMotion|null=null;
  private wingedField:import('./audio/wingedField').WingedField|null=null;
  private ensureWingedAudio(){
    if(!this.ctx||!this.mixer||this.ctx.state!=='running'||this.settings.muted||this.hidden||this.scene?.mode!=='playing'||this.disposed)return false;
    if(!this.batAudio)this.batAudio=new VespertilioAudio(this.ctx,this.mixer.creaturesInput,this.mixer.nearCreaturesInput);
    if(!this.birdAudio){
      const bird=this.birdAudio=new MonedulaAudio(this.ctx,this.mixer.creaturesInput,this.mixer.nearCreaturesInput);
      void loadMonedulaSamples(this.ctx,file=>birdSamples['../assets/subterraneum/audio/monedula/'+file]??'').then(r=>bird.setSampleBank(r.bank));
    }
    return true;
  }
  setWingedMotion(spell:WingedSpell|null,motion:{flying:boolean;speed01:number;wind?:number}|null,echo=false){
    if(!echo){this.skyWind=spell?motion?.wind??0:0;this.reconcileFlightWind();}
    if(!spell){this.batSelf=this.birdSelf=null;this.batAudio?.update([],null);this.birdAudio?.update([],null);return;}
    if(!this.ensureWingedAudio())return;
    if(echo){this.batAudio?.echo();return;}
    this.batSelf=spell==='vespertilio'&&motion?{flying:motion.flying,hanging:!motion.flying,speed01:motion.speed01}:null;
    const prev=this.birdSelf;
    this.birdSelf=spell==='monedula'&&motion?{id:'self',flight:motion.flying?'flapping':'perched',speed01:motion.speed01}:null;
    if(prev&&this.birdSelf&&prev.flight!==this.birdSelf.flight){if(motion?.flying)this.birdAudio?.takeoff();else this.birdAudio?.landing();}
    this.batAudio?.update(this.wingedField?.bats??[],this.batSelf);this.birdAudio?.update(this.wingedField?.birds??[],this.birdSelf);
  }
  setWingedField(field:import('./audio/wingedField').WingedField|null){
    const previous=this.wingedField;this.wingedField=field;if(!field){this.batAudio?.clear();this.birdAudio?.clear();return;}
    if(!field.bats.length&&!field.birds.length&&!this.batSelf&&!this.birdSelf&&!this.batAudio&&!this.birdAudio)return;
    if(this.ensureWingedAudio()){
      if(previous){
        for(const bat of field.bats){
          // roused, and again as each stoop begins: the cry is what tells where it comes from
          if(field.provoked.has(bat.id)&&!previous.provoked.has(bat.id)||field.striking.has(bat.id)&&!previous.striking.has(bat.id))this.batAudio?.alarm(bat.gain,bat.pan,bat.large,bat.occlusion);
        }
        for(const bird of field.birds){
          if(field.provoked.has(bird.id)&&!previous.provoked.has(bird.id))this.birdAudio?.alarm(bird);
          if(field.striking.has(bird.id)&&!previous.striking.has(bird.id))this.birdAudio?.peck(bird,false);
        }
      }
      this.batAudio?.update(field.bats,this.batSelf);this.birdAudio?.update(field.birds,this.birdSelf);
    }
  }
  birdPeckSound(){if(this.ensureWingedAudio())this.birdAudio?.peck();}
  /** The jackdaw takes a thing in its beak, or lets it go. */
  birdBeakSound(kind:'take'|'drop'){if(this.ensureWingedAudio()){if(kind==='take')this.birdAudio?.pickup();else this.birdAudio?.drop();}}

  private ctx:AudioContext|null=null;
  private mixer:AudioMixer|null=null;
  private bank:SampleBank|null=null;
  private scene:Scene|null=null;
  private acoustic:AcousticRoom|undefined;
  private stress=0;
  private lastState:GameState|null=null;
  private eventCounter=0;
  private settings:AudioSettings;
  private resumeJob:Promise<boolean>|null=null;
  private slots=new Map<string,LoopSlot>();
  private score:MusicScore={};
  private musica:MusicaTransport|null=null;
  private musicOffset=0;
  private musicTrack:TrackId=trackById(readPref(TRACK_PREF)).id;
  private musicRepeat:RepeatMode=readPref(REPEAT_PREF)==='one'?'one':'all';
  private musicEnabled=readMusicEnabled();
  private generation=0;
  private nextToken=0;
  private hidden=false;
  private disposed=false;
  private unsupported=false;
  private seen: {id:SoundId;file:string}[]=[];
  private count=0;
  private musca:ReturnType<typeof flyAcoustic>|null=null;
  /** The wind round one who flies out of doors: the draught of the title screen, without its rain (docs/LET-VENKU.md). */
  private flightWind:TitleWeatherAudio|null=null;
  /** The wind round one who is a bat or a jackdaw out of doors. */
  private skyWind=0;
  private flyField:FlyField|null=null;
  private titleWeather:TitleWeatherAudio|null=null;
  private titleWeatherLevels={rain:0,wind:0};

  constructor(settings:AudioSettings){this.settings=normalizeSettings(settings);}
  get muted(){return this.settings.muted;}
  get unlocked(){return this.ctx?.state==='running';}
  get musicConfigured(){return true;}
  musicSnapshot():PlaylistSnapshot {
    const current=this.musica?.current;
    return playlistSnapshot(this.musicEnabled,!!this.musica?.playing,current?.track.id??this.musicTrack,current?.position??this.musicOffset,this.musicRepeat,this.unlocked);
  }
  selectMusicTrack(id:TrackId):void{
    if(trackById(id).id!==id)return;
    this.musicTrack=id;this.musicOffset=0;writePref(TRACK_PREF,id);
    this.musica?.select(id,0);
  }
  setMusicRepeat(mode:RepeatMode):void{
    if(mode!=='all'&&mode!=='one')return;
    if(this.musicRepeat===mode)return;
    const current=this.musica?.current;
    if(current){this.musicTrack=current.track.id;this.musicOffset=current.position;}
    this.musicRepeat=mode;writePref(REPEAT_PREF,mode);writePref(TRACK_PREF,this.musicTrack);
    this.musica?.setRepeat(mode);
  }
  setMusicEnabled(enabled:boolean):void{
    this.musicEnabled=enabled;
    try{localStorage.setItem(MUSIC_PREF,enabled?'on':'off');}catch{}
    this.updateGate();this.reconcileMusic();
  }
  seekMusic(seconds:number):void{
    const id=this.musica?.current.track.id??this.musicTrack;
    this.musicTrack=id;this.musicOffset=wrap(seconds,trackById(id).duration);
    this.musica?.select(id,this.musicOffset);
  }
  private reconcileMusic(){
    const mode=this.scene?.mode;
    const active=this.musicEnabled&&!this.settings.muted&&!this.hidden&&!this.disposed&&
      (mode==='title'||mode==='playing'||mode==='paused')&&this.ctx?.state==='running';
    if(active&&this.ctx&&this.mixer&&!this.musica){
      try{this.musica=new MusicaTransport(this.ctx,this.mixer.musicInput,this.musicTrack,this.musicRepeat);this.musica.seek(this.musicOffset);}
      catch{/* optional music must not block gameplay or foley */}
    }
    if(this.musica){
      this.musica.setLevel(mode==='title'?1.32:mode==='paused'?1.15:mode==='playing'&&!!this.scene?.activeEnemyId ? .64 : 1.05);
      this.musica.setActive(!!active);
    }
    this.reconcileTitleWeather();
  }
  setTitleWeather(rain:number,wind:number):void{
    this.titleWeatherLevels={rain:Math.max(0,Math.min(1,rain)),wind:Math.max(0,Math.min(1,wind))};
    this.reconcileTitleWeather();
  }
  triggerTitleThunder(delaySec=1.7):void{
    if(this.scene?.mode!=='title'||this.settings.muted||this.hidden||this.disposed||this.ctx?.state!=='running')return;
    this.reconcileTitleWeather();
    this.titleWeather?.triggerThunder(delaySec);
  }
  private reconcileTitleWeather():void{
    const active=this.scene?.mode==='title'&&!this.settings.muted&&!this.hidden&&!this.disposed&&this.ctx?.state==='running';
    const wantAudio=active&&(this.titleWeatherLevels.rain>0.01||this.titleWeatherLevels.wind>0.01);
    if(wantAudio&&this.ctx&&this.mixer&&!this.titleWeather){
      try{this.titleWeather=new TitleWeatherAudio(this.ctx,this.mixer.ambienceInput);}
      catch{/* optional weather audio must never block */}
    }
    this.titleWeather?.setState(active,this.titleWeatherLevels.rain,this.titleWeatherLevels.wind);
  }
  private get running(){return !!this.scene&&(this.scene.mode==='playing'||this.scene.mode==='title')&&!this.hidden&&!this.settings.muted&&!this.disposed;}
  /** Invoke only from a real click/tap/key event. One context throughout a run/session. */
  unlock():Promise<boolean>{
    if(this.disposed||this.settings.muted||this.unsupported||typeof window==='undefined')return Promise.resolve(false);
    if(!this.ctx){
      try{
        const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
        if(!Ctor){this.unsupported=true;return Promise.resolve(false);}
        this.ctx=new Ctor({latencyHint:'interactive'});
        this.mixer=new AudioMixer(this.ctx,this.settings);
        this.bank=new SampleBank(this.ctx);
        if(this.scene)this.writeScene();
        this.bank.preload();
      }catch{this.unsupported=true;this.mixer?.dispose();void this.ctx?.close().catch(()=>{});this.ctx=null;return Promise.resolve(false);}
    }
    if(this.ctx.state==='running'){this.reconcile();this.reconcileMusic();return Promise.resolve(true);}
    if(this.resumeJob)return this.resumeJob;
    const context=this.ctx;
    this.resumeJob=context.resume().then(()=>{
      const ok=!this.disposed&&context.state==='running';
      if(ok){this.reconcile();this.reconcileMusic();}
      return ok;
    }).catch(()=>false).finally(()=>{this.resumeJob=null;});
    return this.resumeJob;
  }
  setSettings(settings:AudioSettings):void{
    const wasMuted=this.settings.muted;
    this.settings=normalizeSettings(settings);
    this.mixer?.applySettings(this.settings);this.updateGate();
    if(!wasMuted&&this.settings.muted)this.cancelScene(.04);
    else this.reconcile();
    this.reconcileMusic();
  }
  setHidden(hidden:boolean):void{
    if(this.hidden===hidden)return;
    this.hidden=hidden;this.updateGate();
    if(hidden)this.cancelScene(.04);
    this.reconcileMusic();
    if(!hidden&&this.ctx&&!this.settings.muted){
      // Previously unlocked context can resume on return; if the browser blocks it,
      // the next actual gesture will try again.
      void this.unlock();
    }
  }
  syncScene(state:GameState):void{
    if(this.lastState!==state){this.acoustic=estimateRoomAcoustics(state);this.stress=somaticStress(state);this.lastState=state;}
    const previous=this.scene;const {floor,x,y,dir,torchFuel,mode,activeEnemyId,seed,monastery}=state;this.scene={floor,x,y,dir,torchFuel,mode,activeEnemyId,seed,monastery,noStove:!cellaHas(state.floors[-1],'stove'),builtFire:state.mode==='playing'?nearbyLitFire(state):undefined,silva:floor===0&&!!getTile(state,x,y)?.silva,silvaMist:silvaWeather(state.steps)!=='calm',heart:state.mode==='playing'&&hurtLevel(state.party.player)==='critical',under:state.mode==='playing'&&!!state.dive,spring:springHeard(state),font:fontHeard(state)};this.updateGate();
    const changed=!!previous&&(previous.floor!==state.floor||previous.seed!==state.seed);
    const titleBoundary=!!previous&&((previous.mode==='title')!==(state.mode==='title'));
    if(titleBoundary||changed||state.mode==='gameover'){this.musca=null;this.flyField=null;}
    this.reconcileFlightWind();
    if(titleBoundary)this.cancelScene(.08);
    else if(changed){this.generation++;this.mixer?.stopShots(.045);for(const [key,slot] of [...this.slots])if(key.startsWith('fly:')){slot.voice?.stop(.12);this.slots.delete(key);}}
    this.writeScene();this.reconcileMusic();
    if(!this.running){
      if(previous?.mode==='playing'||previous?.mode==='title'||changed)this.cancelScene(state.mode==='gameover'?.13:.04);
      return;
    }
    this.reconcile();
  }
  resetScene(state:GameState):void{
    this.musca=null;this.flyField=null;this.reconcileFlightWind();this.cancelScene(.045);this.scene=null;this.lastState=null;this.eventCounter=0;this.syncScene(state);
  }
  private updateGate():void{
    this.mixer?.setAudible(!!this.scene&&(this.scene.mode==='playing'||this.scene.mode==='title'||(this.scene.mode==='paused'&&this.musicEnabled)||this.scene.mode==='gameover')&&!this.hidden&&!this.settings.muted&&!this.disposed);
  }
  private writeScene():void{
    this.updateGate();
    if(this.scene&&this.mixer){
      const title=this.scene.mode==='title';
      this.mixer.setRoom(title?1:this.scene.floor,title?undefined:this.acoustic);
      this.mixer.setSomatic(title?0:this.stress);
      this.mixer.setUnderwater(!title&&!!this.scene.under);
      this.mixer.setCombat(!title&&this.scene.mode==='playing'&&!!this.scene.activeEnemyId);
      this.mixer.setListener(this.scene.x,this.scene.y,this.scene.dir);
    }
  }
  private cancelScene(fade=.045):void{
    this.batAudio?.clear();this.birdAudio?.clear();this.wingedField=null;this.batSelf=this.birdSelf=null;
    this.generation++;
    this.mixer?.stopShots(fade);
    for(const slot of this.slots.values())slot.voice?.stop(fade);
    this.slots.clear();
  }

  /** Render only committed physical events. Delays use the audio clock, not setTimeout.
   * Generation token prevents a preloaded late sound escaping a pause, mute or floor transition. */
  emit(cues:readonly SoundCue[],allowEnding=false):void{
    const playing=this.running&&this.scene?.mode==='playing';
    // Wing beats are a continuous positional field, no legacy alert/step buzz shots.
    cues=cues.filter(c=>c.id!=='flyBuzz');
    if(!cues.length||!this.bank||!this.ctx||!this.mixer||this.settings.muted||this.hidden||(!playing&&!allowEnding))return;
    const epoch=this.generation, bank=this.bank, mixer=this.mixer, context=this.ctx;
    const ready=this.resumeJob??Promise.resolve(context.state==='running');
    const ordinal=this.eventCounter++;const seed=this.scene?.seed??0;
    const requests=cues.map(cue=>({cue,file:bank.nextFile(cue.id)}));
    // Decode one committed action as a batch. A slow first-use sample must not
    // make its impact precede its attack cry or its body impact precede its fall.
    void Promise.all([ready,Promise.all(requests.map(r=>bank.load(r.file)))]).then(([unlocked,buffers])=>{
      const stillPlaying=this.running&&this.scene?.mode==='playing';
      if(!unlocked||this.disposed||this.ctx!==context||epoch!==this.generation||this.settings.muted||this.hidden||
        (!stillPlaying&&!allowEnding)||context.state!=='running')return;
      requests.forEach(({cue,file},index)=>{
        const buffer=buffers[index];if(!buffer)return;
        const v=mixer.play(buffer,cueVoiceOptions(cue,audioVariation(seed,ordinal,index,cue.id)));
        if(v){this.count++;this.seen.push({id:cue.id,file});if(this.seen.length>40)this.seen.shift();}
      });
    }).catch(()=>{/* audio failure must never block the game */});
  }

  /** Future composition hook. Supply only authorized local/original music URLs; no score
   * is configured or fetched in this release. Multiple stems can crossfade by location. */
  setMusicScore(score:MusicScore):void{
    this.score={...score};this.reconcile();
  }
  /** One perspective bed, owned by the normal scene lifecycle. No repeated buzz one-shots. */
  private reconcileFlightWind():void{
    const level=Math.max(this.musca?.wind??0,this.skyWind);
    const active=level>.01&&this.scene?.mode==='playing'&&!this.settings.muted&&!this.hidden&&!this.disposed&&this.ctx?.state==='running';
    if(active&&this.ctx&&this.mixer&&!this.flightWind){
      try{this.flightWind=new TitleWeatherAudio(this.ctx,this.mixer.ambienceInput);}
      catch{/* the wind is never worth a stop */}
    }
    this.flightWind?.setState(active,0,level);
  }
  setMuscaMotion(motion:ReturnType<typeof flyAcoustic>|null):void{
    const was=!!this.musca;this.musca=motion;this.reconcileFlightWind();
    if(was!==!!motion){
      if(motion){this.generation++;this.mixer?.stopShots(.06);}
      this.reconcile();return;
    }
    if(motion){const slot=this.slots.get('musca-sense');if(slot){slot.gain=motion.gain;slot.voice?.setGain(motion.gain,.20);slot.voice?.setRate(motion.rate);slot.voice?.setLowpass(motion.lowpass);}else this.reconcile();}
  }
  /** Audio-only updates, ~10 Hz, independent of committed turns or movement simulation.
   * Keep the same buffer voice per fly; smooth volume, stereo position, pitch & occlusion. */
  setFlyField(field:FlyField|null):void{
    if(field&&(!this.scene||this.scene.floor!==field.floor||this.scene.seed!==field.seed))return;
    this.flyField=field;
    if(!this.running||!this.bank||!this.mixer||this.ctx?.state!=='running')return;
    const desired=new Map<string,LoopRequest>();
    this.addFlyLoops(desired,this.bank);
    for(const [key,slot] of [...this.slots])if(key.startsWith('fly:')&&!desired.has(key)){
      slot.voice?.stop(this.musca?.12:.35);this.slots.delete(key);
    }
    for(const [key,req] of desired)this.reconcileLoop(key,req);
  }
  private addFlyLoops(desired:Map<string,LoopRequest>,bank:SampleBank):void{
    const scene=this.scene,state=this.lastState;if(!scene||scene.mode!=='playing'||this.musca||!state)return;
    const field=this.flyField?.floor===scene.floor&&this.flyField.seed===scene.seed
      ?this.flyField:gridFlyField(state,this.ctx?.currentTime??0);
    const def=SOUND_CATALOG.flyWingLoop,file=def.files[0];
    for(const v of field.sources){
      if(!state.enemies.some(e=>e.id===v.id&&aliveFly(e,state.floor)))continue;
      desired.set('fly:'+v.id,{signature:file,bus:def.bus,gain:def.gain*v.gain,pan:v.pan,rate:v.rate,lowpass:v.lowpass,phase:v.phase,fade:.34,load:()=>bank.load(file)});
    }
  }
  private reconcile():void{
    this.reconcileFlightWind();
    if(!this.running||!this.scene||!this.bank||!this.mixer||this.ctx?.state!=='running')return;
    const bank=this.bank,scene=this.scene;
    const desired=new Map<string,LoopRequest>();
    const ambient=(key:string,id:SoundId,gain:number,pan?:number)=>{
      const def=SOUND_CATALOG[id],file=def.files[0];
      desired.set(key,{signature:file,bus:def.bus,gain:def.gain*gain,pan,fade:key==='torch'?.30:1.0,load:()=>bank.load(file)});
    };
    if(scene.mode==='title'){
      // Actual wall torch ambience on the new animated title screen.
      ambient('environment','cellarBed',.46);
      ambient('torch','torchBed',.95,.32);
    }else if(scene.floor===-1){
      ambient('environment','groveBed',(scene.monastery.windowOpen||scene.monastery.gardenWindowOpen!==false)?.23:.07);
      if(scene.monastery.fuel>0){
        const def=SOUND_CATALOG.torchBed,file=def.files[0];
        desired.set('hearth',{signature:file,bus:def.bus,gain:def.gain*.90,position:{x:3,y:1,z:.65},fade:.6,load:()=>bank.load(file)});
      }
      if(stoveLit(scene.monastery.stove)&&!scene.noStove){
        // the tiled stove in the Cella: the same crackle, heard from before it (docs/TOPENI.md)
        const def=SOUND_CATALOG.torchBed,file=def.files[0];
        desired.set('stove',{signature:file,bus:def.bus,gain:def.gain*.80,position:{x:31,y:4,z:.5},fade:.6,load:()=>bank.load(file)});
      }
      // A separate physical cooking fire; no dungeon drip loop and no personal torch.
      const def=SOUND_CATALOG.torchBed,file=def.files[0];
      desired.set('cookfire',{signature:file,bus:def.bus,gain:def.gain*.58,position:{x:9,y:1,z:.55},fade:.6,load:()=>bank.load(file)});
    }else{
      // Forest has its own wind/leaf/bird bed. Leave existing grove and cellar audio unchanged.
      ambient('environment',scene.silva?'silvaBed':bedIds[scene.floor]??'cellarBed',scene.silva?(scene.silvaMist?.85:1):scene.floor>0&&scene.torchFuel<=0?1.18:1);
      if(scene.floor!==0&&scene.floor!==-2&&scene.torchFuel>0)ambient('torch','torchBed',.37+.63*Math.sqrt(scene.torchFuel/100),.46);
      if(scene.spring){
       // the spring is heard from where its water strikes the pool
       const def=SOUND_CATALOG.springBed,file=def.files[0];
       desired.set('spring',{signature:file,bus:def.bus,gain:def.gain*scene.spring,position:{x:SPRING_AT.x,y:SPRING_AT.y,z:-.3},fade:.8,load:()=>bank.load(file)});
      }
      if(scene.font){
       const def=SOUND_CATALOG.springBed,file=def.files[0],f=scene.font;
       desired.set('font',{signature:file+'@'+f.x+','+f.y,bus:def.bus,gain:def.gain*f.gain,position:{x:f.x,y:f.y,z:-.2},fade:.7,load:()=>bank.load(file)});
      }
      if(scene.builtFire){
       const f=scene.builtFire,def=SOUND_CATALOG.torchBed,file=def.files[0];
       desired.set('built-fire:'+f.x+','+f.y,{signature:file,bus:def.bus,gain:def.gain*(f.stage!=='fire'?.95:.76),position:{x:f.x,y:f.y,z:.35},fade:.45,load:()=>bank.load(file)});
      }
    }
    if(scene.mode==='playing'&&this.musca){
      // The ambient world gets quieter, not silent; the projected senses take precedence.
      for(const req of desired.values())if(req.bus==='ambience')req.gain*=.40;
      const def=SOUND_CATALOG.muscaSense,file=def.files[0];
      desired.set('musca-sense',{signature:file,bus:def.bus,gain:this.musca.gain,fade:.35,load:()=>bank.load(file)});
    }
    this.addFlyLoops(desired,bank);
    // his own heart, while the scribe is under a quarter of his health
    if(scene.heart&&this.ctx&&!this.musca)desired.set('heart',{signature:'heart',bus:'foley',gain:.85,fade:.2,load:()=>Promise.resolve(this.heartLoop())});
    const stems=scene.mode==='title'?[]:((scene.activeEnemyId&&this.score.combat?.length?this.score.combat:this.score[scoreScenes[scene.floor]])??[]);
    for(const stem of stems.slice(0,4)){
      if(!stem?.id||!stem.url)continue;
      this.addMusic(desired,stem,bank);
    }
    for(const [key,slot] of [...this.slots])if(!desired.has(key)){
      slot.voice?.stop(key.startsWith('score:')?1.2:key.startsWith('fly:')&&this.musca?.12:.32);this.slots.delete(key);
    }
    for(const [key,req] of desired)this.reconcileLoop(key,req);
  }
  private heart:AudioBuffer|null=null;
  /** No sample for it: the two thumps are computed once and looped. */
  private heartLoop():AudioBuffer|null{
    if(!this.heart&&this.ctx){
      const data=heartbeatSamples(this.ctx.sampleRate);
      this.heart=this.ctx.createBuffer(1,data.length,this.ctx.sampleRate);this.heart.getChannelData(0).set(data);
    }
    return this.heart;
  }
  private addMusic(map:Map<string,LoopRequest>,stem:MusicStem,bank:SampleBank){
    const signature=JSON.stringify([stem.url,stem.loopStart,stem.loopEnd]);
    const g=typeof stem.gain==='number'&&Number.isFinite(stem.gain)?Math.max(0,Math.min(1,stem.gain)):.85;
    map.set('score:'+stem.id,{signature,bus:'music',gain:g,loopStart:stem.loopStart,loopEnd:stem.loopEnd,fade:1.2,load:()=>bank.loadURL('score:'+stem.url,stem.url)});
  }
  private reconcileLoop(key:string,req:LoopRequest):void{
    const old=this.slots.get(key);
    if(old?.signature===req.signature){
      if(old.gain!==req.gain){old.gain=req.gain;old.voice?.setGain(req.gain,.3);}
      if(req.pan!==undefined&&req.pan!==old.pan){old.pan=req.pan;old.voice?.setPan(req.pan);}
      if(req.rate!==undefined&&req.rate!==old.rate){old.rate=req.rate;old.voice?.setRate(req.rate);}
      if(req.lowpass!==undefined&&req.lowpass!==old.lowpass){old.lowpass=req.lowpass;old.voice?.setLowpass(req.lowpass);}
      if(key==='musca-sense'&&this.musca){old.voice?.setRate(this.musca.rate);old.voice?.setLowpass(this.musca.lowpass);}
      return;
    }
    old?.voice?.stop(req.fade);
    const slot:LoopSlot={signature:req.signature,gain:req.gain,voice:null,token:++this.nextToken,pan:req.pan,rate:req.rate,lowpass:req.lowpass};
    this.slots.set(key,slot);
    const mixer=this.mixer!;
    void req.load().then(buffer=>{
      if(!buffer||this.slots.get(key)?.token!==slot.token||!this.running||this.ctx?.state!=='running')return;
      const sense=key==='musca-sense'?this.musca:null;if(key==='musca-sense'&&!sense)return;
      slot.voice=mixer.play(buffer,{bus:req.bus,gain:slot.gain,pan:slot.pan,position:req.position,loop:true,rate:sense?.rate??slot.rate??1,lowpass:sense?.lowpass??slot.lowpass,fadeIn:req.fade,loopStart:req.loopStart,loopEnd:req.loopEnd,loopPhase:req.phase});
    }).catch(()=>{/* optional loop unavailable */});
  }
  diagnostics(){
    return {context:this.unsupported?'unsupported':this.ctx?.state??'not-started',scene:this.scene?.floor??null,
      active:this.running,hidden:this.hidden,settings:{...this.settings},scoreConfigured:this.musicConfigured,music:{...this.musicSnapshot(),voices:this.musica?.voices??0},
      samples:this.bank?.diagnostics()??null,loops:[...this.slots].filter(([,v])=>v.voice).map(([k,v])=>({key:k,clip:v.signature})),played:this.count,recent:[...this.seen],
      mixer:this.mixer?.diagnostics()??null};
  }
  dispose():void{
    if(this.disposed)return;
    this.disposed=true;this.batAudio?.dispose();this.birdAudio?.dispose();this.titleWeather?.dispose();this.titleWeather=null;this.flightWind?.dispose();this.flightWind=null;this.musica?.dispose();this.musica=null;this.cancelScene(.005);this.mixer?.dispose();
    if(this.ctx)void this.ctx.close().catch(()=>{});
    this.ctx=null;this.mixer=null;this.bank=null;this.heart=null;
  }
}
