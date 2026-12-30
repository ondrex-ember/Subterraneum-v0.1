import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {HERO,HERO_STAND} from './hero';
import {makeMatte} from './matteMaterial';
import {createWeaponMaterial,staffVoxels,VOXEL} from './voxelWeapons';
import {createWorldTorch,TORCH_GRIP} from './worldTorch';

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/characters/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const SHADE=.72;
let loading:Promise<GLTF|null>|undefined;

/** The scribe's file, read once. Null where there is none or it cannot be read; the plain figure then stays. */
export function loadHero():Promise<GLTF|null>{
 if(loading)return loading;
 const url=files[`../assets/subterraneum/characters/${HERO.model}`];
 if(!url)return Promise.resolve(null);
 return loading=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>{
  // Painted for a studio: taken down a little, or the pale tunic outshines the candle-lit walls
  g.scene.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined;if(m?.isMeshStandardMaterial){makeMatte(m);m.color.setScalar(SHADE);}});
  return g;
 }).catch(e=>{console.warn('[scribe] figure failed to load',e);return null;});
}

export interface HeroFigure{
 readonly root:THREE.Object3D;
 /** The flame of his torch, for this moment. */
 update(time:number,lit:boolean):void;
 dispose():void;
}

const FINGERS=['Index','Middle','Ring','Pinky'],CURL=[.95,1.15,.85];

/** Turns a bone by a rotation given in the world. */
function spin(bone:THREE.Object3D,by:THREE.Quaternion):void{
 const parent=bone.parent!.getWorldQuaternion(new THREE.Quaternion());
 bone.quaternion.premultiply(parent).premultiply(by).premultiply(parent.invert());
 bone.updateWorldMatrix(false,true);
}
const place=(o:THREE.Object3D)=>o.getWorldPosition(new THREE.Vector3());

/** Brings one arm round so that the fist closes on a shaft at `grip` running along `axis`. */
function hold(figure:THREE.Object3D,side:'Left'|'Right',grip:THREE.Vector3,axis:THREE.Vector3):THREE.Object3D{
 const bone=(name:string)=>{const found=figure.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(`mixamorig:${side}${name}`));if(!found)throw new Error(`The scribe has no bone ${side}${name}.`);return found;};
 const arm=bone('Arm'),fore=bone('ForeArm'),hand=bone('Hand'),out=side==='Left'?1:-1;
 // The fist: thumb up the shaft, knuckles forward and a little inward, palm towards the body
 const up=axis.clone().normalize(),ahead=new THREE.Vector3(-out*.25,0,1);ahead.addScaledVector(up,-ahead.dot(up)).normalize();
 const palm=new THREE.Vector3().crossVectors(ahead,up).multiplyScalar(out);
 const wrist=grip.clone().addScaledVector(ahead,-.085).addScaledVector(palm,-.03);
 // Two bones to a point; the elbow goes out and back
 const shoulder=place(arm),elbow=place(fore),a=elbow.distanceTo(shoulder),b=place(hand).distanceTo(elbow);
 const way=wrist.clone().sub(shoulder),far=THREE.MathUtils.clamp(way.length(),Math.abs(a-b)+1e-3,a+b-1e-3);way.normalize();
 const cos=THREE.MathUtils.clamp((a*a+far*far-b*b)/(2*a*far),-1,1),bend=new THREE.Vector3(out*.3,-.6,-.7);
 bend.addScaledVector(way,-bend.dot(way)).normalize();
 const knee=shoulder.clone().addScaledVector(way,a*cos).addScaledVector(bend,a*Math.sqrt(1-cos*cos));
 spin(arm,new THREE.Quaternion().setFromUnitVectors(elbow.sub(shoulder).normalize(),knee.sub(shoulder).normalize()));
 const bent=place(fore),reach=shoulder.clone().addScaledVector(way,far);
 spin(fore,new THREE.Quaternion().setFromUnitVectors(place(hand).sub(bent).normalize(),reach.sub(bent).normalize()));
 // The turn of the hand; half of its twist is taken by the forearm, or the wrist would wring
 const turnHand=()=>{
  const at=place(hand),f=place(bone('HandMiddle1')).sub(at).normalize(),t=place(bone('HandThumb1')).sub(at);
  t.addScaledVector(f,-t.dot(f)).normalize();
  const now=new THREE.Matrix4().makeBasis(f,t,new THREE.Vector3().crossVectors(f,t));
  const want=new THREE.Matrix4().makeBasis(ahead,up,new THREE.Vector3().crossVectors(ahead,up));
  return new THREE.Quaternion().setFromRotationMatrix(want.multiply(now.transpose()));
 };
 const line=place(hand).sub(place(fore)).normalize(),need=turnHand(),dot=line.dot(new THREE.Vector3(need.x,need.y,need.z));
 const twist=new THREE.Quaternion(line.x*dot,line.y*dot,line.z*dot,need.w).normalize();
 if(twist.w<0)twist.set(-twist.x,-twist.y,-twist.z,-twist.w);
 spin(fore,new THREE.Quaternion().slerp(twist,.6));
 spin(hand,turnHand());
 // Fingers round the shaft
 const close=new THREE.Vector3().crossVectors(ahead,palm).normalize();
 for(const finger of FINGERS)CURL.forEach((angle,i)=>spin(bone(`Hand${finger}${i+1}`),new THREE.Quaternion().setFromAxisAngle(close,angle)));
 const wrap=new THREE.Vector3().crossVectors(up,palm).normalize();
 for(const i of [2,3])spin(bone(`HandThumb${i}`),new THREE.Quaternion().setFromAxisAngle(wrap,.45));
 return hand;
}

/** A copy of the scribe standing with the torch in his right hand and the staff in his left. The staff and the torch are
 * carried by the hand bones, so whatever moves him later takes them along. */
export function dressHero(gltf:GLTF):HeroFigure{
 const figure=cloneSkinned(gltf.scene),root=new THREE.Group();root.name='scribe';root.add(figure);
 const skeletons=new Set<THREE.Skeleton>();
 figure.traverse(o=>{const mesh=o as THREE.SkinnedMesh;if(!mesh.isMesh)return;mesh.frustumCulled=false;if(mesh.isSkinnedMesh)skeletons.add(mesh.skeleton);});
 const clip=THREE.AnimationClip.findByName(gltf.animations,HERO_STAND.clip);
 if(clip){const mixer=new THREE.AnimationMixer(figure);mixer.clipAction(clip).play();mixer.setTime(HERO_STAND.at);}
 root.updateMatrixWorld(true);
 const vector=(v:number[])=>new THREE.Vector3(v[0],v[1],v[2]),up=new THREE.Vector3(0,1,0);
 const iron=createWeaponMaterial();

 const torch=createWorldTorch(iron),lit=HERO_STAND.torch,along=vector(lit.axis).normalize(),grip=vector(lit.grip);
 torch.root.quaternion.setFromUnitVectors(up,along);
 torch.root.position.copy(grip).addScaledVector(along,-TORCH_GRIP);
 const right=hold(figure,'Right',grip,along);

 const stick=HERO_STAND.staff,lean=vector(stick.axis).normalize(),fist=vector(stick.grip);
 // The golden staff with a longer shaft: its foot rests on the ground, its iron head is at `length`
 const foot=Math.round(43-stick.length/VOXEL),staff=new THREE.Mesh(staffVoxels(foot).geometry(VOXEL),iron);
 staff.name='staff';staff.quaternion.setFromUnitVectors(up,lean);
 staff.position.copy(fist).addScaledVector(lean,-fist.y/lean.y-(foot-.5)*VOXEL);
 const left=hold(figure,'Left',fist,lean);

 root.add(torch.root,staff);root.updateMatrixWorld(true);
 right.attach(torch.root);left.attach(staff);
 return {
  root,
  update:(time,alight)=>torch.update(time,alight),
  dispose(){
   root.removeFromParent();
   torch.dispose();staff.geometry.dispose();iron.dispose();
   // The body's mesh and paint are shared by every copy and stay with the file
   for(const s of skeletons)s.dispose();
  },
 };
}
