import type {DungeonEnemy,EnemyIntentKind} from '../types';
import type {SoundId} from './catalog';
type EnemyIdentity=Pick<DungeonEnemy,'sprite'|'floor'>;
export type EnemySoundProfileId='vit'|'miner'|'wolf'|'dog'|'rat'|'snake'|'toad'|'wraith'|'minerwraith';
interface EnemySoundProfile {
  alert:SoundId;attack:SoundId;pain:SoundId;death:SoundId;fall:SoundId;
  defense:SoundId;impact:SoundId;step:SoundId;
}
/** Distinct timbres for all nine visual enemy families. Cave archetypes keep
 * their original rules/sprite IDs, therefore floor determines their variant.
 * Several generated humans (guards, journeymen, miners) share the miner voice.
 */
export const ENEMY_SOUNDS:Record<EnemySoundProfileId,EnemySoundProfile>={
  vit:{alert:'vitAlert',attack:'vitStrike',pain:'vitPain',death:'vitDeath',fall:'humanFall',defense:'weaponParry',impact:'flailImpact',step:'stepStone'},
  miner:{alert:'minerAlert',attack:'minerStrike',pain:'minerPain',death:'minerDeath',fall:'humanFall',defense:'weaponParry',impact:'pickHit',step:'stepStone'},
  wolf:{alert:'wolfAlert',attack:'wolfStrike',pain:'wolfPain',death:'wolfDeath',fall:'animalFall',defense:'cloth',impact:'biteHit',step:'stepSoil'},
  dog:{alert:'dogAlert',attack:'dogStrike',pain:'dogPain',death:'dogDeath',fall:'animalFall',defense:'cloth',impact:'biteHit',step:'stepStone'},
  rat:{alert:'ratAlert',attack:'ratStrike',pain:'ratPain',death:'ratDeath',fall:'ratFall',defense:'cloth',impact:'biteHit',step:'cloth'},
  snake:{alert:'snakeAlert',attack:'snakeStrike',pain:'snakePain',death:'snakeDeath',fall:'snakeFall',defense:'cloth',impact:'biteHit',step:'cloth'},
  toad:{alert:'toadAlert',attack:'toadStrike',pain:'toadPain',death:'toadDeath',fall:'toadFall',defense:'cloth',impact:'toadHit',step:'stepStone'},
  wraith:{alert:'wraithAlert',attack:'wraithStrike',pain:'wraithPain',death:'wraithDeath',fall:'ghostFade',defense:'ghostFade',impact:'ghostHit',step:'cloth'},
  minerwraith:{alert:'minerwraithAlert',attack:'minerwraithStrike',pain:'minerwraithPain',death:'minerwraithDeath',fall:'ghostFade',defense:'ghostFade',impact:'ghostHit',step:'cloth'},
};
export function enemySoundId(e:EnemyIdentity):EnemySoundProfileId{
  switch(e.sprite){
    case 'smuggler':return e.floor===3?'miner':'vit';
    case 'wolf':return e.floor===3?'dog':'wolf';
    case 'wraith':return e.floor===3?'minerwraith':'wraith';
    case 'giant_rat':return 'rat';
    case 'giant_snake':return 'snake';
    case 'giant_toad':return 'toad';
  }
}
export function enemySounds(e:EnemyIdentity):EnemySoundProfile{return ENEMY_SOUNDS[enemySoundId(e)];}
export function enemyWeaponSwing(e:EnemyIdentity,intent:EnemyIntentKind):SoundId|undefined{
  const id=enemySoundId(e);
  if(id==='miner')return 'pickSwing';
  if(id==='vit')return intent==='quick'?'daggerSwing':'flailSwing';
  if(id==='wraith'&&intent==='heavy')return 'flailSwing';
  return undefined;
}
export function enemyWeaponImpact(e:EnemyIdentity,intent:EnemyIntentKind):SoundId{
  if(enemySoundId(e)==='vit'&&intent==='quick')return 'daggerImpact';
  if(enemySoundId(e)==='wraith'&&intent==='heavy')return 'flailImpact';
  return enemySounds(e).impact;
}
