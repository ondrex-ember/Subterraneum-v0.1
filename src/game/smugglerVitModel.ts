/**
 * AP 07 — Vít. A sculpted, articulated low-poly actor using the original authored
 * smuggler painting as its FRONT projection. Every garment/limb is a deep 3D hull;
 * the side/back material atlas is made from the painting's own cloth/leather colours.
 * +Z = facing direction. Reference coordinates are in the 336 × 390 idle painting.
 * No game state, animations of other enemies, or original sprite files are changed.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeMatte} from './matteMaterial';
import {VitLocomotion,vitStanding,VIT_ANKLE_HEIGHT,VIT_FEET,type VitGroundPose} from './vitLocomotion';
import type {EnemyIntentKind} from './types';
import {DEATH_TIMING} from './deathTiming';
import {layDown,fromFigure,type Held} from './deathProps';

const REF_W=336,REF_H=390,GROUND=384,CENTER=192,HEIGHT=1.82;
const SCALE=HEIGHT/(GROUND-23);
const ATLAS_W=1024,ATLAS_H=512,TILE_W=112,TILE_H=124,PAD=2;
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const p=(x:number,y:number,z=0)=>V((x-CENTER)*SCALE,(GROUND-y)*SCALE,z*SCALE);
type PixelSource={width:number;height:number;data:Uint8Array|Uint8ClampedArray};
type Cloth='hood'|'mantle'|'tunic'|'sleeve'|'bracer'|'skin'|'pants'|'boot'|'belt'|'pouch'|'iron'|'wood'|'cloak'|'hair';
type Swatch={key:Cloth;rect:[number,number,number,number];base:number;kind:'cloth'|'leather'|'skin'|'metal'|'wood'};
const SWATCHES:Swatch[]=[
 {key:'hood',rect:[169,29,183,42],base:0x9c6c2b,kind:'cloth'},
 {key:'mantle',rect:[233,108,246,120],base:0x6c4830,kind:'cloth'},
 {key:'tunic',rect:[179,232,195,255],base:0x75452f,kind:'cloth'},
 {key:'sleeve',rect:[123,146,136,167],base:0x988576,kind:'cloth'},
 {key:'bracer',rect:[111,191,126,207],base:0x66442b,kind:'leather'},
 {key:'skin',rect:[106,222,116,231],base:0xb88b63,kind:'skin'},
 {key:'pants',rect:[133,294,154,313],base:0x60564a,kind:'cloth'},
 {key:'boot',rect:[128,332,147,353],base:0x533d2c,kind:'leather'},
 {key:'belt',rect:[170,177,185,188],base:0x3f3028,kind:'leather'},
 {key:'pouch',rect:[147,213,160,230],base:0x806035,kind:'leather'},
 {key:'iron',rect:[70,329,88,344],base:0x615d58,kind:'metal'},
 {key:'wood',rect:[85,250,93,260],base:0x5d4530,kind:'wood'},
 {key:'cloak',rect:[227,230,242,257],base:0x5b392c,kind:'cloth'},
 {key:'hair',rect:[181,77,191,88],base:0x47372e,kind:'cloth'},
];
const swatchIndex=new Map(SWATCHES.map((s,i)=>[s.key,i]));
const clip=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const hash=(x:number,y:number,k:number)=>{let n=Math.imul(x+12345,1597334677)^Math.imul(y+53231,3812015801)^Math.imul(k+43,95868991);n^=n>>>16;return (n>>>0)/4294967296;};
function tileRect(key:Cloth){const i=swatchIndex.get(key)!;return {x:384+(i%5)*TILE_W,y:Math.floor(i/5)*TILE_H,w:TILE_W,h:TILE_H};}
const uvAtlas=(x:number,y:number)=>[(x+.5)/ATLAS_W,1-(y+.5)/ATLAS_H] as const;
const uvFront=(x:number,y:number)=>uvAtlas(clip(x,0,REF_W-1),clip(y,0,REF_H-1));
const uvSwatch=(key:Cloth,u:number,v:number)=>{const a=tileRect(key);return uvAtlas(a.x+PAD+clip(u,0,1)*(a.w-2*PAD-1),a.y+PAD+clip(v,0,1)*(a.h-2*PAD-1));};
function sourcePixels(texture:THREE.Texture):PixelSource{
 const image=texture.image as {width:number;height:number;data?:Uint8Array};
 if(!image||image.width!==REF_W||image.height!==REF_H)throw new Error('Vít: original authored idle art required');
 if(image.data&&image.data.length===REF_W*REF_H*4)return {width:REF_W,height:REF_H,data:image.data};
 const canvas=document.createElement('canvas');canvas.width=REF_W;canvas.height=REF_H;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Vít: pixel atlas unavailable');
 ctx.drawImage(image as unknown as CanvasImageSource,0,0);
 return {width:REF_W,height:REF_H,data:ctx.getImageData(0,0,REF_W,REF_H).data};
}
type RGB=readonly [number,number,number];
const rgb=(hex:number):RGB=>[(hex>>16)&255,(hex>>8)&255,hex&255];
function pixelAt(source:PixelSource,x:number,y:number):RGB|undefined{
 x=clip(Math.round(x),0,source.width-1);y=clip(Math.round(y),0,source.height-1);
 const k=(y*source.width+x)*4;
 return source.data[k+3]>100?[source.data[k],source.data[k+1],source.data[k+2]]:undefined;
}
/** Fully opaque UV atlas: the visible source pixels are preserved exactly. Transparent
 * reference pixels are only extended to the nearest opaque pixel so closed 3D faces
 * cannot acquire holes. Side/back swatches repeat small actual-material pixel patches
 * and receive deterministic stitched seams and broad folds; no duplicated face. */
export function buildVitAtlas(source:PixelSource):THREE.DataTexture {
 const pixels=new Uint8Array(ATLAS_W*ATLAS_H*4);
 // DataTexture has flipY=false; store rows bottom-to-top for conventional UVs.
 const put=(x:number,y:number,c:RGB)=>{const k=((ATLAS_H-1-y)*ATLAS_W+x)*4;pixels[k]=c[0];pixels[k+1]=c[1];pixels[k+2]=c[2];pixels[k+3]=255;};
 const total=REF_W*REF_H;
 const owner=new Int32Array(total);owner.fill(-1);const queue=new Int32Array(total);let front=0,tail=0;
 for(let i=0;i<total;i++)if(source.data[i*4+3]>100){owner[i]=i;queue[tail++]=i;}
 if(!tail)throw new Error('Vít: empty source art');
 // O(N) nearest-opaque flood. No image download and no transparent parts of model.
 while(front<tail){const i=queue[front++],x=i%REF_W,y=Math.floor(i/REF_W),o=owner[i];
  for(const n of [x>0?i-1:-1,x<REF_W-1?i+1:-1,y>0?i-REF_W:-1,y<REF_H-1?i+REF_W:-1])if(n>=0&&owner[n]===-1){owner[n]=o;queue[tail++]=n;}
 }
 for(let y=0;y<REF_H;y++)for(let x=0;x<REF_W;x++){const k=owner[y*REF_W+x]*4;put(x,y,[source.data[k],source.data[k+1],source.data[k+2]]);}
 SWATCHES.forEach((s,i)=>{
  const t=tileRect(s.key),[x0,y0,x1,y1]=s.rect,w=x1-x0+1,h=y1-y0+1,base=rgb(s.base);
  const samples:RGB[]=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const c=pixelAt(source,x,y);if(c&&c[0]+c[1]+c[2]>57)samples.push(c);}
  const mean:RGB=samples.length?[0,1,2].map(j=>samples.reduce((a,c)=>a+c[j],0)/samples.length) as unknown as RGB:base;
  for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){
   const u=clip(x-PAD,0,t.w-2*PAD-1)/(t.w-2*PAD-1),v=clip(y-PAD,0,t.h-2*PAD-1)/(t.h-2*PAD-1);
   // Coarse pixel clusters aligned to the original 336px art, not smooth noise.
   const qx=Math.floor(x/2),qy=Math.floor(y/2),grain=hash(qx,qy,i);
   const patch=pixelAt(source,x0+((qx+Math.floor(qy/8)*3)%w),y0+((qy+Math.floor(qx/8)*2)%h))??base;
   const folded=Math.sin((u*4+Math.sin(v*5.2)*.24+i)*Math.PI*2);
   const valley=Math.max(0,Math.sin((u*4+Math.sin(v*4.2)*.20+i+.23)*Math.PI*2)-.76);
   let bright=s.kind==='cloth'?.94+folded*.13-valley*.39:s.kind==='leather'?.94+folded*.064:s.kind==='metal'?.89+folded*.10:s.kind==='wood'?.92+folded*.14:.98;
   bright+=.04*(grain-.5);
   // Back seam, edge stitching and a worn lower hem on real garment material.
   if(s.kind==='cloth'&&Math.abs(u-.5)<.013)bright*=.72;
   if(s.kind==='cloth'&&Math.abs(u-.5)>.015&&Math.abs(u-.5)<.027&&Math.floor(y/4)%2===0)bright*=1.17;
   if(s.kind==='leather'&&v>.86&&v<.90&&Math.floor(x/5)%2===0)bright*=1.19;
   if((s.key==='tunic'||s.key==='cloak')&&v>.84)bright*=.92-.12*(v-.84)/.16;
   if(s.key==='hood'&&v<.17)bright*=1.08;
   const col=[0,1,2].map(j=>Math.round(clip((base[j]*.55+mean[j]*.27+patch[j]*.18)*bright,8,238))) as unknown as RGB;
   put(t.x+x,t.y+y,col);
  }
 });
 const tex=new THREE.DataTexture(pixels,ATLAS_W,ATLAS_H,THREE.RGBAFormat);
 tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 tex.name='Vít · original front / painted material wrap';
 return tex;
}
// y, left, right, forward depth, rear depth in reference pixels.
type Ring=readonly [number,number,number,number,number];
type LoftOptions={hem?:boolean;openBottom?:boolean;front?:boolean;facets?:number;roundness?:number;};
type Vertex={vec:THREE.Vector3;x:number;y:number;k:number};
function ringVertices(r:Ring,n:number,opt:LoftOptions,lower=false):Vertex[]{
 const [y,left,right,front,back]=r,cx=(left+right)*.5,rx=(right-left)*.5,cz=(front+back)*.5,rz=(front-back)*.5,ex=opt.roundness??.76;
 const signed=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),ex);
 return Array.from({length:n},(_,k)=>{
  const angle=k/n*Math.PI*2,s=Math.sin(angle),c=Math.cos(angle);
  const py=y+(lower&&opt.hem?[3,-3,6,-5,2,-6,5,-2,4,-7,2,-4,5,-5,4,-3][k%16]:0);
  const x=cx+rx*signed(s),z=cz+rz*signed(c);
  return {vec:p(x,py,z),x,y:py,k};
 });
}
/** A closed, beveled, sculpted shell; not an extruded sprite silhouette or crossed planes.
 * Front semi-cylinder is projected from the painting, sides/back use material atlas. */
function hull(rings:readonly Ring[],cloth:Cloth,opt:LoftOptions={}):THREE.BufferGeometry{
 const n=opt.facets??16,rows=rings.map((r,i)=>ringVertices(r,n,opt,i===rings.length-1)),pos:number[]=[],uv:number[]=[];
 const y0=rings[0][0],y1=rings[rings.length-1][0],dy=Math.max(1,y1-y0+8);
 const tri=(a:Vertex,b:Vertex,c:Vertex,face:number,cap=false)=>{
  // Face winding is corrected against the radial outward direction below.
  const insideFront=!cap&&opt.front!==false&&Math.cos((face+.5)*Math.PI*2/n)>.38;
  const ab=b.vec.clone().sub(a.vec),ac=c.vec.clone().sub(a.vec),normal=ab.cross(ac);
  const swap=!cap&&normal.z*Math.cos((face+.5)*Math.PI*2/n)+normal.x*Math.sin((face+.5)*Math.PI*2/n)<0;
  if(swap)[b,c]=[c,b];
  for(const q of [a,b,c]){
   pos.push(q.vec.x,q.vec.y,q.vec.z);
   if(insideFront)uv.push(...uvFront(q.x,q.y));
   else if(cap)uv.push(...uvSwatch(cloth,.35+.3*(q.k/n),.10+.8*(q.y-y0)/dy));
   else{
    // One uninterrupted panel around the back; no repeated eyes/facial art.
    let k=q.k;if(face===n-1&&k===0)k=n;
    uv.push(...uvSwatch(cloth,k/n,(q.y-y0)/dy));
   }
  }
 };
 for(let i=0;i<rows.length-1;i++)for(let k=0;k<n;k++){
  const j=(k+1)%n,A=rows[i],B=rows[i+1];
  tri(A[k],A[j],B[j],k);tri(A[k],B[j],B[k],k);
 }
 const cap=(row:Vertex[],top:boolean)=>{
  const vec=row.reduce((c,q)=>c.add(q.vec),V(0,0,0)).multiplyScalar(1/n);
  const center:Vertex={vec,x:row.reduce((a,q)=>a+q.x,0)/n,y:row.reduce((a,q)=>a+q.y,0)/n,k:n/2};
  for(let k=0;k<n;k++){
   const a=row[k],b=row[(k+1)%n];
   // +Y winding on top, -Y on bottom.
   const ny=a.vec.clone().sub(vec).cross(b.vec.clone().sub(vec)).y;
   if((ny>=0)===top)tri(center,a,b,k,true);else tri(center,b,a,k,true);
  }
 };
 cap(rows[0],true);if(!opt.openBottom)cap(rows[rows.length-1],false);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 return geo;
}
function mapped(g:THREE.BufferGeometry,cloth:Cloth):THREE.BufferGeometry{
 const a=g.getAttribute('uv');for(let i=0;i<a.count;i++){const [u,v]=uvSwatch(cloth,a.getX(i),1-a.getY(i));a.setXY(i,u,v);}
 return g;
}
function tube(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,cloth:Cloth,sides=8){
 const g=mapped(new THREE.CylinderGeometry(r2,r1,a.distanceTo(b),sides,1),cloth);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g;
}
function faceted(g:THREE.BufferGeometry){
 if(g.index){const f=g.toNonIndexed();g.dispose();g=f;}
 g.computeVertexNormals();return g;
}
function groupGeometry(list:THREE.BufferGeometry[],name:string,mat:THREE.Material,origin:THREE.Vector3){
 const gs=list.map(raw=>{const g=faceted(raw);g.translate(-origin.x,-origin.y,-origin.z);return g;});
 const result=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());
 if(!result)throw new Error('Vít: incompatible mesh '+name);
 result.computeBoundingSphere();const m=new THREE.Mesh(result,mat);m.name=name;m.castShadow=true;return m;
}
function joint(parent:THREE.Group,pivot:THREE.Vector3,parentPivot:THREE.Vector3,name:string){
 const j=new THREE.Group();j.name=name;j.position.copy(pivot).sub(parentPivot);parent.add(j);return j;
}
export interface VitPose {time:number;ground?:VitGroundPose;attackElapsed:number;attackKind?:EnemyIntentKind;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number;}
const zeroPose:VitPose={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
const ease=(t:number)=>{t=clip(t,0,1);return t*t*(3-2*t);};
const ramp=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
const UP=V(0,1,0),DOWN=V(0,-1,0);
/** How far Vít turns while falling, and when his hand opens (seconds). */
const VIT_FALL_TURN=.85,VIT_FALL_SLIDE=.62,VIT_LETS_GO=.32;
type Limb={upper:THREE.Group;lower:THREE.Group;upperRest:THREE.Vector3;lowerRest:THREE.Vector3;};
function limb(upper:THREE.Group,lower:THREE.Group,root:THREE.Vector3,knee:THREE.Vector3,end:THREE.Vector3):Limb{
 return {upper,lower,upperRest:knee.clone().sub(root),lowerRest:end.clone().sub(knee)};
}
/** Analytic two-link IK: keep the bone lengths, position the knee/elbow in a
 * bend plane, then rotate the actual mesh joints. Target is parent-local. */
function solve(l:Limb,target:THREE.Vector3,pole:THREE.Vector3){
 const a=l.upper.position,L1=l.upperRest.length(),L2=l.lowerRest.length();
 const delta=target.clone().sub(a),distance=clip(delta.length(),Math.abs(L1-L2)+.001,L1+L2-.0001);
 const axis=delta.normalize();
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
 if(bend.lengthSq()<1e-8)bend.copy(V(0,0,1)).addScaledVector(axis,-axis.z);
 bend.normalize();
 const along=(L1*L1-L2*L2+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,L1*L1-along*along));
 const toJoint=axis.clone().multiplyScalar(along).addScaledVector(bend,height);
 const toEnd=axis.clone().multiplyScalar(distance).sub(toJoint);
 l.upper.quaternion.setFromUnitVectors(l.upperRest.clone().normalize(),toJoint.clone().normalize());
 toEnd.applyQuaternion(l.upper.quaternion.clone().invert());
 l.lower.quaternion.setFromUnitVectors(l.lowerRest.clone().normalize(),toEnd.normalize());
}
function key(t:number,keys:readonly [number,number][]):number{
 if(t<=keys[0][0])return keys[0][1];
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
  const a=keys[i-1],b=keys[i];return THREE.MathUtils.lerp(a[1],b[1],ramp(t,a[0],b[0]));
 }
 return keys[keys.length-1][1];
}
function keyVec(t:number,keys:readonly [number,THREE.Vector3][]):THREE.Vector3{
 if(t<=keys[0][0])return keys[0][1].clone();
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
  const a=keys[i-1],b=keys[i];return a[1].clone().lerp(b[1],ramp(t,a[0],b[0]));
 }
 return keys[keys.length-1][1].clone();
}
/** The single contact instant follows the existing audio/FX envelope (.245 s).
 * Wind-up, forward commitment and recovery are entirely presentation-only. */
function attackPose(t:number,blocked:boolean,kind:EnemyIntentKind){
 const active=Number.isFinite(t)&&t>=0&&t<.76;
 const time=active?t:0,quick=kind==='quick',low=kind==='drain_light';
 const power=blocked?.62:1;
 return {active,time,quick,low,power,load:key(time,[[0,0],[.13,1],[.245,0],[.76,0]]),
  strike:power*key(time,[[0,0],[.13,0],[.245,1],[.33,.82],[.70,0],[.76,0]]),
  plant:key(time,[[0,0],[.13,0],[.245,1],[.38,1],[.68,0],[.76,0]])};
}
/** Only the authored, named smuggler uses this model. All procedural miners stay sprites. */
export function usesVitModel(id:string,artId:string,authored:boolean){return authored&&id==='smuggler_vit'&&artId==='smuggler';}
export class SmugglerVitModel {
 readonly root=new THREE.Group();
 readonly material:THREE.MeshStandardMaterial;
 readonly atlas:THREE.DataTexture;
 private readonly pelvis=new THREE.Group();
 readonly locomotion=new VitLocomotion();
 private readonly chest:THREE.Group;
 private readonly coat:THREE.Mesh;
 private readonly head:THREE.Group;
 private readonly shoulders:THREE.Group[]=[];
 private readonly elbows:THREE.Group[]=[];
 private readonly legs:Limb[]=[];
 private readonly arms:Limb[]=[];
 private readonly feet:THREE.Group[]=[];
 private readonly wrists:THREE.Group[]=[];
 private readonly weaponGrip:THREE.Group;
 private readonly dagger:THREE.Group;
 private readonly chain:THREE.Group;
 private readonly chainHead:THREE.Group;
 
 private disposed=false;
 /** Where the death started from; set by the first fall(). */
 private dying?:{yaw:number;pelvis:THREE.Vector3;feet:{at:THREE.Vector3;turn:THREE.Quaternion}[];flail?:Held;chain?:THREE.Quaternion};
 constructor(sourceTexture:THREE.Texture){
  this.root.name='Vít · articulated textured 3D actor';
  this.atlas=buildVitAtlas(sourcePixels(sourceTexture));
  this.material=makeMatte(new THREE.MeshStandardMaterial({map:this.atlas,emissiveMap:this.atlas,emissive:0xffffff,emissiveIntensity:.20,roughness:1,metalness:0,side:THREE.FrontSide}));
  const root=this.root,origin=V(0,0,0),beltPivot=p(192,190,0);
  const mesh=(parent:THREE.Group,name:string,pivot:THREE.Vector3,list:THREE.BufferGeometry[])=>{const m=groupGeometry(list,name,this.material,pivot);parent.add(m);return m;};
  this.pelvis.name='pelvis / weight transfer';root.add(this.pelvis);
  this.chest=joint(this.pelvis,beltPivot,origin,'spine / belt pivot');
  // Sculpted chest, waist and cape mantle. The original belt buckle, crossed leather
  // baldric, ochre edging and cloth folds are projected directly onto these surfaces.
  mesh(this.chest,'tunic, leather belt, shoulder mantle & satchel',beltPivot,[
   hull([[105,153,232,18,-22],[119,144,240,26,-32],[142,143,242,35,-32],[164,148,239,34,-27],[183,147,237,32,-26],[204,146,239,29,-25]],'tunic'),
   hull([[89,154,231,20,-28],[101,131,252,31,-38],[112,122,258,35,-40],[127,115,258,34,-34],[140,131,252,29,-26]],'mantle',{hem:true,roundness:.67}),
   hull([[173,148,239,35,-30],[178,144,242,38,-32],[188,147,242,38,-32],[195,150,239,34,-29]],'belt',{roundness:.62}),
   hull([[194,145,168,39,26],[201,137,175,48,24],[215,132,174,51,21],[233,136,169,46,22],[242,144,160,34,25]],'pouch',{roundness:.66}),
  ]);
  // A real draped skirt with an irregular torn hem, and a dark cape behind it.
  this.coat=mesh(this.pelvis,'ragged coat panels & rear cloth',origin,[
   hull([[187,151,234,30,-25],[208,137,245,32,-31],[236,131,250,34,-33],[259,125,257,37,-37],[279,123,259,34,-38]],'tunic',{hem:true,openBottom:true,roundness:.62}),
   hull([[111,145,253,-25,-38],[151,149,247,-25,-43],[201,141,251,-23,-43],[239,129,258,-25,-48],[270,128,259,-25,-46]],'cloak',{hem:true,front:false,openBottom:true,roundness:.72})
  ]);
  const neck=p(191,98,1);
  this.head=joint(this.chest,neck,beltPivot,'neck / head');
  mesh(this.head,'sculpted hood & face',neck,[
   hull([[23,182,196,8,-11],[29,171,203,16,-19],[40,161,212,23,-25],[52,157,218,29,-27],[62,155,220,35,-27],[71,150,225,36,-26],[80,148,230,29,-24],[90,151,230,25,-20],[101,160,224,20,-17],[110,174,213,10,-10]],'hood',{roundness:.78}),
   // A narrow protruding, faceted bridge and tip add human profile without painting
   // a second face: the source pixels still align to the frontal sculpture.
   hull([[56,187,198,34,28],[62,185,200,39,30],[68,185,201,42,31],[72,187,200,37,29],[75,189,198,32,28]],'skin',{roundness:.88,facets:8}),
  ]);
  // Limbs use independent shoulder/elbow/hip/knee pivots and overlapping joint caps.
  const shoulders=[p(139,133,2),p(246,133,1)],elbows=[p(122,184,6),p(261,182,6)];
  const gripPoints=[p(111,232,20),p(264,236,14)];
  const arms:Ring[][]=[
   [[122,126,147,18,-15],[132,117,148,24,-17],[149,114,148,24,-13],[166,107,144,23,-11],[182,106,138,20,-10],[190,110,135,17,-8]],
   [[123,232,256,18,-15],[134,232,264,24,-15],[151,235,269,25,-12],[166,241,277,25,-11],[181,247,277,21,-8],[190,251,272,18,-7]]
  ];
  const bracers:Ring[][]=[
   [[177,108,140,21,-9],[188,107,137,22,-9],[205,101,129,21,-8],[220,99,125,19,-7],[226,98,124,18,-7]],
   [[177,247,277,22,-8],[191,246,275,24,-7],[208,251,278,23,-6],[220,253,278,20,-5],[228,254,277,20,-4]]
  ];
  const hands:Ring[][]=[
   [[216,101,123,19,-5],[223,98,126,23,-5],[231,95,124,27,-4],[240,97,119,23,-3],[245,102,113,16,2]],
   [[219,256,276,19,-3],[228,251,280,24,-2],[236,253,277,25,-2],[244,258,274,21,0],[247,261,270,15,2]]
  ];
  for(let i=0;i<2;i++){
   const sh=joint(this.chest,shoulders[i],beltPivot,i===0?'weapon shoulder':'free shoulder'),el=joint(sh,elbows[i],shoulders[i],i===0?'weapon elbow':'free elbow');this.shoulders.push(sh);this.elbows.push(el);
   mesh(sh,'linen upper sleeve',shoulders[i],[hull(arms[i],'sleeve',{roundness:.84})]);
   mesh(el,'leather forearm & hand',elbows[i],[hull(bracers[i],'bracer',{roundness:.67}),hull(hands[i],'skin',{roundness:.80})]);
   this.arms.push(limb(sh,el,shoulders[i],elbows[i],gripPoints[i]));
   this.wrists.push(joint(el,gripPoints[i],elbows[i],i===0?'weapon wrist':'dagger wrist'));
  }
  const hips=[p(154,256,-2),p(229,256,-1)],knees=[p(145,314,0),p(229,314,1)];
  const thighs:Ring[][]=[
   [[247,135,176,20,-22],[267,130,179,29,-26],[283,124,187,31,-24],[301,120,176,30,-22],[316,124,172,26,-19],[325,127,162,20,-16]],
   [[246,207,249,22,-22],[268,202,256,27,-25],[285,198,261,31,-25],[301,199,254,31,-23],[315,203,251,27,-19],[324,209,246,20,-16]]
  ];
  const boots:Ring[][]=[
   [[310,127,165,24,-18],[326,125,157,21,-16],[340,126,155,19,-14],[354,125,152,19,-13],[365,122,151,26,-15],[375,108,154,39,-17],[382,107,151,40,-18],[384,110,148,37,-17]],
   [[310,205,251,25,-18],[325,208,250,22,-16],[340,212,247,20,-15],[355,216,247,21,-15],[365,217,252,30,-17],[375,216,269,40,-18],[382,221,269,40,-18],[384,225,268,37,-16]]
  ];
  for(let i=0;i<2;i++){
   const ankle=V(VIT_FEET[i].x,VIT_ANKLE_HEIGHT,VIT_FEET[i].z);
   const h=joint(this.pelvis,hips[i],origin,'hip '+i),k=joint(h,knees[i],hips[i],'knee '+i);
   this.legs.push(limb(h,k,hips[i],knees[i],ankle));
   mesh(h,'wool trouser leg',hips[i],[hull(thighs[i],'pants',{roundness:.84})]);
   const shin=boots[i].slice(0,4),next=boots[i][4],last=shin[3];
   const q=(354-last[0])/(next[0]-last[0]);
   const seam:Ring=[354,last[1]+(next[1]-last[1])*q,last[2]+(next[2]-last[2])*q,last[3]+(next[3]-last[3])*q,last[4]+(next[4]-last[4])*q];
   if(last[0]===354)shin[3]=seam;else if(last[0]>354)shin[3]=seam;else shin.push(seam);
   // Geometry overlaps the ankle hinge by a few pixels, so lifting the boot
   // cannot open a visible hole at the lower end of the shin.
   mesh(k,'wrapped leather shin',knees[i],[hull([...shin,[359,seam[1],seam[2],seam[3],seam[4]]],'boot',{roundness:.65})]);
   const foot=joint(root,ankle,origin,'ankle / planted boot '+i);this.feet.push(foot);
   mesh(foot,'leather foot & projecting sole',ankle,[hull([[350,seam[1],seam[2],seam[3],seam[4]],seam,...boots[i].slice(4)],'boot',{roundness:.65})]);
  }
  // The flail is actual geometry. Hilt, individual interlocked links, faceted
  // iron head and spikes move with the weapon hand, not with the camera.
  const handleTop=p(111,232,20),handleEnd=p(80,268,17);
  this.weaponGrip=this.wrists[0];
  mesh(this.weaponGrip,'wooden flail grip & iron collars',handleTop,[
   tube(handleTop,handleEnd,.021,.022,'wood'),
   tube(handleTop.clone().lerp(handleEnd,.83),handleTop.clone().lerp(handleEnd,.99),.028,.026,'iron'),
   tube(handleTop.clone().lerp(handleEnd,.07),handleTop.clone().lerp(handleEnd,.18),.025,.025,'iron')
  ]);
  this.chain=joint(this.weaponGrip,handleEnd,handleTop,'hinged flail chain');
  const chainOrigin=V(0,0,0),length=.285,links:THREE.BufferGeometry[]=[];
  for(let i=0;i<8;i++){
   const g=mapped(new THREE.TorusGeometry(.016,.0047,4,8), 'iron');
   g.scale(.77,1.30,1);
   g.rotateY(i%2?Math.PI/2:0);g.translate(0,-.013-i*.035,0);links.push(g);
  }
  mesh(this.chain,'eight interlocked iron links',chainOrigin,links);
  this.chainHead=joint(this.chain,V(0,-length,0),chainOrigin,'flail head hinge');
  const headGeo=mapped(new THREE.IcosahedronGeometry(.080,1),'iron'),spikes:THREE.BufferGeometry[]=[headGeo];
  for(const n of [V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1),V(.65,.65,.65).normalize(),V(-.65,.65,-.65).normalize(),V(.65,-.65,-.65).normalize(),V(-.65,-.65,.65).normalize()])spikes.push(tube(n.clone().multiplyScalar(.066),n.clone().multiplyScalar(.118),.020,.001,'iron',5));
  mesh(this.chainHead,'spiked iron flail head',chainOrigin,spikes);
  // A modest period dagger is only drawn for Vít's already existing dagger/
  // torch-strike intent; it is not a new game item, attack or equipment rule.
  this.dagger=this.wrists[1];
  const daggerOrigin=V(0,0,0);
  mesh(this.dagger,'dagger hilt & tapered blade',daggerOrigin,[
   tube(V(0,-.045,0),V(0,.045,0),.017,.017,'wood',6),
   tube(V(-.063,.045,0),V(.063,.045,0),.011,.011,'iron',6),
   tube(V(0,.050,0),V(0,.315,0),.029,.002,'iron',4),
   mapped(new THREE.IcosahedronGeometry(.021,0).translate(0,-.055,0),'iron')
  ]);
  this.dagger.visible=false;
  this.pose(zeroPose);
 }
 /** Receive only confirmed tile locations from the renderer. The pose has no
  * authority over movement, damage, collisions or saved data. */
 advance(time:number,x:number,z:number,facing:number,engaged=false,realtime=false){
  return realtime?this.locomotion.updateContinuous(time,x,z,facing):this.locomotion.update(time,x,z,facing,engaged);
 }
 pose(a:VitPose){
  const g=a.ground??vitStanding(),attack=attackPose(a.attackElapsed,a.blocked,a.attackKind??'heavy');
  const moving=g.motion!=='idle',walk=g.motion==='walk',swing=g.swing===0?1:-1;
  const lift=moving?Math.sin(g.phase*Math.PI):0;
  const sway=swing*lift*g.pace,armWave=swing*Math.sin(g.phase*Math.PI)*g.pace;
  const breathe=Math.sin(a.time*2.35);
  this.root.position.y=0;this.root.rotation.y=g.yaw;
  // Lower the hips so an extended leg can reach a WORLD-planted sole. Only the
  // pelvis and chest bob: the model root, contact shadow and support sole do not.
  this.pelvis.position.set(-sway*.035, -(moving?.055+.035*lift:0)*g.pace-.045*attack.load-.065*attack.strike-.025*attack.plant,
    (moving?0:.225*attack.strike+.035*attack.plant-.055*attack.load)-.075*a.hit);
  this.chest.rotation.set(.014*breathe+(walk?.12*g.pace:0)+.065*(a.wounded?1:0)-.16*attack.load+.32*attack.strike-.13*a.hit,
   -.082*armWave+(attack.quick||attack.low?-1:1)*(-.22*attack.load+.34*attack.strike),.013*breathe+.045*sway+.07*(a.unbalanced?1:0));
  this.head.rotation.set(-.008*breathe-.08*attack.strike,.065*armWave+(attack.quick||attack.low?-1:1)*(.10*attack.load-.21*attack.strike),.018*sway);
  this.coat.rotation.set(-.035*armWave,armWave*.065,0);
  // Ground -> model-local coordinates. Support foot remains in place and retains
  // its yaw during a pivot. The boot is independent of the lower leg's bend.
  const c=Math.cos(g.yaw),sn=Math.sin(g.yaw);
  for(let i=0;i<2;i++){
   const f=g.feet[i],dx=f.x-g.x,dz=f.z-g.z;
   const target=V(c*dx-sn*dz,VIT_ANKLE_HEIGHT+f.lift,sn*dx+c*dz);
   let pitch=f.pitch,footYaw=f.yaw-g.yaw;
   // During a resolved attack the lead foot takes a real, small forward step
   // and gathers back. Never move the rear supporting boot in the attack.
   if(!moving&&attack.active&&i===(attack.quick||attack.low?1:0)){
    target.z+=.43*attack.plant*attack.power;
    const t=attack.time;
    const air=t>=.13&&t<.245?Math.sin((t-.13)/.115*Math.PI):t>=.38&&t<.68?Math.sin((t-.38)/.30*Math.PI):0;
    target.y+=.078*Math.max(0,air);
    pitch+=.09*Math.max(0,air);
   }
   this.feet[i].position.copy(target);
   this.feet[i].rotation.set(pitch,footYaw,0,'YXZ');
   const local=target.clone().sub(this.pelvis.position);
   solve(this.legs[i],local,V(i===0?-.10:.10,0,1));
  }
  // Arm IK: attack paths are three-dimensional, with a grip passing BACK above
  // the shoulder then extending toward +Z (the player), not a lateral arm raise.
  const t=attack.time;
  for(let i=0;i<2;i++){
   const l=this.arms[i],rest=l.upper.position.clone().add(l.upperRest).add(l.lowerRest);
   const isWeapon=i===0&&!attack.quick&&!attack.low,isDagger=i===1&&(attack.quick||attack.low);
   let grip=rest.clone().add(V(0,Math.abs(armWave)*.018,(i===0?-1:1)*armWave*.105));
   let pole=V(i===0?-1:1,-.15,-.1);
   if(attack.active&&(isWeapon||isDagger)){
    const sh=l.upper.position,relative=rest.clone().sub(sh),sign=i===0?-1:1;
    const end= attack.low ? V(-sign*.10,-.27,.40) : attack.quick ? V(-sign*.12,-.10,.48) : V(.11,-.055,.49);
    const ready=attack.quick||attack.low?V(sign*.11,-.24,-.11):V(-.14,.36,-.16);
    const follow=attack.low?V(-sign*.17,-.37,.30):V(-sign*.13,-.24,.39);
    const target=keyVec(t,[[0,relative],[.13,ready],[.245,relative.clone().lerp(end,attack.power)],[.33,relative.clone().lerp(follow,attack.power)],[.70,relative]]);
    grip=sh.clone().add(target);
    pole=V(sign,-.12,-.25);
   }else if(attack.active){grip.add(V((i===0?-1:1)*.075*attack.load,.065*attack.strike,-.09*attack.strike));}
   else if(i===0&&a.windup){grip.add(V(-.04*a.windup,.045*a.windup,.06*a.windup));}
   solve(l,grip,pole);
   this.wrists[i].quaternion.identity();
  }
  // Aim the mace handle and chain independently of the arm's rotation. The
  // chain hangs down in idle and trails the backswing before being flung toward
  // the player's axis at contact. All directions below are actor-local.
  const qArm=(i:number)=>this.chest.quaternion.clone().multiply(this.shoulders[i].quaternion).multiply(this.elbows[i].quaternion);
  const restHandle=V(-31,-36,-3).normalize();
  let handle=restHandle.clone().add(V(0,0,armWave*.13)).normalize();
  let chain=V(.055*Math.sin(a.time*3.1),-1,armWave*.18).normalize();
  if(attack.active&&!attack.quick&&!attack.low){
   handle=keyVec(t,[[0,restHandle],[.13,V(-.18,.65,-.67)],[.245,V(.22,-.13,.97)],[.33,V(.18,-.78,.53)],[.70,restHandle]]).normalize();
   chain=keyVec(t,[[0,DOWN],[.13,V(-.22,-.25,-.94)],[.185,V(-.12,.41,-.88)],[.245,V(.10,-.08,.99)],[.33,V(.23,-.76,.61)],[.70,DOWN]]).normalize();
   handle.lerp(restHandle,1-attack.power).normalize();chain.lerp(DOWN,1-attack.power).normalize();
  }
  this.weaponGrip.quaternion.setFromUnitVectors(restHandle,handle.applyQuaternion(qArm(0).invert()).normalize());
  const chainParent=qArm(0).multiply(this.weaponGrip.quaternion);
  this.chain.quaternion.setFromUnitVectors(DOWN,chain.applyQuaternion(chainParent.invert()).normalize());
  this.chainHead.rotation.set(.10*Math.sin(a.time*2),armWave*.18+attack.strike*.28,.14*armWave);
  this.dagger.visible=attack.active&&(attack.quick||attack.low);
  if(this.dagger.visible){
   const direction=keyVec(t,[[0,V(0,1,0)],[.13,V(.10,.30,.95)],[.245,V(0,attack.low?-.22:.02,1)],[.40,V(0,-.15,1)],[.70,V(0,1,0)]]).normalize();
   this.dagger.quaternion.setFromUnitVectors(UP,direction.applyQuaternion(qArm(1).invert()).normalize());
  }
 }
 /** The death, `t` 0…1 over DEATH_TIMING.smuggler.end: the blow snaps him back, his
  * knees give, the flail slips out of his hand and he goes down on his face beside
  * it. `fall(1)` alone gives the same body lying, so a loaded game shows it too.
  * Call it on a model that will not stand up again. */
 fall(t:number){
  const s=clip(t,0,1)*DEATH_TIMING.smuggler.end;
  const d=this.dying??={yaw:this.root.rotation.y,pelvis:this.pelvis.position.clone(),feet:this.feet.map(f=>({at:f.position.clone(),turn:f.quaternion.clone()}))};
  this.dagger.visible=false;
  const hit=ramp(s,0,.11)*(1-ramp(s,.2,.52)),kneel=ramp(s,.17,.64);
  // Gravity: the last part of the fall is the fastest, then one small bounce.
  const drop=clip((s-.78)/.37,0,1),bounce=s>1.15&&s<1.38?Math.sin((s-1.15)/.23*Math.PI):0;
  const angle=1.47*drop*drop-.065*bounce,sway=ramp(s,.55,.7)*(1-ramp(s,.78,.95));
  // He turns as he sinks, so that the party sees him from the side and not end on.
  const twist=VIT_FALL_TURN*ramp(s,.28,1.12),slide=VIT_FALL_SLIDE*ramp(s,.45,1.15),yaw=d.yaw+twist;
  this.root.rotation.y=yaw;
  this.root.position.set(-Math.sin(yaw)*slide,0,-Math.cos(yaw)*slide);
  // Down onto the knees, then over them like a felled post.
  const knee=V(0,.075,.08),lean=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),angle);
  const sunk=d.pelvis.clone().lerp(V(0,-.29,-.02),kneel);sunk.z-=.09*hit;
  this.pelvis.quaternion.copy(lean);
  this.pelvis.position.copy(sunk.sub(knee).applyQuaternion(lean).add(knee));
  const back=lean.clone().invert();
  for(let i=0;i<2;i++){
   const f=this.feet[i],from=d.feet[i];
   f.position.copy(from.at).lerp(V(from.at.x*1.15,.105,-.12-.05*drop),kneel);
   f.quaternion.copy(from.turn).slerp(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),1.12),kneel);
   const side=i===0?-.10:.10,pole=V(side,0,1).lerp(V(side,-.42,1),kneel).normalize().applyQuaternion(back);
   solve(this.legs[i],f.position.clone().sub(this.pelvis.position).applyQuaternion(back),pole);
  }
  this.chest.rotation.set(-.34*hit+.26*kneel*(1-drop)+.07*sway+.04*drop,.24*hit,.06*hit+.05*sway);
  this.head.rotation.set(-.58*hit+.44*kneel*(1-drop)-.14*drop,-.12*hit-1.12*ramp(s,.95,1.3),.09*kneel);
  this.coat.rotation.set(0,0,0);
  for(let i=0;i<2;i++){
   const l=this.arms[i],side=i===0?-1:1,hang=l.upperRest.clone().add(l.lowerRest);
   const hand=keyVec(s,i===0
    ?[[0,hang],[.12,V(-.27,-.11,.06)],[.34,V(-.18,-.34,.17)],[.72,V(-.07,-.43,.06)],[.98,V(-.17,.03,.40)],[1.16,V(-.21,.36,.19)]]
    :[[0,hang],[.12,V(.25,-.04,.01)],[.46,V(.07,-.37,.15)],[.75,V(.05,-.43,.07)],[.98,V(.15,-.15,.37)],[1.16,V(.18,-.40,.17)]]);
   solve(l,l.upper.position.clone().add(hand),V(side,-.1,-.4).lerp(V(side,0,-1),drop));
   this.wrists[i].quaternion.identity();
  }
  if(s>=VIT_LETS_GO)this.dropFlail(s,d);
 }
 /** The flail leaves the hand and lies on the floor on its own, clear of the body. */
 private dropFlail(s:number,d:NonNullable<SmugglerVitModel['dying']>){
  const end=d.yaw+VIT_FALL_TURN,facing=new THREE.Quaternion().setFromAxisAngle(UP,end);
  const lie=new THREE.Quaternion().setFromUnitVectors(V(-31,-36,-3).normalize(),V(-.55,0,.83).normalize());
  const chain=new THREE.Quaternion().setFromUnitVectors(DOWN,V(-.92,-.09,.38).normalize().applyQuaternion(lie.clone().invert()));
  const u=clip((s-VIT_LETS_GO)/.34,0,1),hop=s>VIT_LETS_GO+.34&&s<VIT_LETS_GO+.48?Math.sin((s-VIT_LETS_GO-.34)/.14*Math.PI):0;
  d.chain??=this.chain.quaternion.clone();
  d.flail=layDown(this.root,this.weaponGrip,d.flail,u,hop,fromFigure(V(-.50,.10,.72),end,VIT_FALL_SLIDE),facing.multiply(lie));
  this.chain.quaternion.copy(d.chain).slerp(chain,u);
  this.chainHead.rotation.set(0,0,0);
 }
 appearance(color:THREE.Color,emissive:THREE.Color,emission:number,opacity=1){
  this.material.color.copy(color);this.material.emissive.copy(emissive);this.material.emissiveIntensity=Math.max(.15,emission+.055);
  const fading=opacity<.999;
  if(fading!==this.material.transparent){this.material.transparent=fading;this.material.depthWrite=!fading;this.material.needsUpdate=true;}
  this.material.opacity=clip(opacity,0,1);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  this.root.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});
  this.material.dispose();this.atlas.dispose();this.root.removeFromParent();
 }
}
