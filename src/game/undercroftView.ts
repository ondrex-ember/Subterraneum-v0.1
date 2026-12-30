/** What stands under the church: the author's crypt, labyrinth and passage (Carbunculi v0.6, packed by
 * scripts/pack-church-models.mjs), in the metres of that floor, so it needs no turning and no scaling. The galleries
 * show the passage too, through the open door. The files take a moment to arrive; until then there is only the dark. */
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {flightEdges} from './flightView';
import {makeMatte} from './matteMaterial';
import {TWIN,UNDERCROFT} from './undercroft';
import {TILE_METERS as S} from './world/coords';

type Part='krypta'|'chodba'|'portal';

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/church/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<Part,Promise<GLTF|null>>(),ready=new Map<Part,GLTF>();

function load(part:Part):Promise<GLTF|null>{
 const url=files[`../assets/subterraneum/church/${part}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(part);
 if(!p){
  // A failed fetch is forgotten, so the next visit tries again
  p=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>{ready.set(part,g);return g;})
   .catch(e=>{console.warn('['+part+'] failed to load',e);loaded.delete(part);return null;});
  loaded.set(part,p);
 }
 return p;
}

type Flame=readonly [number,number,number];
/** The torches and candles of the models. Those of the passage are seen from the galleries as well. */
const PASSAGE_FLAMES:readonly Flame[]=[[3.6,-1.2,6],[3.6,2,19.3],[18.5,2,30.2]];
const LEVEL_FLAMES:readonly Flame[]=[[46.4,1.9,44.4],[38,1.9,44.4],[31.8,1.9,44.4],[22.4,1.9,44.4],[31.9,1.9,47.4],[33.5,1.9,40.9],[58,1.9,44.5]];
/** Dark where a model ends and nothing of this floor goes on: beyond the door, which is the galleries' side, and at the
 * head of the stair to the church. x0,x1,y0,y1,z0,z1 and the side left open. */
export const DARK:ReadonlyArray<{box:readonly [number,number,number,number,number,number];open:'south'|'east'}>=[
 {box:[3,6,-3.2,.4,0,2.95],open:'south'},
 {box:[48.4,57,3.2,5.4,36,38.6],open:'east'},
];

function darkness():THREE.Mesh{
 const corners:number[]=[];
 const quad=(a:number[],b:number[],c:number[],d:number[])=>corners.push(...a,...b,...c,...a,...c,...d);
 for(const {box:[x0,x1,y0,y1,z0,z1],open} of DARK){
  quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
  if(open!=='east')quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]);
  quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]);
  if(open!=='south')quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);
  quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]);
  // Under the stair well is the stair itself
  if(open==='south')quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
 }
 const shape=new THREE.BufferGeometry();shape.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
 return new THREE.Mesh(shape,new THREE.MeshBasicMaterial({color:0x07090b,side:THREE.DoubleSide}));
}

/** A copy of a loaded model with materials of its own for this visit; the loaded file keeps its. */
function dressed(scene:THREE.Object3D,own:Set<THREE.Material>,geometries:Set<THREE.BufferGeometry>,textures:Set<THREE.Texture>,key?:(mesh:THREE.Mesh)=>void):THREE.Object3D{
 const copy=scene.clone(true),twins=new Map<THREE.Material,THREE.MeshStandardMaterial>();
 copy.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  const was=mesh.material as THREE.MeshStandardMaterial;
  let m=twins.get(was);
  if(!m){
   m=makeMatte(was.clone());twins.set(was,m);own.add(m);
   if(m.name.includes('candle flame'))m.userData.selfLit='fire';
   for(const t of [m.map,m.normalMap,m.emissiveMap])if(t)textures.add(t);
  }
  mesh.material=m;geometries.add(mesh.geometry);
  if(m.name==='clavis')key?.(mesh);
 });
 return copy;
}

/** The edges of the stair to the church, in the metres of the floor under it. */
function stairEdges(group:THREE.Group,own:Set<THREE.Material>,geometries:Set<THREE.BufferGeometry>):void{
 const edges=flightEdges({x:49.5,y:3.2},36.42,38.38);
 group.add(edges);own.add(edges.material as THREE.Material);geometries.add(edges.geometry);
}

export interface UndercroftVisual {
 /** Does the key still hang in the cupboard? */
 key:(there:boolean)=>void;
 /** The flames of the models, in the world. */
 lights:ReadonlyArray<{x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce'}>;
 dispose:()=>void;
}

export function buildUndercroft(root:THREE.Group,floor:number):UndercroftVisual{
 const whole=floor===UNDERCROFT;
 const group=new THREE.Group();group.name='undercroft';
 // In the galleries the same stone stands at its own squares, the foot of the passage on their floor
 if(!whole)group.position.set(TWIN.dx*S,3.2,TWIN.dy*S);
 root.add(group);
 const own=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>(),textures=new Set<THREE.Texture>(),keys:THREE.Mesh[]=[];
 let gone=false,there=true;
 if(whole){const dark=darkness();group.add(dark);own.add(dark.material as THREE.Material);geometries.add(dark.geometry);stairEdges(group,own,geometries);}
 const dress=(scene:THREE.Object3D)=>dressed(scene,own,geometries,textures,mesh=>{keys.push(mesh);mesh.visible=there;});
 for(const part of (whole?['krypta','chodba','portal']:['chodba','portal']) as Part[]){
  const now=ready.get(part);
  if(now){group.add(dress(now.scene));continue;}
  void load(part).then(g=>{if(g&&!gone)group.add(dress(g.scene));});
 }
 const lights=(whole?[...PASSAGE_FLAMES,...LEVEL_FLAMES]:PASSAGE_FLAMES.slice(0,2)).map(([x,y,z])=>(
  {x:x+group.position.x,y:y+group.position.y,z:z+group.position.z,color:0xffa653,baseIntensity:7,distance:9,phase:x+z,kind:'sconce' as const}));
 return {
  lights,
  key(next){if(next===there)return;there=next;for(const k of keys)k.visible=next;},
  dispose(){
   gone=true;group.removeFromParent();
   own.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());
  },
 };
}

/** The same crypt seen from the church above, down the open well of the stair: set under the church at x,y,z and
 * brought in only when one is near. Its flames light up as one goes down (`deep`, 0 at the floor to 1 at the foot). */
export function buildCryptBelow(root:THREE.Group,x:number,y:number,z:number){
 const group=new THREE.Group();group.name='crypt-below';group.position.set(x,y,z);group.visible=false;root.add(group);
 const own=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>(),textures=new Set<THREE.Texture>();
 let gone=false,asked=false;
 stairEdges(group,own,geometries);
 const lights=LEVEL_FLAMES.map(([fx,fy,fz])=>({x:fx+x,y:fy+y,z:fz+z,color:0xffa653,baseIntensity:0,distance:9,phase:fx+fz,kind:'sconce' as const}));
 return {
  lights,
  update(near:boolean,deep:number){
   group.visible=near;
   if(near&&!asked){asked=true;void load('krypta').then(g=>{if(g&&!gone)group.add(dressed(g.scene,own,geometries,textures));else if(!g)asked=false;});}
   for(const l of lights)l.baseIntensity=7*deep;
  },
  dispose(){
   gone=true;group.removeFromParent();
   own.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());
  },
 };
}
