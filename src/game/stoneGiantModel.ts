/** The giant uses the approved, self-contained rig at its authored metre scale.
 * The generic creature pose retargeter is deliberately not involved. */
import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {loadCreatureSkin,creatureClips} from './creatureSkin';
import {makeMatte} from './matteMaterial';

export class StoneGiantModel {
 readonly root=new THREE.Group();
 private mixer?:THREE.AnimationMixer;
 private skinned?:THREE.Object3D;
 private actions=new Map<string,THREE.AnimationAction>();
 private active?:THREE.AnimationAction;
 private disposed=false;
 private wakeAt=-Infinity;
 private provoked?:boolean;
 private lastAttack=-Infinity;
 private fallback=new THREE.Group();
 private materials:THREE.Material[]=[];
 private geometries:THREE.BufferGeometry[]=[];
 constructor(){
  this.root.name='Stone Giant | 6.60 m';
  // Non-emissive temporary silhouette, never a stretched miner or fire guardian.
  const rock=makeMatte(new THREE.MeshStandardMaterial({color:0x857a66,roughness:1}));
  this.materials.push(rock);
  const piece=(x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
   const geo=new THREE.IcosahedronGeometry(1,1);this.geometries.push(geo);
   const mesh=new THREE.Mesh(geo,rock);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;this.fallback.add(mesh);
  };
  piece(0,3.8,0,1.35,1.65,.85);piece(0,5.75,0,.78,.85,.67);
  for(const s of [-1,1]){piece(s*.72,1.25,0,.65,1.35,.67);piece(s*1.65,4.0,0,.78,1.35,.70);piece(s*1.83,2.4,.08,.56,1.02,.58);}
  this.root.add(this.fallback);
  void loadCreatureSkin('stone_giant').then(scene=>{
   if(!scene||this.disposed)return;
   const obj=cloneSkinned(scene);this.skinned=obj;
   obj.traverse(o=>{const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const copies=mats.map(m=>{const c=m.clone();this.materials.push(c);return c;});
    mesh.material=Array.isArray(mesh.material)?copies:copies[0];mesh.castShadow=true;mesh.receiveShadow=true;
   });
   this.mixer=new THREE.AnimationMixer(obj);
   for(const c of creatureClips(scene))this.actions.set(c.name,this.mixer.clipAction(c));
   if(!this.actions.has('Idle')){this.mixer.uncacheRoot(obj);this.mixer=undefined;return;}
   this.fallback.visible=false;this.root.add(obj);this.play('Idle',0);
  });
 }
 private play(name:string,time:number){
  const action=this.actions.get(name)??this.actions.get('Idle');if(!action||!this.mixer)return;
  if(this.active!==action){this.active?.stop();action.reset().play();action.paused=true;this.active=action;}
  action.time=name==='Idle'?THREE.MathUtils.euclideanModulo(time,action.getClip().duration):Math.max(0,Math.min(time,action.getClip().duration-.001));
  this.mixer.update(0);
 }
 pose(time:number,provoked:boolean,yaw:number,windup:number,attackAt:number,hit:number){
  if(this.provoked===false&&provoked)this.wakeAt=time;
  this.provoked=provoked;
  if(provoked){const d=Math.atan2(Math.sin(yaw-this.root.rotation.y),Math.cos(yaw-this.root.rotation.y));this.root.rotation.y+=THREE.MathUtils.clamp(d,-.065,.065);}
  if(time-this.wakeAt<1.93){this.play('Wake',time-this.wakeAt);return;}
  if(windup>0){this.play('Attack',windup*1.48);return;}
  if(attackAt!==this.lastAttack&&Number.isFinite(attackAt))this.lastAttack=attackAt;
  const elapsed=time-attackAt;
  if(elapsed>=0&&elapsed<.65){this.play('Attack',1.40+elapsed);return;}
  if(hit>0.04){this.play('Hit',(1-hit)*.83);return;}
  this.play('Idle',provoked?time*.8:0);
 }
 death(elapsed:number,yaw:number){this.root.rotation.y=yaw;this.play('Death',Math.min(3.03,elapsed));
  if(!this.skinned)this.fallback.rotation.z=Math.min(1,elapsed/3)*Math.PI*.48;
 }
 dispose(){this.disposed=true;this.mixer?.stopAllAction();if(this.skinned){this.mixer?.uncacheRoot(this.skinned);this.skinned.traverse(o=>{if((o as THREE.SkinnedMesh).isSkinnedMesh)(o as THREE.SkinnedMesh).skeleton.dispose();});}this.root.clear();this.materials.forEach(m=>m.dispose());this.geometries.forEach(g=>g.dispose());}
}
