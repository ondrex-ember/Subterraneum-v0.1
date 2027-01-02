/** The one gate every way out of the open areas passes: ladders, hatches, doors, the cross, stairs walked in 3D.
 * A way added later is closed too without touching it. */
import {areaOf,floorOpen,PUBLIC_EDITION} from './edition';
import {revealAround} from './engine';
import type {GameState} from './types';

export const CLOSED_WAY={title:'Závora',latin:'VIA CLAUSA',body:'Závora nad tebou nepovolí. Zatím vede cesta jen do hloubky.'};
export const CLOSED_DOOR={title:'Zavřené dveře',latin:'PORTA CLAUSA',body:'Ven se zatím nedá. Dveře drží zevnitř těžká závora.'};
/** The first square of an expedition, in the old cellars. */
const START={floor:1,x:3,y:8,dir:0} as const;

/** `next` if it may happen, else the party stays where it was and reads why. */
export function holdBack(prev:GameState,next:GameState,isPublic=PUBLIC_EDITION):GameState{
 if(floorOpen(next.floor,isPublic)||!floorOpen(prev.floor,isPublic)||next.launch||next.mode!=='playing')return next;
 return {...prev,activeInscription:{...(areaOf(prev.floor)==='house'?CLOSED_DOOR:CLOSED_WAY)}};
}
/** A saved game standing in a closed area (brought over in a file) goes on from the cellars. */
export function intoOpen(state:GameState,isPublic=PUBLIC_EDITION):GameState{
 if(floorOpen(state.floor,isPublic)||state.launch||state.mode==='gameover')return state;
 const next:GameState={...state,...START,activeInscription:null,activeContainerId:null,activeEnemyId:null,initiative:null,
  floors:{...state.floors}};
 for(const key of ['yard','fromDesk','relief','climb','ice','dive','slingReady','rangedEnemyId','explorationSmoke'] as const)delete next[key];
 revealAround(next,START.floor,START.x,START.y);
 return next;
}
