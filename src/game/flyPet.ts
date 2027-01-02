/** GOLDEN: a friendly fly at home in the room it appeared in (docs/AUTOPILOT.md). Left alone it flies about, settles
 * and walks the walls and the vault; the whims are the autopilot's (`WANDER`), so what one sees from outside is what
 * the director sees through its eyes. Here is only where its home is and how its body hangs in the world: nothing of
 * the game is touched and nothing is saved. World metres, y up. */
import {Matrix4,Quaternion,Vector3} from 'three';
import {isCellaFly,CELLA_FLY_ID} from './cellaFly';
import {CELLA_BOX,cellaPerches} from './cellaTray';
import {cellaHas} from './cellaFeatures';
import {autopilotStance,createAutopilot,stepAutopilot,PERCH_EYE,type Autopilot,type AutopilotView,type Perch} from './flyAutopilot';
import {isFreeTileWalkable} from './freeLook';
import {FLY_CLEARANCE,type FlyProbe} from './muscaMotion';
import type {DungeonEnemy,GameState} from './types';
import {wallBetween} from './undercroft';
import {TILE_METERS} from './world/coords';
import {tileAt} from './world/worldStore';

export const FLY_PET={
 /** A friend is half the size of a cave fly. */
 scale:.5,
 /** Metres from its feet to its back, full grown (giant_fly.glb). */
 height:.539,
 /** Tiles round its room within which it is worth moving: from further off nobody can see it. */
 sight:3,
 /** Tiles a room without measured walls reaches from where the fly appeared. */
 reach:3,
} as const;

/** Which flies are friends: they go about their room when left alone and are drawn small. */
export const isFriendlyFly=(e:DungeonEnemy):boolean=>isCellaFly(e);

export interface FlyHome {perches:readonly Perch[];min:readonly [number,number,number];max:readonly [number,number,number]}

/** The room a tile lies in, as a box: all that can be walked to from it without passing a wall or a door. */
export function roomBox(state:GameState,x:number,y:number,ground=0):Pick<FlyHome,'min'|'max'>{
 let x0=x,x1=x,y0=y,y1=y;
 const seen=new Set([x+','+y]),queue:[number,number][]=[[x,y]];
 while(queue.length){
  const [cx,cy]=queue.pop()!;
  for(const [nx,ny] of [[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]] as const){
   const key=nx+','+ny;
   if(seen.has(key)||Math.abs(nx-x)>FLY_PET.reach||Math.abs(ny-y)>FLY_PET.reach)continue;
   if(!isFreeTileWalkable(state,nx,ny)||tileAt(state,state.floor,nx,ny)?.kind.startsWith('door')||wallBetween(state.floor,cx,cy,nx,ny))continue;
   seen.add(key);queue.push([nx,ny]);
   x0=Math.min(x0,nx);x1=Math.max(x1,nx);y0=Math.min(y0,ny);y1=Math.max(y1,ny);
  }
 }
 return {min:[x0*TILE_METERS,ground,y0*TILE_METERS],max:[(x1+1)*TILE_METERS,ground+8,(y1+1)*TILE_METERS]};
}

/** The Cella's friend knows the tray and the walls by measure; any other takes the room it finds itself in. */
export function flyHome(state:GameState,e:DungeonEnemy,ground=0):FlyHome{
 return e.id===CELLA_FLY_ID?{perches:cellaHas(state.floors[-1],'tray')?cellaPerches(state.floors[-1]?.cellaLayout):[],...CELLA_BOX}:{perches:[],...roomBox(state,e.x,e.y,ground)};
}

export const inFlyRoom=(home:FlyHome,x:number,z:number,margin=0):boolean=>
 x>=home.min[0]-margin&&x<=home.max[0]+margin&&z>=home.min[2]-margin&&z<=home.max[2]+margin;

export interface FlyPet {
 auto:Autopilot;home:FlyHome;
 /** Its eyes, as of the last step. */
 view:AutopilotView;
 /** Where its model goes: the origin between its feet, +Z ahead. */
 position:Vector3;quaternion:Quaternion;offset:Vector3;
 /** The wings go only while it is off every surface. */
 airborne:boolean;
}

const UP=new Vector3(0,1,0),HALF=FLY_PET.height*FLY_PET.scale/2;
/** How the model sits under the eyes right now. */
function hang(auto:Autopilot):{offset:Vector3;quaternion:Quaternion}{
 const {up,ahead,stand}=autopilotStance(auto);
 // in the air the eyes are in its middle; coming down it keeps clear of what it is about to stand on
 const offset=stand?up.clone().multiplyScalar(-stand):new Vector3(0,-Math.min(HALF,auto.spot.stand??PERCH_EYE),0);
 const forward=ahead.addScaledVector(up,-ahead.dot(up)).normalize();
 return {offset,quaternion:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(forward),up,forward))};
}

export function createFlyPet(from:{x:number;y:number;z:number},seed:number,home:FlyHome,probe:FlyProbe):FlyPet{
 const at=new Vector3(from.x,from.y,from.z),first=home.perches[0],looking=new Quaternion();
 if(first)looking.setFromRotationMatrix(new Matrix4().lookAt(at,new Vector3(first.at[0],first.at[1],first.at[2]),UP));
 const auto=createAutopilot(home.perches,at,looking,seed,{probe,min:home.min,max:home.max});
 const {offset,quaternion}=hang(auto);
 return {auto,home,offset,quaternion,position:at.clone().add(offset),airborne:true,
  view:{position:auto.position,quaternion:auto.quaternion,speed:0,vertical:0,attached:false,perch:null}};
}

export function stepFlyPet(pet:FlyPet,dt:number):AutopilotView{
 const view=pet.view=stepAutopilot(pet.auto,dt),to=hang(pet.auto),k=1-Math.exp(-10*Math.max(0,dt));
 pet.offset.lerp(to.offset,k);pet.quaternion.slerp(to.quaternion,k);
 pet.position.copy(view.position).add(pet.offset);
 pet.airborne=!view.attached;
 return view;
}

/** Where one who goes into it begins: at its own eyes, kept a flying fly's distance off whatever it stands on. */
export function flyPetEyes(pet:FlyPet):Vector3{
 const {up,stand}=autopilotStance(pet.auto),at=pet.auto.position.clone();
 if(stand&&stand<FLY_CLEARANCE)at.addScaledVector(up,FLY_CLEARANCE-stand);
 return at;
}
