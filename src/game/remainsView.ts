/** Plays a death on an enemy's own figure and then keeps what is left of it. The fall
 * moves the figure's parts for good, so a figure that has fallen is never reused. */
import * as THREE from 'three';
import {DEATH_TIMING,deathFade,deathKind,type DeathKind} from './deathTiming';
import {createAsh,createDust,createEctoplasm,type RemainsFx} from './remainsModels';
import {CELL_SIZE} from './gothicVaultGeo';
import type {Remains} from './remains';

export type FallingModel={root:THREE.Object3D;fall(t:number):void;appearance(color:THREE.Color,emissive:THREE.Color,intensity:number,opacity?:number):void};
export type Death={kind:DeathKind;id:string;start:number;from:THREE.Vector3;to:THREE.Vector3;
 left?:RemainsFx;dust?:RemainsFx;posed:number;fitted:number;glow:number};

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ramp=(t:number,a:number,b:number)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
/** Long ago: the figure is shown as it came to rest. */
export const SETTLED=-1000;

/** `start` is the moment of the killing blow, or SETTLED. `from` is where he stood. */
export function createDeath(parent:THREE.Group,r:Remains,start:number,from:THREE.Vector3,glow:number):Death{
 const kind=deathKind(r),death:Death={kind,id:r.id,start,from:from.clone(),
  to:new THREE.Vector3((r.x+.5)*CELL_SIZE,0,(r.y+.5)*CELL_SIZE),posed:-Infinity,fitted:0,glow};
 if(kind==='guardian')death.left=createAsh(r.id);
 else if(kind==='wraith')death.left=createEctoplasm(r.id);
 if(death.left)parent.add(death.left.root);
 // A spirit has no weight to raise dust with.
 if(start!==SETTLED&&kind!=='wraith'){death.dust=createDust(r.id,kind==='spider'?.35:kind==='rat'||kind==='toad'?.6:.85);parent.add(death.dust.root);}
 return death;
}
export function disposeDeath(death:Death){death.left?.dispose();death.dust?.dispose();}

const tone=new THREE.Color(),white=new THREE.Color(0xffffff),dead=new THREE.Color(0xc4bcb4),struck=new THREE.Color(0xeed4b9),warm=new THREE.Color(0xffbd86),glow=new THREE.Color();

export function updateDeath(death:Death,group:THREE.Group,model:FallingModel,shadow:THREE.Mesh,time:number){
 const s=time-death.start,{impact,end}=DEATH_TIMING[death.kind],t=clamp(s/end);
 group.position.copy(death.from).lerp(death.to,ramp(s,0,.55));
 // At rest it is posed now and then only: often enough for a model that loads late.
 if(s<end+.15||time-death.posed>.6){
  death.posed=time;
  model.fall(t);
  const flash=clamp(1-s/.22);
  tone.copy(white).lerp(dead,ramp(s,.25,end)).lerp(struck,flash);
  glow.copy(white).lerp(warm,flash);
  const solid=deathFade(death.kind,t);
  model.appearance(tone,glow,death.glow+.4*flash,solid);
  model.root.visible=solid>0;
 }
 death.left?.update(s,time);
 death.dust?.update(s-impact,time);
 const material=shadow.material as THREE.MeshBasicMaterial;
 material.opacity=death.kind==='wraith'?.5*(1-ramp(t,.35,.9)):THREE.MathUtils.lerp(.9,death.kind==='guardian'?.5:.6,ramp(s,.2,end));
 // Once it lies still the contact shadow is fitted under it (again, in case a model came late).
 if(death.kind!=='wraith'&&s>=end&&(death.fitted===0||death.fitted<3&&s>end+death.fitted*1.2)){
  death.fitted++;fitShadow(group,model.root,shadow);
 }
}

const box=new THREE.Box3(),part=new THREE.Box3(),size=new THREE.Vector3(),middle=new THREE.Vector3();
function fitShadow(group:THREE.Group,figure:THREE.Object3D,shadow:THREE.Mesh){
 group.updateMatrixWorld(true);box.makeEmpty();
 figure.traverseVisible(o=>{
  const mesh=o as THREE.Mesh&{isSkinnedMesh?:boolean;isInstancedMesh?:boolean;boundingBox?:THREE.Box3|null;computeBoundingBox?():void};
  if(!mesh.isMesh)return;
  if(mesh.isSkinnedMesh||mesh.isInstancedMesh){mesh.computeBoundingBox!();part.copy(mesh.boundingBox!);}
  else{if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();part.copy(mesh.geometry.boundingBox!);}
  box.union(part.applyMatrix4(mesh.matrixWorld));
 });
 if(box.isEmpty())return;
 box.getSize(size);box.getCenter(middle);
 const plane=(shadow.geometry as THREE.PlaneGeometry).parameters;
 shadow.rotation.set(0,0,0);
 shadow.scale.set(THREE.MathUtils.clamp(size.x*1.05,.3,2.2)/plane.width,1,THREE.MathUtils.clamp(size.z*1.05,.3,2.2)/plane.height);
 shadow.position.set(middle.x-group.position.x,.016,middle.z-group.position.z);
}
