/** The Admin Cella: the author's copy of the Cella outside the world. The same game with its own saved game (SLOT `_admin`),
 * the same room, and its one door stays shut. Card: docs/ADMIN.md. */
import {ADMIN,ADMIN_HERE_KEY,ADMIN_KNOWN_KEY,ADMIN_STRAIGHT_KEY,PUBLIC_EDITION,SLOT} from './edition';
import {cellaSlot} from './cellaLayout';
import {createMonasteryVisit,revealAround} from './engine';
import {reconcileFriendlyCat} from './friendlyCat';
import {HOME_KEY} from './homeKeep';
import {newExpeditionId} from './expeditionResult';
import {CELLA,MONASTERY_FLOOR} from './monasteryData';
import {NOTES_KEY} from './notes';
import {STORAGE_KEY,readExpedition,serializeExpedition} from './saveState';
import {syncWorldEnemies} from './world/worldStore';
import {awaitWorld,leaveWorld} from './worlds';
import type {GameState} from './types';

export const ADMIN_DOOR={title:'Zavřené dveře',latin:'PORTA CLAUSA',body:'Admin Cella stojí mimo svět, dveře nikam nevedou. Do své hry se vrátíš od psacího stolu.'};
export const inAdminRoom=(s:{floor:number;x:number;y:number})=>
 s.floor===MONASTERY_FLOOR&&s.x>CELLA.x0&&s.x<CELLA.x1&&s.y>CELLA.y0&&s.y<CELLA.y1;

/** `next` if it stays in the room, else he stays where he was and reads why. Holds every way out, also one added later. */
export function holdAdmin(prev:GameState,next:GameState,admin=ADMIN):GameState{
 if(!admin||next.mode!=='playing'||next.launch||inAdminRoom(next)||!inAdminRoom(prev))return next;
 return {...prev,activeInscription:{...ADMIN_DOOR}};
}

/** The same game standing at the desk in the Cella, out of any fight, cave or yard. The state given is not changed. */
export function atDesk(state:GameState):GameState{
 const next=structuredClone(state);
 for(const key of ['explorationSmoke','slingReady','rangedEnemyId','fromDesk','yard','relief','climb','ice','dive','outcome'] as const)delete next[key];
 const desk=cellaSlot(next.floors[MONASTERY_FLOOR]?.cellaLayout,'desk');
 Object.assign(next,{floor:MONASTERY_FLOOR,x:desk.x,y:desk.y,dir:desk.face,mode:'playing',activeInscription:null,activeContainerId:null,
  activeEnemyId:null,initiative:null,visionCloudedTurns:0});
 leaveWorld(next);syncWorldEnemies(next);revealAround(next,next.floor,next.x,next.y);
 return reconcileFriendlyCat(next,state);
}
/** A game brought into the pocket (a file, an old save) starts at the desk. */
export const intoPocket=(state:GameState):GameState=>inAdminRoom(state)&&state.mode==='playing'?state:atDesk(state);

/** Written by the full game, so the keys of the pocket are spelled out here. */
const POCKET='_admin';
const readable=(raw:string):boolean=>{try{readExpedition(raw);return true;}catch{return false;}};
/** True in the browser whose owner has been inside: the intro screen then offers the way in. */
export function pocketKnown():boolean{
 try{return !PUBLIC_EDITION&&window.localStorage.getItem(ADMIN_KNOWN_KEY)==='1';}catch{return false;}
}
/** Lets this tab into the pocket; the caller reloads the page. The first time the pocket takes a copy of the game as it is now
 * (`source`), with the cat, the chest and the notes. Only `_admin` keys and the flags are written. False = nothing opened. */
export function openPocket(source:GameState|null):boolean{
 if(ADMIN||PUBLIC_EDITION)return false;
 try{
  const storage=window.localStorage,key=STORAGE_KEY+POCKET,held=storage.getItem(key);
  if(!held||!readable(held)){
   const from=source&&source.mode==='playing'&&!source.launch?source:{...awaitWorld(createMonasteryVisit(1465)),expeditionId:newExpeditionId()};
   storage.setItem(key,serializeExpedition(atDesk(from)));
   for(const own of [HOME_KEY,NOTES_KEY]){const value=storage.getItem(own);if(value!==null&&storage.getItem(own+POCKET)===null)storage.setItem(own+POCKET,value);}
  }
  storage.setItem(ADMIN_KNOWN_KEY,'1');
  window.sessionStorage.setItem(ADMIN_HERE_KEY,'1');
  window.sessionStorage.setItem(ADMIN_STRAIGHT_KEY,'1');
  return true;
 }catch{return false;}
}
/** The pocket's game is thrown away for a new copy of the own one, with the cat, the chest and the notes. Nothing of the own
 * game is written. Gives the game to go on with, or says why there is none and leaves everything as it was. */
export function recopyPocket(admin:boolean=ADMIN):{state:GameState;why?:undefined}|{why:string;state?:undefined}{
 if(!admin)return {why:'Novou kopii lze vzít jen z admin Celly.'};
 const own=(key:string)=>key.slice(0,key.length-SLOT.length);
 try{
  const storage=window.localStorage,raw=storage.getItem(own(STORAGE_KEY));
  if(!raw)return {why:'Vlastní hra v tomhle prohlížeči uložená není.'};
  let from:GameState;
  try{from=readExpedition(raw);}catch{return {why:'Vlastní hru se nepodařilo přečíst.'};}
  if(from.mode!=='playing'||from.launch)return {why:'Vlastní hra právě neběží. Vezmi kopii, až v ní budeš hrát.'};
  for(const key of [HOME_KEY,NOTES_KEY].map(own)){const value=storage.getItem(key);if(value===null)storage.removeItem(key+POCKET);else storage.setItem(key+POCKET,value);}
  return {state:atDesk(from)};
 }catch{return {why:'V prohlížeči teď nejde nic uložit.'};}
}
/** Back to the own game, which was not touched; the caller reloads the page. */
export function closePocket():void{
 try{window.sessionStorage.removeItem(ADMIN_HERE_KEY);window.sessionStorage.setItem(ADMIN_STRAIGHT_KEY,'1');}catch{/* closed storage */}
}
/** Once after going in or out: the saved game is to be continued at once. */
export function takeStraight():boolean{
 try{
  const yes=window.sessionStorage.getItem(ADMIN_STRAIGHT_KEY)==='1';
  window.sessionStorage.removeItem(ADMIN_STRAIGHT_KEY);
  return yes;
 }catch{return false;}
}
