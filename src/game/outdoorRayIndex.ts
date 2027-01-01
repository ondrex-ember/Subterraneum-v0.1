/** What a flyer runs into out of doors: the very triangles that are drawn, so no wall can be flown through and a new
 * building counts the day it is drawn. Leaves and grass (cut-out textures) and glass are air. Card: docs/LET-VENKU.md. */
import * as THREE from 'three';
import {MuscaRayIndex} from './muscaRayIndex';

/** How often the parts that come and go are looked at again, in milliseconds. */
export const REFRESH_MS=250;
/** Parts that are loaded, shown and put away as one nears them; each has an index of its own, made again on a change. */
const CHANGING=new Set(['church']);
/** Never in the way: the crypt under the church, and the shadow that stands in for the inside seen from afar. */
const UNSEEN=new Set(['crypt-below','churchGloom']);
/** A mesh drawn more times than this is the forest; its trunks are left to the imagination. */
const MAX_COPIES=64;

export function inTheWay(o:THREE.Object3D):o is THREE.Mesh{
 const m=o as THREE.Mesh;if(!m.isMesh)return false;
 if((m as THREE.InstancedMesh).isInstancedMesh&&(m as THREE.InstancedMesh).count>MAX_COPIES)return false;
 const mats=([] as THREE.Material[]).concat(m.material);
 return !mats.some(v=>v.alphaTest>0)&&mats.some(v=>v.visible&&!v.transparent);
}
function gather(o:THREE.Object3D,into:THREE.Mesh[]):void{
 if(!o.visible||UNSEEN.has(o.name))return;
 if(inTheWay(o))into.push(o);
 for(const c of o.children)gather(c,into);
}

export class OutdoorRayIndex{
 private still:MuscaRayIndex|null=null;
 private moving:MuscaRayIndex|null=null;
 private sign='';private seen=-Infinity;
 constructor(readonly root:THREE.Object3D){}
 private refresh(now:number):void{
  if(this.still&&now-this.seen<REFRESH_MS)return;
  this.seen=now;
  const changing=this.root.children.filter(c=>CHANGING.has(c.name));
  if(!this.still){
   this.root.updateWorldMatrix(true,true);const meshes:THREE.Mesh[]=[];
   for(const c of this.root.children)if(!CHANGING.has(c.name))gather(c,meshes);
   this.still=new MuscaRayIndex(meshes);
  }
  const meshes:THREE.Mesh[]=[];for(const c of changing)gather(c,meshes);
  const sign=meshes.map(m=>m.id).join();
  if(sign===this.sign&&this.moving)return;
  this.sign=sign;for(const c of changing)c.updateWorldMatrix(true,true);
  this.moving=new MuscaRayIndex(meshes);
 }
 /** The nearest first. */
 intersect(ray:THREE.Raycaster,now:number=performance.now()):THREE.Intersection[]{
  this.refresh(now);
  return [...this.still!.intersect(ray),...this.moving!.intersect(ray)].sort((a,b)=>a.distance-b.distance);
 }
}
