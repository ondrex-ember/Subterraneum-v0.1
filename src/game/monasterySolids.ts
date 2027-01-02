/** The furniture of the refectory one can walk about on and behind: the reader's pulpit with its stairs and the abbot's
 * table on its step. Metres of the monastery floor. The geometry is built from the same numbers, and only the free view
 * walks here: on the grid these squares stay solid, a party standing in their middle would stand in the woodwork. */
import type {Solid} from './ground';
import type {DungeonTile,GameState} from './types';
import {CELLA_ORIGIN,type CellaLayout,type CellaPropInstance} from './cellaLayout';
import {GOTHIC_FURNITURE,gothicHalf,isGothicFurniture} from './gothicFurnitureData';
import {propShown} from './cellaFeatures';

/** May the free view walk onto this square, among the shapes below? */
export const openOnFoot=(tile:DungeonTile|null|undefined):boolean=>
 tile?.kind==='fixture'&&(tile.facility==='pulpit'||tile.facility==='abbotTable');

/** The abbot's step: its edge towards the north wall, which leaves a way behind the chairs. */
export const DAIS={x:45,z:3.8,width:6,depth:2.86,top:.16} as const;
/** How far either side of the abbot the two guests sit, clear of the middle of their squares. */
export const SIDE_CHAIR_X=2.25;

/** The pulpit in its own measures: `x` runs south along the wall, `z` out from the east wall into the hall. */
export const PULPIT={x:50.98,z:10.5,top:1.12,parapet:2.06,
 /** Outer face of the front parapet, from the wall. */
 front:1.145,
 /** Three stairs up from the south, then the floor of the pulpit: four rises of 28 cm. */
 stairs:[{x0:.43,x1:.73,top:.84},{x0:.73,x1:1.03,top:.56},{x0:1.03,x1:1.33,top:.28}],
 stairNear:.08,stairFar:1.00} as const;

/** A block of the pulpit, given in its own measures. */
const desk=(x0:number,x1:number,z0:number,z1:number,top:number):Solid=>
 ({x0:PULPIT.x-z1,x1:PULPIT.x-z0,z0:PULPIT.z+x0,z1:PULPIT.z+x1,top});
const hall=(x0:number,x1:number,z0:number,z1:number,top:number):Solid=>({x0,x1,z0,z1,top});
const chair=(x:number,z1:number,top:number,half:number)=>hall(x-half,x+half,DAIS.z+.49,z1,top);

const IN_THE_WAY:readonly Solid[]=[
 desk(-1.13,.49,-.03,1.21,PULPIT.top),
 desk(-1.08,.44,1.015,PULPIT.front,PULPIT.parapet),
 desk(-1.085,-.955,.03,1.11,PULPIT.parapet),
 ...PULPIT.stairs.map(s=>desk(s.x0,s.x1,PULPIT.stairNear,PULPIT.stairFar,s.top)),
 hall(DAIS.x-DAIS.width/2,DAIS.x+DAIS.width/2,DAIS.z,DAIS.z+DAIS.depth,DAIS.top),
 // the board with its cloth, the abbot in his great chair, a guest's chair either side, the crozier's foot
 hall(DAIS.x-2.58,DAIS.x+2.58,DAIS.z+1.31,DAIS.z+2.29,DAIS.top+.98),
 chair(DAIS.x,DAIS.z+1.31,DAIS.top+1.95,.61),
 chair(DAIS.x-SIDE_CHAIR_X,DAIS.z+1.13,DAIS.top+1.25,.37),
 chair(DAIS.x+SIDE_CHAIR_X,DAIS.z+1.13,DAIS.top+1.25,.37),
 hall(DAIS.x-.86,DAIS.x-.68,3,3.34,2),
];
const NONE:readonly Solid[]=[];
/** The blocks of one piece of furniture put into the Cella. Blocks lie along the axes, so a long piece turned
 * aslant is cut into short lengths. */
export function furnitureSolids({asset,pose}:CellaPropInstance):Solid[]{
 if(!isGothicFurniture(asset))return [];
 const {width,depth,solidTop}=GOTHIC_FURNITURE[asset],square=Math.abs(Math.sin(2*pose.yaw))<1e-3;
 const n=square?1:Math.max(1,Math.ceil(width/depth*2)),part=width*pose.scale/n;
 const half=square?gothicHalf(asset,pose):{
  x:(Math.abs(Math.cos(pose.yaw))*part+Math.abs(Math.sin(pose.yaw))*depth*pose.scale)/2,
  z:(Math.abs(Math.sin(pose.yaw))*part+Math.abs(Math.cos(pose.yaw))*depth*pose.scale)/2};
 return Array.from({length:n},(_,i)=>{
  const off=(i+.5)*part-n*part/2,x=CELLA_ORIGIN.x+pose.x+Math.cos(pose.yaw)*off,z=CELLA_ORIGIN.z+pose.z-Math.sin(pose.yaw)*off;
  return {x0:x-half.x,x1:x+half.x,z0:z-half.z,z1:z+half.z,top:solidTop*pose.scale};
 });
}
const furnished=new WeakMap<CellaLayout,{hidden:string;solids:readonly Solid[]}>();
export function monasterySolids(state:{floor:number;floors?:GameState['floors']}):readonly Solid[]{
 if(state.floor!==-1)return NONE;
 const map=state.floors?.[-1],layout=map?.cellaLayout;
 if(!layout)return IN_THE_WAY;
 const hidden=String(map.cellaHidden??'');
 let all=furnished.get(layout);
 if(!all||all.hidden!==hidden)furnished.set(layout,all={hidden,solids:[...IN_THE_WAY,...layout.props.filter(p=>propShown(map.cellaHidden,p.asset)).flatMap(furnitureSolids)]});
 return all.solids;
}
