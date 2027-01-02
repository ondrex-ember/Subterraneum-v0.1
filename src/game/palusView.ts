/** Reuses the existing SILVA palette/vegetation and cave surface/wood materials.
 * A single metric terrain source drives both the mesh and the movement engine. */
import * as THREE from 'three';
import type {FloorMap} from './types';
import {SILVA_GROUNDS} from './silvaData';
import {silvaTexture,buildSilvaForest} from './silvaRenderer';
import {createCaveSurface,createCaveWoodSurface} from './world/caveStoneArt';
import {hash32,rng32,TILE_METERS as S} from './world/coords';
import {around,everywhere,type LandView} from './landView';
import type {Rect} from './seams';
import {PALUS_WATER,SHAFT,SHAFT_BOTTOM,SHAFT_CLIMB,bridgeAt,bridgeDeck,palusBed,palusBedMesh,palusGround,tunnelGround,TUNNEL_SEAM} from './palusData';

type V=[number,number,number];
export class Batch{
 p:number[]=[];uv:number[]=[];c:number[]=[];
 tri(a:V,b:V,c:V,color:THREE.Color,vertical=false){
  for(const [x,y,z] of [a,b,c]){this.p.push(x,y,z);this.uv.push(...(vertical?[(x+z)/3,y/3]:[x/3,z/3]));this.c.push(color.r,color.g,color.b);}
 }
 quad(a:V,b:V,c:V,d:V,color:THREE.Color,vertical=false){this.tri(a,b,c,color,vertical);this.tri(a,c,d,color,vertical);}
 mesh(name:string,material:THREE.Material){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;return mesh;
 }
}
export const shade=(hex:number,n=1)=>new THREE.Color(hex).multiplyScalar(n);
const WAYS=[[0,-1],[1,0],[0,1],[-1,0]] as const;
export const box=(group:THREE.Group,mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,rot=0)=>{
 const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);b.position.set(x,y,z);b.rotation.y=rot;group.add(b);return b;
};
export function artMaterials(group:THREE.Group){
 const tex:THREE.Texture[]=[];
 const rock=(surface:'floor'|'wall'|'roof',color:number)=>{
  const art=createCaveSurface(surface);tex.push(art.map,art.normalMap);
  return new THREE.MeshStandardMaterial({...art,color,vertexColors:true,side:THREE.DoubleSide,roughness:1});
 };
 const woodArt=createCaveWoodSurface();tex.push(woodArt.map,woodArt.normalMap);
 const wood=new THREE.MeshStandardMaterial({...woodArt,color:0x746044,roughness:1});
 group.userData.silvaTextures=tex;
 return {tex,wood,rock};
}
export function waterTex(){
 const n=96,buf=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const t=x/n*Math.PI*2,u=y/n*Math.PI*2,w=Math.sin(u*7+.9*Math.sin(t*2))+Math.sin(u*12+t*2)*.38;
  const i=(y*n+x)*4,v=Math.round(164+16*w);buf.set([v,v,v,255],i);
 }
 const t=new THREE.DataTexture(buf,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export const PALUS_MARGIN=4;
/** The water over a rectangle of squares, its ripples the same size whatever the rectangle. */
export function waterPlane(area:Rect,material:THREE.Material){
 const w=(area.x1-area.x0)*S,h=(area.y1-area.y0)*S,plane=new THREE.PlaneGeometry(w,h);plane.rotateX(-Math.PI/2);
 const uv=plane.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/8,uv.getY(i)*h/5);
 const mesh=new THREE.Mesh(plane,material);mesh.position.set(area.x0*S+w/2,PALUS_WATER,area.y0*S+h/2);mesh.renderOrder=2;return mesh;
}
export function buildPalus(root:THREE.Group,map:FloorMap,{snow=false,ground:mine=everywhere,dress=everywhere,water:wet=around(map,PALUS_MARGIN)}:LandView={}){
 const group=new THREE.Group();group.name='Palus Moravae';root.add(group);
 const {tex,wood,rock}=artMaterials(group),ground=new Batch(),reed=new Batch(),width=map.width*S,height=map.height*S;
 const soil=silvaTexture('soil');soil.wrapS=soil.wrapT=THREE.RepeatWrapping;tex.push(soil);
 const landMat=new THREE.MeshStandardMaterial({map:soil,vertexColors:true,roughness:1,side:THREE.DoubleSide});
 // Extend the continuous bank a little beyond the collision borders; it disappears into the outdoor fog.
 for(let z=-12;z<height+12;z++)for(let x=-12;x<width+12;x++){
  if(!mine(Math.floor(x/S),Math.floor(z/S)))continue;
  const point=(a:number,b:number):V=>[a,palusBed(a,b),b];
  const h=palusBed(x+.5,z+.5),tile=map.tiles[Math.floor(z/S)]?.[Math.floor(x/S)],path=tile?.silva?.ground==='path';
  const c=shade(h<PALUS_WATER+.18?0x756f53:path?0xb9a17c:snow?0xb5b6a4:0x83936a,.86+.22*hash32(1465,x,z)/4294967296);
  ground.quad(point(x,z),point(x,z+1),point(x+1,z+1),point(x+1,z),c);
 }
 group.add(ground.mesh('Palus · ground and riverbed',landMat));
 const water=waterTex();tex.push(water);
 const wm=new THREE.MeshStandardMaterial({map:water,color:0x587a78,roughness:.36,metalness:.12,transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false});
 if(wet){const surface=waterPlane(wet,wm);surface.name='Morava · connected water surface';group.add(surface);}
 // Reeds use batched blades, only in narrow shallows and along the reed beds.
 const rng=rng32(87142);
 for(let z=1;z<height;z+=.85)for(let x=1;x<width;x+=.85){
  const px=x+rng()*.6,pz=z+rng()*.6,h=palusBedMesh(px,pz),tx=Math.floor(px/S),ty=Math.floor(pz/S);
  if(h<PALUS_WATER-.48||h>PALUS_WATER+.45||bridgeAt(tx,ty,map)||map.tiles[ty]?.[tx]?.silva?.ground==='path'||rng()<.54)continue;
  const stands=dress(tx,ty);
  for(let k=0;k<6;k++){
   const a=rng()*6.28,dx=Math.cos(a)*.045,dz=Math.sin(a)*.045,t=.65+rng()*.62,bx=px+(rng()-.5)*.49,bz=pz+(rng()-.5)*.49;
   const by=palusBedMesh(bx,bz);if(stands)reed.tri([bx-dx,by,bz-dz],[bx+dx,by,bz+dz],[bx+dx*3,by+t,bz+dz*3],shade(k%3?0x7d8550:0xa9985a,.7+rng()*.35),true);
  }
 }
 if(reed.p.length)group.add(reed.mesh('Palus · reed banks',new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide})));
 // The bridge is solid deck at exactly bridgeDeck(z), above a continuous water plane.
 const bridge=new Batch(),bridgeMat=wood.clone();bridgeMat.vertexColors=true;bridgeMat.side=THREE.DoubleSide;
 for(let y=29;y<=40;y++)if(bridgeAt(20,y,map)&&dress(20,y)){
  for(let j=0;j<10;j++){
   const z=y*S+j*.3,b=z+.287,a=60,c=63,h=bridgeDeck(z),hb=bridgeDeck(b),t=shade(0xc3b39a,.68+rng()*.31);
   bridge.quad([a,h,z],[a,hb,b],[c,hb,b],[c,h,z],t);
   bridge.quad([a,h-.11,z],[a,h,z],[c,h,z],[c,h-.11,z],t,true);
  }
  for(const x of [60.16,62.84]){
   const z=(y+.5)*S,h=bridgeDeck(z),bed=palusBedMesh(x,z);
   if(h-bed>.14)box(group,wood,.18,h-bed+.8,.18,x,(h+bed+.8)/2,z);
   // Broken, low side rails do not obstruct the broad walkable cell centre.
   if(y%5!==2)box(group,wood,.13,.13,2.7,x,h+.68,z).rotation.x=(bridgeDeck(z+1)-bridgeDeck(z-1))/-2;
  }
 }
 if(bridge.p.length)group.add(bridge.mesh('Palus · timber crossing',bridgeMat));
 // Old wellhead/headframe. The closed timber lid is the safe standing/interact square.
 if(map.tiles[SHAFT.y]?.[SHAFT.x]?.portal&&dress(SHAFT.x,SHAFT.y)){
  const x=(SHAFT.x+.5)*S,z=(SHAFT.y+.5)*S,y=palusGround(x,z,map),stone=rock('wall',0x77705a);stone.vertexColors=false;
  for(const a of [-1,1]){
   box(group,stone,.34,.47,2.45,x+a*1.07,y+.235,z);
   box(group,stone,1.8,.47,.33,x,y+.235,z+a*1.07);
   const pole=box(group,wood,.22,2.8,.26,x+a*.95,y+1.4,z-.63);pole.rotation.z=a*.03;
   box(group,wood,.19,.2,1.22,x+a*.95,y+1.76,z-.24).rotation.x=-.44;
  }
  box(group,wood,2.48,.21,.3,x,y+2.81,z-.63);
  for(let i=0;i<9;i++)box(group,wood,.2,.11,1.76,x-.8+i*.2,y+.065,z);
  box(group,wood,.24,.24,1.64,x,y+.15,z-.54);
  const drum=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,1.65,10),wood);drum.rotation.z=Math.PI/2;drum.position.set(x,y+1.65,z-.63);group.add(drum);
 }
 if(dress(20,41))addPalusBankSign(group,61.5+1.04,124.5,palusGround(62.54,124.5,map),wood);
 const silva=buildSilvaForest(group,map,{within:true,snow,groundOverride:(x,z)=>palusBedMesh(x,z),area:dress});
 return {water,silva,group};
}
export function buildPalusTunnel(root:THREE.Group,map:FloorMap){
 const group=new THREE.Group();group.name='Cuniculus Moravae';root.add(group);
 const {wood,rock}=artMaterials(group),f=rock('floor',0x9d9586),w=rock('wall',0x8a867c),r=rock('roof',0x737069);
 const floor=new Batch(),walls=new Batch(),roof=new Batch(),rng=rng32(887),opened=(x:number,y:number)=>map.tiles[y]?.[x]?.kind==='floor';
 const yAt=(z:number)=>tunnelGround(z),top=(x:number,z:number)=>yAt(z)+3.35+.19*Math.sin(x*1.2+z*.55);
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(opened(x,y)){
  const a=x*S,b=y*S,c=a+S,d=b+S,shaft=x===SHAFT_BOTTOM.x&&y===SHAFT_BOTTOM.y,seam=x===TUNNEL_SEAM.x&&y===TUNNEL_SEAM.y;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const X=a+i,Z=b+j,base=(x:number,z:number):V=>[x,yAt(z),z],cap=(x:number,z:number):V=>[x,top(x,z),z];
   floor.quad(base(X,Z),base(X,Z+1),base(X+1,Z+1),base(X+1,Z),shade(0xffffff,.68+rng()*.21));
   if(!shaft)roof.quad(cap(X,Z),cap(X+1,Z),cap(X+1,Z+1),cap(X,Z+1),shade(0xffffff,.63+rng()*.23));
  }
  for(const [dx,dz] of WAYS)if(!opened(x+dx,y+dz)&&!(seam&&dx===1)&&!(x===0&&y===3&&dx===-1)){
   const point=(i:number,v:number):V=>{
    const X=dx!==0?(dx>0?c:a):a+i,Z=dz!==0?(dz>0?d:b):b+i;
    const irregular=.20*Math.sin(i*Math.PI/S)*Math.sin(v*Math.PI)*Math.sin(Z*2+X+v*9);
    return [X+dx*irregular,yAt(Z)+(top(X,Z)-yAt(Z))*v,Z+dz*irregular];
   };
   for(let j=0;j<5;j++)for(let i=0;i<S;i++)walls.quad(point(i,j/5),point(i+1,j/5),point(i+1,(j+1)/5),point(i,(j+1)/5),shade(0xffffff,.56+rng()*.30),true);
  }
  // Old timber props on straight runs, supported outside the centre.
  if(y%5===1&&opened(x,y-1)&&opened(x,y+1)&&!opened(x-1,y)&&!opened(x+1,y)){
   const z=b+1.5,h=yAt(z),cx=a+1.5;
   for(const k of [-1,1])box(group,wood,.22,3.06,.27,cx+k*1.36,h+1.53,z).rotation.z=k*.02;
   box(group,wood,2.9,.26,.33,cx,h+3.03,z);
  }
 }
 if(opened(0,3)){
  const z=10.5,h=yAt(z),c=shade(0xffffff,.72);
  floor.quad([-3,h,9],[-3,h,12],[0,h,12],[0,h,9],c);roof.quad([-3,h+3.35,9],[0,h+3.35,9],[0,h+3.35,12],[-3,h+3.35,12],c);
  for(const z of [9,12])walls.quad([-3,h,z],[0,h,z],[0,h+3.35,z],[-3,h+3.35,z],c,true);
 }
 group.add(floor.mesh('Palus tunnel · graded floor',f),walls.mesh('Palus tunnel · rock and masonry',w),roof.mesh('Palus tunnel · ceiling',r));
 // The head of the shaft is physically aligned with its wellhead above.
 if(map.tiles[SHAFT_BOTTOM.y]?.[SHAFT_BOTTOM.x]?.portal){
  const x=(SHAFT_BOTTOM.x+.5)*S,z=(SHAFT_BOTTOM.y+.5)*S,y=yAt(z),lining=w.clone();lining.vertexColors=false;
  for(const a of [-1,1]){
   box(group,lining,.22,SHAFT_CLIMB-3.1,3,x+a*1.39,y+(SHAFT_CLIMB+3.1)/2,z);
   box(group,lining,2.7,SHAFT_CLIMB-3.1,.22,x,y+(SHAFT_CLIMB+3.1)/2,z+a*1.39);
   box(group,wood,.12,SHAFT_CLIMB,.15,x+a*.38,y+SHAFT_CLIMB/2,z-1.1);
  }
  for(let i=1;i<34;i++)box(group,wood,.86,.09,.11,x,y+i*SHAFT_CLIMB/34,z-1.08).rotation.z=.024*Math.sin(i);
  box(group,wood,2.9,.12,2.9,x,y+SHAFT_CLIMB,z);
 }
 // A visible continuation of the common gallery cell. The real transition happens on it.
 const z=(TUNNEL_SEAM.y+.5)*S,x=(TUNNEL_SEAM.x+1)*S;
 const masonry=w.clone();masonry.vertexColors=false;
 for(const side of [-1,1])box(group,masonry,3,3.3,.20,x+1.5,1.65,z+side*1.4);
 box(group,masonry,3,.18,2.8,x+1.5,3.27,z);box(group,masonry,3,.12,2.8,x+1.5,-.06,z);
 return group;
}
/** Short shared threshold seen from the galleries, not a new portal or duplicate room. */
export function addPalusGalleryView(root:THREE.Group,map:FloorMap){
 if(map.tiles[13]?.[0]?.kind!=='floor')return;
 const group=new THREE.Group(),{rock}=artMaterials(group),m=rock('wall',0x8a867c);m.vertexColors=false;
 const z=40.5;for(const k of [-1,1])box(group,m,3,3.2,.2,-1.5,1.6,z+k*1.4);
 box(group,m,3,.12,2.8,-1.5,-.06,z);box(group,m,3,.2,2.8,-1.5,3.15,z);
 root.add(group);
}
/** The same weathered marker at the dry-bank transition in both representations. */
export function addPalusBankSign(root:THREE.Group,x:number,z:number,ground:number,wood:THREE.Material){
 const post=box(root,wood,.16,2.1,.17,x,ground+1.05,z);
 post.rotation.z=.035;
 const sign=box(root,wood,1.02,.37,.09,x+.13,ground+1.73,z);sign.rotation.z=-.09;
}
