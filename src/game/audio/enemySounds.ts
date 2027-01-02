import type {DungeonEnemy,EnemyIntentKind} from '../types';
import type {SoundId} from './catalog';
type EnemyIdentity=Pick<DungeonEnemy,'sprite'|'floor'>&Partial<Pick<DungeonEnemy,'id'|'look'>>;
export type EnemySoundProfileId='vit'|'miner'|'wolf'|'dog'|'rat'|'snake'|'toad'|'wraith'|'minerwraith'|'fireguardian'|'spider'|'spidermother'|'stonegiant'|'fly'|'bat'|'bird';
interface EnemySoundProfile {
  alert:SoundId;attack:SoundId;pain:SoundId;death:SoundId;fall:SoundId;
  defense:SoundId;impact:SoundId;step:SoundId;lunge:SoundId;
}
/** Distinct timbres for all nine visual enemy families. Cave archetypes keep
 * their original rules/sprite IDs, therefore floor determines their variant.
 * Several generated humans (guards, journeymen, miners) share the miner voice.
 */
export const ENEMY_SOUNDS:Record<EnemySoundProfileId,EnemySoundProfile>={
  bat:{alert:'cloth',attack:'cloth',pain:'cloth',death:'cloth',fall:'animalFall',defense:'cloth',impact:'biteClose',step:'cloth',lunge:'cloth'},
  bird:{alert:'cloth',attack:'cloth',pain:'cloth',death:'cloth',fall:'animalFall',defense:'cloth',impact:'bodyBluntClose',step:'cloth',lunge:'cloth'},
  fly:{alert:'flyBuzz',attack:'flyDive',pain:'flyStop',death:'flyStop',fall:'spiderFall',defense:'cloth',impact:'biteClose',step:'flyBuzz',lunge:'flyDive'},
  stonegiant:{alert:"giantWake",attack:"giantSweep",pain:"giantHit",death:"giantDeath",fall:"giantFall",defense:"giantHit",impact:"giantImpact",step:"giantStomp",lunge:"giantStomp"},
  spider:{alert:'spiderHiss',attack:'spiderStrike',pain:'spiderPain',death:'spiderPain',fall:'spiderFall',defense:'spiderTarsus',impact:'biteClose',step:'spiderTarsus',lunge:'spiderTarsus'},
  spidermother:{alert:'spiderMotherHiss',attack:'spiderMotherStrike',pain:'spiderPain',death:'spiderMotherHiss',fall:'spiderFall',defense:'spiderTarsus',impact:'biteClose',step:'spiderTarsus',lunge:'spiderTarsus'},
  fireguardian:{alert:'torchIgnition',attack:'torchFlourish',pain:'metalParryClose',death:'extinguish',fall:'humanFall',defense:'metalParryClose',impact:'bodyBluntClose',step:'enemyBootStep',lunge:'enemyBootLunge'},
  vit:{alert:'vitAlert',attack:'vitStrike',pain:'vitPain',death:'vitDeath',fall:'humanFall',defense:'metalParryClose',impact:'bodyBluntClose',step:'enemyBootStep',lunge:'enemyBootLunge'},
  miner:{alert:'minerAlert',attack:'minerStrike',pain:'minerPain',death:'minerDeath',fall:'humanFall',defense:'metalParryClose',impact:'bodyBluntClose',step:'enemyBootStep',lunge:'enemyBootLunge'},
  wolf:{alert:'wolfThreat',attack:'wolfLunge',pain:'wolfPain',death:'wolfDeath',fall:'animalFall',defense:'cloth',impact:'biteClose',step:'wolfPaws',lunge:'wolfPaws'},
  dog:{alert:'dogAlert',attack:'dogStrike',pain:'dogPain',death:'dogDeath',fall:'animalFall',defense:'cloth',impact:'biteClose',step:'dogPaws',lunge:'dogPaws'},
  rat:{alert:'ratAlert',attack:'ratStrike',pain:'ratPain',death:'ratDeath',fall:'ratFall',defense:'cloth',impact:'biteClose',step:'ratSkitter',lunge:'ratSkitter'},
  snake:{alert:'snakeAlert',attack:'snakeStrike',pain:'snakePain',death:'snakeDeath',fall:'snakeFall',defense:'cloth',impact:'biteClose',step:'snakeSlide',lunge:'snakeSlide'},
  toad:{alert:'toadAlert',attack:'toadStrike',pain:'toadPain',death:'toadDeath',fall:'toadFall',defense:'cloth',impact:'toadClose',step:'toadHop',lunge:'toadHop'},
  wraith:{alert:'wraithAlert',attack:'wraithStrike',pain:'wraithPain',death:'wraithDeath',fall:'ghostFade',defense:'ghostFade',impact:'spiritClose',step:'wraithGlide',lunge:'wraithGlide'},
  minerwraith:{alert:'minerwraithAlert',attack:'minerwraithStrike',pain:'minerwraithPain',death:'minerwraithDeath',fall:'ghostFade',defense:'ghostFade',impact:'spiritClose',step:'wraithGlide',lunge:'wraithGlide'},
};
export function enemySoundId(e:EnemyIdentity):EnemySoundProfileId{
  if(e.id==='smuggler_vit'&&e.sprite==='smuggler')return 'vit';
  if(e.id==='wolf_morava'&&e.sprite==='wolf')return 'wolf';
  if(e.id==='wraith_censer'&&e.sprite==='wraith')return 'wraith';
  switch(e.sprite){
    case 'stone_giant':return 'stonegiant';
    case 'spider_mother':return 'spidermother';
    case 'bat':case 'giant_bat':return 'bat';
    case 'jackdaw':case 'giant_jackdaw':return 'bird';
    case 'giant_fly':return 'fly';
    case 'spiderling':return 'spider';
    case 'fire_guardian':return 'fireguardian';
    case 'smuggler':return e.floor===3||e.look==='miner'?'miner':'vit';
    case 'wolf':return e.floor===3||e.look==='cave_dog'?'dog':'wolf';
    case 'wraith':return e.floor===3||e.look==='miner_wraith'?'minerwraith':'wraith';
    case 'giant_rat':return 'rat';
    case 'giant_snake':return 'snake';
    case 'giant_toad':return 'toad';
  }
}
export function enemySounds(e:EnemyIdentity):EnemySoundProfile{return ENEMY_SOUNDS[enemySoundId(e)];}
export function enemyWeaponSwing(e:EnemyIdentity,intent:EnemyIntentKind):SoundId|undefined{
  const id=enemySoundId(e);
  if(id==='fireguardian')return 'flailHeavySwing';
  if(id==='miner')return 'pickSwing';
  if(id==='vit')return intent==='quick'?'daggerSwing':'flailHeavySwing';
  if(id==='wraith'&&intent==='heavy')return 'flailHeavySwing';
  return undefined;
}
export function enemyWeaponImpact(e:EnemyIdentity,intent:EnemyIntentKind):SoundId{
  if(enemySoundId(e)==='vit'&&intent==='quick')return 'bodyBladeClose';
  if(enemySoundId(e)==='wraith'&&intent==='heavy')return 'bodyBluntClose';
  return enemySounds(e).impact;
}

/** Morale break is not a death scream. Each species keeps its own voice. */
const RETREAT:Record<EnemySoundProfileId,SoundId>={bat:'cloth',bird:'cloth',fly:'flyBuzz',stonegiant:'giantHit',wolf:'wolfWhimper',dog:'dogWhimper',rat:'ratDistress',snake:'snakeDistress',toad:'toadDistress',vit:'humanDistress',miner:'minerDistress',wraith:'ghostDistress',minerwraith:'minerGhostDistress',spider:'spiderDistress',spidermother:'motherDistress',fireguardian:'guardianDistress'};
export const enemyRetreatSound=(e:EnemyIdentity):SoundId=>RETREAT[enemySoundId(e)];
