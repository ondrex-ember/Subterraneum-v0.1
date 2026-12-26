/** Physical sound vocabulary. There are deliberately no reward, level-up, critical-note or UI jingles. */
export type AudioBus = 'foley' | 'ambience' | 'creatures' | 'music';
export type AudioChannel = 'master' | AudioBus;
export interface AudioSettings {
  muted:boolean; master:number; foley:number; ambience:number; creatures:number; music:number;
}
export const DEFAULT_AUDIO_SETTINGS:Readonly<AudioSettings> = {
  muted:false, master:0.78, foley:0.80, ambience:0.62, creatures:0.72, music:0.45
};
export const AUDIO_SETTINGS_KEY='scriptorium.subterraneum.audio.v1';
export function unit(value:unknown,fallback:number):number {
  return typeof value==='number' && Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
}
export function normalizeSettings(value:unknown):AudioSettings {
  const x=value&&typeof value==='object'?value as Partial<AudioSettings>:{};
  return {muted:typeof x.muted==='boolean'?x.muted:DEFAULT_AUDIO_SETTINGS.muted,
    master:unit(x.master,DEFAULT_AUDIO_SETTINGS.master),foley:unit(x.foley,DEFAULT_AUDIO_SETTINGS.foley),
    ambience:unit(x.ambience,DEFAULT_AUDIO_SETTINGS.ambience),creatures:unit(x.creatures,DEFAULT_AUDIO_SETTINGS.creatures),
    music:unit(x.music,DEFAULT_AUDIO_SETTINGS.music)};
}
export function readAudioSettings():AudioSettings {
  try {return normalizeSettings(JSON.parse(localStorage.getItem(AUDIO_SETTINGS_KEY)??'null'));}
  catch {return {...DEFAULT_AUDIO_SETTINGS};}
}
export function saveAudioSettings(settings:AudioSettings):void {
  try {localStorage.setItem(AUDIO_SETTINGS_KEY,JSON.stringify(normalizeSettings(settings)));} catch {/* private browsing */}
}
type SoundSpec={bus:AudioBus; files:readonly string[]; gain:number; rate:readonly [number,number]};
export const SOUND_CATALOG={
  stepStone:{bus:'foley',files:['step-stone-1','step-stone-2','step-stone-3'],gain:.72,rate:[.94,1.05]},
  stepSoil:{bus:'foley',files:['step-soil-1','step-soil-2','step-soil-3'],gain:.68,rate:[.94,1.05]},
  stepWater:{bus:'foley',files:['step-water-1','step-water-2','step-water-3'],gain:.72,rate:[.96,1.04]},
  pivot:{bus:'foley',files:['pivot-stone'],gain:.43,rate:[.95,1.06]},
  gate:{bus:'foley',files:['gate-open'],gain:.88,rate:[.97,1.03]},
  stoneSlide:{bus:'foley',files:['stone-slide'],gain:.92,rate:[.97,1.03]},
  rummage:{bus:'foley',files:['rummage'],gain:.50,rate:[.96,1.05]},
  chalk:{bus:'foley',files:['chalk'],gain:.40,rate:[.95,1.05]},
  bandage:{bus:'foley',files:['bandage'],gain:.45,rate:[.96,1.04]},
  torchIgnition:{bus:'foley',files:['torch-ignite'],gain:.56,rate:[.96,1.03]},
  hatch:{bus:'foley',files:['hatch'],gain:.82,rate:[.96,1.04]},
  locked:{bus:'foley',files:['gate-locked'],gain:.68,rate:[.97,1.03]},
  flailSwing:{bus:'foley',files:['flail-swing'],gain:.66,rate:[.94,1.06]},
  daggerSwing:{bus:'foley',files:['dagger-swing'],gain:.53,rate:[.94,1.06]},
  flailImpact:{bus:'foley',files:['flail-impact'],gain:.92,rate:[.93,1.05]},
  daggerImpact:{bus:'foley',files:['dagger-impact'],gain:.79,rate:[.94,1.06]},
  shieldRaise:{bus:'foley',files:['shield-raise'],gain:.60,rate:[.97,1.04]},
  shieldImpact:{bus:'foley',files:['shield-impact'],gain:.90,rate:[.94,1.04]},
  wolf:{bus:'creatures',files:['wolf-growl'],gain:.78,rate:[.94,1.04]},
  breath:{bus:'creatures',files:['breath'],gain:.42,rate:[.96,1.03]},
  smoke:{bus:'foley',files:['smoke-fizz'],gain:.59,rate:[.96,1.04]},
  cough:{bus:'creatures',files:['cough'],gain:.52,rate:[.97,1.03]},
  extinguish:{bus:'foley',files:['torch-out'],gain:.42,rate:[.96,1.03]},
  fall:{bus:'foley',files:['body-fall'],gain:.68,rate:[.95,1.03]},
  bump:{bus:'foley',files:['boot-bump'],gain:.35,rate:[.94,1.06]},
  cloth:{bus:'foley',files:['cloth-shift'],gain:.35,rate:[.96,1.04]},
  // Sonus bestiary: isolated original enemy vocalizations and physical effects.
  vitAlert:{bus:'creatures',files:['vit-alert'],gain:0.94,rate:[.91,1.09]},
  vitStrike:{bus:'creatures',files:['vit-strike'],gain:0.76,rate:[.91,1.09]},
  vitPain:{bus:'creatures',files:['vit-pain'],gain:0.68,rate:[.91,1.09]},
  vitDeath:{bus:'creatures',files:['vit-death'],gain:0.75,rate:[.91,1.09]},
  minerAlert:{bus:'creatures',files:['miner-alert'],gain:0.94,rate:[.91,1.09]},
  minerStrike:{bus:'creatures',files:['miner-strike'],gain:0.76,rate:[.91,1.09]},
  minerPain:{bus:'creatures',files:['miner-pain'],gain:0.68,rate:[.91,1.09]},
  minerDeath:{bus:'creatures',files:['miner-death'],gain:0.75,rate:[.91,1.09]},
  wolfAlert:{bus:'creatures',files:['wolf-alert'],gain:0.94,rate:[.91,1.09]},
  wolfStrike:{bus:'creatures',files:['wolf-strike'],gain:0.76,rate:[.91,1.09]},
  wolfPain:{bus:'creatures',files:['wolf-pain'],gain:0.68,rate:[.91,1.09]},
  wolfDeath:{bus:'creatures',files:['wolf-death'],gain:0.75,rate:[.91,1.09]},
  dogAlert:{bus:'creatures',files:['dog-alert'],gain:0.94,rate:[.91,1.09]},
  dogStrike:{bus:'creatures',files:['dog-strike'],gain:0.76,rate:[.91,1.09]},
  dogPain:{bus:'creatures',files:['dog-pain'],gain:0.68,rate:[.91,1.09]},
  dogDeath:{bus:'creatures',files:['dog-death'],gain:0.75,rate:[.91,1.09]},
  ratAlert:{bus:'creatures',files:['rat-alert'],gain:0.82,rate:[.91,1.09]},
  ratStrike:{bus:'creatures',files:['rat-strike'],gain:0.66,rate:[.91,1.09]},
  ratPain:{bus:'creatures',files:['rat-pain'],gain:0.59,rate:[.91,1.09]},
  ratDeath:{bus:'creatures',files:['rat-death'],gain:0.65,rate:[.91,1.09]},
  snakeAlert:{bus:'creatures',files:['snake-alert'],gain:0.82,rate:[.91,1.09]},
  snakeStrike:{bus:'creatures',files:['snake-strike'],gain:0.66,rate:[.91,1.09]},
  snakePain:{bus:'creatures',files:['snake-pain'],gain:0.59,rate:[.91,1.09]},
  snakeDeath:{bus:'creatures',files:['snake-death'],gain:0.65,rate:[.91,1.09]},
  toadAlert:{bus:'creatures',files:['toad-alert'],gain:0.82,rate:[.91,1.09]},
  toadStrike:{bus:'creatures',files:['toad-strike'],gain:0.66,rate:[.91,1.09]},
  toadPain:{bus:'creatures',files:['toad-pain'],gain:0.59,rate:[.91,1.09]},
  toadDeath:{bus:'creatures',files:['toad-death'],gain:0.65,rate:[.91,1.09]},
  wraithAlert:{bus:'creatures',files:['wraith-alert'],gain:0.86,rate:[.91,1.09]},
  wraithStrike:{bus:'creatures',files:['wraith-strike'],gain:0.69,rate:[.91,1.09]},
  wraithPain:{bus:'creatures',files:['wraith-pain'],gain:0.62,rate:[.91,1.09]},
  wraithDeath:{bus:'creatures',files:['wraith-death'],gain:0.68,rate:[.91,1.09]},
  minerwraithAlert:{bus:'creatures',files:['minerwraith-alert'],gain:0.86,rate:[.91,1.09]},
  minerwraithStrike:{bus:'creatures',files:['minerwraith-strike'],gain:0.69,rate:[.91,1.09]},
  minerwraithPain:{bus:'creatures',files:['minerwraith-pain'],gain:0.62,rate:[.91,1.09]},
  minerwraithDeath:{bus:'creatures',files:['minerwraith-death'],gain:0.68,rate:[.91,1.09]},
  weaponMiss:{bus:'foley',files:['weapon-miss'],gain:0.69,rate:[.93,1.07]},
  pickSwing:{bus:'foley',files:['pick-swing'],gain:0.76,rate:[.93,1.07]},
  weaponParry:{bus:'foley',files:['weapon-parry'],gain:0.83,rate:[.93,1.07]},
  pickHit:{bus:'foley',files:['pick-hit'],gain:0.91,rate:[.93,1.07]},
  biteHit:{bus:'foley',files:['bite-hit'],gain:0.83,rate:[.93,1.07]},
  toadHit:{bus:'foley',files:['toad-hit'],gain:0.89,rate:[.93,1.07]},
  ghostHit:{bus:'foley',files:['ghost-hit'],gain:0.78,rate:[.93,1.07]},
  humanFall:{bus:'foley',files:['human-fall'],gain:0.93,rate:[.93,1.07]},
  animalFall:{bus:'foley',files:['animal-fall'],gain:0.87,rate:[.93,1.07]},
  ratFall:{bus:'foley',files:['rat-fall'],gain:0.83,rate:[.93,1.07]},
  snakeFall:{bus:'foley',files:['snake-fall'],gain:0.85,rate:[.93,1.07]},
  toadFall:{bus:'foley',files:['toad-fall'],gain:0.90,rate:[.93,1.07]},
  ghostFade:{bus:'foley',files:['ghost-fade'],gain:0.75,rate:[.93,1.07]},
  cellarBed:{bus:'ambience',files:['amb-cellar'],gain:.43,rate:[1,1]},
  cryptBed:{bus:'ambience',files:['amb-crypt'],gain:.52,rate:[1,1]},
  groveBed:{bus:'ambience',files:['amb-grove'],gain:.56,rate:[1,1]},
  torchBed:{bus:'ambience',files:['amb-torch'],gain:.48,rate:[1,1]},
} as const satisfies Record<string,SoundSpec>;
export type SoundId=keyof typeof SOUND_CATALOG;
export const CLIP_NAMES=Array.from(new Set(Object.values(SOUND_CATALOG).flatMap(s=>[...s.files])));
export type MusicScene='monastery'|'grove'|'cellar'|'crypt'|'combat';
export interface MusicStem {
  id:string; url:string; gain?:number; loopStart?:number; loopEnd?:number;
}
/** Empty until a user-provided or authorized original score is deliberately configured. */
export type MusicScore=Partial<Record<MusicScene,readonly MusicStem[]>>;
