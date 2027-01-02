import type {DungeonEnemy} from './types';
export type WingedSpell='vespertilio'|'monedula';
export const WINGED_SPELLS=['vespertilio','monedula'] as const;
export const WINGED={
 vespertilio:{friend:'bat',enemy:'giant_bat',size:.5,enemySize:2,hp:18,enemyHp:45,flyMultiplier:1.2,enemyMultiplier:1.5,damage:[5,8] as [number,number],hz:10,enemyHz:6.5},
 monedula:{friend:'jackdaw',enemy:'giant_jackdaw',size:.7,enemySize:1.4,hp:25,enemyHp:50,flyMultiplier:1.5,enemyMultiplier:1.7,damage:[6,10] as [number,number],hz:5,enemyHz:4},
} as const;
export const isWingedSpell=(v:string):v is WingedSpell=>v==='vespertilio'||v==='monedula';
export function wingedSpell(sprite:string):WingedSpell|undefined{
 return WINGED_SPELLS.find(k=>sprite===WINGED[k].friend||sprite===WINGED[k].enemy);
}
export const isWingedFriend=(e:Pick<DungeonEnemy,'sprite'>)=>e.sprite==='bat'||e.sprite==='jackdaw';
export const isWingedEnemy=(e:Pick<DungeonEnemy,'sprite'>)=>e.sprite==='giant_bat'||e.sprite==='giant_jackdaw';
export const dormantWinged=(e:Pick<DungeonEnemy,'sprite'|'roam'>)=>isWingedEnemy(e)&&!e.roam?.wingedProvoked;
export const WINGED_ECHO_TILES=8;
