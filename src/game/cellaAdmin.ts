/** The author's tools over the list of the Cella (docs/CELLA-FUNKCE.md): what is being tried out, how it looks at once,
 * and the reset of what was found. Only the Admin Cella calls them. */
import {ADMIN,SLOT} from './edition';
import {inAdminRoom} from './admin';
import {PUBLIC_CELLA,cellaListText,readCellaList,type CellaFeatureId} from './cellaFeatures';
import {CELLA_FLY_ID,installCellaFly} from './cellaFly';
import {showCellaMap} from './cellaLayout';
import {WINGED_HOMES,installCellaWinged} from './cellaWinged';
import {WINGED_SPELLS} from './winged';
import {CELLA_SPIDER_ID,installCellaSpider} from './cellaSpider';
import {isCaged} from './enemyCrates';
import {appendLog,cloneState,facingHomeFacility,revealAround} from './engine';
import {MONASTERY_FLOOR} from './monasteryData';
import {abandonQuest,emptyQuests,questsOf} from './quests/questProgress';
import type {GameState} from './types';

/** Things of the Cella go out of sight or come back, at once. Nothing else of the game changes, and no save keeps it. */
export function showCella(state:GameState,hidden:readonly CellaFeatureId[]):GameState{
 const map=state.floors[MONASTERY_FLOOR];
 if(!map||String(map.cellaHidden??'')===String(hidden))return state;
 const next=cloneState(state),floor=next.floors[MONASTERY_FLOOR];
 showCellaMap(floor,hidden);
 // The two friends of the Cella go and come with their formulas; a caged or a dead one is left as it is
 for(const [formula,id,install] of [['musca',CELLA_FLY_ID,installCellaFly],['aranea',CELLA_SPIDER_ID,installCellaSpider]] as const){
  if(hidden.includes(formula))next.enemies=next.enemies.filter(e=>e.id!==id||e.defeated||isCaged(next,e));
  else install(next);
 }
 for(const spell of WINGED_SPELLS){
  if(hidden.includes(spell))next.enemies=next.enemies.filter(e=>e.id!==WINGED_HOMES[spell].id||e.defeated||isCaged(next,e));
  else installCellaWinged(next,spell);
 }
 if(next.floor===MONASTERY_FLOOR&&next.activeInscription?.facility&&facingHomeFacility(next)!==next.activeInscription.facility)next.activeInscription=null;
 return next;
}

/** Standing at the door and looking in, as someone who has just come. */
export const CELLA_DOOR_VIEW={x:34,y:2,dir:3} as const;
export function atDoor(state:GameState,admin:boolean=ADMIN):GameState{
 if(!admin||state.mode!=='playing'||!inAdminRoom(state))return state;
 const next=cloneState(state);
 Object.assign(next,{...CELLA_DOOR_VIEW,activeInscription:null});
 revealAround(next,next.floor,next.x,next.y);
 return next;
}

/** What has been found and taken on starts again: the studied treatise and every quest. Things, level and notes stay. */
export function resetCellaProgress(state:GameState,admin:boolean=ADMIN):GameState{
 if(!admin||state.mode!=='playing')return state;
 const taken=questsOf(state).active.reduce((s,q)=>abandonQuest(s,q.id),state),next=cloneState(taken);
 delete next.aranea;
 // what the bird has moved lies where it lay; only for trying it again, what the bag holds stays there
 delete next.beak;
 if(next.quests)next.quests={...emptyQuests(),modeEnabled:next.quests.modeEnabled};
 appendLog(next,'narrative','Objevy a zakázky jsou znovu od začátku.');
 return next;
}

/** Whether the model of the abbey lies on the table of the author's own Cella (docs/MODEL-KLASTERA.md). */
const MODEL_KEY='subterraneum_cella_model_v1'+SLOT;
export function readModelOn():boolean{
 try{return window.localStorage.getItem(MODEL_KEY)!=='0';}catch{return true;}
}
export function writeModelOn(on:boolean):void{
 try{if(on)window.localStorage.removeItem(MODEL_KEY);else window.localStorage.setItem(MODEL_KEY,'0');}catch{/* the choice lasts as long as the page */}
}

/** The choice being tried, kept in the pocket until the committed list changes under it. */
const DRAFT_KEY='subterraneum_cella_seznam_v1'+SLOT;
export function readCellaPick():CellaFeatureId[]{
 try{
  const v=JSON.parse(window.localStorage.getItem(DRAFT_KEY)??'null') as {base?:unknown;list?:unknown}|null;
  if(v?.base===cellaListText(PUBLIC_CELLA))return readCellaList(v.list)??[...PUBLIC_CELLA];
 }catch{/* closed storage or a broken draft: the committed list */}
 return [...PUBLIC_CELLA];
}
export function writeCellaPick(shown:readonly CellaFeatureId[]):void{
 const base=cellaListText(PUBLIC_CELLA);
 try{
  if(cellaListText(shown)===base)window.localStorage.removeItem(DRAFT_KEY);
  else window.localStorage.setItem(DRAFT_KEY,JSON.stringify({base,list:{schemaVersion:1,shown}}));
 }catch{/* the choice lasts as long as the page */}
}
