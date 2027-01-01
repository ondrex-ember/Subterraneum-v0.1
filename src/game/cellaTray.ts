import {cellaPoint,cellaNormal,type CellaLayout} from './cellaLayout';
/** The tray in the Cella, as data: where it stands, what lies on it and where a fly may sit around it. The house is
 * drawn from the same numbers (monasteryGeometry.ts), so what is moved here moves the perches with it. */
import {CELLA} from './monasteryData';
import {CELL_SIZE} from './gothicVaultGeo';
import {BREAD_SPOTS,CHEESE_SPOTS,type FoodSpot} from './foodModels';
import type {Perch} from './flyAutopilot';

/** Metres. `x`,`z` is its place by the south wall, the table `out` from it into the room; `board` is the top of the
 * board on it. What lies there is measured from the middle of the table, `x` and `z`, as the tray faces the room. */
export const CELLA_TRAY={
 x:(CELLA.x0+5.5)*CELL_SIZE,z:17.96,out:.55,board:.928,
 bread:{x:-.22,z:-.03},cheese:{x:.19,z:.09},jug:{x:.38,z:-.12},onions:[[.05,-.16],[-.02,.19]] as const,crumbs:{x:-.36,z:.21},
} as const;

/** The walls of the Cella, metres: what a fly stays within when she goes her own way. */
export const CELLA_BOX={
 min:[(CELLA.x0+1)*CELL_SIZE,0,(CELLA.y0+1)*CELL_SIZE],max:[CELLA.x1*CELL_SIZE,8,CELLA.y1*CELL_SIZE],
} as const;

/** From the table to the world: the tray is turned about, to face north. */
export const fromTray=(x:number,y:number,z:number):[number,number,number]=>[CELLA_TRAY.x-x,y,CELLA_TRAY.z-CELLA_TRAY.out-z];

const onBoard=(spots:readonly FoodSpot[],place:{x:number;z:number},food:(id:string)=>boolean,weight:(id:string)=>number):Perch[]=>
 spots.map(s=>({id:s.id,name:s.name,at:fromTray(place.x+s.at[0],CELLA_TRAY.board+s.at[1],place.z+s.at[2]),
  n:[-s.n[0],s.n[1],-s.n[2]],r:s.r,food:food(s.id),weight:weight(s.id)}));

const [onionX,onionZ]=CELLA_TRAY.onions[1];
/** Mostly the food; now and then the edge of the table or the wall above it. Ids are only added. */
export const CELLA_PERCHES:readonly Perch[]=[
 ...onBoard(BREAD_SPOTS,CELLA_TRAY.bread,id=>id!=='kosik',id=>id==='kosik'?1:3),
 ...onBoard(CHEESE_SPOTS,CELLA_TRAY.cheese,()=>true,()=>3),
 {id:'cibule',name:'cibule',at:fromTray(onionX+.025,1.046,onionZ),n:[-.31,.95,0],r:.006,food:true,weight:1},
 {id:'drobky',name:'drobky na prkénku',at:fromTray(CELLA_TRAY.crumbs.x,CELLA_TRAY.board,CELLA_TRAY.crumbs.z),n:[0,1,0],r:.035,food:true,weight:2},
 {id:'hrana-stolu',name:'hrana stolu',at:fromTray(-.595,.875,.20),n:[0,1,0],r:.03,food:false,weight:1},
 {id:'zed',name:'zeď nad tácem',at:[CELLA_TRAY.x-.35,1.55,18],n:[0,0,-1],r:.10,food:false,weight:1,tilt:-.45},
];

/** Perches move with the actual provision table, including their surface normals. */
export function cellaPerches(layout:CellaLayout|undefined):readonly Perch[]{
 if(!layout?.wall.tray)return CELLA_PERCHES;
 return CELLA_PERCHES.map(p=>({...p,at:cellaPoint(layout,'tray',p.at),n:cellaNormal(layout,'tray',p.n)}));
}
