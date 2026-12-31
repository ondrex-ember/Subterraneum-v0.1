import {createEnemyPreset} from './enemyCatalog';
import {isCellaFly} from './cellaFly';
import {MONASTERY_FLOOR} from './monasteryData';
import type {DungeonEnemy,GameState} from './types';

/** GOLDEN: the friendly spiderling (docs/ARANEA.md). The young cave spider at 60 % of its size;
 * it neither attacks nor counts as a foe. Its ID is reserved, not a new species. */
export const CELLA_SPIDER_ID='cella_friendly_spider';
export const CELLA_SPIDER_HOME={x:32,y:4} as const;
export const FRIENDLY_SPIDER_SIZE=.6;
export const isCellaSpider=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>
 e.id===CELLA_SPIDER_ID&&e.floor===MONASTERY_FLOOR&&e.sprite==='spiderling';
/** Whoever lives in the Cella as a friend: never a foe, a target or a body in the way. */
export const isCellaFriend=(e:Pick<DungeonEnemy,'id'|'sprite'|'floor'>):boolean=>isCellaFly(e)||isCellaSpider(e);

export function installCellaSpider(s:Pick<GameState,'floors'|'enemies'>):boolean{
 // Synthetic/editor scenarios may deliberately carry no original dungeon inhabitants.
 if(!s.enemies.some(e=>e.id==='wraith_censer'||e.id==='smuggler_vit'||e.id==='bestiary_giant_rat'))return false;
 const f=s.floors[MONASTERY_FLOOR],{x,y}=CELLA_SPIDER_HOME;
 const t=f?.tiles[y]?.[x];
 if(!f?.rooms?.some(r=>r.id==='cella')||t?.kind!=='floor'||t.facility||t.wallFacility||
    s.enemies.some(e=>e.id===CELLA_SPIDER_ID||!e.defeated&&e.floor===MONASTERY_FLOOR&&e.x===x&&e.y===y))return false;
 const preset=createEnemyPreset('spiderling',MONASTERY_FLOOR,x,y,'cella');
 delete preset.spiderBrood; // no nest to guard, no mother to anger
 s.enemies.push({...preset,id:CELLA_SPIDER_ID,name:'Přátelský pavouček',subtitle:'Aranea · cvičení převtělení',xpReward:0,loot:[],training:true});
 return true;
}

/** A practice target for the web, only in the development run `?araneaDev=1`: a rat that stands still. */
export const ARANEA_DUMMY_ID='aranea_dev_target';
export function installAraneaDummy(s:Pick<GameState,'enemies'>):void{
 s.enemies.push({...createEnemyPreset('giant_rat',MONASTERY_FLOOR,34,4,'cella'),id:ARANEA_DUMMY_ID,name:'Cvičná krysa',xpReward:0,loot:[],training:true});
}
