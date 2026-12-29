/** IACTUS: the flight of a stone thrown by hand. Plain arithmetic in metres: no drawing, no dice, no changes of the
 * state. The whole flight is worked out at the moment of the throw and the picture only follows it.
 * x runs east, z south, y up; yaw 0 looks east and a positive pitch looks up, as in the free view. */
import {GRAVITY} from './body';
import type {Solid} from './ground';

export interface V3{x:number;y:number;z:number}
export type Zone='head'|'body'|'legs';
export const ZONE_NAMES:Readonly<Record<Zone,string>>={head:'hlava',body:'tělo',legs:'nohy'};
export type Build='man'|'hound'|'beast'|'small'|'giant';
/** Something a stone can strike: it stands at x,z with its feet at `base`. `front` is the way it looks (a unit
 * vector), which is where an animal carries its head. */
export interface ThrowBody{id:string;x:number;z:number;base:number;build:Build;front?:{x:number;z:number}}
/** Upright slices of a body, from the feet up: from, to (metres) and how far from the middle it reaches.
 * The animals are measured off their figures: a wolf is narrow, the giant rat and toad are broad. */
export const BUILDS:Readonly<Record<Build,readonly {zone:Zone;from:number;to:number;r:number}[]>>={
 man:[{zone:'legs',from:0,to:.85,r:.18},{zone:'body',from:.85,to:1.53,r:.27},{zone:'head',from:1.53,to:1.83,r:.14}],
 hound:[{zone:'legs',from:0,to:.28,r:.3},{zone:'body',from:.28,to:.85,r:.3}],
 beast:[{zone:'legs',from:0,to:.2,r:.46},{zone:'body',from:.2,to:.75,r:.46}],
 small:[{zone:'legs',from:0,to:.1,r:.35},{zone:'body',from:.1,to:.4,r:.35}],
 giant:[{zone:'body',from:0,to:2.9,r:.7}],
};
/** A low animal's head is in front of it: struck this high or higher on the side it looks to, it is the head. */
export const MUZZLE:Readonly<Partial<Record<Build,number>>>={hound:.52,beast:.46,small:.24};
/** How nearly from straight ahead (cosine) a stone has to come to find the muzzle. */
const MUZZLE_ARC=.6;

export interface ThrowWorld{
 /** The ground at a point; `water` is the height of a surface that swallows the stone, `pit` a hole that does. */
 floorAt(x:number,z:number):{y:number;water?:number;pit?:boolean};
 /** How high whatever fills the square there stands: 0 on open ground, Infinity for rock to the vault. */
 wallAt(x:number,z:number):number;
 ceiling:number;
 solids:readonly Solid[];
 bodies:readonly ThrowBody[];
}

export const STONE_RADIUS=.06;
/** Three squares: up to here the throw is aimed to arrive where the eye looks. */
export const AIM_REACH=9;
/** A quick flick and a full swing, metres a second; the swing is full after `CHARGE_SEC`. */
export const THROW_SPEED={flick:10.5,full:15} as const;
export const CHARGE_SEC=.6;
export const throwSpeed=(charge:number)=>THROW_SPEED.flick+(THROW_SPEED.full-THROW_SPEED.flick)*Math.max(0,Math.min(1,charge));
/** Scatter of a throw by the level of the art, degrees (one standard deviation). */
export const SCATTER_DEG=[3.6,2.7,2] as const;
/** So many throws slip from the hand and scatter this much wider. */
export const SLIP=.15,SLIP_WIDER=4;

const STEP=1/240,KEEP=4,LONGEST=6;

export const lookDir=(yaw:number,pitch:number):V3=>({x:Math.cos(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:Math.sin(yaw)*Math.cos(pitch)});

const insideSolid=(o:Solid,p:V3,r:number)=>p.x>o.x0-r&&p.x<o.x1+r&&p.z>o.z0-r&&p.z<o.z1+r&&p.y<o.top+r&&p.y>(o.bottom??-Infinity)-r;
/** The part of a body a point is in. */
function partAt(b:ThrowBody,p:V3,r:number):Zone|null{
 const up=p.y-b.base,dx=p.x-b.x,dz=p.z-b.z,off=Math.hypot(dx,dz),muzzle=MUZZLE[b.build];
 for(const s of BUILDS[b.build]){
  if(s.zone==='head'){const mid=(s.from+s.to)/2;if(Math.hypot(off,up-mid)<=s.r+r)return 'head';}
  else if(up>=s.from&&up<s.to&&off<=s.r+r)
   return muzzle!==undefined&&up>=muzzle&&b.front&&dx*b.front.x+dz*b.front.z>off*MUZZLE_ARC?'head':s.zone;
 }
 return null;
}

/** Where the eye's line first meets something, or the point `reach` along it. */
export function aimPoint(world:ThrowWorld,eye:V3,yaw:number,pitch:number,reach=AIM_REACH):V3{
 const d=lookDir(yaw,pitch);
 let p=eye;
 for(let t=.3;t<=reach+1e-9;t+=.05){
  p={x:eye.x+d.x*t,y:eye.y+d.y*t,z:eye.z+d.z*t};
  if(p.y<=world.floorAt(p.x,p.z).y||p.y>=world.ceiling||p.y<world.wallAt(p.x,p.z)
   ||world.solids.some(o=>insideSolid(o,p,0))||world.bodies.some(b=>partAt(b,p,0)!==null))return p;
 }
 return p;
}

/** The velocity that carries a stone of this speed from `from` through `to` by the flatter of the two arcs;
 * out of reach, it is thrown as far as that speed goes. */
export function launch(from:V3,to:V3,speed:number):V3{
 const dx=to.x-from.x,dz=to.z-from.z,dy=to.y-from.y,d=Math.hypot(dx,dz);
 if(d<.05)return {x:0,y:Math.sign(dy||-1)*speed,z:0};
 const v2=speed*speed,under=v2*v2-GRAVITY*(GRAVITY*d*d+2*dy*v2);
 const angle=under>=0?Math.atan((v2-Math.sqrt(under))/(GRAVITY*d)):Math.PI/4+Math.atan2(dy,d)/2;
 const flat=Math.cos(angle)*speed;
 return {x:dx/d*flat,y:Math.sin(angle)*speed,z:dz/d*flat};
}

/** The hand is not a machine: turns the velocity a little aside and up or down. `level` is 1 to 3. */
export function scatter(v:V3,level:number,rand:()=>number):V3{
 const spread=SCATTER_DEG[Math.max(0,Math.min(2,level-1))]*Math.PI/180*(rand()<SLIP?SLIP_WIDER:1);
 const r=Math.sqrt(-2*Math.log(Math.max(1e-9,rand())))*spread,a=2*Math.PI*rand();
 const speed=Math.hypot(v.x,v.y,v.z),yaw=Math.atan2(v.z,v.x)+r*Math.cos(a),pitch=Math.asin(v.y/(speed||1))+r*Math.sin(a);
 const d=lookDir(yaw,pitch);
 return {x:d.x*speed,y:d.y*speed,z:d.z*speed};
}

export interface Knock{at:number;x:number;y:number;z:number;on:'ground'|'wall'|'body'|'water'}
export interface Flight{
 /** Where the stone is, x,y,z after each other, one point every `step` seconds. */
 path:number[];step:number;duration:number;
 /** Where it can be picked up again; null when it is gone. */
 rest:V3|null;
 lost:'water'|'pit'|null;
 /** A body struck in flight: where, when and how far from the hand along the ground. A stone that has already
  * touched ground or wall is spent and only bumps into things. */
 hit:{id:string;zone:Zone;at:number;distance:number}|null;
 knocks:Knock[];
}

export function simulateThrow(world:ThrowWorld,from:V3,velocity:V3):Flight{
 const r=STONE_RADIUS,path=[from.x,from.y,from.z],knocks:Knock[]=[],struck=new Set<string>();
 let p={...from},v={...velocity},t=0,bounces=0,hit:Flight['hit']=null,lost:Flight['lost']=null,resting=false;
 // where it last flew over open ground: a stone never stays inside a wall or on top of a hedge
 let open={x:from.x,z:from.z};
 const knock=(on:Knock['on'])=>knocks.push({at:t,x:p.x,y:p.y,z:p.z,on});
 /** Meets something flat from above: one hop, then it lies. */
 const land=(y:number)=>{
  p.y=y+r;knock('ground');
  if(bounces<1&&v.y<-1.5){bounces++;v={x:v.x*.45,y:-v.y*.3,z:v.z*.45};}
  else resting=true;
 };
 for(let i=1;t<LONGEST&&!resting&&!lost;i++){
  t=i*STEP;
  v.y-=GRAVITY*STEP;
  const was=p;
  p={x:was.x+v.x*STEP,y:was.y+v.y*STEP,z:was.z+v.z*STEP};

  const body=world.bodies.find(b=>!struck.has(b.id)&&partAt(b,p,r)!==null);
  if(body){
   struck.add(body.id);
   if(!knocks.length)hit={id:body.id,zone:partAt(body,p,r)!,at:t,distance:Math.hypot(p.x-from.x,p.z-from.z)};
   knock('body');
   p=was;v={x:-v.x*.15,y:Math.min(v.y,0)*.3,z:-v.z*.15};
  }

  const wall=world.wallAt(p.x,p.z);
  if(wall>0&&p.y-r<wall){
   if(was.y-r>=wall){land(wall);}
   else{
    const alongX=world.wallAt(p.x,was.z)>was.y-r,alongZ=world.wallAt(was.x,p.z)>was.y-r;
    if(alongX||!alongZ)v.x*=-.3;else v.x*=.7;
    if(alongZ||!alongX)v.z*=-.3;else v.z*=.7;
    p=was;knock('wall');
   }
  }
  for(const o of world.solids){
   if(!insideSolid(o,p,r))continue;
   if(was.y-r>=o.top-1e-6){land(o.top);}
   else if(o.bottom!==undefined&&was.y+r<=o.bottom+1e-6){p=was;v.y=-v.y*.3;knock('wall');}
   else{
    const outX=was.x<=o.x0-r||was.x>=o.x1+r,outZ=was.z<=o.z0-r||was.z>=o.z1+r;
    if(outX||!outZ)v.x*=-.3;else v.x*=.7;
    if(outZ||!outX)v.z*=-.3;else v.z*=.7;
    p=was;knock('wall');
   }
   break;
  }
  if(p.y+r>world.ceiling&&v.y>0){p.y=world.ceiling-r;v.y=-v.y*.3;knock('wall');}

  const ground=world.floorAt(p.x,p.z);
  if(ground.water!==undefined&&p.y-r<=ground.water){p.y=ground.water;knock('water');lost='water';}
  else if(!ground.pit&&p.y-r<=ground.y){
   // a bank that rises in the way is struck from the side
   if(ground.y-(p.y-r)>.3){v={x:-v.x*.3,y:v.y,z:-v.z*.3};p=was;knock('wall');}
   else land(ground.y);
  }else if(ground.pit&&p.y<ground.y-.4){lost='pit';}

  if(world.wallAt(p.x,p.z)===0)open={x:p.x,z:p.z};
  if(i%KEEP===0||resting||lost)path.push(p.x,p.y,p.z);
 }
 let rest:V3|null=null;
 if(!lost){
  const at=world.wallAt(p.x,p.z)===0?p:open;
  rest={x:at.x,y:at===p?p.y-r:world.floorAt(at.x,at.z).y,z:at.z};
 }
 return {path,step:STEP*KEEP,duration:t,rest,lost,hit,knocks};
}

export interface Strike{id:string;zone:Zone;at:number}
/** A body that stands in the way between two moments of a flight, where it stands now: in real time the foes walk
 * while the stone is in the air. Only a stone that has touched nothing yet can strike. */
export function strikeBetween(f:Flight,from:number,to:number,bodies:readonly ThrowBody[]):Strike|null{
 const end=Math.min(to,f.knocks[0]?.at??f.duration);
 if(f.hit||from>end)return null;
 for(let n=0;;n++){
  const at=Math.min(end,from+n*STEP),p=flightAt(f,at);
  for(const b of bodies){const zone=partAt(b,p,STONE_RADIUS);if(zone)return {id:b.id,zone,at};}
  if(at>=end)return null;
 }
}

/** The flight from the moment of such a strike on: the stone is stopped by the body and drops. */
export function glance(f:Flight,s:Strike,world:ThrowWorld):Flight{
 const kept=Math.min(f.path.length/3-1,Math.floor(s.at/f.step))+1,start=kept*f.step;
 const here=flightAt(f,s.at),before=flightAt(f,Math.max(0,s.at-f.step)),dt=Math.min(f.step,s.at)||f.step;
 const drop=simulateThrow({...world,bodies:[]},here,
  {x:-(here.x-before.x)/dt*.15,y:Math.min(0,(here.y-before.y)/dt)*.3,z:-(here.z-before.z)/dt*.15});
 return {
  path:[...f.path.slice(0,kept*3),...drop.path],step:f.step,duration:start+drop.duration,rest:drop.rest,lost:drop.lost,
  hit:{id:s.id,zone:s.zone,at:s.at,distance:Math.hypot(here.x-f.path[0],here.z-f.path[2])},
  knocks:[{at:s.at,x:here.x,y:here.y,z:here.z,on:'body'},...drop.knocks.map(k=>({...k,at:k.at+start}))],
 };
}

/** The stone at a time of its flight. */
export function flightAt(f:Flight,time:number):V3{
 const last=f.path.length/3-1,k=Math.max(0,Math.min(last,time/f.step)),i=Math.min(last-1,Math.floor(k)),u=k-i;
 const at=(n:number)=>f.path[i*3+n]+(f.path[i*3+3+n]-f.path[i*3+n])*u;
 return {x:at(0),y:at(1),z:at(2)};
}
