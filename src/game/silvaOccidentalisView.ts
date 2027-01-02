/** Landscape of Silva Occidentalis. Terrain triangles, water and bridge use the
 * same metre height functions as the movement engine, never an approximate plane. */
import * as THREE from 'three';
import type {FloorMap} from './types';
import {TILE_METERS as S,rng32,hash32} from './world/coords';
import {PALUS_WATER} from './palusData';
import {SILVA_MOUTH,SILVA_CAVE_SEAM,SILVA_ENTRY,BROOK_POINTS,brookAt,brookLevel,silvaBed,silvaBedMesh,silvaGround,silvaBridgeDeck,silvaBridgeAt,silvaCaveGround} from './silvaOccidentalisData';
import {silvaTexture,buildSilvaForest} from './silvaRenderer';
import {Batch,shade,box,artMaterials,waterTex,waterPlane,addPalusBankSign} from './palusView';
import {around,everywhere,type LandView} from './landView';
type V=[number,number,number];
const WAYS=[[0,-1],[1,0],[0,1],[-1,0]] as const;
export const SILVA_MARGIN=3;
export function buildSilvaOccidentalis(root:THREE.Group,map:FloorMap,{snow=false,ground=everywhere,dress=everywhere,water:wet=around(map,SILVA_MARGIN)}:LandView={}){
 const group=new THREE.Group();group.name='Silva Occidentalis';root.add(group);
 const stands=(x:number,z:number)=>dress(Math.floor(x/S),Math.floor(z/S));
 const {tex,wood}=artMaterials(group),width=map.width*S,height=map.height*S,rng=rng32(146509);
 const batches=new Map<string,Batch>();
 const batch=(key:string)=>{let b=batches.get(key);if(!b){b=new Batch();batches.set(key,b);}return b;};
 for(let z=-9;z<height+9;z++)for(let x=-9;x<width+9;x++){
  if(!ground(Math.floor(x/S),Math.floor(z/S)))continue;
  const point=(a:number,b:number):V=>[a,silvaBed(a,b),b];
  const h=silvaBed(x+.5,z+.5),tile=map.tiles[Math.floor(z/S)]?.[Math.floor(x/S)],brook=brookAt(x+.5,z+.5);
  const soil=h<PALUS_WATER+.22||brook.dist<2.1&&z<119;
  const surface=soil?'soil':tile?.silva?.ground==='needles'?'needles':tile?.silva?.ground==='moss'?'moss':'leaves';
  const color=shade(soil?0xb4a48b:snow?0xcad4c4:surface==='needles'?0xc1ba9c:surface==='moss'?0xb0c09b:0xc2b59b,.86+.22*hash32(1465,x,z)/4294967296);
  batch(surface).quad(point(x,z),point(x,z+1),point(x+1,z+1),point(x+1,z),color);
 }
 for(const [key,b] of batches){const t=silvaTexture(key);tex.push(t);group.add(b.mesh('Silva · '+key+' terrain',new THREE.MeshStandardMaterial({map:t,vertexColors:true,roughness:1,side:THREE.DoubleSide})));}
 const water=waterTex();tex.push(water);
 const wm=new THREE.MeshStandardMaterial({map:water,color:0x557c7b,roughness:.36,metalness:.1,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false});
 if(wet){const river=waterPlane(wet,wm);river.name='Silva · Morava water';group.add(river);}
 // The brook is a connected downhill ribbon. Averaged tangents meet exactly at
 // corners; its last vertex reaches the river datum, not a floating waterfall.
 const brook=new Batch(),lengths=BROOK_POINTS.slice(1).map((b,i)=>Math.hypot(b[0]-BROOK_POINTS[i][0],b[1]-BROOK_POINTS[i][1])),total=lengths.reduce((a,b)=>a+b,0);
 const samples:{x:number;z:number;t:number}[]=[];let passed=0;
 for(let i=0;i<lengths.length;i++){const a=BROOK_POINTS[i],b=BROOK_POINTS[i+1],n=Math.ceil(lengths[i]/.6);for(let j=0;j<n;j++){const f=j/n;samples.push({x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,t:(passed+lengths[i]*f)/total});}passed+=lengths[i];}
 const last=BROOK_POINTS[BROOK_POINTS.length-1];samples.push({x:last[0],z:last[1],t:1});
 const sides=samples.map((p,i)=>{const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),w=1.09+.13*Math.sin(p.t*31),y=brookLevel(p.t)+.013*(1-p.t);return [[p.x-dz/l*w,y,p.z+dx/l*w],[p.x+dz/l*w,y,p.z-dx/l*w]] as [V,V];});
 for(let i=1;i<sides.length;i++)if(stands(samples[i].x,samples[i].z))brook.quad(sides[i-1][0],sides[i][0],sides[i][1],sides[i-1][1],shade(0xffffff));
 if(brook.p.length){const brookMesh=brook.mesh('Silva · downhill brook',wm.clone());brookMesh.renderOrder=3;group.add(brookMesh);}
 // Real deck supporting the player over the deep Morava, planks and modest rails.
 const bridge=new Batch(),bm=wood.clone();bm.vertexColors=true;bm.side=THREE.DoubleSide;
 for(let y=37;y<=48;y++)if(silvaBridgeAt(34,y,map)&&dress(34,y)){
  for(let j=0;j<10;j++){const z=y*S+j*.3,b=z+.287,a=34*S,c=a+S,h=silvaBridgeDeck(z),hb=silvaBridgeDeck(b),t=shade(0xc3b39a,.68+rng()*.28);bridge.quad([a,h,z],[a,hb,b],[c,hb,b],[c,h,z],t);bridge.quad([a,h-.11,z],[a,h,z],[c,h,z],[c,h-.11,z],t,true);}
  for(const x of [102.16,104.84]){const z=(y+.5)*S,h=silvaBridgeDeck(z),bed=silvaBedMesh(x,z);if(h-bed>.14)box(group,wood,.18,h-bed+.73,.18,x,(h+bed+.73)/2,z);if(y%5!==2)box(group,wood,.13,.13,2.7,x,h+.63,z).rotation.x=(silvaBridgeDeck(z+1)-silvaBridgeDeck(z-1))/-2;}
 }
 if(bridge.p.length)group.add(bridge.mesh('Silva · Morava timber crossing',bm));
 // Rough boulders, deliberately anchored in the blocked mouth footprint.
 // The middle remains a three-metre walkable portal, with a high rock lip.
 const stoneMap=silvaTexture('rock_strata');tex.push(stoneMap);
 const stone=new THREE.MeshStandardMaterial({map:stoneMap,color:0xb0b2a5,roughness:1,flatShading:true});
 const boulder=(x:number,z:number,rx:number,ry:number,rz:number,lift=0)=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),k=1+.09*Math.sin(v.x*12+v.y*7+v.z*17);p.setXYZ(i,v.x*k,v.y*k,v.z*k);}g.computeVertexNormals();const m=new THREE.Mesh(g,stone);m.scale.set(rx,ry,rz);m.rotation.y=rng()*Math.PI;m.position.set(x,silvaBedMesh(x,z)+ry*.7+lift,z);group.add(m);return m;};
 const mx=(SILVA_MOUTH.x+.5)*S,mz=(SILVA_MOUTH.y+.5)*S,mh=silvaGround(mx,mz,map);
 if(map.tiles[SILVA_MOUTH.y]?.[SILVA_MOUTH.x]?.portal?.targetFloor===10&&dress(SILVA_MOUTH.x,SILVA_MOUTH.y)){
  for(const [x,z] of [[mx-3,mz],[mx+3,mz],[mx-3,mz-3],[mx,mz-3],[mx+3,mz-3]]){boulder(x,z,1.8,2.9+rng()*.6,1.85);boulder(x+.4,z-.15,1.25,1.55,1.2,2.4);}
  const lintel=boulder(mx,mz-.15,2.2,1.16,1.65);lintel.position.y=mh+4.05;lintel.name='Silva · natural cave mouth';
  // Recessed shaded back, not an obstruction in the standing square.
  const opening=new THREE.Shape();opening.moveTo(-1.06,0);opening.lineTo(-1.2,.65);opening.lineTo(-1.05,1.66);opening.lineTo(-.87,2.26);opening.lineTo(-.4,2.72);opening.lineTo(.38,2.82);opening.lineTo(.87,2.45);opening.lineTo(1.13,1.85);opening.lineTo(1.21,.7);opening.lineTo(1.08,0);opening.closePath();
  const shadow=new THREE.Mesh(new THREE.ShapeGeometry(opening),new THREE.MeshBasicMaterial({color:0x101713,side:THREE.DoubleSide}));shadow.position.set(mx,mh-.02,mz-.78);group.add(shadow);
 }
 if(dress(SILVA_ENTRY.x,SILVA_ENTRY.y))addPalusBankSign(group,(SILVA_ENTRY.x+.5)*S+1.04,(SILVA_ENTRY.y+.5)*S,silvaGround((SILVA_ENTRY.x+.5)*S+1.04,(SILVA_ENTRY.y+.5)*S,map),wood);
 // Small spatial batches allow normal frustum culling; tall trees remain
 // visually varied, distant branches and scattered ground cover are restrained.
 const silva=buildSilvaForest(group,map,{within:true,snow,largeWoodland:true,zone:(x,y)=>Math.floor(x/10)+','+Math.floor(y/10),groundOverride:silvaBedMesh,area:dress});
 return {water,silva,group};
}

/** An actual sloping natural chamber and hand-hewn branch down to P8. */
export function buildSilvaCave(root:THREE.Group,map:FloorMap){
 const group=new THREE.Group();group.name='Silva · natural cavern';root.add(group);
 const {tex,wood}=artMaterials(group);
 const mineral=(key:string,color:number)=>{const map=silvaTexture(key);tex.push(map);return new THREE.MeshStandardMaterial({map,color,vertexColors:true,side:THREE.DoubleSide,roughness:1});};
 const f=mineral('rock',0xc2b7a4),w=mineral('rock_strata',0xb7b5a9),r=mineral('rock_moss',0x9e9d8e),floor=new Batch(),walls=new Batch(),roof=new Batch(),rng=rng32(146510);
 const opened=(x:number,y:number)=>map.tiles[y]?.[x]?.kind==='floor';
 const cap=(x:number,z:number)=>silvaCaveGround(x,z)+3.35+2.6*Math.exp(-((x-13.5)**2+(z-12)**2)/54)+.22*Math.sin(x*.9+z*.67);
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(opened(x,y)){
  const a=x*S,b=y*S,c=a+S,d=b+S;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const X=a+i,Z=b+j,base=(x:number,z:number):V=>[x,silvaCaveGround(x,z),z],top=(x:number,z:number):V=>[x,cap(x,z),z];floor.quad(base(X,Z),base(X,Z+1),base(X+1,Z+1),base(X+1,Z),shade(0xffffff,.72+rng()*.24));roof.quad(top(X,Z),top(X+1,Z),top(X+1,Z+1),top(X,Z+1),shade(0xffffff,.63+rng()*.27));}
  for(const [dx,dz] of WAYS)if(!opened(x+dx,y+dz)&&!(x===SILVA_CAVE_SEAM.x&&y===SILVA_CAVE_SEAM.y&&dx===1)){
   const point=(i:number,v:number):V=>{const X=dx!==0?(dx>0?c:a):a+i,Z=dz!==0?(dz>0?d:b):b+i,rough=.19*Math.sin(i*Math.PI/S)*Math.sin(v*Math.PI)*Math.sin(Z*2+X+v*9);return [X+dx*rough,silvaCaveGround(X,Z)+(cap(X,Z)-silvaCaveGround(X,Z))*v,Z+dz*rough];};
   for(let j=0;j<5;j++)for(let i=0;i<S;i++)walls.quad(point(i,j/5),point(i+1,j/5),point(i+1,(j+1)/5),point(i,(j+1)/5),shade(0xffffff,.56+rng()*.32),true);
  }
  if(y%4===0&&x>7&&opened(x,y-1)&&opened(x,y+1)&&!opened(x-1,y)&&!opened(x+1,y)){
   const z=b+1.5,h=silvaCaveGround(a+1.5,z);for(const k of [-1,1])box(group,wood,.18,2.95,.23,a+1.5+k*1.35,h+1.47,z).rotation.z=k*.02;box(group,wood,2.85,.24,.31,a+1.5,h+2.95,z);
  }
 }
 // Short look-ahead into the aligned tunnel, while the actual crossing is a
 // shared coordinate. Its floor is already level with the Palus shaft bottom.
 if(opened(SILVA_CAVE_SEAM.x,SILVA_CAVE_SEAM.y)){const x=(SILVA_CAVE_SEAM.x+1)*S,z=SILVA_CAVE_SEAM.y*S,h=silvaCaveGround(x,z+1.5),color=shade(0xffffff,.72);floor.quad([x,h,z],[x,h,z+3],[x+3,h,z+3],[x+3,h,z],color);roof.quad([x,h+3.35,z],[x+3,h+3.35,z],[x+3,h+3.35,z+3],[x,h+3.35,z+3],color);for(const zz of [z,z+3])walls.quad([x,h,zz],[x+3,h,zz],[x+3,h+3.35,zz],[x,h+3.35,zz],color,true);}
 group.add(floor.mesh('Silva cave · sloping rock floor',f),walls.mesh('Silva cave · rough walls',w),roof.mesh('Silva cave · chamber vault',r));return group;
}
