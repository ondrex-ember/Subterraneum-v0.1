/** GOLDEN: every body the author can take on from the Admin Cella, in one list (docs/VTELENI.md). A new creature that can be
 * embodied gets its row here and the panel offers it; the rules of the game itself do not change. */
import {inAdminRoom} from './admin';
import {cellaHas} from './cellaFeatures';
import {ADMIN} from './edition';
import {MONASTERY_FLOOR} from './monasteryData';
import type {HostSpell} from './musca';
import type {GameState} from './types';

export const ADMIN_BODIES=[
 {id:'musca',label:'Moucha',spell:'musca'},
 {id:'aranea',label:'Pavouček',spell:'aranea'},
 /** The second form of the spider; taken on through the young one. */
 {id:'mater',label:'Matka pavouků',spell:'aranea'},
 {id:'vespertilio',label:'Netopýr',spell:'vespertilio'},
 {id:'monedula',label:'Kavka',spell:'monedula'},
 /** Felis has no formula and needs no bond here. */
 {id:'felis',label:'Kočka',spell:null},
] as const satisfies readonly {id:string;label:string;spell:HostSpell|null}[];
export type AdminBody=(typeof ADMIN_BODIES)[number]['id'];

/** Why this body cannot be taken on now, or null. */
export function bodyBlocker(s:GameState,body:AdminBody,admin:boolean=ADMIN):string|null{
 if(!admin)return 'Jen v admin Celle';
 if(s.mode!=='playing'||s.party.player.hp<=0)return 'Teď to nejde';
 if(s.activeEnemyId||s.activeContainerId)return 'Nejdřív dokonči, co děláš';
 if(!inAdminRoom(s))return 'Jen z místnosti admin Celly';
 const spell=ADMIN_BODIES.find(b=>b.id===body)!.spell;
 if(spell&&!cellaHas(s.floors[MONASTERY_FLOOR],spell))return 'V náhledu veřejnosti tohle tělo není';
 return null;
}
