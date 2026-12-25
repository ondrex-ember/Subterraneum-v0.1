import * as THREE from 'three';
import type {GameState} from '../types';
import {CHUNK,TILE_METERS,chunkOf,chunkKey,hash32,caveChunk,VECTORS} from './coords';
import {getTile,getChunk,neighborhood} from './worldStore';
import {LANDMARKS,CAVE_RETURN} from './caveData';

export interface CaveLight{x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce';}
interface Node{group:THREE.Group;signature:string;cx:number;cy:number;geometry:THREE.BufferGeometry;props:THREE.InstancedMesh[];lights:CaveLight[]}
type Point=[number,number,number];
const S=TILE_METERS;
const NOISE=0x9ca7;
const unit=(x:number,y:number,z:number)=>hash32(NOISE,Math.round(x*8),Math.round(y*8),Math.round(z*8))/4294967296;
const smooth=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
/** Continuous global rock profile: all adjoining chunk vertices agree exactly. */
function roof(x:number,z:number){
 const tx=x/S,tz=z/S;
 const hall=smooth(Math.min(tx-1,15-tx,tz-1,15-tz)/4);
 return 3.65+hall*4.8+.42*Math.sin(x*.31)*Math.cos(z*.27)+.22*Math.sin((x+z)*.72);
}
const isOpen=(state:GameState,x:number,y:number)=>{const t=getTile(state,x,y);return t!==undefined&&t.kind!=='wall'&&t.kind!=='fixture';};
function signature(state:GameState,cx:number,cy:number):string{
 const changes=state.world.changes;
 let s=JSON.stringify(changes[chunkKey(cx,cy)]??{});
 for(let d=0;d<4;d++){
  const [dx,dy]=VECTORS[d],other=changes[chunkKey(cx+dx,cy+dy)];
  if(other)s+=JSON.stringify(Object.entries(other).filter(([i])=>d===0?+i>=240:d===1?+i%16===0:d===2?+i<16:+i%16===15));
 }
 return s;
}
/** One repeatable limestone surface; coordinates map globally, including chunk boundaries. */
function makeRockTexture():THREE.DataTexture{
 const n=128,bytes=new Uint8Array(n*n*4);
 const octave=(x:number,y:number,scale:number)=>{
  const size=n/scale,u=x/scale,v=y/scale,ix=Math.floor(u),iy=Math.floor(v),fx=smooth(u-ix),fy=smooth(v-iy);
  const h=(a:number,b:number)=>hash32(NOISE,(a+size)%size,(b+size)%size,scale)/4294967296;
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix,iy),h(ix+1,iy),fx),THREE.MathUtils.lerp(h(ix,iy+1),h(ix+1,iy+1),fx),fy);
 };
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const broad=octave(x,y,32),med=octave(x,y,8),fine=octave(x,y,2),vein=Math.abs(Math.sin((y/n*8+broad*.34)*Math.PI));
  const lum=Math.max(65,Math.min(255,154+broad*70+med*35+fine*25-(vein<.11?30:0)));
  const i=(y*n+x)*4;bytes[i]=lum;bytes[i+1]=lum*.97;bytes[i+2]=lum*.92;bytes[i+3]=255;
 }
 const tex=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
export class CaveChunkRenderer{
 readonly root=new THREE.Group();
 private readonly nodes=new Map<string,Node>();
 private readonly rockTex=makeRockTexture();
 private readonly rockMat=new THREE.MeshStandardMaterial({vertexColors:true,map:this.rockTex,bumpMap:this.rockTex,bumpScale:.12,roughness:.96,metalness:0,side:THREE.DoubleSide});
 private readonly stalagmiteGeo=new THREE.ConeGeometry(.52,1,6,2);
 private readonly rubbleGeo=new THREE.DodecahedronGeometry(.42,0);
 private readonly markerGeo=new THREE.BoxGeometry(.8,.55,.55);
 private readonly brassGeo=new THREE.OctahedronGeometry(.13);
 private readonly rockPropMat=new THREE.MeshStandardMaterial({color:0x756b59,roughness:1,flatShading:true});
 private readonly markerMat=new THREE.MeshStandardMaterial({color:0x59412c,roughness:.91,flatShading:true});
 private readonly chalkMat=new THREE.MeshStandardMaterial({color:0xe1d6b3,roughness:.9,emissive:0x291e0a});
 private readonly markerLightMat=new THREE.MeshStandardMaterial({color:0xf2bb6e,emissive:0xf19937,emissiveIntensity:2});
 private worldId='';
 private disposed=false;
 private lastBuilt=0;
 get count(){return this.nodes.size;}
 get lights(){return Array.from(this.nodes.values()).flatMap(n=>n.lights);}
 get diagnostics(){return {chunks:this.count,meshBuilds:this.lastBuilt,keys:[...this.nodes.keys()]};}
 constructor(){this.root.name='Subterra/chunks';}
 ready(state:GameState,x:number,y:number):boolean{
  return this.worldId===`${state.world.seed}:${state.world.generatorVersion}`&&this.nodes.has(chunkKey(chunkOf(x),chunkOf(y)));
 }
 private free(key:string){const n=this.nodes.get(key);if(!n)return;
  this.root.remove(n.group);n.geometry.dispose();for(const mesh of n.props)mesh.dispose();this.nodes.delete(key);
 }
 clear(){for(const key of [...this.nodes.keys()])this.free(key);this.worldId='';}
 /** One chunk build (one merged rock mesh, sparse instancing) per invocation/frame. */
 update(state:GameState):void{
  if(this.disposed)return;
  const id=`${state.world.seed}:${state.world.generatorVersion}`;
  if(this.worldId!==id){this.clear();this.worldId=id;}
  const desired=neighborhood(state.x,state.y),cx=chunkOf(state.x),cy=chunkOf(state.y);
  const foe=state.enemies.find(e=>e.id===state.activeEnemyId&&e.floor===3);
  const wanted=new Set(desired.map(d=>d.key));if(foe)wanted.add(chunkKey(chunkOf(foe.x),chunkOf(foe.y)));
  for(const key of [...this.nodes.keys()])if(!wanted.has(key))this.free(key);
  const [dx,dy]=VECTORS[state.dir];
  const priority=(x:number,y:number)=>x===cx&&y===cy?-100:(Math.abs(x-cx)+Math.abs(y-cy))*10-((x-cx)*dx+(y-cy)*dy)*3;
  desired.sort((a,b)=>priority(a.cx,a.cy)-priority(b.cx,b.cy)||a.cy-b.cy||a.cx-b.cx);
  for(const c of desired){
   const sig=signature(state,c.cx,c.cy);
   if(this.nodes.get(c.key)?.signature===sig)continue;
   const node=this.build(state,c.cx,c.cy,sig);this.free(c.key);this.nodes.set(c.key,node);this.root.add(node.group);this.lastBuilt++;break;
  }
 }
 private build(state:GameState,cx:number,cy:number,sig:string):Node{
  const group=new THREE.Group();group.name='Cave '+chunkKey(cx,cy);group.position.set(cx*CHUNK*S,0,cy*CHUNK*S);
  const positions:number[]=[],colors:number[]=[],uv:number[]=[];
  const ox=cx*CHUNK*S,oz=cy*CHUNK*S,color=new THREE.Color();
  const face=(p:Point,q:Point,r:Point,s:Point,kind:'floor'|'roof'|'wall'|'water'|'ledge')=>{
   const base=kind==='water'?0x365966:kind==='floor'?0x695f51:kind==='roof'?0x665e52:kind==='ledge'?0x827361:0x807567;
   for(const v of [p,q,r,p,r,s]){
    positions.push(v[0]-ox,v[1],v[2]-oz);
    if(kind==='wall')uv.push((v[0]+v[2])*.34,v[1]*.34);else uv.push(v[0]*.34,v[2]*.34);
    const n=unit(...v),band=.84+.16*Math.sin(v[1]*9+v[0]*.45+v[2]*.63);
    color.setHex(base).multiplyScalar((.76+n*.52)*band);colors.push(color.r,color.g,color.b);
   }
  };
  const top=(x:number,z:number):Point=>[x,roof(x,z),z];
  const props:THREE.InstancedMesh[]=[];
  const rockMatrix:THREE.Matrix4[]=[],rubbleMatrix:THREE.Matrix4[]=[],markerMatrix:THREE.Matrix4[]=[],chalkMatrix:THREE.Matrix4[]=[],lampMatrix:THREE.Matrix4[]=[];
  const dummy=new THREE.Object3D();
  const place=(arr:THREE.Matrix4[],x:number,y:number,z:number,ax:number,ay:number,az:number,rot=0)=>{
   dummy.position.set(x-ox,y,z-oz);dummy.rotation.set(0,rot,0);dummy.scale.set(ax,ay,az);dummy.updateMatrix();arr.push(dummy.matrix.clone());
  };
  const lights:CaveLight[]=[];
  // Prime chunk cache once, then use overlay reads for changed tiles and neighboring borders.
  getChunk(state.world,cx,cy);
  for(let ly=0;ly<CHUNK;ly++)for(let lx=0;lx<CHUNK;lx++){
   const tx=cx*CHUNK+lx,ty=cy*CHUNK+ly,tile=getTile(state,tx,ty);
   if(!tile||tile.kind==='wall'||tile.kind==='fixture')continue;
   const x0=tx*S,z0=ty*S,x1=x0+S,z1=z0+S,mx=x0+S/2,mz=z0+S/2;
   // Flat collision plane; subdivision gives visible surface facets without any floor height change.
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const a=x0+i*S/2,b=z0+j*S/2,c=a+S/2,d=b+S/2;
    face([a,0,b],[c,0,b],[c,0,d],[a,0,d],tile.kind==='water'?'water':'floor');
    face(top(a,b),top(a,d),top(c,d),top(c,b),'roof');
   }
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];if(isOpen(state,tx+dx,ty+dy))continue;
    const a=d===0?[x0,z0]:d===1?[x1,z0]:d===2?[x1,z1]:[x0,z1];
    const b=d===0?[x1,z0]:d===1?[x1,z1]:d===2?[x0,z1]:[x0,z0];
    const wallPoint=(k:number,h:number):Point=>{
     const x=a[0]+(b[0]-a[0])*k,z=a[1]+(b[1]-a[1])*k,height=roof(x,z);
     // At terminal vertices zero displacement = watertight side and roof joints.
     const push=Math.sin(k*Math.PI)*Math.sin(h*Math.PI)*(.16+.27*unit(x,h*8,z));
     return [x-dx*push,height*h,z-dy*push];
    };
    for(let i=0;i<2;i++)for(let j=0;j<5;j++)face(wallPoint(i/2,j/5),wallPoint((i+1)/2,j/5),wallPoint((i+1)/2,(j+1)/5),wallPoint(i/2,(j+1)/5),'wall');
    const jitter=unit(tx,d,ty);
    if(jitter>.76){
     const x=mx+dx*1.04,z=mz+dy*1.04,h=.4+jitter*1.1;
     place(rockMatrix,x,h/2,z,.42,h,.45,jitter*6);
     place(rubbleMatrix,x-dx*.18,.12,z-dy*.18,.7,.42,.65,jitter*6);
    }
    // A projecting upper ledge within the grand hall, never a walkable level.
    if(tx>=2&&tx<=13&&ty>=2&&ty<=13&&roof(mx,mz)>5.9){
     const y=4.2,project=.38;
     face([a[0],y,a[1]],[b[0],y,b[1]],[b[0]-dx*project,y,b[1]-dy*project],[a[0]-dx*project,y,a[1]-dy*project],'ledge');
     face([a[0]-dx*project,y-.22,a[1]-dy*project],[b[0]-dx*project,y-.22,b[1]-dy*project],[b[0]-dx*project,y,b[1]-dy*project],[a[0]-dx*project,y,a[1]-dy*project],'ledge');
    }
   }
   if(tile.loot&&!tile.loot.collected)place(markerMatrix,mx,.28,mz,.8,.85,.85,.3);
   if(tile.chalkMark){place(chalkMatrix,mx,.018,mz,1.1,.035,.15,Math.PI/4);place(chalkMatrix,mx,.018,mz,1.1,.035,.15,-Math.PI/4);}
   // Recognizable landmarks rather than identical lamps. Props remain instanced, collision floor flat.
   if(tile.kind==='breach_return'){
    for(const sign of [-1,1])place(markerMatrix,mx+sign*1.1,1.35,mz,.48,4.7,.58,0);
    place(markerMatrix,mx,2.77,mz,3.55,.65,.7,0);
    place(chalkMatrix,mx,2.86,mz-.22,1.3,.52,.13,0);
   }
   if(tx===5&&ty===18){ // Rock chapel: free-standing cross off-center.
    place(chalkMatrix,mx-.95,1.02,mz-.7,.21,3.3,.18);
    place(chalkMatrix,mx-.95,1.58,mz-.7,1.15,.29,.18);
   }
   if(tx===24&&ty===24){ // Timber mine frame.
    for(const sign of [-1,1])place(markerMatrix,mx+sign*1.12,1.42,mz,.55,5.1,.65,0);
    place(markerMatrix,mx,2.92,mz,3.5,.75,.66,0);
   }
   if(tx===24&&ty===8){ // Limestone beside the pool.
    for(let i=0;i<5;i++)place(rubbleMatrix,mx+.97*Math.cos(i*1.26),.23,mz+.97*Math.sin(i*1.26),.7,.95,.8,i*.7);
   }
   if(tx===8&&ty===7){ // High hall: clustered speleothems.
    for(let i=0;i<3;i++)place(rockMatrix,mx+.96*Math.cos(i*2.1),.7,mz+.96*Math.sin(i*2.1),.54,1.4,.51,i);
   }
   if(tile.kind==='breach_return'||LANDMARKS.some(p=>p.x===tx&&p.y===ty)){
    place(markerMatrix,mx,.32,mz,.42,1.2,.42,0);place(lampMatrix,mx,.91,mz,1.4,1.8,1.4,0);
    lights.push({x:mx,y:1.04,z:mz,color:0xffae5b,baseIntensity:2.1,distance:11,phase:tx+ty,kind:'sconce'});
   }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,this.rockMat);mesh.name='merged cave rock';group.add(mesh);
  const batch=(matrices:THREE.Matrix4[],geometry:THREE.BufferGeometry,material:THREE.Material)=>{
   if(!matrices.length)return;const m=new THREE.InstancedMesh(geometry,material,matrices.length);
   for(let i=0;i<matrices.length;i++)m.setMatrixAt(i,matrices[i]);m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);props.push(m);
  };
  batch(rockMatrix,this.stalagmiteGeo,this.rockPropMat);batch(rubbleMatrix,this.rubbleGeo,this.rockPropMat);batch(markerMatrix,this.markerGeo,this.markerMat);batch(chalkMatrix,this.markerGeo,this.chalkMat);batch(lampMatrix,this.brassGeo,this.markerLightMat);
  return {group,signature:sig,cx,cy,geometry:geo,props,lights};
 }
 dispose(){if(this.disposed)return;this.clear();this.disposed=true;this.rockTex.dispose();
  for(const g of [this.stalagmiteGeo,this.rubbleGeo,this.markerGeo,this.brassGeo])g.dispose();
  for(const m of [this.rockMat,this.rockPropMat,this.markerMat,this.chalkMat,this.markerLightMat])m.dispose();
 }
}
