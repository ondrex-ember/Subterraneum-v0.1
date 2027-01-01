import {LACUS,inLacus,lacusTerrain} from '../lacusData';
import {survivalEnabled,survivalStatus} from '../survival';
import type { GameState } from '../types';
import {getTile,getLocationInfo} from '../world/worldStore';
import {isSolidRayWall} from '../raycasterMath';
import {makeRoofSampler} from '../world/caveAppearance';
import {ownerSquare} from '../connectors';
import type {SoundPosition} from './events';

const blocked=(state:GameState,x:number,y:number)=>{
  const tile=getTile(state,x,y);
  return isSolidRayWall(tile??null)||tile?.kind==='door_locked';
};
const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n));

/** Tile-centre ray through actual current walls, including closed doors.
 * At diagonal corners, only two touching solid neighbours seal the corner. */
export function acousticObstruction(state:GameState,target:SoundPosition):number{
  if(!Number.isSafeInteger(target.x)||!Number.isSafeInteger(target.y))return 0;
  let x=state.x,y=state.y,walls=0;
  const dx=target.x-x,dy=target.y-y,sx=Math.sign(dx),sy=Math.sign(dy);
  const ax=Math.abs(dx),ay=Math.abs(dy);
  let tx=ax?0.5/ax:Infinity,ty=ay?0.5/ay:Infinity;
  while((x!==target.x||y!==target.y)&&walls<3){
    if(Math.abs(tx-ty)<1e-8){
      if(blocked(state,x+sx,y)&&blocked(state,x,y+sy))walls++;
      x+=sx;y+=sy;tx+=1/ax;ty+=1/ay;
    }else if(tx<ty){x+=sx;tx+=1/ax;}else{y+=sy;ty+=1/ay;}
    if(x===target.x&&y===target.y)break;
    if(blocked(state,x,y))walls++;
  }
  return Math.min(3,walls);
}
export function occlusionProfile(walls:number):{gain:number;lowpass?:number}{
  return walls<=0?{gain:1}:walls===1?{gain:.70,lowpass:2200}:walls===2?{gain:.45,lowpass:1250}:{gain:.28,lowpass:750};
}
export interface AcousticRoom {cellar:number;crypt:number;lowpass:number;openness:number;height:number}
export function roomFromSpace(openness:number,height:number):AcousticRoom{
  const open=clamp(openness),tall=clamp((height-2.1)/4.3);
  const large=clamp(open*.60+tall*.40);
  return {cellar:.14+.08*(1-large),crypt:.025+.60*Math.pow(large,1.65),lowpass:15500+3000*large,openness:open,height};
}
/** A bounded, reachable neighbourhood; walls separate adjoining rooms.
 * The height sampler is the same one used by the cave renderer. No new state
 * or geometry is generated for acoustics beyond the existing world query. */
export function estimateRoomAcoustics(state:GameState):AcousticRoom{
  if(getLocationInfo(state).isOutdoors)return {cellar:0,crypt:0,lowpass:19000,openness:1,height:0};
  const queue:[[number,number]]=[[state.x,state.y]];
  const seen=new Set<string>([state.x+','+state.y]);
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy,key=nx+','+ny;
      if(Math.abs(nx-state.x)+Math.abs(ny-state.y)>3||seen.has(key))continue;
      seen.add(key);
      if(!blocked(state,nx,ny))queue.push([nx,ny]);
    }
  }
  // A stretch held by two floors sounds like the one that owns it (connectors.ts)
  const owner=ownerSquare(state.floors,state.floor,state.x,state.y).floor;
  const height=inLacus(state)?lacusTerrain(state.floors[LACUS]).roof((state.x+.5)*3,(state.y+.5)*3):state.floor===3?makeRoofSampler(state.world.seed,(x,y)=>!blocked(state,x,y),state.world.generatorVersion)((state.x+.5)*3,(state.y+.5)*3):owner===-1?4.8:owner===2?4.5:3.47;
  return roomFromSpace(queue.length/25,height);
}
export function somaticStress(state:GameState):number{
  if(state.floor<=0||getLocationInfo(state)?.isOutdoors)return 0;
  const health=state.party.player.hp/Math.max(1,state.party.player.maxHp);
  const fatigue=survivalEnabled(state)?clamp((survivalStatus(state).fatigue-70)/30)*.36:0;
  return Math.max(clamp((35-state.calm)/35),clamp((.25-health)/.25),fatigue);
}
/** Deterministic mix-only variation, independent of the game's combat RNG. */
export function audioVariation(seed:number,action:number,index:number,id:string):number{
  let n=(seed^Math.imul(action+1,0x9e3779b1)^Math.imul(index+1,0x85ebca6b))>>>0;
  for(let i=0;i<id.length;i++)n=Math.imul(n^id.charCodeAt(i),16777619)>>>0;
  n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);n^=n>>>16;
  return (n>>>0)/4294967296;
}
