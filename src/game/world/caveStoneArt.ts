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
 floor:{cols:16,rows:16,base:211,contrast:24,edge:16,scale:.47,seed:0x101},
 wall:{cols:10,rows:14,base:217,contrast:43,edge:40,scale:.69,seed:0x303},
 roof:{cols:8,rows:8,base:203,contrast:28,edge:20,scale:.43,seed:0x505},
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
  const fracture=boundary<(kind==='floor'?1.1:1.55)&&best.tone>.20;
  const bevel=clamp(boundary/4.5,0,1);
  const face=Math.round(((broad-.5)*44+(medium-.5)*34+(fine-.5)*23)/5)*5;
  const fleck=kind==='floor'&&fine>.77&&medium<.55?15:0;
  const internalCrack=kind!=='floor'&&medium<.35&&Math.abs(fine-.49)<.07&&boundary>4&&best.tone>.68;
  const edgeDark=fracture?cfg.edge:Math.round((1-bevel)*13);
  // One painted upper edge, one softer lower plane. Independent of torch view.
  const ledge=bevel<.65&&!fracture?(ry>0?-7:8):0;
  let lum=cfg.base+(best.tone-.5)*cfg.contrast+face+ledge+fleck-edgeDark-(internalCrack?18:0);
  if(kind==='floor'&&broad<.22)lum-=10;
  lum=clamp(lum,115,250);
  const i=y*N+x,o=i*4;
  color[o]=clamp(lum+1,0,255);color[o+1]=lum;color[o+2]=clamp(lum-2,0,255);color[o+3]=255;
  height[i]=fracture?.08:.35+bevel*.44+(medium-.5)*.18+(fine-.5)*.08-(internalCrack?.08:0);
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
/** Weathered timber: actual longitudinal grain, dark checks and knot patches,
 * rather than reusing the rock texture on every wooden prop. */
export function createCaveWood(){
 const bytes=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const u=x*2,v=y*2,broad=noise(u,v,32,822),fine=noise(u,v,8,823);
  // Axis-aligned grain is intentional for split wood, not the cave rock.
  const vein=pr(Math.floor(u/5+(broad-.5)*3),0,927),check=vein<.11&&fine>.34;
  const knot=noise(u,v,16,830)>.82;
  const l=clamp(192+(vein-.5)*36+(broad-.5)*35-(check?32:0)-(knot?23:0),110,239),i=(y*128+x)*4;
  bytes[i]=l;bytes[i+1]=l;bytes[i+2]=l-5;bytes[i+3]=255;
 }
 return texture(bytes,128);
}
