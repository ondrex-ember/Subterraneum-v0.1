/** The director: one who sits still in the Cella is, after a while, shown the room by something else. The first take
 * is the friendly fly (docs/REZISER.md). Only a way of looking: nothing is spent, nothing happens to anybody and
 * nothing of it is saved. */
import {Matrix4,Quaternion,Vector3} from 'three';
import {CELLA,MONASTERY_FLOOR,inCella} from './monasteryData';
import {CELL_SIZE} from './gothicVaultGeo';
import {CELLA_FLY_ID} from './cellaFly';
import {createAutopilot,type Autopilot} from './flyAutopilot';
import {CELLA_BOX,CELLA_PERCHES,CELLA_TRAY} from './cellaTray';
import type {FlyProbe} from './muscaMotion';
import type {GameState} from './types';

export const DIRECTOR={
 /** Seconds one has to sit without stirring. */
 after:6,
 /** Seconds for the view to go over, and to come back. */
 take:1.4,leave:.7,
} as const;

export interface Director {
 still:number;
 /** 0: one's own eyes, 1: the borrowed ones. */
 k:number;
 on:boolean;
 /** Sent away: no other take until one has stood up. */
 refused:boolean;
}
export const createDirector=():Director=>({still:0,k:0,on:false,refused:false});

export interface DirectorCue {
 /** Fully seated where a take can be had. */
 seated:boolean;
 /** Nothing else wants the player: no fight, no window, the fly is there. */
 allowed:boolean;
 /** The player looked about. */
 stirred:boolean;
 /** A tap or a key: give me my own eyes back. */
 returned:boolean;
}
export function stepDirector(d:Director,cue:DirectorCue,dt:number):void{
 if(!cue.seated){d.on=false;d.refused=false;d.still=0;}
 else if(cue.returned&&d.on){d.on=false;d.refused=true;d.still=0;}
 else if(!cue.allowed){d.on=false;d.still=0;}
 else if(!d.on&&!d.refused){
  d.still=cue.stirred||cue.returned?0:d.still+dt;
  if(d.still>=DIRECTOR.after){d.on=true;d.still=0;}
 }
 d.k=Math.max(0,Math.min(1,d.k+(d.on?dt/DIRECTOR.take:-dt/DIRECTOR.leave)));
}

/** The fly takes off from where it hangs (`from`, metres over `ground`), its eyes already towards the tray. With a
 * `probe` to feel the house by, she goes on from the food to the walls and the vault. */
export function openTake(from:{x:number;z:number},ground:number,seed:number,probe?:FlyProbe):Autopilot{
 const at=new Vector3(from.x,ground+1.3,from.z),tray=new Vector3(CELLA_TRAY.x,1,CELLA_TRAY.z-CELLA_TRAY.out);
 return createAutopilot(CELLA_PERCHES,at,new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(at,tray,new Vector3(0,1,0))),seed,probe&&{probe,...CELLA_BOX});
}

/** Is this seat one in the Cella, with the friendly fly at home in it? `x`,`z` in metres. */
export function takeOnOffer(state:GameState,x:number,z:number):boolean{
 if(state.floor!==MONASTERY_FLOOR||state.mode!=='playing'||state.activeEnemyId||state.activeContainerId||state.activeInscription)return false;
 const tx=Math.floor(x/CELL_SIZE),ty=Math.floor(z/CELL_SIZE);
 if(!inCella(tx)||ty<CELLA.y0||ty>CELLA.y1)return false;
 return state.enemies.some(e=>e.id===CELLA_FLY_ID&&e.floor===MONASTERY_FLOOR&&!e.defeated);
}
