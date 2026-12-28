/** Sculpted models for the creatures: `src/assets/subterraneum/models/<art>.glb`
 * (for example giant_rat.glb). The file needs a skeleton with named bones — body,
 * head, jaw, neck, tail1…tail8, upper_/lower_/foot_ + FL FR BL BR for animals,
 * 1L…4R for spiders (with a tip_ node at the end of each leg), L R for two legs,
 * arm_L/R and forearm_L/R for people; Y up, facing +Z, standing on the floor at
 * the origin, already in game size. The game keeps moving its own joints and the
 * skeleton follows them; other bones play the file's Idle and Attack clips.
 * A missing or unusable file leaves the built figure in place. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {tintMaterial,clamp} from './enemyModelArt';
import {makeMatte} from './matteMaterial';

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/models/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const pixelSkins:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/models/*-px.png',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<string,Promise<THREE.Object3D|null>>();
/** Animation clips that came with a loaded file. */
const clipsOf=new WeakMap<THREE.Object3D,THREE.AnimationClip[]>();
export const creatureClips=(scene:THREE.Object3D)=>clipsOf.get(scene)??[];
/** A closed, unlit eye. */
const SHUT=new THREE.Color(0x1a1210);
export const rememberClips=(scene:THREE.Object3D,clips:THREE.AnimationClip[])=>{clipsOf.set(scene,clips);};
function loadPixelSkin(url:string):Promise<THREE.Texture|null>{
 return new Promise(resolve=>{
  new THREE.TextureLoader().load(url,tex=>{
   tex.colorSpace=THREE.SRGBColorSpace;
   tex.flipY=false;
   tex.magFilter=THREE.NearestFilter;
   tex.minFilter=THREE.NearestFilter;
   tex.generateMipmaps=false;
   tex.needsUpdate=true;
   resolve(tex);
  },undefined,()=>resolve(null));
 });
}
export function loadCreatureSkin(art:string):Promise<THREE.Object3D|null>{
 const url=files[`../assets/subterraneum/models/${art}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(art);
 if(!p){
  const pxUrl=pixelSkins[`../assets/subterraneum/models/${art}-px.png`];
  p=Promise.all([
   new GLTFLoader().loadAsync(url),
   pxUrl?loadPixelSkin(pxUrl):Promise.resolve(null),
  ]).then(([g,pxTex])=>{
   rememberClips(g.scene,g.animations);
   if(pxTex){
    g.scene.traverse(o=>{
     const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined;
     if(m?.isMeshStandardMaterial&&m.name==='skin'){
      m.map?.dispose();
      m.map=pxTex;
      m.normalMap=null;
      m.needsUpdate=true;
     }
    });
   }
   return g.scene as THREE.Object3D;
  }).catch(e=>{console.warn('['+art+'] model file failed to load',e);return null;});
  loaded.set(art,p);
 }
 return p;
}

/** `share` turns a bone only part of the way, for a neck that helps the head.
 * `lift` raises its rest pose (radians): the party looks down on the animals. */
export type SkinJoint={bone:string;source:THREE.Object3D;required?:boolean;share?:number;lift?:number};
export type SkinLeg={rest:THREE.Vector3;foot:THREE.Object3D};
/** `attack` is the seconds into a blow (or below zero), `curl` draws the legs in after death,
 * `fold` turns the knees the other way, for a figure lying on its back,
 * `dead` (0…1) puts out the light of the eyes. */
export type SkinFrame={time?:number;attack?:number;curl?:number;fold?:number;dead?:number};
type Driven={bone:THREE.Object3D;source:THREE.Object3D;bind:THREE.Quaternion;share:number;lift:number};
type Chain={upper:THREE.Object3D;lower:THREE.Object3D;foot:THREE.Object3D;hip:THREE.Vector3;knee:THREE.Vector3;end:THREE.Vector3;tip:THREE.Vector3;footBind:THREE.Quaternion;upperRest:THREE.Quaternion;lowerRest:THREE.Quaternion;leg:SkinLeg};
/** Rotation of a game joint relative to its figure (all joints rest unrotated). */
const turnOf=(o:THREE.Object3D,actor:THREE.Object3D,out=new THREE.Quaternion())=>{out.identity();for(let n:THREE.Object3D|null=o;n&&n!==actor;n=n.parent)out.premultiply(n.quaternion);return out;};

export class SkinRig{
 readonly container=new THREE.Group();
 private driven:Driven[]=[];private chains:Chain[]=[];private materials:THREE.MeshStandardMaterial[]=[];
 /** Geometry this figure changed for itself; everything else belongs to the cached file. */
 private owned:THREE.BufferGeometry[]=[];
 private lifeless=0;
 private mixer?:THREE.AnimationMixer;private actions=new Map<string,THREE.AnimationAction>();private playing?:THREE.AnimationAction;
 private body!:{bone:THREE.Object3D;source:THREE.Object3D;at:THREE.Vector3};
 /** Matrix of a node in the skin's own space. */
 private matrix(o:THREE.Object3D,out=new THREE.Matrix4()){out.identity();for(let n:THREE.Object3D|null=o;n&&n!==this.container;n=n.parent){n.updateMatrix();out.premultiply(n.matrix);}return out;}
 private at(o:THREE.Object3D){return new THREE.Vector3().setFromMatrixPosition(this.matrix(o));}
 private spin(o:THREE.Object3D){const q=new THREE.Quaternion();this.matrix(o).decompose(new THREE.Vector3(),q,new THREE.Vector3());return q;}
 private setSpin(o:THREE.Object3D,q:THREE.Quaternion){const parent=o.parent&&o.parent!==this.container?this.spin(o.parent):new THREE.Quaternion();o.quaternion.copy(parent.invert().multiply(q));}
 private play(name:string,time:number){
  const action=this.actions.get(name)??this.actions.get('Idle');if(!this.mixer||!action)return;
  if(this.playing!==action){this.playing?.stop();action.reset().play();this.playing=action;}
  action.time=THREE.MathUtils.euclideanModulo(time,action.getClip().duration);this.mixer.update(0);
 }

 /** `size` is the scale of the game figure the skeleton will stand in. */
 static bind(scene:THREE.Object3D,joints:SkinJoint[],legNames:string[],legs:SkinLeg[],size=new THREE.Vector3(1,1,1)):SkinRig|string{
  const rig=new SkinRig(),copy=cloneSkinned(scene);rig.container.name='model from file';rig.container.add(copy);
  const find=(n:string)=>copy.getObjectByName(n);
  const missing=joints.filter(j=>j.required&&!find(j.bone)).map(j=>j.bone);
  for(const s of legNames)for(const part of ['upper_','lower_','foot_'])if(!find(part+s))missing.push(part+s);
  if(missing.length)return 'missing bones '+missing.join(', ');
  // The files are exported with the mouth open; the first Idle frame is the rest pose.
  const clips=clipsOf.get(scene);
  if(clips?.length){rig.mixer=new THREE.AnimationMixer(copy);for(const c of clips)rig.actions.set(c.name,rig.mixer.clipAction(c));rig.play('Idle',0);}
  // Parents before children, so each bone is set inside its parent's new pose.
  const depth=(o:THREE.Object3D)=>{let d=0;for(let n=o.parent;n;n=n.parent)d++;return d;};
  for(const j of joints){const bone=find(j.bone);if(!bone)continue;
   if(j.bone==='body')rig.body={bone,source:j.source,at:rig.at(bone)};
   rig.driven.push({bone,source:j.source,bind:rig.spin(bone),share:j.share??1,lift:j.lift??0});
  }
  if(!rig.body)return 'missing bones body';
  rig.driven.sort((a,b)=>depth(a.bone)-depth(b.bone));
  // Legs are matched by where the feet stand, so left/right naming cannot swap them.
  const chains=legNames.map(s=>{const upper=find('upper_'+s)!,lower=find('lower_'+s)!,foot=find('foot_'+s)!,end=rig.at(foot),tip=find('tip_'+s);
   return {upper,lower,foot,hip:rig.at(upper),knee:rig.at(lower),end,tip:tip?rig.at(tip):end.clone(),footBind:rig.spin(foot),upperRest:upper.quaternion.clone(),lowerRest:lower.quaternion.clone()};});
  const free=[...chains];
  for(const leg of legs){
   if(!free.length)break;
   const far=(c:typeof chains[number])=>Math.hypot(c.tip.x-leg.rest.x*size.x,c.tip.z-leg.rest.z*size.z);
   free.sort((a,b)=>far(a)-far(b));
   rig.chains.push({...free.shift()!,leg});
  }
  copy.traverse(o=>{const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;mesh.castShadow=true;mesh.frustumCulled=false;
   const own=(m:THREE.Material)=>{const c=m.clone() as THREE.MeshStandardMaterial;
    if(c.isMeshStandardMaterial){
     // Crisp nearest-neighbor filtering harmonizes every 3D creature with Vít's pixel art.
     if(c.map){
      c.map.magFilter=THREE.NearestFilter;
      c.map.minFilter=THREE.NearestFilter;
      c.map.generateMipmaps=false;
      c.map.needsUpdate=true;
      c.emissiveMap=c.map;c.emissive.setRGB(1,1,1);c.emissiveIntensity=.19;
     }
     else if(c.vertexColors){c.emissive.setRGB(1,1,1);c.emissiveIntensity=.15;
      c.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;');};
      c.customProgramCacheKey=()=>'creature-coat-v1';
     }
     // Everything is matte; only the eyes keep their glint.
     if(c.name!=='eye')makeMatte(c);
    }
    rig.materials.push(c);return c;};
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(own):own(mesh.material);
  });
  return rig;
 }

 /** Tames protruding yellow teeth on canine coat meshes so idle mouths look natural, not cartoonish. */
 refineCoat(tint=0.78){
  this.container.traverse(o=>{
   const mesh=o as THREE.SkinnedMesh;
   if(!mesh.isSkinnedMesh)return;
   const mat=mesh.material as THREE.MeshStandardMaterial;
   if(mat?.name!=='coat')return;
   const col=mesh.geometry.getAttribute('color');
   if(!col)return;
   const geo=mesh.geometry.clone();
   const c=geo.getAttribute('color') as THREE.BufferAttribute;
   const pos=geo.getAttribute('position') as THREE.BufferAttribute;
   for(let i=0;i<c.count;i++){
    const r=c.getX(i),g=c.getY(i),b=c.getZ(i);
    // Bright yellowish tooth vertices: mute slightly into weathered ivory & pull slightly inward
    if(r>0.28&&g>0.18&&r>b*1.6){
     c.setXYZ(i,r*tint,g*tint*0.92,b*tint*0.85);
     pos.setXYZ(i,pos.getX(i)*0.86,pos.getY(i),pos.getZ(i)*0.96);
    }
   }
   c.needsUpdate=true;
   pos.needsUpdate=true;
   mesh.geometry=geo;this.owned.push(geo);
  });
 }

 /** Hides the built figure and takes its place (and its shadow setting). */
 attach(actor:THREE.Object3D,keep:readonly THREE.Object3D[]=[]){
  let cast:boolean|undefined;
  actor.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh||keep.includes(m))return;cast??=m.castShadow;m.visible=false;});
  this.container.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=cast??true;});
  this.container.scale.set(1/actor.scale.x,1/actor.scale.y,1/actor.scale.z);
  actor.add(this.container);
 }

 /** Call after the built figure has been posed. */
 sync(actor:THREE.Object3D,frame:SkinFrame={}){
  const q=new THREE.Quaternion(),body=this.body,scale=actor.scale,curl=clamp(frame.curl??0),side=new THREE.Vector3(1,0,0);
  this.lifeless=clamp(frame.dead??0);
  if(frame.attack!==undefined&&frame.attack>=0)this.play('Attack',frame.attack);else this.play('Idle',frame.time??0);
  for(const c of this.chains){c.upper.quaternion.copy(c.upperRest);c.lower.quaternion.copy(c.lowerRest);}
  for(const d of this.driven){
   if(d.bone===body.bone){
    const at=body.at.clone().applyQuaternion(turnOf(body.source,actor,q)).add(body.source.position.clone().multiply(scale));
    const parent=body.bone.parent&&body.bone.parent!==this.container?this.matrix(body.bone.parent):new THREE.Matrix4();
    body.bone.position.copy(at.applyMatrix4(parent.invert()));
   }
   turnOf(d.source,actor,q);if(d.share<1)q.slerp(new THREE.Quaternion(),1-d.share);
   // A dead head lies down again.
   if(d.lift)q.multiply(new THREE.Quaternion().setFromAxisAngle(side,-d.lift*(1-clamp(curl*2))));
   this.setSpin(d.bone,q.multiply(d.bind));
  }
  const lean=turnOf(body.source,actor);
  // In a leap the paws come along with the body, so the legs are not drawn out into sheets.
  const carry=body.source.position.clone().multiply(scale).multiplyScalar(.6*clamp(actor.position.y/.2));carry.y=0;
  for(const c of this.chains){
   const hip=this.at(c.upper),tip=c.tip.clone().add(c.leg.foot.position.clone().sub(c.leg.rest).multiply(scale));
   if(!curl)tip.add(carry);
   if(curl){tip.x+=(hip.x-tip.x)*.45*curl;tip.z+=(hip.z-tip.z)*.45*curl;tip.y+=.08*curl;}
   // The last bone turns with the game foot; its joint sits that far back from the tip.
   const turn=turnOf(c.leg.foot,actor),target=tip.sub(c.tip.clone().sub(c.end).applyQuaternion(turn));
   const L1=c.knee.distanceTo(c.hip),L2=c.end.distanceTo(c.knee);
   const axis=target.clone().sub(hip),distance=clamp(axis.length(),Math.abs(L1-L2)+.001,L1+L2-.0001);axis.normalize();
   // The knee keeps bending the way the sculpture was built.
   const line=c.end.clone().sub(c.hip).normalize(),out=c.knee.clone().sub(c.hip);out.addScaledVector(line,-out.dot(line)).applyQuaternion(lean);
   if(frame.fold){const under=out.clone();under.y=-Math.abs(under.y);out.lerp(under,clamp(frame.fold));}
   out.addScaledVector(axis,-out.dot(axis));if(out.lengthSq()<1e-8)out.set(0,0,1).addScaledVector(axis,-axis.z);out.normalize();
   const along=(L1*L1-L2*L2+distance*distance)/(2*distance),knee=hip.clone().addScaledVector(axis,along).addScaledVector(out,Math.sqrt(Math.max(0,L1*L1-along*along)));
   this.aim(c.upper,c.lower,knee.clone().sub(hip));
   this.aim(c.lower,c.foot,hip.clone().addScaledVector(axis,distance).sub(this.at(c.lower)));
   this.setSpin(c.foot,turn.multiply(c.footBind));
  }
 }
 /** Turns `bone` so that its child lies in the wanted direction. */
 private aim(bone:THREE.Object3D,child:THREE.Object3D,wanted:THREE.Vector3){
  const now=this.at(child).sub(this.at(bone));
  this.setSpin(bone,new THREE.Quaternion().setFromUnitVectors(now.normalize(),wanted.normalize()).multiply(this.spin(bone)));
 }
 /** Lights the eyes, so a face reads from across a dark cellar. */
 eyes(colour:number){
  for(const m of this.materials)if(m.name==='eye'){m.vertexColors=false;m.color.setHex(colour);m.emissive.setHex(colour);m.emissiveIntensity=.55;m.userData.glow=colour;
   // Lit eyes have their own colour, not the file's vertex colours.
   m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=>'creature-eye-lit-v1';m.needsUpdate=true;}
 }
 tint(c:THREE.Color,e:THREE.Color,emission:number,opacity:number){
  for(const m of this.materials){
   // The game's tint is made for painted figures; keep the file's own colour under it.
   const base=(m.userData.base??=m.color.clone()) as THREE.Color,own=base.clone().multiply(c);
   tintMaterial(m,own,e,Math.max(.17,emission+.065),opacity);
   // Lit eyes keep their own light whatever the figure is tinted.
   if(m.userData.glow!==undefined){m.emissive.setHex(m.userData.glow);m.emissiveIntensity=.55*(1-this.lifeless);m.color.lerp(SHUT,.92*this.lifeless);}
  }
 }
 /** Geometry and textures belong to the cached file and are reused. */
 dispose(){this.mixer?.stopAllAction();this.owned.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.container.traverse(o=>{if((o as THREE.SkinnedMesh).isSkinnedMesh)(o as THREE.SkinnedMesh).skeleton.dispose();});this.container.removeFromParent();}
}
