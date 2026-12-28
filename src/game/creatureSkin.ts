/** Optional sculpted models for the cave creatures:
 * `src/assets/subterraneum/models/<art>.glb` (for example giant_rat.glb).
 * The file needs a skeleton with named bones — body, head, jaw, tail1…tail4,
 * upper_/lower_/foot_ + FL FR BL BR for animals (L R for two legs), arm_L/R and
 * forearm_L/R for people; Y up, facing +Z, standing on the floor at the origin.
 * The game keeps moving its own joints and the skeleton follows them.
 * A missing or unusable file leaves the built figure in place. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {tintMaterial,clamp} from './enemyModelArt';

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/models/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<string,Promise<THREE.Object3D|null>>();
export function loadCreatureSkin(art:string):Promise<THREE.Object3D|null>{
 const url=files[`../assets/subterraneum/models/${art}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(art);
 if(!p){p=new GLTFLoader().loadAsync(url).then(g=>g.scene as THREE.Object3D).catch(e=>{console.warn('['+art+'] model file failed to load',e);return null;});loaded.set(art,p);}
 return p;
}

export type SkinJoint={bone:string;source:THREE.Object3D;required?:boolean};
export type SkinLeg={rest:THREE.Vector3;foot:THREE.Object3D};
type Driven={bone:THREE.Object3D;source:THREE.Object3D;bind:THREE.Quaternion};
type Chain={upper:THREE.Object3D;lower:THREE.Object3D;foot:THREE.Object3D;hip:THREE.Vector3;knee:THREE.Vector3;end:THREE.Vector3;footBind:THREE.Quaternion;leg:SkinLeg};
/** Rotation of a game joint relative to its figure (all joints rest unrotated). */
const turnOf=(o:THREE.Object3D,actor:THREE.Object3D,out=new THREE.Quaternion())=>{out.identity();for(let n:THREE.Object3D|null=o;n&&n!==actor;n=n.parent)out.premultiply(n.quaternion);return out;};

export class SkinRig{
 readonly container=new THREE.Group();
 private driven:Driven[]=[];private chains:Chain[]=[];private materials:THREE.MeshStandardMaterial[]=[];
 private body!:{bone:THREE.Object3D;source:THREE.Object3D;at:THREE.Vector3};
 /** Matrix of a node in the skin's own space. */
 private matrix(o:THREE.Object3D,out=new THREE.Matrix4()){out.identity();for(let n:THREE.Object3D|null=o;n&&n!==this.container;n=n.parent){n.updateMatrix();out.premultiply(n.matrix);}return out;}
 private at(o:THREE.Object3D){return new THREE.Vector3().setFromMatrixPosition(this.matrix(o));}
 private spin(o:THREE.Object3D){const q=new THREE.Quaternion();this.matrix(o).decompose(new THREE.Vector3(),q,new THREE.Vector3());return q;}
 private setSpin(o:THREE.Object3D,q:THREE.Quaternion){const parent=o.parent&&o.parent!==this.container?this.spin(o.parent):new THREE.Quaternion();o.quaternion.copy(parent.invert().multiply(q));}

 static bind(scene:THREE.Object3D,joints:SkinJoint[],legNames:string[],legs:SkinLeg[]):SkinRig|string{
  const rig=new SkinRig(),copy=cloneSkinned(scene);rig.container.name='model from file';rig.container.add(copy);
  const find=(n:string)=>copy.getObjectByName(n);
  const missing=joints.filter(j=>j.required&&!find(j.bone)).map(j=>j.bone);
  for(const s of legNames)for(const part of ['upper_','lower_','foot_'])if(!find(part+s))missing.push(part+s);
  if(missing.length)return 'missing bones '+missing.join(', ');
  // Parents before children, so each bone is set inside its parent's new pose.
  const depth=(o:THREE.Object3D)=>{let d=0;for(let n=o.parent;n;n=n.parent)d++;return d;};
  for(const j of joints){const bone=find(j.bone);if(!bone)continue;
   if(j.bone==='body')rig.body={bone,source:j.source,at:rig.at(bone)};
   rig.driven.push({bone,source:j.source,bind:rig.spin(bone)});
  }
  if(!rig.body)return 'missing bones body';
  rig.driven.sort((a,b)=>depth(a.bone)-depth(b.bone));
  // Legs are matched by where the feet stand, so left/right naming cannot swap them.
  const chains=legNames.map(s=>{const upper=find('upper_'+s)!,lower=find('lower_'+s)!,foot=find('foot_'+s)!;return {upper,lower,foot,hip:rig.at(upper),knee:rig.at(lower),end:rig.at(foot),footBind:rig.spin(foot)};});
  const free=[...chains];
  for(const leg of legs){
   if(!free.length)break;
   const far=(c:typeof chains[number])=>Math.hypot(c.end.x-leg.rest.x,c.end.z-leg.rest.z);
   free.sort((a,b)=>far(a)-far(b));
   rig.chains.push({...free.shift()!,leg});
  }
  copy.traverse(o=>{const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.frustumCulled=false;
   const own=(m:THREE.Material)=>{const c=m.clone() as THREE.MeshStandardMaterial;
    // Readable in the dark, like the painted figures.
    if(c.isMeshStandardMaterial&&c.map){c.emissiveMap=c.map;c.emissive.setRGB(1,1,1);c.emissiveIntensity=.17;}
    rig.materials.push(c);return c;};
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(own):own(mesh.material);
  });
  return rig;
 }

 /** Call after the built figure has been posed. */
 sync(actor:THREE.Object3D){
  const q=new THREE.Quaternion(),body=this.body,scale=actor.scale;
  for(const d of this.driven){
   if(d.bone===body.bone){
    const at=body.at.clone().applyQuaternion(turnOf(body.source,actor,q)).add(body.source.position.clone().multiply(scale));
    const parent=body.bone.parent&&body.bone.parent!==this.container?this.matrix(body.bone.parent):new THREE.Matrix4();
    body.bone.position.copy(at.applyMatrix4(parent.invert()));
   }
   this.setSpin(d.bone,turnOf(d.source,actor,q).multiply(d.bind));
  }
  const lean=turnOf(body.source,actor);
  for(const c of this.chains){
   const hip=this.at(c.upper),target=c.end.clone().add(c.leg.foot.position.clone().sub(c.leg.rest).multiply(scale));
   const L1=c.knee.distanceTo(c.hip),L2=c.end.distanceTo(c.knee);
   const axis=target.clone().sub(hip),distance=clamp(axis.length(),Math.abs(L1-L2)+.001,L1+L2-.0001);axis.normalize();
   // The knee keeps bending the way the sculpture was built.
   const line=c.end.clone().sub(c.hip).normalize(),out=c.knee.clone().sub(c.hip);out.addScaledVector(line,-out.dot(line)).applyQuaternion(lean);
   out.addScaledVector(axis,-out.dot(axis));if(out.lengthSq()<1e-8)out.set(0,0,1).addScaledVector(axis,-axis.z);out.normalize();
   const along=(L1*L1-L2*L2+distance*distance)/(2*distance),knee=hip.clone().addScaledVector(axis,along).addScaledVector(out,Math.sqrt(Math.max(0,L1*L1-along*along)));
   this.aim(c.upper,c.lower,knee.clone().sub(hip));
   this.aim(c.lower,c.foot,hip.clone().addScaledVector(axis,distance).sub(this.at(c.lower)));
   this.setSpin(c.foot,turnOf(c.leg.foot,actor,q).multiply(c.footBind));
  }
 }
 /** Turns `bone` so that its child lies in the wanted direction. */
 private aim(bone:THREE.Object3D,child:THREE.Object3D,wanted:THREE.Vector3){
  const now=this.at(child).sub(this.at(bone));
  this.setSpin(bone,new THREE.Quaternion().setFromUnitVectors(now.normalize(),wanted.normalize()).multiply(this.spin(bone)));
 }
 tint(c:THREE.Color,e:THREE.Color,emission:number,opacity:number){
  for(const m of this.materials){
   // The game's tint is made for painted figures; keep the file's own colour under it.
   const base=(m.userData.base??=m.color.clone()) as THREE.Color,own=base.clone().multiply(c);
   tintMaterial(m,own,e,Math.max(.17,emission+.065),opacity);
  }
 }
 /** Geometry and textures belong to the cached file and are reused. */
 dispose(){this.materials.forEach(m=>m.dispose());this.container.traverse(o=>{if((o as THREE.SkinnedMesh).isSkinnedMesh)(o as THREE.SkinnedMesh).skeleton.dispose();});this.container.removeFromParent();}
}
