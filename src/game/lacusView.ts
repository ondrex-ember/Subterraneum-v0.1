/** Lacus Quercus · bounded 3D terrain, not a reskinned Gothic corridor or streamed chunk.
 * The static blueprint defines every walkable cell; the same terrain sampler is used
 * by body/eyes and by these one-metre triangles. All water quads lie at one elevation. */
import * as THREE from 'three';
import type { FloorMap } from './types';
import { LACUS_LADDER,LACUS_OAK,LACUS_WATER_Y,lacusGround,lacusTerrain } from './lacusData';
import { TILE_METERS as S,rng32,hash32 } from './world/coords';
import { createCaveSurface,createCaveWoodSurface } from './world/caveStoneArt';
import { karstTriangles } from './world/caveKarstMesh';
import type { KarstForm } from './world/caveKarst';
import { applyPixelLightRamp } from './matteMaterial';
import { buildSubterraneanOak } from './silvaRenderer';
import type { TorchWetReflection } from './torchWetReflection';

type V=[number,number,number];
class Batch{
 p:number[]=[];uv:number[]=[];color:number[]=[];
 tri(a:V,b:V,c:V,shade:number,wall=false,uv?:number[]){
  for(const [x,y,z] of [a,b,c]){this.p.push(x,y,z);this.color.push(shade,shade,shade);}
  this.uv.push(...(uv??[a,b,c].flatMap(([x,y,z])=>wall?[(x+z)/6,y/6]:[x/6,z/6])));
 }
 quad(a:V,b:V,c:V,d:V,shade:number,wall=false){
  this.tri(a,b,c,shade,wall);this.tri(a,c,d,shade,wall);
 }
 mesh(name:string,mat:THREE.Material){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));g.computeVertexNormals();g.computeBoundingSphere();
  const m=new THREE.Mesh(g,mat);m.name=name;return m;
 }
}
const WAYS=[[0,-1],[1,0],[0,1],[-1,0]] as const;
function rippleTexture(){
 const n=64,bytes=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=x/n*Math.PI*2,b=y/n*Math.PI*2,w=Math.sin(b*5+.72*Math.sin(a*3))+Math.sin(a*4+b*2)*.48;
  const shade=Math.round((185+23*w)/9)*9,i=(y*n+x)*4;
  bytes[i]=bytes[i+1]=bytes[i+2]=shade;bytes[i+3]=255;
 }
 const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const isOakIsland=(map:FloorMap)=>[7,8].every(x=>[7,8].every(y=>map.tiles[y]?.[x]?.kind==='floor'));
export function buildLacus(root:THREE.Group,map:FloorMap,reflection?:TorchWetReflection){
 const terrain=lacusTerrain(map),wet=terrain.water,open=terrain.opened,base=new Batch(),walls=new Batch(),roof=new Batch(),water=new Batch(),detail=new Batch();
 const textures:THREE.Texture[]=[];
 const rock=(surface:'floor'|'wall'|'roof',color:number)=>{
  const art=createCaveSurface(surface);textures.push(art.map,art.normalMap);
  return applyPixelLightRamp(new THREE.MeshStandardMaterial({...art,color,vertexColors:true,side:THREE.DoubleSide,normalScale:new THREE.Vector2(.75,.75),roughness:1}));
 };
 const floorMat=rock('floor',0xa3a69b),wallMat=rock('wall',0x9a8f80),roofMat=rock('roof',0x777e79);
 const ripple=rippleTexture();textures.push(ripple);
 const waterMat=applyPixelLightRamp(new THREE.MeshStandardMaterial({map:ripple,color:0x244b48,emissive:0x102e2c,emissiveIntensity:.30,vertexColors:true,side:THREE.DoubleSide,roughness:1,transparent:true,opacity:.85,depthWrite:false}));
 reflection?.bind(waterMat,'water');
 const floor=(x:number,z:number):V=>[x,terrain.height(x,z),z];
 const ceiling=(x:number,z:number):V=>[x,terrain.roof(x,z),z];
 const rng=rng32(0x4c414355);
 const shaft=map.tiles[LACUS_LADDER.y]?.[LACUS_LADDER.x]?.portal?.targetFloor===2;
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(open(x,y)){
  const mx=x*S,mz=y*S,cx=mx+1.5,cz=mz+1.5;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const a=mx+i,b=mz+j;
   const shade=wet(x,y)?.54+rng()*.11:.76+rng()*.15;
   base.quad(floor(a,b),floor(a,b+1),floor(a+1,b+1),floor(a+1,b),shade);
   // A proper opening above the ladder, no roof tile drawn through the shaft.
   if(!(shaft&&x===LACUS_LADDER.x&&y===LACUS_LADDER.y)){
    roof.quad(ceiling(a,b),ceiling(a+1,b),ceiling(a+1,b+1),ceiling(a,b+1),.68+rng()*.19);
   }
   if(wet(x,y)){
    const pos=(u:number,v:number):V=>[u,LACUS_WATER_Y,v];
    water.quad(pos(a,b),pos(a,b+1),pos(a+1,b+1),pos(a+1,b),.76+rng()*.09);
   }
  }
  for(const [dx,dz] of WAYS)if(!open(x+dx,y+dz)){
   const vertical=dx!==0,ex=vertical?mx+(dx>0?S:0):mx,ez=vertical?mz:mz+(dz>0?S:0);
   const p=(u:number,v:number):V=>{
    const px=ex+(vertical?0:u),pz=ez+(vertical?u:0),lo=terrain.height(px,pz),hi=terrain.roof(px,pz);
    // Rock relief protrudes into solid bedrock only. At floor, corners and
    // ceiling the exact seam is preserved; no collision/visual holes.
    const relief=.48*Math.sin(Math.PI*u/S)*Math.sin(Math.PI*v)*(.64+.36*Math.sin(px*1.1+pz*.77+v*11));
    return [px+dx*relief,lo+(hi-lo)*v,pz+dz*relief];
   };
   const n=Math.max(5,Math.ceil(terrain.roof(cx,cz)-terrain.height(cx,cz)));
   for(let j=0;j<n;j++)for(let i=0;i<S;i++){
    const v=j/n,u=(j+1)/n;
    walls.quad(p(i,v),p(i+1,v),p(i+1,u),p(i,u),.60+.19*rng()+.10*Math.sin(v*Math.PI),true);
   }
   // Karst over the wall edge, kept above swimmer/player head.
   if(rng()<.37){
    const px=cx+dx*.92,pz=cz+dz*.92,top=terrain.roof(px,pz),bottom=wet(x,y)?0:terrain.height(px,pz);
    const f:KarstForm={kind:rng()<.25?'curtain':'stalactite',x:px,y:top+.09,z:pz,rx:.24+rng()*.30,rz:.24+rng()*.25,h:Math.min(1.7+rng()*.9,top-bottom-2.5),angle:rng()*6.28,seed:hash32(412,x,y,dx,dz),tx:x,ty:y,wet:true,fixed:true};
    for(const t of karstTriangles(f))detail.tri(t.a,t.b,t.c,t.shade*.87,true,t.uv);
   }
  }
 }
 const group=new THREE.Group();group.name='Lacus Quercus · III';group.userData.silvaTextures=textures;
 group.add(base.mesh('lacus bathymetry and dry bank',floorMat),walls.mesh('lacus continuous rock walls',wallMat),roof.mesh('lacus irregular limestone roof',roofMat),detail.mesh('lacus karst formations',wallMat));
 const surface=water.mesh('lacus water plane',waterMat);surface.renderOrder=3;group.add(surface);
 // Mark one true island, the oak roots grow from its rock, not from water.
 if(isOakIsland(map)){
  const earth=group;earth.add(buildSubterraneanOak(LACUS_OAK.x,LACUS_OAK.z,(x,z)=>lacusGround(x,z,map),LACUS_OAK.height));
 }
 if(shaft){
  const x=(LACUS_LADDER.x+.5)*S,z=(LACUS_LADDER.y+.5)*S,by=lacusGround(x,z,map);
  const art=createCaveWoodSurface();textures.push(art.map,art.normalMap);
  const timber=applyPixelLightRamp(new THREE.MeshStandardMaterial({...art,color:0x6a4e34,roughness:1}));
  const iron=new THREE.MeshStandardMaterial({color:0x35312b,roughness:1});
  const ladder=new THREE.Group();ladder.name='lacus rotten oak ladder';ladder.position.set(x,by,z);
  const box=(w:number,h:number,d:number,px:number,py:number,pz:number,mat:THREE.Material)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(px,py,pz);ladder.add(m);return m;};
  for(const sign of [-1,1])box(.13,LACUS_LADDER.climb,.16,sign*.40,LACUS_LADDER.climb/2,-.89,timber).rotation.z=sign*.008;
  for(let i=1;i<=16;i++){
   const y=i*LACUS_LADDER.climb/17;
   const rung=box(.88,.095+(i%3)*.008,.105,0,y,-.84,timber);rung.rotation.z=.024*Math.sin(i*1.17);
  }
  for(const y of [.44,3.56,5.21])for(const sign of [-1,1])box(.13,.14,.40,sign*.4,y,-1.02,iron);
  // A shaft from the cavern roof to the upper, closed crypt hatch.
  const top=by+LACUS_LADDER.climb,low=terrain.roof(x,z)-.35;
  const lining=new THREE.MeshStandardMaterial({color:0x4d483e,map:wallMat.map,normalMap:wallMat.normalMap,roughness:1,side:THREE.DoubleSide});
  for(const side of [-1,1]){
   box(.23,top-low+.35,S,side*1.38,(top+low)/2-by,0,lining);
   box(S,top-low+.35,.23,0,(top+low)/2-by,side*1.38,lining);
  }
  box(2.98,.14,2.98,0,top-by+.065,0,timber);
  group.add(ladder);
 }
 // Chalk marks share the same height as their tile, even on the sloping bank.
 const chalk=new THREE.MeshBasicMaterial({color:0xbab5a0});
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(map.tiles[y][x].chalkMark&&open(x,y)&&!wet(x,y)){
  const cx=(x+.5)*S,cz=(y+.5)*S;
  for(const a of [-Math.PI/4,Math.PI/4]){
   const m=new THREE.Mesh(new THREE.PlaneGeometry(.72,.055),chalk);m.rotation.set(-Math.PI/2,0,a);
   m.position.set(cx,lacusGround(cx,cz,map)+.02,cz);group.add(m);
  }
 }
 root.add(group);
 return {root:group,water:ripple,tree:isOakIsland(map),triangles:(base.p.length+walls.p.length+roof.p.length+detail.p.length+water.p.length)/9};
}
