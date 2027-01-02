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
  muscaSense:{bus:'ambience',files:['musca-sense-loop'],gain:1,rate:[1,1]},
  flyWingLoop:{bus:'creatures',files:['fly-wing-loop'],gain:.88,rate:[1,1]},
  flyBuzz:{bus:'creatures',files:['fly-buzz-a','fly-buzz-b'],gain:.38,rate:[.90,1.10]},
  flyDive:{bus:'creatures',files:['fly-dive'],gain:.57,rate:[.92,1.08]},
  flyStop:{bus:'creatures',files:['fly-stop'],gain:.43,rate:[.96,1.05]},
  giantWake:{bus:'creatures',files:['giant-wake'],gain:.90,rate:[.97,1.03]},
  giantStomp:{bus:'creatures',files:['giant-stomp'],gain:.82,rate:[.95,1.04]},
  giantSweep:{bus:'creatures',files:['giant-sweep'],gain:.79,rate:[.98,1.02]},
  giantImpact:{bus:'foley',files:['giant-impact'],gain:.94,rate:[.97,1.03]},
  giantHit:{bus:'creatures',files:['giant-hit'],gain:.78,rate:[.95,1.05]},
  giantDeath:{bus:'creatures',files:['giant-death'],gain:.88,rate:[1,1]},
  giantFall:{bus:'creatures',files:['giant-fall'],gain:1.0,rate:[1,1]},
  subterraBed:{bus:'ambience',files:['amb-subterra'],gain:.64,rate:[1,1]},
  spiderTarsus:{bus:'creatures',files:['spider-tarsus-1','spider-tarsus-2','spider-tarsus-3'],gain:.58,rate:[.90,1.10]},
  spiderHiss:{bus:'creatures',files:['spider-hiss-small'],gain:.72,rate:[.92,1.08]},
  spiderMotherHiss:{bus:'creatures',files:['spider-hiss-mother'],gain:.86,rate:[.92,1.07]},
  spiderStrike:{bus:'creatures',files:['spider-strike-small'],gain:.72,rate:[.92,1.08]},
  spiderMotherStrike:{bus:'creatures',files:['spider-strike-mother'],gain:.86,rate:[.93,1.06]},
  spiderPain:{bus:'creatures',files:['spider-pain'],gain:.66,rate:[.90,1.10]},
  spiderFall:{bus:'creatures',files:['spider-fall'],gain:.68,rate:[.90,1.10]},
  stepStone:{bus:'foley',files:['step-stone-1','step-stone-2','step-stone-3'],gain:.72,rate:[.94,1.05]},
  stepSoil:{bus:'foley',files:['step-soil-1','step-soil-2','step-soil-3'],gain:.68,rate:[.94,1.05]},
  stepWater:{bus:'foley',files:['step-water-1','step-water-2','step-water-3'],gain:.72,rate:[.96,1.04]},
  // Boots on an oak stair, written in code instead of recorded (audio/synth.ts).
  stepOak:{bus:'foley',files:['step-oak-1','step-oak-2','step-oak-3','step-oak-4'],gain:.56,rate:[.95,1.05]},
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
  // Felis: synthesized for the game, the roar over its own wolf growl.
  catHiss:{bus:'creatures',files:['cat-hiss'],gain:0.80,rate:[.94,1.08]},
  catSwipe:{bus:'creatures',files:['cat-swipe'],gain:0.86,rate:[.94,1.08]},
  catRoar:{bus:'creatures',files:['cat-roar'],gain:1.16,rate:[.96,1.03]},
  catGiant:{bus:'creatures',files:['cat-roar'],gain:1.20,rate:[.70,.74]},
  catPurr:{bus:'creatures',files:['cat-purr'],gain:0.70,rate:[.97,1.03]},
  catStare:{bus:'creatures',files:['cat-stare'],gain:0.80,rate:[.97,1.03]},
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
  // Sonus v6.8: richer practical Foley, near-field hits and individual movement.
  wolfThreat:{bus:'creatures',files:['wolf-growl-deep-a', 'wolf-growl-deep-b'],gain:1.15,rate:[0.84,0.91]},
  wolfLunge:{bus:'creatures',files:['wolf-lunge-snarl-a', 'wolf-lunge-snarl-b'],gain:1.12,rate:[0.87,0.94]},
  wolfWhimper:{bus:'creatures',files:['wolf-retreat-whimper'],gain:1.04,rate:[.90,.99]},
  dogWhimper:{bus:'creatures',files:['dog-retreat-whimper'],gain:1.02,rate:[.98,1.08]},
  ratDistress:{bus:'creatures',files:['rat-pain','rat-alert'],gain:.84,rate:[1.06,1.14]},
  snakeDistress:{bus:'creatures',files:['snake-pain'],gain:.82,rate:[.85,.94]},
  toadDistress:{bus:'creatures',files:['toad-pain'],gain:.88,rate:[.83,.93]},
  humanDistress:{bus:'creatures',files:['vit-pain'],gain:.88,rate:[.83,.94]},
  minerDistress:{bus:'creatures',files:['miner-pain'],gain:.88,rate:[.80,.93]},
  ghostDistress:{bus:'creatures',files:['wraith-pain'],gain:.84,rate:[.80,.92]},
  minerGhostDistress:{bus:'creatures',files:['minerwraith-pain'],gain:.84,rate:[.80,.92]},
  spiderDistress:{bus:'creatures',files:['spider-pain'],gain:.82,rate:[1.04,1.12]},
  motherDistress:{bus:'creatures',files:['spider-pain'],gain:.92,rate:[.73,.85]},
  guardianDistress:{bus:'foley',files:['metal-parry-close'],gain:.76,rate:[.73,.85]},
  wolfRetreat:{bus:'creatures',files:['wolf-retreat-growl'],gain:0.96,rate:[0.88,0.95]},
  flailHeavySwing:{bus:'foley',files:['flail-swing-heavy-a', 'flail-swing-heavy-b'],gain:1.07,rate:[0.94,1.04]},
  flailBodyHit:{bus:'foley',files:['flail-body-hit-a', 'flail-body-hit-b'],gain:1.26,rate:[0.94,1.04]},
  bladeBodyHit:{bus:'foley',files:['blade-body-hit-a', 'blade-body-hit-b'],gain:1.18,rate:[0.95,1.05]},
  staffSweep:{bus:'foley',files:['staff-sweep-a'],gain:1.00,rate:[0.95,1.05]},
  staffTripHit:{bus:'foley',files:['staff-trip-hit'],gain:1.20,rate:[0.95,1.05]},
  staffTripMiss:{bus:'foley',files:['staff-trip-miss'],gain:0.96,rate:[0.95,1.05]},
  shieldSet:{bus:'foley',files:['shield-set-close'],gain:1.02,rate:[0.96,1.04]},
  shieldBlock:{bus:'foley',files:['shield-block-a', 'shield-block-b'],gain:1.34,rate:[0.94,1.04]},
  bodyBluntClose:{bus:'foley',files:['body-blunt-close-a', 'body-blunt-close-b'],gain:1.23,rate:[0.94,1.04]},
  bodyBladeClose:{bus:'foley',files:['body-blade-close'],gain:1.18,rate:[0.95,1.05]},
  biteClose:{bus:'foley',files:['bite-close'],gain:1.20,rate:[0.94,1.06]},
  toadClose:{bus:'foley',files:['toad-close'],gain:1.18,rate:[0.94,1.06]},
  spiritClose:{bus:'foley',files:['spirit-close'],gain:1.12,rate:[0.94,1.06]},
  metalParryClose:{bus:'foley',files:['metal-parry-close'],gain:1.19,rate:[0.95,1.05]},
  nearMissClose:{bus:'foley',files:['near-miss-close'],gain:1.00,rate:[0.92,1.08]},
  enemyBootStep:{bus:'foley',files:['enemy-boot-step-a', 'enemy-boot-step-b'],gain:0.91,rate:[0.92,1.06]},
  wolfPawContact:{bus:'foley',files:['wolf-paw-contact-1','wolf-paw-contact-2','wolf-paw-contact-3','wolf-paw-contact-4'],gain:.85,rate:[.94,1.07]},
  wolfPaws:{bus:'foley',files:['wolf-paws-a', 'wolf-paws-b'],gain:0.94,rate:[0.92,1.08]},
  dogPaws:{bus:'foley',files:['dog-paws-stone'],gain:0.89,rate:[0.94,1.08]},
  ratSkitter:{bus:'foley',files:['rat-skitter'],gain:0.86,rate:[0.94,1.10]},
  snakeSlide:{bus:'foley',files:['snake-slide'],gain:0.90,rate:[0.92,1.05]},
  toadHop:{bus:'foley',files:['toad-hop'],gain:0.92,rate:[0.93,1.06]},
  wraithGlide:{bus:'foley',files:['wraith-glide'],gain:0.83,rate:[0.92,1.05]},
  enemyBootLunge:{bus:'foley',files:['enemy-lunge-boot'],gain:0.99,rate:[0.94,1.06]},
  bandageWrap:{bus:'foley',files:['bandage-wrap-long-a', 'bandage-wrap-long-b'],gain:0.95,rate:[0.96,1.04]},
  smokeThrow:{bus:'foley',files:['smoke-pellet-throw'],gain:0.97,rate:[0.96,1.04]},
  torchFlourish:{bus:'foley',files:['torch-flourish'],gain:1.00,rate:[0.95,1.05]},
  torchIgniteClose:{bus:'foley',files:['torch-strike-flame'],gain:0.96,rate:[0.96,1.04]},
  parleyAppeal:{bus:'creatures',files:['parley-appeal'],gain:1.06,rate:[0.97,1.03]},
  parleyReject:{bus:'creatures',files:['parley-reject'],gain:0.99,rate:[0.93,1.05]},
  parleyHesitate:{bus:'creatures',files:['parley-hesitate'],gain:0.96,rate:[0.92,1.05]},
  parleyYield:{bus:'creatures',files:['parley-yield'],gain:0.99,rate:[0.92,1.05]},
  prayerBreath:{bus:'creatures',files:['prayer-breath'],gain:0.94,rate:[0.96,1.04]},
  cellarBed:{bus:'ambience',files:['amb-cellar'],gain:.43,rate:[1,1]},
  cryptBed:{bus:'ambience',files:['amb-crypt'],gain:.52,rate:[1,1]},
  silvaBed:{bus:'ambience',files:['amb-silva'],gain:.72,rate:[1,1]},
  groveBed:{bus:'ambience',files:['amb-grove'],gain:.56,rate:[1,1]},
  torchBed:{bus:'ambience',files:['amb-torch'],gain:.48,rate:[1,1]},
  // A drop from the tap striking the water in the stone basin.
  dripBasin:{bus:'ambience',files:['drip-basin-1','drip-basin-2','drip-basin-3'],gain:.80,rate:[.94,1.07]},
  // The spring under the overhang past the Průlom, and whoever leaps into its pool (synthesized, not recorded).
  springBed:{bus:'ambience',files:['amb-spring'],gain:.55,rate:[1,1]},
  diveSplash:{bus:'foley',files:['splash-dive'],gain:.95,rate:[.96,1.04]},
  // Flint and steel over the tinder, and an axe in a fallen trunk (both synthesized by tools/synth_stove_sounds.py, docs/TOPENI.md).
  flintStrike:{bus:'foley',files:['flint-strike'],gain:.80,rate:[.97,1.03]},
  axeChop:{bus:'foley',files:['axe-chop'],gain:.72,rate:[.95,1.04]},
  // The cover lifted off the model of the abbey: two light knocks of wood and its creak (audio/synth.ts).
  modelLid:{bus:'foley',files:['model-lid'],gain:.5,rate:[.97,1.03]},
} as const satisfies Record<string,SoundSpec>;
export type SoundId=keyof typeof SOUND_CATALOG;
export const CLIP_NAMES=Array.from(new Set(Object.values(SOUND_CATALOG).flatMap(s=>[...s.files])));
export type MusicScene='monastery'|'grove'|'cellar'|'crypt'|'combat';
export interface MusicStem {
  id:string; url:string; gain?:number; loopStart?:number; loopEnd?:number;
}
/** Empty until a user-provided or authorized original score is deliberately configured. */
export type MusicScore=Partial<Record<MusicScene,readonly MusicStem[]>>;
