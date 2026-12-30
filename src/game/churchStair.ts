/** The stair from the church down to the crypt, walked. The author's model of it stands in both floors alike, in the
 * metres of the church (x east, z south from the corner of the plot); the floor under the church counts x-24, z+28.
 * The floors change in the turn at its foot, under the paving, where both look the same.
 * Plain numbers, no drawing. */
import {FLIGHT,flightDepth} from './flight';

/** The opening in the floor of the church; the flight starts at its west end and goes down to the east. */
export const HOLE={x0:73.5,x1:81,z0:8.4,z1:10.4} as const;
/** Where the flight ends and the landing begins, which turns south under the floor. */
const FOOT=HOLE.x0+FLIGHT.run;
export const inHole=(x:number,z:number):boolean=>x>HOLE.x0&&x<HOLE.x1&&z>HOLE.z0&&z<HOLE.z1;
/** How far under the floor of the church the ground of the opening lies. */
export const stairDepth=(x:number,z:number):number=>inHole(x,z)?flightDepth(x-HOLE.x0):0;

type Wall=readonly [number,number,number,number];
/** The rail as one meets it from the floor: along both sides and the east end, x0,x1,z0,z1. The west end is the way down.
 * It starts a step into the opening, so that one gets past the head of it on the grid. */
export const RAIL_AROUND:readonly Wall[]=[[73.9,81.2,8.22,8.4],[73.9,81.2,10.4,10.58],[81,81.2,8.4,10.4]];
/** The walls of the well as one meets them from the stair. Along the flight they are set in from the faces the model
 * shows (the sides of the opening), so that the eye keeps as far from them as from any wall of the game and the hand
 * does not pass into the stone. The south one ends where the landing turns off, and the east end is narrowed to what
 * the floor below allows. */
export const WALLS_WITHIN:readonly Wall[]=[[73.9,81.2,8.22,8.85],[73.9,FOOT,9.95,10.58],[80.54,81.2,8.4,12.6]];

/** The light of the torch is held 0.9 m before the eye, which in the well is beyond the wall one turns to: the wall
 * would be left black. Where the light may stand for an eye at ex,ez within the well or its turn; null elsewhere.
 * Metres of the church; `below` is the floor under it, which has only the turn. */
export function stairLamp(ex:number,ez:number,x:number,z:number,below=false):{x:number;z:number}|null{
 const keep=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
 if(ex>=FOOT&&ex<HOLE.x1&&ez>HOLE.z0&&ez<(below?13:HOLE.z1))return {x:keep(x,FOOT+.55,80.65),z:Math.max(z,HOLE.z0+.3)};
 return !below&&inHole(ex,ez)?{x,z:keep(z,HOLE.z0+.3,HOLE.z1-.3)}:null;
}

/** At most `far` nearer to the band lo..hi. */
const ease=(v:number,lo:number,hi:number,far:number)=>v<lo?Math.min(lo,v+far):v>hi?Math.max(hi,v-far):v;

/** The free view is led round the two corners of the stair, so that nobody catches on them: into the head of it,
 * and through the narrow turn at its foot. `dx,dz` is where the walker is heading, `far` how much may be given. */
export function stairGuide(x:number,z:number,dx:number,dz:number,far:number):{x:number;z:number}{
 // at the head, going down
 if(x>=72.6&&x<=74.2&&z>HOLE.z0&&z<HOLE.z1&&dx>Math.abs(dz))return {x,z:ease(z,9.25,9.55,far)};
 if(x>=79&&x<=HOLE.x1&&z>=9&&z<=HOLE.z1){
  // into the turn
  if(dz>Math.abs(dx))return {x:ease(x,80,80.15,far),z};
  // and out of it, up the flight
  if(-dx>Math.abs(dz)&&z>9.55)return {x,z:ease(z,9.25,9.55,far)};
 }
 return {x,z};
}

/** And from below, on the floor under the church only: who walks up from the square south of the turn is led
 * into it, past the end of its wall. In metres of the church as well. */
export function stairGuideBelow(x:number,z:number,dx:number,dz:number,far:number):{x:number;z:number}{
 return x>=78&&x<=HOLE.x1&&z>HOLE.z1&&z<=15.8&&-dz>Math.abs(dx)?{x:ease(x,80,80.15,far),z}:{x,z};
}

/** Going down, the floor changes a little way into the turn, going up a little before it: never to and fro on one spot. */
export const TO_UNDER=10.25,TO_CHURCH=10.1;
/** The step from (fromX,fromZ) to (x,z) goes over the line on the way down. Only one who was in the well can. */
export const goesUnder=(fromX:number,fromZ:number,x:number,z:number):boolean=>
 x>=FOOT&&x<HOLE.x1&&inHole(fromX,fromZ)&&fromZ<=TO_UNDER&&z>TO_UNDER;
/** And on the way up, in metres of the church as well. */
export const goesUp=(fromZ:number,x:number,z:number):boolean=>
 x>=FOOT-.5&&x<HOLE.x1&&fromZ>=TO_CHURCH&&z<TO_CHURCH&&z>HOLE.z0;

/** The squares of the church the flight lies in on the grid: its head, its middle and its foot. */
export const LANE:ReadonlyArray<{col:number;row:number}>=[{col:24,row:3},{col:25,row:3},{col:26,row:3}];
/** Where the eye stands in them: on the middle of the flight, not of the square. */
export const LANE_EYE:ReadonlyArray<{x:number;z:number}>=[{x:73,z:9.4},{x:76.5,z:9.4},{x:80.1,z:9.4}];
/** The landing under the paving, south of the foot: the first square that belongs to the floor below. */
export const LANDING_EYE={x:80.1,z:12.5} as const;
/** The square of the church the landing lies under, reached from the foot. */
export const LANDING={col:26,row:4} as const;

const lane=(col:number,row:number)=>LANE.findIndex(s=>s.col===col&&s.row===row);
/** On the grid the flight is entered at its head and left at its foot; the rail keeps the other sides.
 * From the foot one steps on to the landing, but from the floor above there is no way back over the rail. */
export function railBetween(ac:number,ar:number,bc:number,br:number):boolean{
 const a=lane(ac,ar),b=lane(bc,br);
 if(a<0&&b<0||a>=0&&b>=0||a===0||b===0)return false;
 return !(a===2&&bc===LANDING.col&&br===LANDING.row);
}
