import {createEnemyPreset} from './enemyCatalog';
import {MONASTERY_FLOOR} from './monasteryData';
import type {DungeonEnemy,GameState} from './types';

/** A harmless, repeatable Musca practice partner, standing in the open sightline
 * two squares west of the Cella's entrance. Its ID is reserved, not a new hostile species. */
export const CELLA_FLY_ID='cella_friendly_fly';
export const CELLA_FLY_HOME={x:32,y:2} as const;
export const isCellaFly=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>
 e.id===CELLA_FLY_ID&&e.floor===MONASTERY_FLOOR&&e.sprite==='giant_fly';

export function installCellaFly(s:Pick<GameState,'floors'|'enemies'>):boolean{
 // Synthetic/editor scenarios may deliberately carry no original dungeon inhabitants.
 if(!s.enemies.some(e=>e.id==='wraith_censer'||e.id==='smuggler_vit'||e.id==='bestiary_giant_rat'))return false;
 const f=s.floors[MONASTERY_FLOOR],{x,y}=CELLA_FLY_HOME;
 // Do not touch a custom/older map without the actual Cella or an occupied square.
 const t=f?.tiles[y]?.[x];
 if(!f?.rooms?.some(r=>r.id==='cella')||t?.kind!=='floor'||t.facility||t.wallFacility||
    s.enemies.some(e=>e.id===CELLA_FLY_ID||!e.defeated&&e.floor===MONASTERY_FLOOR&&e.x===x&&e.y===y))return false;
 s.enemies.push({...createEnemyPreset('giant_fly',MONASTERY_FLOOR,x,y,'cella'),
  id:CELLA_FLY_ID,name:'Přátelská moucha',subtitle:'Musca · cvičení převtělení',xpReward:0,loot:[],training:true});
 return true;
}
