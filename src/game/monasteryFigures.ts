/** The brothers in the refectory: the author's sculpts, cut down to about ten thousand triangles with
 * their colour and folds baked into textures. They are there only to be seen: no rules, no square of
 * their own (both stand on furniture nobody walks on) and nothing of them in a save.
 * A file that is missing or cannot be read simply leaves the place empty. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {makeMatte} from './matteMaterial';

/** `x`, `y`, `z` are metres in the house, `y` under the floor for one who sits; a figure faces +z. */
export interface FigurePlace {figure:'abbot'|'bernard';x:number;y:number;z:number;yaw:number}
export const REFECTORY_FIGURES:readonly FigurePlace[]=[
 // The abbot in his chair under the cross: the table and the step hide what would be his knees
 {figure:'abbot',x:45,y:.03,z:3.98,yaw:0},
 // Brother Bernard reads at the pulpit, facing the hall
 {figure:'bernard',x:50.38,y:1.12,z:10.18,yaw:-Math.PI/2},
];

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/monastery/figures/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<string,Promise<THREE.Object3D|null>>();

function load(name:FigurePlace['figure']):Promise<THREE.Object3D|null>{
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

/** A place for each figure at once; the sculpt steps into it when its file arrives. */
export function refectoryFigures():THREE.Group{
 const group=new THREE.Group();group.name='refectory-figures';
 for(const place of REFECTORY_FIGURES){
  const at=new THREE.Group();at.name=place.figure;at.position.set(place.x,place.y,place.z);at.rotation.y=place.yaw;group.add(at);
  // A copy of the loaded scene shares its mesh and textures; if the level is thrown away they upload again.
  void load(place.figure).then(model=>{if(model)at.add(model.clone(true));});
 }
 return group;
}
