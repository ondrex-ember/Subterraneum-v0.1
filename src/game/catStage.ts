import * as THREE from 'three';
import type {CatPose} from './catPowers';
import {CELL_SIZE} from './gothicVaultGeo';

/** Puts Felis where a power needs her for one frame and gives her back to her own walk after it. The model stays untouched. */
export class CatStage {
 private readonly at=new THREE.Vector3();private readonly turn=new THREE.Euler();private readonly size=new THREE.Vector3();
 private shown=false;private held=false;
 private mats:THREE.MeshLambertMaterial[]|null=null;
 constructor(private readonly root:THREE.Object3D){}
 private materials():THREE.MeshLambertMaterial[]{
  if(this.mats)return this.mats;
  const out=new Set<THREE.MeshLambertMaterial>();
  this.root.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshLambertMaterial)out.add(o.material);});
  return this.mats=[...out];
 }
 private fade(opacity:number):void{
  const see=opacity<.99;
  for(const m of this.materials()){if(m.transparent!==see){m.transparent=see;m.needsUpdate=true;}m.opacity=see?opacity:1;}
 }
 enter(pose:CatPose|null,hidden:boolean):void{
  if(this.mats)this.fade(pose?.opacity??1);
  if(!pose&&!hidden)return;
  this.held=true;this.at.copy(this.root.position);this.turn.copy(this.root.rotation);this.size.copy(this.root.scale);this.shown=this.root.visible;
  if(hidden||!pose){this.root.visible=false;return;}
  this.root.visible=pose.opacity>.03;
  this.root.position.set(pose.x*CELL_SIZE,pose.lift,pose.y*CELL_SIZE);
  this.root.rotation.set(pose.pitch,Math.PI/2-pose.yaw,0,'YXZ');
  this.root.scale.copy(this.size).multiplyScalar(pose.scale);
  this.fade(pose.opacity);
  // The eyes are the only part with an amber glow; the model sets it again every frame
  for(const m of this.materials())if(m.emissive.r>.1)m.emissiveIntensity*=pose.eyes;
 }
 leave():void{
  if(!this.held)return;
  this.held=false;this.root.position.copy(this.at);this.root.rotation.copy(this.turn);this.root.scale.copy(this.size);this.root.visible=this.shown;
 }
}

/** The scribe's body while he is elsewhere: a man in a cowl with a staff and a torch, seen from a cat's height. */
export function createEmptyBody():THREE.Group{
 const g=new THREE.Group(),mat=(color:number,emissive=0x000000,k=0)=>new THREE.MeshLambertMaterial({color,flatShading:true,emissive,emissiveIntensity:k});
 const cloth=mat(0x4a3626),dark=mat(0x1b130d),skin=mat(0x9a7452),wood=mat(0x5e4128),rope=mat(0xa58c5e);
 const add=(geo:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,rx=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,0,rz);g.add(o);return o;};
 add(new THREE.CylinderGeometry(.2,.36,1.18,9),cloth,0,.62,0);
 add(new THREE.CylinderGeometry(.13,.27,.3,9),cloth,0,1.34,0);
 add(new THREE.CylinderGeometry(.262,.272,.05,9),rope,0,.92,0);add(new THREE.CylinderGeometry(.014,.014,.42,5),rope,.1,.72,.29,-.08);
 const hood=add(new THREE.SphereGeometry(.185,9,7),cloth,0,1.6,-.015);hood.scale.set(1,1.18,1.05);
 add(new THREE.SphereGeometry(.128,8,6),dark,0,1.585,.082);add(new THREE.SphereGeometry(.088,8,6),skin,0,1.555,.118);
 for(const s of [-1,1]){add(new THREE.CylinderGeometry(.062,.098,.52,7),cloth,s*.27,1.16,.1,-.55,s*.2);add(new THREE.SphereGeometry(.048,6,5),skin,s*.31,.95,.27);add(new THREE.BoxGeometry(.11,.07,.25),dark,s*.11,.035,.13);}
 add(new THREE.CylinderGeometry(.019,.024,1.86,6),wood,-.33,.93,.29);
 add(new THREE.CylinderGeometry(.03,.022,.56,6),wood,.33,1.12,.33);
 const flame=add(new THREE.ConeGeometry(.075,.26,7),mat(0xffb24a,0xff8a24,1.4),.33,1.52,.33);flame.name='body_flame';
 g.visible=false;
 return g;
}
