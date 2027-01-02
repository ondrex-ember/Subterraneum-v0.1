/** The author's way into a body in the Admin Cella: from anywhere in the room, with no price, no clock and no harm. The
 * rules of the game itself stay as they are (musca.ts). Card: docs/VTELENI.md; the exception is in docs/PRAVIDLA-DND.md. */
import {WINGED_HOMES,installCellaWinged} from './cellaWinged';
import {CELLA_SPIDER_HOME,CELLA_SPIDER_ID,installCellaSpider} from './cellaSpider';
import type {HostSpell} from './musca';
import {inAdminRoom} from './admin';
import {CELLA_FLY_HOME,CELLA_FLY_ID,installCellaFly} from './cellaFly';
import {cellaHas} from './cellaFeatures';
import {ADMIN} from './edition';
import {appendLog,cloneState} from './engine';
import {MONASTERY_FLOOR} from './monasteryData';
import type {GameState} from './types';

export const flightFree=(s:GameState,admin:boolean=ADMIN,spell:HostSpell='musca'):boolean=>
 admin&&s.mode==='playing'&&!s.activeEnemyId&&!s.activeContainerId&&!s.activeInscription&&s.party.player.hp>0&&inAdminRoom(s)
 &&cellaHas(s.floors[MONASTERY_FLOOR],spell);

/** The friend of the Cella for each formula: the reserved ID and its own square. */
export const CELLA_HOSTS:Readonly<Record<HostSpell,{id:string;x:number;y:number}>>={
 musca:{id:CELLA_FLY_ID,...CELLA_FLY_HOME},aranea:{id:CELLA_SPIDER_ID,...CELLA_SPIDER_HOME},...WINGED_HOMES,
};

/** Where the friend is now, as far as the real-time world knows; else its own place. */
export function freeOffer(rt:{enemies:ReadonlyMap<string,{wx:number;wz:number}>},spell:HostSpell='musca'):{id:string;x:number;y:number}{
 const h=CELLA_HOSTS[spell],at=rt.enemies.get(h.id);
 return {id:h.id,x:at?.wx??h.x+.5,y:at?.wz??h.y+.5};
}

const SAID:Readonly<Record<HostSpell,string>>={
 musca:'„Musca.“ Díváš se očima mouchy. Tady tě to nic nestojí a nic tě nevolá zpět.',
 aranea:'„Aranea.“ Osm nohou na kameni. Tady tě to nic nestojí a nic tě nevolá zpět.',
 vespertilio:'„Vespertilio.“ Slyšíš ozvěny kolem sebe. Tady bez ceny a bez času.',
 monedula:'„Monedula.“ Rozhlížíš se očima kavky. Tady bez ceny a bez času.',
};

/** Into the friend. A copy of the game that had lost it (killed or caged there) gets it back. The body is not touched. */
export function enterFree(s:GameState,admin:boolean=ADMIN,spell:HostSpell='musca'):GameState{
 if(!flightFree(s,admin,spell))return s;
 const next=cloneState(s),{id}=CELLA_HOSTS[spell],e=next.enemies.find(e=>e.id===id);
 if(!e||e.defeated||e.hp<=0||e.caged||e.floor!==MONASTERY_FLOOR){
  next.enemies=next.enemies.filter(e=>e.id!==id);
  if(spell==='musca')installCellaFly(next);else if(spell==='aranea')installCellaSpider(next);else installCellaWinged(next,spell);
  if(!next.enemies.some(e=>e.id===id))return s;
 }
 appendLog(next,'narrative',SAID[spell]);
 return next;
}
