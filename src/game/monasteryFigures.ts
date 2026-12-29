/** The brothers in the refectory: the author's sculpts, cut down to about ten thousand triangles with
 * their colour and folds baked into textures. They are there only to be seen: no rules, no square of
 * their own and nothing of them in a save. The abbot sits at his table; Brother Bernard walks the
 * hall, deep in thought (monasteryWalk.ts). A sculpt has no skeleton: his pace is in the sway of the
 * body and in the lower folds and shoes, which swing under the habit.
 * A file that is missing or cannot be read simply leaves the place empty. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {makeMatte} from './matteMaterial';
import {createWalk,stepWalk} from './monasteryWalk';

export type Brother='abbot'|'bernard';
/** `x`, `y`, `z` are metres in the house, `y` under the floor for one who sits; a figure faces +z. */
export interface FigurePlace {figure:Brother;x:number;y:number;z:number;yaw:number}
export const ABBOT_PLACE:FigurePlace={
 // In his chair under the cross: the table and the step hide what would be his knees
 figure:'abbot',x:45,y:.03,z:4.78,yaw:0};

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/monastery/figures/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<Brother,Promise<THREE.Object3D|null>>();

function load(name:Brother):Promise<THREE.Object3D|null>{
 const url=files[`../assets/subterraneum/monastery/figures/${name}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(name);
 if(!p){
  p=new GLTFLoader().loadAsync(url).then(g=>{
   g.scene.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined;if(m?.isMeshStandardMaterial)makeMatte(m);});
   return g.scene as THREE.Object3D;
  }).catch(e=>{console.warn('['+name+'] figure failed to load',e);return null;});
  loaded.set(name,p);
 }
 return p;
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
 const abbot=new THREE.Group();abbot.name='abbot';abbot.position.set(ABBOT_PLACE.x,ABBOT_PLACE.y,ABBOT_PLACE.z);abbot.rotation.y=ABBOT_PLACE.yaw;
 // Bernard: the whole of him travels over the floor, only the body sways above his shadow
 const bernard=new THREE.Group(),body=new THREE.Group();bernard.name='bernard';bernard.add(body);
 if(shadow){const s=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),shadow);s.rotation.x=-Math.PI/2;s.position.y=.012;bernard.add(s);}
 group.add(abbot,bernard);
 // A copy of the loaded scene shares its mesh and textures; if the level is thrown away they upload again.
 void load('abbot').then(model=>{if(model)abbot.add(model.clone(true));});
 let pace:((stride:number,gait:number)=>void)|null=null;
 void load('bernard').then(model=>{if(!model)return;const own=model.clone(true);pace=legs(own);body.add(own);});
 let last:number|null=null;
 const place=()=>{
  bernard.position.set(walk.x,0,walk.z);bernard.rotation.y=walk.yaw;
  // Up as the feet pass, over towards the foot he stands on, and a little stooped
  body.position.y=.022*walk.gait*Math.abs(Math.cos(walk.stride));
  body.rotation.set(.04,0,.028*walk.gait*Math.cos(walk.stride));
  pace?.(walk.stride,walk.gait);
 };
 place();
 return {group,update:(time,eye)=>{
  stepWalk(walk,last===null?0:time-last,eye);last=time;place();
 }};
}
