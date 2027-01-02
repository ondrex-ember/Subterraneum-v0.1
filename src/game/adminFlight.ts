/** The author's fly in the Admin Cella: from anywhere in the room, with no price, no clock and no harm. The rules of the
 * game itself stay as they are (musca.ts). Card: docs/ADMIN.md; the exception is written in docs/PRAVIDLA-DND.md. */
import {inAdminRoom} from './admin';
import {CELLA_FLY_HOME,CELLA_FLY_ID,installCellaFly} from './cellaFly';
import {cellaHas} from './cellaFeatures';
import {ADMIN} from './edition';
import {appendLog,cloneState} from './engine';
import {MONASTERY_FLOOR} from './monasteryData';
import type {GameState} from './types';

export const flightFree=(s:GameState,admin:boolean=ADMIN):boolean=>
 admin&&s.mode==='playing'&&!s.activeEnemyId&&!s.activeContainerId&&!s.activeInscription&&s.party.player.hp>0&&inAdminRoom(s)
 &&cellaHas(s.floors[MONASTERY_FLOOR],'musca');

/** Where the friend is now, as far as the real-time world knows; else her own place. */
export function freeOffer(rt:{enemies:ReadonlyMap<string,{wx:number;wz:number}>}):{id:string;x:number;y:number}{
 const at=rt.enemies.get(CELLA_FLY_ID);
 return {id:CELLA_FLY_ID,x:at?.wx??CELLA_FLY_HOME.x+.5,y:at?.wz??CELLA_FLY_HOME.y+.5};
}

/** Into the fly. A copy of the game that had lost her (killed or caged there) gets her back. The body is not touched. */
export function enterFree(s:GameState,admin:boolean=ADMIN):GameState{
 if(!flightFree(s,admin))return s;
 const next=cloneState(s),fly=next.enemies.find(e=>e.id===CELLA_FLY_ID);
 if(!fly||fly.defeated||fly.hp<=0||fly.caged||fly.floor!==MONASTERY_FLOOR){
  next.enemies=next.enemies.filter(e=>e.id!==CELLA_FLY_ID);
  installCellaFly(next);
  if(!next.enemies.some(e=>e.id===CELLA_FLY_ID))return s;
 }
 appendLog(next,'narrative','„Musca.“ Díváš se očima mouchy. Tady tě to nic nestojí a nic tě nevolá zpět.');
 return next;
}
