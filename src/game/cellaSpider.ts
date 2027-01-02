import {isWingedFriend} from './winged';
import {WINGED_ROUTES} from './wingedRoutes';
import {createEnemyPreset} from './enemyCatalog';
import {FLY_HOMES,isCellaFly} from './cellaFly';
import {PRECINCT} from './precinctData';
import {MONASTERY_FLOOR} from './monasteryData';
import type {DungeonEnemy,GameState} from './types';

/** GOLDEN: the friendly spiderling (docs/ARANEA.md). The young cave spider at 60 % of its size;
 * it neither attacks nor counts as a foe. Its ID is reserved, not a new species. */
export const CELLA_SPIDER_ID='cella_friendly_spider';
export const CELLA_SPIDER_HOME={x:32,y:4} as const;
export const FRIENDLY_SPIDER_SIZE=.6;
/** Where the friendly spiderlings wait, one beside each friendly fly (FLY_HOMES). */
export const SPIDER_HOMES=[
 {id:CELLA_SPIDER_ID,floor:MONASTERY_FLOOR,...CELLA_SPIDER_HOME},
 {id:'foculus_friendly_spider',floor:MONASTERY_FLOOR,x:3,y:4},
 {id:'garden_friendly_spider',floor:PRECINCT,x:81,y:33},
] as const;
export const isCellaSpider=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>
 e.sprite==='spiderling'&&SPIDER_HOMES.some(h=>h.id===e.id&&h.floor===e.floor);
/** Whoever lives at the abbey as a friend: never a foe, a target or a body in the way. */
export const isCellaFriend=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>isCellaFly(e)||isCellaSpider(e)||isWingedFriend(e);
/** For the fighting loop, which knows its actors only by ID. */
export const FRIEND_IDS:ReadonlySet<string>=new Set([...FLY_HOMES,...SPIDER_HOMES,...WINGED_ROUTES].map(h=>h.id));

export function installCellaSpider(s:Pick<GameState,'floors'|'enemies'>):boolean{
 // Synthetic/editor scenarios may deliberately carry no original dungeon inhabitants.
 if(!s.enemies.some(e=>e.id==='wraith_censer'||e.id==='smuggler_vit'||e.id==='bestiary_giant_rat'))return false;
 if(!s.floors[MONASTERY_FLOOR]?.rooms?.some(r=>r.id==='cella'))return false;
 let added=false;
 for(const {id,floor,x,y} of SPIDER_HOMES){
  const t=s.floors[floor]?.tiles[y]?.[x];
  if(t?.kind!=='floor'||t.facility||t.wallFacility||
     s.enemies.some(e=>e.id===id||!e.defeated&&e.floor===floor&&e.x===x&&e.y===y))continue;
  const preset=createEnemyPreset('spiderling',floor,x,y,'cella');
  delete preset.spiderBrood; // no nest to guard, no mother to anger
  s.enemies.push({...preset,id,name:'Přátelský pavouček',subtitle:'Aranea · cvičení převtělení',xpReward:0,loot:[],training:true});
  added=true;
 }
 return added;
}

/** A practice target for the web, only in the development run `?araneaDev=1`: a rat that stands still. */
export const ARANEA_DUMMY_ID='aranea_dev_target';
export function installAraneaDummy(s:Pick<GameState,'enemies'>):void{
 s.enemies.push({...createEnemyPreset('giant_rat',MONASTERY_FLOOR,34,4,'cella'),id:ARANEA_DUMMY_ID,name:'Cvičná krysa',xpReward:0,loot:[],training:true});
}
