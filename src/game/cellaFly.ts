import {createEnemyPreset} from './enemyCatalog';
import {MONASTERY_FLOOR} from './monasteryData';
import {PRECINCT} from './precinctData';
import type {DungeonEnemy,GameState} from './types';

/** A harmless, repeatable Musca practice partner, standing in the open sightline
 * two squares west of the Cella's entrance. Its ID is reserved, not a new hostile species. */
export const CELLA_FLY_ID='cella_friendly_fly';
export const CELLA_FLY_HOME={x:32,y:2} as const;
/** Where the friendly flies wait: the Cella, the Foculus and the path by the herb beds of the infirmary. */
export const FLY_HOMES=[
 {id:CELLA_FLY_ID,floor:MONASTERY_FLOOR,...CELLA_FLY_HOME},
 {id:'foculus_friendly_fly',floor:MONASTERY_FLOOR,x:2,y:2},
 {id:'garden_friendly_fly',floor:PRECINCT,x:83,y:33},
] as const;
/** Any of the friendly flies; the name is from the time when the Cella had the only one. */
export const isCellaFly=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>
 e.sprite==='giant_fly'&&FLY_HOMES.some(h=>h.id===e.id&&h.floor===e.floor);

export function installCellaFly(s:Pick<GameState,'floors'|'enemies'>):boolean{
 // Synthetic/editor scenarios may deliberately carry no original dungeon inhabitants.
 if(!s.enemies.some(e=>e.id==='wraith_censer'||e.id==='smuggler_vit'||e.id==='bestiary_giant_rat'))return false;
 // Do not touch a custom/older map without the actual Cella.
 if(!s.floors[MONASTERY_FLOOR]?.rooms?.some(r=>r.id==='cella'))return false;
 let added=false;
 for(const {id,floor,x,y} of FLY_HOMES){
  const t=s.floors[floor]?.tiles[y]?.[x];
  if(t?.kind!=='floor'||t.facility||t.wallFacility||
     s.enemies.some(e=>e.id===id||!e.defeated&&e.floor===floor&&e.x===x&&e.y===y))continue;
  s.enemies.push({...createEnemyPreset('giant_fly',floor,x,y,'cella'),
   id,name:'Přátelská moucha',subtitle:'Musca · cvičení převtělení',xpReward:0,loot:[],training:true});
  added=true;
 }
 return added;
}
