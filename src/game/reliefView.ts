/** How the eyes get to the bottom of the pit, to the top of the overhang and into the pool, and how high they ride
 * in the pool. The game moves the party at once; this only carries the camera there. */
import * as THREE from 'three';
import {CAVE_POOL} from './world/caveRelief';
import {onLevel,type ReliefLevel} from './world/caveLevels';
import {swimming} from './swim';
import type {GameState} from './types';

const smooth=(v:number,a:number,b:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Height of the eyes of a swimmer at a point of the pool: level with the bank at the rim, sinking in from there. */
export function poolEye(x:number,z:number,dive:boolean,time:number):number{
 // metres inside the rounded square of the basin
 const inside=2.9-Math.pow((x-CAVE_POOL.cx)**4+(z-CAVE_POOL.cz)**4,.25);
 const afloat=THREE.MathUtils.lerp(1.46,CAVE_POOL.waterY+.22+Math.sin(time*2.1)*.03,smooth(inside,0,.85));
 return dive?THREE.MathUtils.lerp(afloat,-2.45,smooth(inside,.45,1.35)):afloat;
}

type Way='rope_down'|'rope_up'|'climb_up'|'climb_down'|'jump';
const SECONDS:Record<Way,number>={rope_down:2.4,rope_up:2.6,climb_up:1.7,climb_down:1.5,jump:2};
/** The leap: this much of it is flight, the rest is coming up again. */
const FLIGHT=.48;
/** The points in between, from the ground end of the way to the far end. */
function between(way:Way,z:number):THREE.Vector3[]{
 const v=(x:number,y:number,at:number)=>new THREE.Vector3(x,y,at);
 if(way==='rope_down'||way==='rope_up'){
  const down=[v(31.15,1.2,66),v(30.95,-.6,64.75),v(30.9,-5.2,64.3)];
  return way==='rope_down'?down:down.reverse();
 }
 const up=[v(39.75,2.3,z),v(39.55,4.5,z),v(38.7,5.3,z)];
 return way==='climb_up'?up:up.reverse();
}
export class ReliefTravel{
 private seen:{id:string;floor:number;x:number;y:number;level?:ReliefLevel}|null=null;
 private readonly eye=new THREE.Vector3();
 private way:{kind:Way;from:THREE.Vector3;t:number;struck:boolean}|null=null;
 get busy():boolean{return !!this.way;}
 /** Call once a frame with the camera already where the state says. Returns where a leaper has just hit the water. */
 step(state:GameState,camera:THREE.PerspectiveCamera,dt:number):{x:number;z:number}|null{
  const level=onLevel(state),id=state.world.seed+':'+(state.expeditionId??''),seen=this.seen;
  // eyes that are already down below fell there: there is no rope to show
  const fell=level==='pit'&&this.eye.y<0;
  if(!fell&&seen&&seen.id===id&&seen.floor===3&&state.floor===3&&seen.level!==level&&Math.abs(seen.x-state.x)+Math.abs(seen.y-state.y)<=3){
   const kind:Way=level==='pit'?'rope_down':level==='top'?'climb_up':seen.level==='pit'?'rope_up':swimming(state)?'jump':'climb_down';
   this.way={kind,from:this.eye.clone(),t:0,struck:false};
  }
  this.seen={id,floor:state.floor,x:state.x,y:state.y,level};
  let splash:{x:number;z:number}|null=null;
  const way=this.way;
  if(way){
   way.t+=dt;
   const u=Math.min(1,way.t/SECONDS[way.kind]),to=camera.position.clone(),swell=Math.sin(Math.PI*u);
   if(way.kind==='jump'){
    const deep=CAVE_POOL.waterY-1.05;
    if(u<FLIGHT){
     // out, up and down into the water
     const f=u/FLIGHT;
     camera.position.x=THREE.MathUtils.lerp(way.from.x,to.x,f);camera.position.z=THREE.MathUtils.lerp(way.from.z,to.z,f);
     camera.position.y=THREE.MathUtils.lerp(way.from.y,deep,f*f)+4*1.1*f*(1-f);
     camera.rotation.x-=.7*Math.sin(Math.PI*f*.8);
    }else{
     const up=smooth(u,FLIGHT,1);
     camera.position.y=THREE.MathUtils.lerp(deep,to.y,up);
     camera.rotation.x+=.35*Math.sin(Math.PI*up);
    }
    if(!way.struck&&u>.2&&camera.position.y<CAVE_POOL.waterY+.2){way.struck=true;splash={x:camera.position.x,z:camera.position.z};}
   }else{
    // the far end of the steps lies at the height of whichever end is up
    const points=[way.from,...between(way.kind,way.kind==='climb_up'?to.z:way.from.z),to];
    const eased=smooth(u,0,1)*(points.length-1),i=Math.min(points.length-2,Math.floor(eased));
    camera.position.lerpVectors(points[i],points[i+1],eased-i);
    // hand over hand
    camera.position.y+=Math.sin(way.t*11)*.035*swell;
    if(way.kind==='rope_down')camera.rotation.x-=.45*swell;
   }
   if(u>=1)this.way=null;
  }
  this.eye.copy(camera.position);
  return splash;
 }
}
