/** The Scribe's throwing hand: where the stone leaves from, how one press becomes a flight, and what a flight has
 * to tell while it lasts. Reads the state only; the dice are handed in. */
import type {GameState} from './types';
import type {SoundCue} from './audio/events';
import {aimPoint,launch,scatter,simulateThrow,throwSpeed,BUILDS,MUZZLE,THROW_SPEED,STONE_RADIUS,ZONE_NAMES,type Flight,type Knock,type ThrowBody,type ThrowWorld,type V3,type Zone} from './stoneThrow';
import {dummyBodies,foeBodies,throwWorld,type MovedFoe} from './throwWorld';
import {PRECINCT} from './precinctData';
import {TILE_METERS as S} from './world/coords';
import {THROW_LEVEL} from './stoneOdds';

export interface Eye extends V3{yaw:number;pitch:number}
/** The breath between two throws, seconds. */
export const THROW_PAUSE_SEC=.9;
/** The key that swings; [H] already folds the panel away. */
export const THROW_KEY='y';
export {THROW_LEVEL};

/** The right hand, a little ahead of the shoulder; straight below the eye when that would be inside something. */
export function handPoint(world:ThrowWorld,eye:Eye):V3{
 const hand={x:eye.x+Math.cos(eye.yaw)*.3-Math.sin(eye.yaw)*.2,y:eye.y-.12,z:eye.z+Math.sin(eye.yaw)*.3+Math.cos(eye.yaw)*.2},r=STONE_RADIUS;
 const blocked=world.wallAt(hand.x,hand.z)>hand.y-r
  ||world.solids.some(o=>hand.x>o.x0-r&&hand.x<o.x1+r&&hand.z>o.z0-r&&hand.z<o.z1+r&&hand.y<o.top+r&&hand.y>(o.bottom??-Infinity)-r);
 return blocked?{x:eye.x,y:eye.y-.12,z:eye.z}:hand;
}

/** A swing of `charge` (0 a flick, 1 full) at what the eye looks at. The hand aims in `world`; `flies` is what
 * the flight is worked out against. */
export function handThrow(world:ThrowWorld,eye:Eye,charge:number,level:number,rand:()=>number,flies:ThrowWorld=world):Flight{
 const from=handPoint(world,eye),to=aimPoint(world,eye,eye.yaw,eye.pitch);
 return simulateThrow(flies,from,scatter(launch(from,to,throwSpeed(charge)),level,rand));
}

/** Ground, walls and furniture alone, for a stone that has already been stopped. */
export const stoneGround=(state:GameState):ThrowWorld=>throwWorld(state,state.floor===PRECINCT,[]);

/** The floor the party is on with what stands on it; `moved` holds the foes' places in real time. */
export const worldFor=(state:GameState,eye:Eye,moved?:ReadonlyMap<string,MovedFoe>):ThrowWorld=>
 throwWorld(state,state.floor===PRECINCT,[...foeBodies(state,moved,eye),...dummyBodies(state)]);

/** The throw on the floor the party is on. A `live` one is aimed at the foes as they stand but flies past them:
 * the view tries it against them frame by frame, wherever they have got to. By turns the dice alone say whom a
 * stone hurts; this flight is then only what the eye sees. */
export function throwFrom(state:GameState,eye:Eye,charge:number,rand:()=>number,moved?:ReadonlyMap<string,MovedFoe>,live=false):Flight{
 const world=worldFor(state,eye,moved);
 return handThrow(world,eye,charge,THROW_LEVEL,rand,live?{...world,bodies:dummyBodies(state)}:world);
}

/** The middle of a part of a body, metres above its feet. */
function heightOf(b:ThrowBody,zone:Zone):number{
 const slices=BUILDS[b.build],muzzle=MUZZLE[b.build];
 if(zone==='head'&&muzzle!==undefined)return (muzzle+slices.at(-1)!.to)/2;
 const s=slices.find(s=>s.zone===zone)??slices.at(-1)!;
 return (s.from+s.to)/2;
}
/** The picture of a throw the dice have already decided: a clean flight into the part struck, or close past the
 * foe. Null when the foe is not there to be thrown at. */
export function shownThrow(state:GameState,eye:Eye,enemyId:string,zone:Zone|undefined,rand:()=>number):Flight|null{
 const world=worldFor(state,eye),foe=foeBodies(state,undefined,eye).find(b=>b.id===enemyId);
 if(!foe)return null;
 const from=handPoint(world,eye),dx=foe.x-from.x,dz=foe.z-from.z,d=Math.hypot(dx,dz)||1;
 if(zone){
  const to={x:foe.x,y:foe.base+heightOf(foe,zone),z:foe.z},v=launch(from,to,THROW_SPEED.full);
  // furniture must not stand in the way of a hit already counted, and if a corner of a wall does, it is passed
  const clean={...world,solids:[],bodies:[foe]},flight=simulateThrow(clean,from,v);
  return flight.hit?flight:simulateThrow({...clean,wallAt:()=>0},from,v);
 }
 const aside=(Math.max(...BUILDS[foe.build].map(s=>s.r))+.45)*(rand()<.5?-1:1);
 const to={x:foe.x-dz/d*aside,y:foe.base+heightOf(foe,'body')+.1,z:foe.z+dx/d*aside};
 return simulateThrow({...world,bodies:[]},from,launch(from,to,THROW_SPEED.full));
}

/** The sound of one knock of a flight. */
export function knockSound(k:Knock,first:boolean):SoundCue{
 // cue places are counted in squares, the whole number being the middle of one
 const position={x:k.x/S-.5,y:k.z/S-.5,z:k.y};
 if(k.on==='water')return {id:'stepWater',gain:1.1,position};
 if(k.on==='body')return {id:'bodyBluntClose',gain:.7,position};
 return {id:'bump',gain:first?1:.45,position};
}

export interface Verdict{at:number;text:string;tone:'hit'|'crit'|'miss'}
/** What is worth saying about a flight, and when: a body struck at once, everything else when it is over.
 * `practice` also tells how far a miss fell. */
export function verdict(f:Flight,practice:boolean):Verdict|null{
 if(f.hit)return {at:f.hit.at,text:`Zásah: ${ZONE_NAMES[f.hit.zone]} · ${Math.round(f.hit.distance)} m`,tone:f.hit.zone==='head'?'crit':'hit'};
 if(f.lost)return {at:f.duration,text:f.lost==='water'?'Žbluňk.':'Kámen zmizel v hlubině.',tone:'miss'};
 const down=f.knocks[0];
 return practice&&down?{at:f.duration,text:`Vedle · ${Math.round(Math.hypot(down.x-f.path[0],down.z-f.path[2]))} m`,tone:'miss'}:null;
}
