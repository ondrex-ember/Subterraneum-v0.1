/** Ground of the version-3 worlds: the outline a shape gives to a chunk, and where its water stands. */
import {hash32} from './coords';
import {isRoom,worldLayout} from './worldLayout';
import {RECIPE_VERSION,recipeOf,type Recipe} from './recipe';

type Shape=Exclude<Recipe['shape'],'domes'>;
export interface Tools{
 random:()=>number;
 dig:(x:number,y:number)=>void;
 fill:(x:number,y:number)=>void;
 rect:(x0:number,y0:number,x1:number,y1:number)=>void;
 path:(sx:number,sy:number,tx:number,ty:number,width:number,keep?:boolean,bent?:boolean)=>void;
}
/** Three quarters of the plain chunks follow the shape of their world; the rest keep it from being monotonous. */
export function shapeAt(seed:number,cx:number,cy:number):Shape|null{
 const {shape}=recipeOf(seed,RECIPE_VERSION);
 return shape==='domes'||isRoom(worldLayout(seed,cx,cy,RECIPE_VERSION))||hash32(seed,cx,cy,0x73686170)%100>=78?null:shape;
}
/** How many of the 256 squares may lie open. */
export const OPEN:Readonly<Record<Shape,readonly [number,number]>>={tight:[60,96],halls:[158,196],rifts:[88,142],works:[92,150]};
/** Where the ways of a chunk meet. It moves about, so the familiar central cross does not come back. */
export const hubOf=(seed:number,cx:number,cy:number):[number,number]=>{const h=hash32(seed,cx,cy,0x687562);return [5+h%6,5+(h>>>4)%6];};

export function carveShape(shape:Shape,seed:number,hub:readonly [number,number],t:Tools):void{
 const {random,dig,fill,rect,path}=t,pick=(a:number,b:number)=>a+Math.floor(random()*(b-a+1)),[hx,hy]=hub;
 if(shape==='halls'){
  // One wide space, held up by a few pillars
  for(let y=1;y<15;y++)for(let x=1;x<15;x++){const edge=Math.min(x,15-x,y,15-y);if(edge>1||random()<.55)dig(x,y);}
  for(let i=pick(4,7);i>0;i--){
   const x=pick(3,11),y=pick(3,11),w=pick(0,1),h=pick(0,1);
   for(let dy=0;dy<=h;dy++)for(let dx=0;dx<=w;dx++)fill(x+dx,y+dy);
  }
 }else if(shape==='tight'){
  // A thread of narrow passages between small pockets
  let [x,y]=[hx,hy];
  for(let i=pick(4,6);i>0;i--){const nx=pick(2,13),ny=pick(2,13);path(x,y,nx,ny,1);[x,y]=[nx,ny];}
  path(x,y,hx,hy,1);
  for(let i=0;i<2;i++){const px=pick(2,11),py=pick(2,11);rect(px,py,px+2,py+2);path(px+1,py+1,hx,hy,1);}
 }else if(shape==='rifts'){
  // The whole world is split the same way; the clefts are joined only here and there
  const along=seed&1;
  const at=(u:number,v:number):[number,number]=>along?[u,v]:[v,u];
  const lanes=[pick(2,4),pick(7,8),pick(11,12)].slice(random()<.35?1:0);
  for(const lane of lanes){
   let v=lane;
   for(let u=1;u<15;u++){if(random()<.32)v=Math.max(lane-1,Math.min(lane+1,v+(random()<.5?-1:1)));dig(...at(u,v));dig(...at(u,v+1));}
  }
  for(let i=pick(1,2);i>0;i--){const u=pick(3,12);for(let v=lanes[0];v<=lanes[lanes.length-1];v++)dig(...at(u,v));}
 }else{
  // Hewn by people: straight galleries, square corners, a room or two
  for(let i=pick(2,3);i>0;i--){const x=pick(2,12);rect(x,2,x+1,13);}
  for(let i=pick(1,2);i>0;i--){const y=pick(2,12);rect(2,y,13,y+1);}
  for(let i=pick(1,3);i>0;i--){const x=pick(2,9),y=pick(2,9),w=pick(2,4),h=pick(2,4);rect(x,y,x+w,y+h);path(x+1,y+1,hx,hy,1,false,false);}
 }
}

const smooth=(t:number)=>t*t*(3-2*t);
/** 0..1, soft over `scale` squares and the same from both sides of a chunk border. */
function noise(seed:number,x:number,y:number,scale:number,salt:number):number{
 const u=x/scale,v=y/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
 const at=(p:number,q:number)=>hash32(seed,p,q,salt)/4294967296;
 const top=at(i,j)+(at(i+1,j)-at(i,j))*a,low=at(i,j+1)+(at(i+1,j+1)-at(i,j+1))*a;
 return top+(low-top)*b;
}
/** Water lies by the place in the world, not by the chunk, so a brook runs on into the next one. */
export function wetAt(seed:number,x:number,y:number):boolean{
 const {water}=recipeOf(seed,RECIPE_VERSION);
 if(water==='dry')return false;
 if(water==='fords')return Math.abs(noise(seed,x,y,11,0x62726f6f)-.5)<.05;
 return noise(seed,x,y,6,0x666c6f6f)*.7+noise(seed,x,y,2.6,0x72697070)*.3<.47;
}
