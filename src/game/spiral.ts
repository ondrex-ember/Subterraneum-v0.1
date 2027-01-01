/** A spiral stair one is led along: one path from the floor below its foot, round the newel, to the floor past its
 * head, walked by the metres of it. The angle round the newel cannot say how high one is (two turns lie over one
 * another), the metres along the path can. Plain arithmetic: no drawing, no state, no place of its own. */

export type Point=readonly [number,number];
export interface SpiralSpec{
 newel:Point;
 /** Radius the eye keeps, between the newel and the wall. */
 radius:number;
 /** Height of the treads by the angle round the newel, degrees from east towards south; both rising. */
 treads:ReadonlyArray<readonly [number,number]>;
 /** The arc of it the eye walks, in the same degrees. */
 from:number;to:number;
 /** The level ways: from the floor below to the foot of the arc, and from its head to the floor above. */
 head:readonly Point[];tail:readonly Point[];
 /** Height of the floor below, where the stair does not start on the ground. */
 base?:number;
}
/** A place on the path. `yaw` is the way up from it, as the free view counts it: east 0, south a quarter turn. */
export interface SpiralPoint{x:number;z:number;y:number;yaw:number}
export interface Spiral{
 length:number;
 at:(s:number)=>SpiralPoint;
 /** Metres of the path at an angle of the arc. */
 metres:(deg:number)=>number;
 /** Metres of the path nearest to x,z, looking only from `a` to `b`. */
 near:(x:number,z:number,a:number,b:number)=>number;
}

const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const turnBetween=(from:number,to:number):number=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function buildSpiral(spec:SpiralSpec):Spiral{
 const [cx,cz]=spec.newel;
 const height=(deg:number):number=>{
  const t=spec.treads;
  if(deg<=t[0][0])return t[0][1];
  for(let i=1;i<t.length;i++)if(deg<=t[i][0])return lerp(t[i-1][1],t[i][1],(deg-t[i-1][0])/(t[i][0]-t[i-1][0]));
  return t[t.length-1][1];
 };
 const top=spec.treads[spec.treads.length-1][1],raw:Array<{x:number;z:number;deg?:number;part:0|1|2}>=[];
 const straight=(points:readonly Point[],part:0|2)=>{
  for(let i=0;i<points.length;i++){
   if(!i){raw.push({x:points[0][0],z:points[0][1],part});continue;}
   const [ax,az]=points[i-1],[bx,bz]=points[i],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.08));
   for(let k=1;k<=n;k++)raw.push({x:lerp(ax,bx,k/n),z:lerp(az,bz,k/n),part});
  }
 };
 straight(spec.head,0);
 for(let deg=spec.from,n=Math.ceil((spec.to-spec.from)/3),i=0;i<=n;i++,deg=spec.from+(spec.to-spec.from)*i/n)
  raw.push({x:cx+spec.radius*Math.cos(deg*Math.PI/180),z:cz+spec.radius*Math.sin(deg*Math.PI/180),deg,part:1});
 straight(spec.tail,2);
 // the corners where the level ways meet the arc are rounded; the two ends stay where they are
 const pts=raw.map((p,i)=>{
  const k=Math.min(3,i,raw.length-1-i);
  let x=0,z=0;for(let j=i-k;j<=i+k;j++){x+=raw[j].x;z+=raw[j].z;}
  return {...p,x:x/(2*k+1),z:z/(2*k+1)};
 });
 const s:number[]=[0];
 for(let i=1;i<pts.length;i++)s.push(s[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
 const length=s[s.length-1];
 const headEnd=s[pts.reduce((last,p,i)=>p.part===0?i:last,0)],tailStart=s[pts.findIndex(p=>p.part===2)];
 const ys=pts.map((p,i)=>p.part===1?height(p.deg!)
  :p.part===0?lerp(spec.base??0,height(spec.from),headEnd?s[i]/headEnd:1)
  :lerp(height(spec.to),top,(s[i]-tailStart)/Math.max(1e-6,length-tailStart)));
 const yaws=pts.map((_,i)=>{
  const a=pts[Math.max(0,i-2)],b=pts[Math.min(pts.length-1,i+2)];
  return Math.atan2(b.z-a.z,b.x-a.x);
 });
 const span=(at:number):{i:number;t:number}=>{
  const d=Math.max(0,Math.min(length,at));
  let lo=0,hi=s.length-1;
  while(hi-lo>1){const mid=lo+hi>>1;if(s[mid]<=d)lo=mid;else hi=mid;}
  return {i:lo,t:(d-s[lo])/Math.max(1e-9,s[hi]-s[lo])};
 };
 return {
  length,
  at(d){
   const {i,t}=span(d),j=i+1;
   return {x:lerp(pts[i].x,pts[j].x,t),z:lerp(pts[i].z,pts[j].z,t),y:lerp(ys[i],ys[j],t),yaw:yaws[i]+turnBetween(yaws[i],yaws[j])*t};
  },
  metres(deg){
   const i=pts.findIndex(p=>p.part===1&&p.deg!>=deg-1e-9);
   if(i<0)return length;
   const prev=pts[i-1];
   return prev?.part===1?lerp(s[i-1],s[i],(deg-prev.deg!)/(pts[i].deg!-prev.deg!)):s[i];
  },
  near(x,z,a,b){
   let best=a,far=Infinity;
   for(let d=a;d<=b+1e-9;d+=.05){
    const p=this.at(d),m=Math.hypot(p.x-x,p.z-z);
    if(m<far){far=m;best=d;}
   }
   return Math.min(b,best);
  },
 };
}
