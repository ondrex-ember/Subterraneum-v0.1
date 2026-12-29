/** The brothers in the refectory: the author's sculpts, cut down with their colour and folds baked
 * into textures. They are there only to be seen: no rules, no square of their own and nothing of them
 * in a save.
 * Abbot Bernard sits in his great chair. His sculpt has a skeleton, the clips of standing, walking and
 * sitting and a second shape of the habit folded over the seat; while he sits, his staff leans on the
 * wall and his book lies on the table.
 * A brother not yet named walks the hall, deep in thought (monasteryWalk.ts). His sculpt has no
 * skeleton: the pace is in the sway of the body and in the lower folds and shoes, which swing under
 * the habit.
 * A file that is missing or cannot be read simply leaves the place empty. */
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {makeMatte} from './matteMaterial';
import {createWalk,stepWalk} from './monasteryWalk';

export type Brother='bernard'|'brother';
/** `x`, `y`, `z` are metres in the house, `y` under the floor for one who sits; a figure faces +z. */
export interface FigurePlace {figure:Brother;x:number;y:number;z:number;yaw:number}
export const BERNARD_PLACE:FigurePlace={
 // In his great chair under the cross, his feet on the step
 figure:'bernard',x:45,y:.16,z:4.78,yaw:0};
/** Parts of Bernard's file: what he holds when he is up, and the same two things where they are laid
 * while he sits. */
export const BERNARD_HELD=['crozier','folio'],BERNARD_LAID=['crozier_wall','folio_table'];

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/monastery/figures/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<Brother,Promise<GLTF|null>>();

function load(name:Brother):Promise<GLTF|null>{
 const url=files[`../assets/subterraneum/monastery/figures/${name}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(name);
 if(!p){
  p=new GLTFLoader().loadAsync(url).then(g=>{
   g.scene.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined;if(m?.isMeshStandardMaterial)makeMatte(m);});
   return g;
  }).catch(e=>{console.warn('['+name+'] figure failed to load',e);return null;});
  loaded.set(name,p);
 }
 return p;
}

/** Sets a copy of Bernard into `into` as he sits, and lays his staff and book into `things`, which
 * stands at the same place and stays there. Returns what moves him to a moment of time. */
export function seatBernard(scene:THREE.Object3D,clips:THREE.AnimationClip[],into:THREE.Group,things:THREE.Group):(time:number)=>void{
 const own=cloneSkinned(scene);
 own.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  // Its bounds are those of the standing rest pose: a seated man would be thrown out too soon
  mesh.frustumCulled=false;
  const folded=mesh.morphTargetDictionary?.sit;
  if(folded!==undefined)mesh.morphTargetInfluences![folded]=1;
 });
 for(const name of BERNARD_HELD){const o=own.getObjectByName(name);if(o)o.visible=false;}
 for(const name of BERNARD_LAID){const o=own.getObjectByName(name);if(o)things.add(o);}
 into.add(own);
 const mixer=new THREE.AnimationMixer(own),sit=THREE.AnimationClip.findByName(clips,'Sit');
 if(sit)mixer.clipAction(sit).play();
 mixer.update(0);
 return time=>{mixer.setTime(time);};
}

/** Below this height the habit moves with the legs, metres above the soles. */
const KNEE=.68;
const smooth=(from:number,to:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-from)/(to-from)));return t*t*(3-2*t);};
/** How far a point of the standing sculpt is carried by the pace: forward or back, left against
 * right, and the shoe that is coming forward is lifted a little. */
export function strideOffset(x:number,y:number,stride:number,gait:number):{dy:number;dz:number}{
 if(y>=KNEE)return {dy:0,dz:0};
 const side=Math.max(-1,Math.min(1,x/.14));
 return {dz:.17*gait*Math.sin(stride)*side*smooth(KNEE,.06,y),
  dy:.05*gait*Math.max(0,Math.cos(stride)*side)*smooth(.24,.05,y)};
}

/** Gives a copy of the sculpt legs of its own: returns what sets them to a moment of the pace. */
function legs(model:THREE.Object3D):(stride:number,gait:number)=>void{
 const parts:{at:THREE.BufferAttribute;index:number[];rest:Float32Array}[]=[];
 model.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  mesh.geometry=mesh.geometry.clone();
  const at=mesh.geometry.getAttribute('position') as THREE.BufferAttribute,index:number[]=[];
  for(let i=0;i<at.count;i++)if(at.getY(i)<KNEE)index.push(i);
  const rest=new Float32Array(index.length*3);
  index.forEach((i,n)=>rest.set([at.getX(i),at.getY(i),at.getZ(i)],n*3));
  parts.push({at,index,rest});
 });
 return (stride,gait)=>{
  for(const {at,index,rest} of parts){
   for(let n=0;n<index.length;n++){
    const x=rest[n*3],y=rest[n*3+1],o=strideOffset(x,y,stride,gait);
    at.setXYZ(index[n],x,y+o.dy,rest[n*3+2]+o.dz);
   }
   at.needsUpdate=true;
  }
 };
}

// One walk for the whole visit: the house may be built anew without him jumping back.
const walk=createWalk();

export interface Brothers {group:THREE.Group;
 /** `time` in seconds, `eye` where the player looks from, in metres. */
 update:(time:number,eye:{x:number;z:number}|null)=>void}

/** A place for each brother at once; the sculpt steps into it when its file arrives. */
export function refectoryBrothers(shadow?:THREE.Material):Brothers{
 const group=new THREE.Group();group.name='refectory-figures';
 const bernard=new THREE.Group(),things=new THREE.Group();bernard.name='bernard';things.name='bernard-things';
 for(const g of [bernard,things]){g.position.set(BERNARD_PLACE.x,BERNARD_PLACE.y,BERNARD_PLACE.z);g.rotation.y=BERNARD_PLACE.yaw;}
 // The walking brother: the whole of him travels over the floor, only the body sways above his shadow
 const brother=new THREE.Group(),body=new THREE.Group();brother.name='brother';brother.add(body);
 if(shadow){const s=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),shadow);s.rotation.x=-Math.PI/2;s.position.y=.012;brother.add(s);}
 group.add(bernard,things,brother);
 // A copy of the loaded scene shares its mesh and textures; if the level is thrown away they upload again.
 let breathe:((time:number)=>void)|null=null;
 void load('bernard').then(g=>{if(g)breathe=seatBernard(g.scene,g.animations,bernard,things);});
 let pace:((stride:number,gait:number)=>void)|null=null;
 void load('brother').then(g=>{if(!g)return;const own=g.scene.clone(true);pace=legs(own);body.add(own);});
 let last:number|null=null;
 const place=()=>{
  brother.position.set(walk.x,0,walk.z);brother.rotation.y=walk.yaw;
  // Up as the feet pass, over towards the foot he stands on, and a little stooped
  body.position.y=.022*walk.gait*Math.abs(Math.cos(walk.stride));
  body.rotation.set(.04,0,.028*walk.gait*Math.cos(walk.stride));
  pace?.(walk.stride,walk.gait);
 };
 place();
 return {group,update:(time,eye)=>{
  breathe?.(time);stepWalk(walk,last===null?0:time-last,eye);last=time;place();
 }};
}
