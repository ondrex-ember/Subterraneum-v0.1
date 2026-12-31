/** How each enemy dies, in seconds after the killing blow. The renderer animates to
 * these and the sound of the fall is scheduled on `impact`, so both stay in step. */
import {enemyArtId} from './authoredEnemies';
import {isSpider} from './spiderNest';
import type {DungeonEnemy} from './types';

export type DeathKind='smuggler'|'miner'|'dog'|'wolf'|'rat'|'toad'|'snake'|'spider'|'broodmother'|'wraith'|'guardian'|'giant';
/** `impact`: the body hits the floor. `end`: it lies still (or has turned into what is left). */
export const DEATH_TIMING:Record<DeathKind,{impact:number;end:number}>={
 smuggler:{impact:1.15,end:1.6},miner:{impact:1.15,end:1.6},
 dog:{impact:.68,end:1.05},wolf:{impact:.68,end:1.05},rat:{impact:.55,end:.9},toad:{impact:.66,end:1},snake:{impact:.75,end:1.15},
 spider:{impact:.55,end:.95},broodmother:{impact:.7,end:1.2},
 giant:{impact:1.75,end:3.03},wraith:{impact:.85,end:1.5},guardian:{impact:.9,end:1.6},
};
export type Dying=Pick<DungeonEnemy,'id'|'sprite'|'floor'>&Partial<Pick<DungeonEnemy,'look'>>;
export function deathKind(enemy:Dying):DeathKind{
 if(isSpider(enemy.sprite))return enemy.sprite==='spider_mother'?'broodmother':'spider';
 switch(enemyArtId(enemy)){
  case 'stone_giant':return 'giant';
  case 'smuggler':return 'smuggler';
  case 'miner':return 'miner';
  case 'wolf':return 'wolf';
  case 'cave_dog':return 'dog';
  case 'giant_fly':case 'giant_rat':return 'rat';
  case 'giant_toad':return 'toad';
  case 'giant_snake':return 'snake';
  case 'wraith':case 'miner_wraith':return 'wraith';
  case 'fire_guardian':case 'fire_guardian_olda':return 'guardian';
  default:return 'miner';
 }
}
export const deathImpact=(enemy:Dying)=>DEATH_TIMING[deathKind(enemy)].impact;
/** How solid the figure still is, `t` 0…1 through its death. A wraith leaves no body;
 * a guardian's armour stays, and a human or a beast lies where it fell. */
export function deathFade(kind:DeathKind,t:number){
 if(kind!=='wraith')return 1;
 const q=Math.max(0,Math.min(1,(t-.35)/.55));return 1-q*q*(3-2*q);
}
