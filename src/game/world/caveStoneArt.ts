/** Original repeating pixel artwork. Large, oblique fractured mineral surfaces,
 * finer dirt/talus underfoot and subdued ceiling stone. Neither diffuse colour
 * nor height is a sinusoidal layer. 256px/6m = the same pixel density as
 * 128px/3m in the Gothic cellar. All four quadrants vary, and wrap continuously.
 */
import * as THREE from 'three';
import {hash32} from './coords';

export type CaveStone='floor'|'wall'|'roof';
const N=256;
const wrap=(v:number,n:number)=>((v%n)+n)%n;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const pr=(x:number,y:number,s:number)=>hash32(s,x,y,0x617274)/4294967296;
const smooth=(t:number)=>t*t*(3-2*t);
function noise(x:number,y:number,step:number,seed:number){
 const n=N/step,i=Math.floor(x/step),j=Math.floor(y/step),u=smooth(x/step-i),v=smooth(y/step-j);
 const h=(a:number,b:number)=>pr(wrap(a,n),wrap(b,n),seed);
 const a=h(i,j)*(1-u)+h(i+1,j)*u,b=h(i,j+1)*(1-u)+h(i+1,j+1)*u;
 return a*(1-v)+b*v;
}
type Site={x:number;y:number;tone:number;idx:number};
const settings={
 floor:{cols:18,rows:18,base:210,contrast:42,edge:85,scale:.64,seed:0x101},
 wall:{cols:11,rows:15,base:216,contrast:60,edge:115,scale:.88,seed:0x303},
 roof:{cols:8,rows:8,base:198,contrast:42,edge:80,scale:.56,seed:0x505},
} as const;
export function caveStonePixels(kind:CaveStone){
 const cfg=settings[kind],{cols,rows,seed}=cfg,sx=N/cols,sy=N/rows;
 const points:Site[]=Array.from({length:cols*rows},(_,i)=>{
  const x=i%cols,y=Math.floor(i/cols);
  return {x:(x+.18+.64*pr(x,y,seed+7))*sx,y:(y+.18+.64*pr(x,y,seed+17))*sy,tone:pr(x,y,seed+27),idx:i};
 });
 const color=new Uint8Array(N*N*4),height=new Float32Array(N*N),normal=new Uint8Array(color.length);
 // Jittered polygon faces and independent bevel height. No regularly spaced stripes.
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const broad=noise(x,y,16,seed+41),medium=noise(x,y,8,seed+49),fine=noise(Math.floor(x/2)*2,Math.floor(y/2)*2,4,seed+51);
  const px=x+(broad-.5)*8,py=y+(medium-.5)*5+(kind==='wall'?(broad-.5)*5:0);
  const gx=Math.floor(px/sx),gy=Math.floor(py/sy);
  let d1=Infinity,d2=Infinity,best=points[0],rx=0,ry=0;
  for(let j=gy-1;j<=gy+1;j++)for(let i=gx-1;i<=gx+1;i++){
   const ix=wrap(i,cols),iy=wrap(j,rows),p=points[iy*cols+ix],dx=px-p.x-(i-ix)*sx,dy=py-p.y-(j-iy)*sy;
   // Angular mineral planes, with oblique bias varying from block to block.
   const tilt=(p.tone-.5)*.8,ux=dx+dy*tilt;
   const d=ux*ux+dy*dy*(kind==='wall'?1.1:1);
   if(d<d1){d2=d1;d1=d;best=p;rx=dx;ry=dy;}else if(d<d2)d2=d;
  }
  const boundary=(Math.sqrt(d2)-Math.sqrt(d1));
  const fracture=boundary<(kind==='floor'?1.2:1.65)&&best.tone>.16;
  const bevel=clamp(boundary/4.2,0,1);
  // Quantized surface clusters keep faces crisp pixel-art instead of smooth gradients.
  const face=Math.round(((broad-.5)*48+(medium-.5)*38+(fine-.5)*26)/12)*12;
  const pebbleLight=kind==='floor'&&fine>.82&&medium<.52?28:0;
  const pebbleDark=kind==='floor'&&fine<.16&&medium>.48?-36:0;
  const internalCrack=kind!=='floor'&&medium<.36&&Math.abs(fine-.49)<.075&&boundary>3.5&&best.tone>.60;
  // One painted upper edge, one softer lower plane. Independent of torch view.
  const ledge=bevel<.65&&!fracture?(ry>0?-26:24):0;
  let lum=fracture
   ?(kind==='floor'?68:48)+Math.round(broad*26)
   :cfg.base+(best.tone-.5)*cfg.contrast+face+ledge+pebbleLight+pebbleDark-Math.round((1-bevel)*28)-(internalCrack?72:0);
  if(kind==='floor'&&broad<.24)lum-=22;
  lum=clamp(lum,42,252);
  const i=y*N+x,o=i*4;
  color[o]=clamp(lum+2,0,255);color[o+1]=lum;color[o+2]=clamp(lum-3,0,255);color[o+3]=255;
  height[i]=fracture?.02:.34+bevel*.46+(medium-.5)*.20+(fine-.5)*.09-(internalCrack?.16:0);
 }
 const at=(x:number,y:number)=>height[wrap(y,N)*N+wrap(x,N)];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const dx=(at(x-1,y)-at(x+1,y))*cfg.scale,dy=(at(x,y+1)-at(x,y-1))*cfg.scale,l=Math.hypot(dx,dy,1),i=(y*N+x)*4;
  normal[i]=128+127*dx/l;normal[i+1]=128+127*dy/l;normal[i+2]=128+127/l;normal[i+3]=255;
 }
 return {size:N,color,normal};
}
function texture(bytes:Uint8Array,size:number,srgb=false){
 const tex=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.NearestFilter;
 tex.minFilter=THREE.NearestMipmapLinearFilter;tex.generateMipmaps=true;
 tex.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;tex.needsUpdate=true;return tex;
}
const cached=new Map<CaveStone,ReturnType<typeof caveStonePixels>>();
export function createCaveSurface(kind:CaveStone){
 let p=cached.get(kind);if(!p){p=caveStonePixels(kind);cached.set(kind,p);}
 // Vertex colour is the geology tint in linear space; diffuse multiplier is linear.
 return {map:texture(p.color,p.size),normalMap:texture(p.normal,p.size)};
}
/** Weathered timber with longitudinal grain, checks, plank seams, edge AO and normal map. */
export function createCaveWoodSurface(){
 const S=128;
 const bytes=new Uint8Array(S*S*4),rel=new Float32Array(S*S),normal=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const u=x*2,v=y*2,broad=noise(u,v,32,822),fine=noise(u,v,8,823);
  // Axis-aligned grain is intentional for split wood, not the cave rock.
  const vein=pr(Math.floor(u/4+(broad-.5)*3.5),0,927),check=vein<.12&&fine>.30;
  const plankSeam=(x%32===0||x%32===31)&&pr(x>>5,y>>2,941)>.2;
  const knot=noise(u,v,16,830)>.83;
  const edge=Math.min(x,y,S-1-x,S-1-y);
  const borderAO=edge<=1?.48:edge<=3?.76:1.0;
  const grain=Math.round(((vein-.5)*58+(broad-.5)*42)/10)*10;
  const raw=204+grain-(check?88:0)-(plankSeam?76:0)-(knot?52:0);
  const l=clamp(Math.round(raw*borderAO),46,244),i=y*S+x,o=i*4;
  bytes[o]=l;bytes[o+1]=clamp(l-2,0,255);bytes[o+2]=clamp(l-10,0,255);bytes[o+3]=255;
  rel[i]=clamp((.55+(vein-.5)*.22-(check?.38:0)-(plankSeam?.34:0))*Math.min(1,edge/3.5),0,1);
 }
 const at=(x:number,y:number)=>rel[wrap(y,S)*S+wrap(x,S)];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const dx=(at(x-1,y)-at(x+1,y))*1.15,dy=(at(x,y+1)-at(x,y-1))*1.15,len=Math.hypot(dx,dy,1),o=(y*S+x)*4;
  normal[o]=128+127*dx/len;normal[o+1]=128+127*dy/len;normal[o+2]=128+127/len;normal[o+3]=255;
 }
 return {map:texture(bytes,S),normalMap:texture(normal,S)};
}
export function createCaveWood(){
 return createCaveWoodSurface().map;
}
