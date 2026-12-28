/** World-space planted limbs for realtime snapshots. Distances, not ticks,
 * drive swing phase. A stationary turn also moves the support points. */
export type ContinuousFoot={x:number;z:number;yaw:number;lift:number;pitch:number};
export type ContinuousSample={x:number;z:number;yaw:number;feet:ContinuousFoot[];phase:number;pace:number;pair:number;motion:'idle'|'walk'|'turn'};
const clamp=(x:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const delta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class ContinuousGait{
 private s?:ContinuousSample;private at=0;private pair=0;private phase=0;private from:ContinuousFoot[]=[];private speed=0;
 /** `stretch` lengthens the step of a fast runner (metres per step at most); without it the step stays fixed. */
 constructor(private rest:readonly (readonly [number,number])[],private pairs:readonly (readonly number[])[],private step:number,private height:number,private stretch?:{max:number;at:number}){}
 reset(){this.s=undefined;this.speed=0;}
 private foot(x:number,z:number,yaw:number,i:number):ContinuousFoot{const [u,v]=this.rest[i],c=Math.cos(yaw),s=Math.sin(yaw);return {x:x+u*c+v*s,z:z-u*s+v*c,yaw,lift:0,pitch:0};}
 update(t:number,x:number,z:number,wantedYaw:number,onLand:(foot:ContinuousFoot,index:number,motion:'walk'|'turn')=>void):ContinuousSample{
  const prev=this.s;
  if(!prev||t<this.at||Math.hypot(x-prev.x,z-prev.z)>1.5){
   this.at=t;this.phase=0;this.pair=0;this.speed=0;return this.s={x,z,yaw:wantedYaw,feet:this.rest.map((_,i)=>this.foot(x,z,wantedYaw,i)),phase:0,pace:0,pair:0,motion:'idle'};
  }
  const dt=clamp(t-this.at,0,.1);this.at=t;
  const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz),turn=clamp(delta(prev.yaw,wantedYaw),-dt*7,dt*7),yaw=prev.yaw+turn,metric=d+Math.abs(turn)*.23;
  if(dt>0)this.speed+=(d/dt-this.speed)*Math.min(1,dt*9);
  const step=this.stretch?clamp(this.step*this.speed/this.stretch.at,this.step,this.stretch.max):this.step;
  const ideal=this.rest.map((_,i)=>this.foot(x,z,yaw,i));
  const needs=(p:number)=>this.pairs[p].some(i=>Math.hypot(ideal[i].x-prev.feet[i].x,ideal[i].z-prev.feet[i].z)>.025);
  if(metric<.0004&&this.phase===0){
   if(!needs(this.pair)&&needs((this.pair+1)%this.pairs.length))this.pair=(this.pair+1)%this.pairs.length;
   if(!needs(this.pair))return this.s={x,z,yaw,feet:ideal,phase:0,pace:0,pair:this.pair,motion:'idle'};
  }
  if(this.phase===0)this.from=prev.feet.map(f=>({...f}));
  const kind=d>.0004?'walk':'turn';
  this.phase=clamp(this.phase+(metric>.0004?metric/step:dt*5.5));
  const p=this.phase,k=p*p*(3-2*p),air=Math.sin(p*Math.PI),feet=prev.feet.map(f=>({...f})),pair=this.pair;
  const lead=d>.0004?Math.min(step*.48,d/Math.max(dt,.001)*.085):0;
  for(const i of this.pairs[pair]){
   const a=this.from[i],b=this.foot(x+(d?dx/d*lead:0),z+(d?dz/d*lead:0),yaw,i);
   feet[i]={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,yaw:a.yaw+delta(a.yaw,b.yaw)*k,lift:this.height*air*(kind==='turn'?.65:1),pitch:.16*Math.sin(p*Math.PI*2)*air};
   if(p>=1)onLand(feet[i],i,kind);
  }
  if(p>=1){this.pair=(pair+1)%this.pairs.length;this.phase=0;}
  return this.s={x,z,yaw,feet,phase:p,pace:clamp(metric/Math.max(dt,.001)*.65,.24,1),pair,motion:kind};
 }
}
