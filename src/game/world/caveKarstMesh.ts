/** Shared SILVA stone/fern/moss geometry, plus real mineral formations and basins.
 * Pure triangle output; the cave streamer batches it with existing geometry and materials. */
import {stone,mossCushion,fernFronds,type SilvaFormWriter,type RockShape} from '../silvaTerrainForms';
import {rng32} from './coords';
import type {KarstForm} from './caveKarst';
export type KarstPoint=[number,number,number];
export type KarstSurface='rock'|'calcite'|'moss'|'green'|'bark'|'leaf'|'water';
export interface KarstTriangle{a:KarstPoint;b:KarstPoint;c:KarstPoint;surface:KarstSurface;uv:number[];shade:number;tint:KarstPoint}
type V=KarstPoint;
const TAU=Math.PI*2;
const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k];
const norm=(a:V):V=>mul(a,1/(Math.hypot(...a)||1));
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const SURF:Record<string,KarstSurface>={rock:'rock',rock_strata:'rock',rock_moss:'rock',moss:'moss',green:'green',grass:'green',bark:'bark',leaf:'leaf',calcite:'calcite',water:'water'};
const tintFor=(m:string):V=>m==='rock_moss'?[.68,.92,.60]:[1,1,1];
const mapUV=(a:V,b:V,c:V)=>{
 const n=cross(sub(b,a),sub(c,a)),axis=Math.abs(n[1])>Math.max(Math.abs(n[0]),Math.abs(n[2]))*.9?1:Math.abs(n[0])>Math.abs(n[2])?0:2;
 const uv=(p:V):number[]=>axis===1?[p[0]*.20,p[2]*.20]:axis===0?[p[2]*.20,p[1]*.20]:[p[0]*.20,p[1]*.20];
 return [...uv(a),...uv(b),...uv(c)];
};
class Writer implements SilvaFormWriter{
 readonly out:KarstTriangle[]=[];ground=0;
 localGround(){return this.ground;}
 stamp(){} // the cave floor's material is shared, moss is draped geometry instead.
 tri(m:string,a:V,b:V,c:V,uv:number[],shade=1,tint:V=[1,1,1]){
  const surface=SURF[m]??'rock',ct=tintFor(m);
  if(Math.hypot(...cross(sub(b,a),sub(c,a)))<1e-8)return;
  this.out.push({a,b,c,surface,uv:surface==='rock'||surface==='calcite'?mapUV(a,b,c):uv,shade,tint:[tint[0]*ct[0],tint[1]*ct[1],tint[2]*ct[2]]});
 }
 quad(m:string,a:V,b:V,c:V,d:V,uv:number[]=[0,0,1,0,1,1,0,1],shade=1,tint:V=[1,1,1]){this.tri(m,a,b,c,uv.slice(0,6),shade,tint);this.tri(m,a,c,d,[...uv.slice(0,2),...uv.slice(4,8)],shade,tint);}
 blade(m:string,at:V,dir:V,width:number,len:number,tint:V=[1,1,1]){
  const axis=norm(dir),side=mul(norm(cross(axis,Math.abs(axis[1])>.95?[0,0,1]:[0,1,0])),width*.5),mid=add(at,mul(axis,len*.52)),tip=add(at,mul(axis,len));
  this.quad(m,at,add(mid,side),tip,sub(mid,side),[.5,0,1,.5,.5,1,0,.5],1,tint);
 }
 tube(m:string,pts:V[],rads:number[],sides=6){
  const rings=pts.map((p,j)=>{
   const dir=norm(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)])),u=norm(cross(dir,Math.abs(dir[1])>.92?[1,0,0]:[0,1,0])),v=cross(dir,u);
   return Array.from({length:sides},(_,i)=>add(p,mul(add(mul(u,Math.cos(i/sides*TAU)),mul(v,Math.sin(i/sides*TAU))),rads[j]*(1+.095*Math.sin(i*3.1+j*.7)))));
  });
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){const k=(i+1)%sides;this.quad(m,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],[i/sides,j*.8,(i+1)/sides,j*.8,(i+1)/sides,(j+1)*.8,i/sides,(j+1)*.8],.86+j*.024);}
  for(let i=0;i<sides;i++)this.tri(m,rings.at(-1)![i],rings.at(-1)![(i+1)%sides],pts.at(-1)!,[0,0,1,0,.5,.5],.85);
 }
}
const ring=(f:KarstForm,n:number,y:number,rx:number,rz:number,rough:number,phase:number):V[]=>Array.from({length:n},(_,i)=>{
 const a=i/n*TAU,k=1+rough*(.7*Math.sin(3*a+phase)+.3*Math.sin(7*a-phase)),xx=Math.cos(a)*rx*k,zz=Math.sin(a)*rz*k,c=Math.cos(f.angle),s=Math.sin(f.angle);
 return [f.x+xx*c-zz*s,y,f.z+xx*s+zz*c];
});
function join(w:Writer,m:string,a:V[],b:V[],shade=1){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;w.quad(m,a[i],a[j],b[j],b[i],undefined,shade);}}
function cap(w:Writer,m:string,a:V[],p:V,shade=1){for(let i=0;i<a.length;i++)w.tri(m,a[i],a[(i+1)%a.length],p,[0,0,1,0,.5,1],shade);}
/** Tapered mineral ribs with repeated lateral variation. Hung draperies are real
 * continuous solid strips from the roof, with irregular scalloped ends. */
function mineral(w:Writer,f:KarstForm,r:()=>number){
 const down=f.kind!=='column',n=f.kind==='curtain'?14:10,levels=f.kind==='column'?[0,.13,.32,.50,.70,.86,1]:[0,.13,.31,.52,.73,.89,1];
 const radii=f.kind==='column'?[1.06,.87,.74,.92,.65,.79,.92]:f.kind==='curtain'?[1.0,1.08,.91,.86,.61,.41,.035]:[1,.89,.7,.56,.35,.17,.025];
 const phase=r()*TAU,rings=levels.map((t,i)=>{
  const rr=radii[i],y=f.y+(down?-1:1)*f.h*t;
  const points=ring(f,n,y,f.rx*rr,f.rz*rr,.17,phase+i*.5);
  return points.map((p,j):V=>[p[0]+.10*Math.sin(t*5+phase)*t,p[1]+(f.kind==='curtain'?Math.sin(j*1.95+phase)*.22:t<.95?Math.cos(j*2.7+phase)*.09:0)*Math.sin(t*Math.PI/2),p[2]+.08*Math.sin(t*4-phase)*t]);
 });
 for(let j=0;j<rings.length-1;j++)join(w,j%3===0?'calcite':'rock',rings[j],rings[j+1],.86+j*.018);
 cap(w,'calcite',rings.at(-1)!,[f.x,f.y+(down?-1:1)*f.h+(down?-.025:.02),f.z]);
}
function roots(w:Writer,f:KarstForm,r:()=>number){
 for(let j=0;j<4;j++){
  const a=f.angle+j*1.55,spread=.14+r()*.16,length=f.h*(.70+r()*.30),pts:V[]=[];
  for(let i=0;i<8;i++){const t=i/7,bend=Math.sin(t*4.4+a)*spread*t;pts.push([f.x+Math.cos(a)*(.12+spread*t)+bend,f.y-length*t,f.z+Math.sin(a)*(.10+spread*t)+Math.cos(t*4+a)*.14*t]);}
  w.tube('bark',pts,pts.map((_,i)=>Math.max(.009,(.085-j*.011)*(1-i/8)**1.35)),7);
  // Short curling forks, visibly tapering all the way to their hanging tips.
  for(const k of [3,5]){const p=pts[k],a2=a+(k===3?-.95:1.15),len=.48+r()*.52;
   w.tube('bark',[p,[p[0]+Math.cos(a2)*len*.27,p[1]-len*.25,p[2]+Math.sin(a2)*len*.27],[p[0]+Math.cos(a2)*len*.45,p[1]-len*.67,p[2]+Math.sin(a2)*len*.45],[p[0]+Math.cos(a2)*len*.25,p[1]-len,p[2]+Math.sin(a2)*len*.25]],[.031,.021,.012,.003],5);
  }
 }
}
function garden(w:Writer,f:KarstForm,r:()=>number){
 for(let i=0;i<5;i++){
  const a=r()*TAU,rr=.13+r()*.50,x=f.x+Math.cos(a)*f.rx*rr,z=f.z+Math.sin(a)*f.rz*rr;
  mossCushion(w,r,x,z,f.rx*(.21+r()*.25),f.rz*(.26+r()*.25),.025+r()*.055);
 }
 for(let i=0;i<3;i++){const a=r()*TAU;fernFronds(w,r,f.x+Math.cos(a)*f.rx*.38,f.z+Math.sin(a)*f.rz*.38,f.h*(1.55+r()*.65),'green');}
 // Fallen, ochre, leaf-shaped polygons around the vegetation, not a flat decal.
 for(let i=0;i<18;i++){
  const a=r()*TAU,d=.25+r()*.82,x=f.x+Math.cos(a)*f.rx*d,z=f.z+Math.sin(a)*f.rz*d,dir=r()*TAU,len=.055+r()*.12;
  w.blade('leaf',[x,f.y+.012+r()*.016,z],[Math.cos(dir),.09,Math.sin(dir)],len*.46,len,[.79+r()*.18,.68+r()*.23,.57+r()*.28]);
 }
}
function rimstone(w:Writer,f:KarstForm){
 const n=20,top=f.y+f.h,outer=ring(f,n,f.y-.035,f.rx,f.rz,.085,.3),shoulder=ring(f,n,f.y+f.h*.64,f.rx*.97,f.rz*.98,.09,.7),lip=ring(f,n,top,f.rx*.88,f.rz*.87,.10,1.1).map((p,i):V=>[p[0],p[1]+.025*Math.sin(i*1.7),p[2]]),inner=ring(f,n,top-.045,f.rx*.71,f.rz*.69,.09,1.1),bed=ring(f,n,f.y+.046,f.rx*.58,f.rz*.56,.07,.8);
 join(w,'rock',outer,shoulder,.77);join(w,'calcite',shoulder,lip,.99);join(w,'calcite',lip,inner,1.09);join(w,'rock',inner,bed,.70);cap(w,'rock',bed,[f.x,f.y+.035,f.z],.62);
 const water=ring(f,n,top-.06,f.rx*.72,f.rz*.70,.08,1.1);cap(w,'water',water,[f.x,top-.06,f.z]);
}
/** Actual depression replacing a 1.5 m subquad. Its entire edge is at original
 * floor height. Water is just below the floor, never a texture over a hole. */
function basin(w:Writer,f:KarstForm){
 const n=16,outer:V[]=Array.from({length:n},(_,i)=>{const t=(i%4)/4,d=i>>2;return d===0?[f.x-f.rx+t*f.rx*2,0,f.z-f.rz]:d===1?[f.x+f.rx,0,f.z-f.rz+t*f.rz*2]:d===2?[f.x+f.rx-t*f.rx*2,0,f.z+f.rz]:[f.x-f.rx,0,f.z+f.rz-t*f.rz*2];});
 const angles=outer.map(([x,,z])=>Math.atan2(z-f.z,x-f.x)),inner=(radius:number,y:number)=>angles.map((a):V=>[f.x+Math.cos(a)*f.rx*radius*(1+.07*Math.sin(a*5)),y,f.z+Math.sin(a)*f.rz*radius*(1+.07*Math.sin(a*5))]);
 const shore=inner(.83,-.025),water=inner(.79,-.055),bed=inner(.57,-f.h);
 join(w,'rock',outer,shore,.92);join(w,'calcite',shore,water,.94);join(w,'rock',water,bed,.74);cap(w,'rock',bed,[f.x,-f.h-.045,f.z],.65);cap(w,'water',water,[f.x,-.055,f.z]);
}
export function karstTriangles(f:KarstForm):KarstTriangle[]{
 const w=new Writer(),r=rng32(f.seed);w.ground=f.y;
 if(f.h<=0)return [];
 if(f.kind==='garden')garden(w,f,r);
 else if(f.kind==='root')roots(w,f,r);
 else if(f.kind==='curtain'||f.kind==='stalactite'||f.kind==='column')mineral(w,f,r);
 else if(f.kind==='rimstone')rimstone(w,f);
 else if(f.kind==='basin')basin(w,f);
 else{
  const shape:RockShape=f.kind==='slab'?'ledge':f.kind==='talus'?'angular':'round';
  stone(w,r,[f.x,f.y,f.z],f.rx,f.h,f.rz,{shape,moss:f.wet&&f.fixed&&f.y>=0&&f.z>48,angle:f.angle,grounded:true,strata:f.kind==='slab'});
  if(f.kind==='talus')for(let i=0;i<4;i++){const a=r()*TAU,k=.12+r()*.16,x=f.x+Math.cos(a)*f.rx*.87,z=f.z+Math.sin(a)*f.rz*.87;stone(w,r,[x,f.y,z],k,k*(.61+r()*.45),k*.8,{shape:i===2?'slab':'angular',grounded:true});}
 }
 return w.out;
}

/** Replacements for the legacy crossed-plane rock props, with geometry centered
 * on a unit height from -0.5 to +0.5. Existing instance matrices remain valid.
 * These are drawn by the hundred, so they get a far plainer solid than the named
 * formations: a few irregular rings, about fifty triangles. */
export function karstPropTriangles(kind:'dripstone'|'rubble'):KarstTriangle[]{
 const w=new Writer(),rubble=kind==='rubble';
 const f:KarstForm={kind:rubble?'boulder':'stalactite',x:0,y:0,z:0,rx:rubble?.47:.38,rz:rubble?.44:.32,h:1,angle:0,seed:412671,tx:0,ty:0,wet:false,fixed:false};
 // [height, width] of each ring from the foot up
 const levels=rubble?[[-.43,.84],[-.08,1],[.26,.68]]:[[-.5,1],[-.22,.66],[.10,.42],[.34,.20]];
 const sides=rubble?8:7;
 const rings=levels.map(([y,k],i)=>ring(f,sides,y,f.rx*k,f.rz*k,.17,.9+i*1.3));
 for(let j=0;j<rings.length-1;j++)join(w,j===1?'calcite':'rock',rings[j],rings[j+1],.84+j*.07);
 cap(w,rubble?'rock':'calcite',rings.at(-1)!,[0,rubble?.43:.5,0],rubble?1:.96);
 if(rubble)cap(w,'rock',rings[0],[0,-.43,0],.7);
 return w.out;
}
