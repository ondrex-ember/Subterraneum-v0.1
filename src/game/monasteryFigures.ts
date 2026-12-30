/** The brothers in the refectory: the author's sculpts, cut down with their colour and folds baked
 * into textures. They are there only to be seen: no rules, no square of their own and nothing of them
 * in a save.
 * Abbot Bernard sits in his great chair and now and then walks a round of the hall (bernardRound.ts).
 * His sculpt has a skeleton, the clips of standing, walking and sitting and a second shape of the habit
 * folded over the seat; while he sits, his staff leans on the wall and his book lies on the table.
 * A brother not yet named walks the hall, deep in thought (monasteryWalk.ts). His sculpt has no
 * skeleton: the pace is in the sway of the body and in the lower folds and shoes, which swing under
 * the habit.
 * Augustin the prior reads at the pulpit and now and then sits down at the table (augustinRound.ts).
 * His sculpt has the clips of standing, walking and of his face; bending over the book and sitting
 * are turns of his joints laid over them (AUGUSTIN_POSE).
 * A file that is missing or cannot be read simply leaves the place empty. */
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {makeMatte} from './matteMaterial';
import {createWalk,stepWalk} from './monasteryWalk';
import {createBernard,stepBernard,floorUnder,STRIDE,type BernardState} from './bernardRound';
import {createAugustin,stepAugustin,augustinFloor,onHisSeat,AUGUSTIN_STRIDE,SEAT as PRIOR_SEAT,type AugustinState} from './augustinRound';

export type Brother='bernard'|'brother'|'augustin';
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

/** Sets a copy of Bernard into `into` and lays his staff and book into `things`, which stands at his
 * place and stays there. Returns what shows him as he is at a moment. */
export function dressBernard(scene:THREE.Object3D,clips:THREE.AnimationClip[],into:THREE.Group,things:THREE.Group):(state:BernardState,time:number)=>void{
 const own=cloneSkinned(scene),folding:{weights:number[];at:number}[]=[];
 own.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  // Its bounds are those of the standing rest pose: a seated man would be thrown out too soon
  mesh.frustumCulled=false;
  const at=mesh.morphTargetDictionary?.sit;
  if(at!==undefined)folding.push({weights:mesh.morphTargetInfluences!,at});
 });
 const [staff,book]=BERNARD_HELD.map(n=>own.getObjectByName(n)),[leaning,lying]=BERNARD_LAID.map(n=>own.getObjectByName(n));
 for(const o of [leaning,lying])if(o)things.add(o);
 into.add(own);
 const mixer=new THREE.AnimationMixer(own);
 const [sit,stand,walk]=['Sit','Stand','Walk'].map(n=>{const c=THREE.AnimationClip.findByName(clips,n);return c?mixer.clipAction(c).play():null;});
 const set=(a:THREE.AnimationAction|null,weight:number,time:number)=>{if(a){a.weight=weight;a.time=time%a.getClip().duration;}};
 return (b,time)=>{
  set(sit,1-b.up,time);set(stand,b.up*(1-b.gait),time);
  // The clip turns with the way he has made, so his feet do not slide
  if(walk)set(walk,b.up*b.gait,(b.walked/STRIDE%1)*walk.getClip().duration);
  mixer.update(0);
  for(const f of folding)f.weights[f.at]=1-b.up;
  if(staff)staff.visible=b.staff;if(leaning)leaning.visible=!b.staff;
  if(book)book.visible=b.book;if(lying)lying.visible=!b.book;
 };
}

/** Degrees each joint is turned about the line from shoulder to shoulder, sitting and reading.
 * A name ending in a dot stands for the pair of them, left and right. */
export const AUGUSTIN_POSE:Readonly<Record<string,readonly [sit:number,read:number]>>={
 'thigh.':[-88,0],'shin.':[86,0],'skirt_front.':[-80,0],'hem_front.':[70,0],'skirt_back.':[-55,0],'hem_back.':[-25,0],
 'upper_arm.':[-69,-22],'forearm.':[-48,-68],'hand.':[30,0],spine:[14,5],neck:[4,14],head:[6,16],
};
/** How much lower he is when he sits, metres. */
export const AUGUSTIN_SEAT_DROP=.36;

/** Sets a copy of Augustin into `into`. Returns what shows him as he is at a moment. */
export function dressAugustin(scene:THREE.Object3D,clips:THREE.AnimationClip[],into:THREE.Group):(state:AugustinState,time:number)=>void{
 const own=cloneSkinned(scene),lids:{weights:number[];at:number}[]=[];
 own.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  mesh.frustumCulled=false;
  for(const name of ['Blink_L','Blink_R']){const at=mesh.morphTargetDictionary?.[name];if(at!==undefined)lids.push({weights:mesh.morphTargetInfluences!,at});}
 });
 into.add(own);
 const joints=Object.entries(AUGUSTIN_POSE).flatMap(([name,angles])=>(name.endsWith('.')?[name+'L',name+'R']:[name]).flatMap(n=>{
  const bone=own.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
  // `clip` keeps what the animation gave: the mixer writes a joint only when its value changes
  return bone?[{bone,angles,clip:bone.quaternion.clone()}]:[];
 }));
 const mixer=new THREE.AnimationMixer(own);
 const [idle,walk,quiet,talk]=['Idle','Walk','Face_Idle','Face_Talk'].map(n=>{const c=THREE.AnimationClip.findByName(clips,'Augustin_'+n);return c?mixer.clipAction(c).play():null;});
 const set=(a:THREE.AnimationAction|null,weight:number,time:number)=>{if(a){a.weight=weight;a.time=time%a.getClip().duration;}};
 const across=new THREE.Vector3(),axis=new THREE.Vector3(),facing=new THREE.Quaternion(),parent=new THREE.Quaternion(),turn=new THREE.Quaternion();
 let posed=false;
 return (a,time)=>{
  if(posed)for(const j of joints)j.bone.quaternion.copy(j.clip);
  set(idle,1-a.gait,time);
  if(walk)set(walk,a.gait,(a.walked/AUGUSTIN_STRIDE%1)*walk.getClip().duration);
  set(quiet,1-a.read,time);set(talk,a.read,time);
  mixer.update(0);
  across.set(1,0,0).applyQuaternion(own.getWorldQuaternion(facing));
  for(const j of joints){
   j.clip.copy(j.bone.quaternion);
   const degrees=j.angles[0]*(1-a.up)+j.angles[1]*a.read;
   if(!degrees)continue;
   axis.copy(across).applyQuaternion(j.bone.parent!.getWorldQuaternion(parent).invert());
   j.bone.quaternion.premultiply(turn.setFromAxisAngle(axis,degrees*Math.PI/180));
  }
  posed=true;
  const beat=time%4.7,blink=beat<.18?Math.sin(beat/.18*Math.PI):0;
  for(const l of lids)l.weights[l.at]=blink;
 };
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

// One walk each for the whole visit: the house may be built anew without anybody jumping back.
const walk=createWalk(),abbot=createBernard(),prior=createAugustin();
/** Places a brother sits on just now: nobody else is offered them (seats.ts). */
export const takenPlaces=():ReadonlyArray<{x:number;z:number}>=>onHisSeat(prior)?[PRIOR_SEAT]:[];

export interface Brothers {group:THREE.Group;
 /** `time` in seconds, `eye` where the player looks from, in metres. */
 update:(time:number,eye:{x:number;z:number}|null)=>void}

/** A place for each brother at once; the sculpt steps into it when its file arrives. `chair` is the
 * abbot's, which he pushes back to get up. */
export function refectoryBrothers(shadow?:THREE.Material,chair?:THREE.Object3D):Brothers{
 const group=new THREE.Group();group.name='refectory-figures';
 const bernard=new THREE.Group(),things=new THREE.Group();bernard.name='bernard';things.name='bernard-things';
 things.position.set(BERNARD_PLACE.x,BERNARD_PLACE.y,BERNARD_PLACE.z);things.rotation.y=BERNARD_PLACE.yaw;
 // The walking brother: the whole of him travels over the floor, only the body sways above his shadow
 const brother=new THREE.Group(),body=new THREE.Group();brother.name='brother';brother.add(body);
 const under=(on:THREE.Group)=>{if(!shadow)return null;const s=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),shadow);s.rotation.x=-Math.PI/2;s.position.y=.012;on.add(s);return s;};
 under(brother);const bernardShadow=under(bernard);
 const augustin=new THREE.Group();augustin.name='augustin';const augustinShadow=under(augustin);
 group.add(bernard,things,brother,augustin);
 let showPrior:((state:AugustinState,time:number)=>void)|null=null;
 void load('augustin').then(g=>{if(g){showPrior=dressAugustin(g.scene,g.animations,augustin);showPrior(prior,0);}});
 // A copy of the loaded scene shares its mesh and textures; if the level is thrown away they upload again.
 let show:((state:BernardState,time:number)=>void)|null=null;
 void load('bernard').then(g=>{if(g){show=dressBernard(g.scene,g.animations,bernard,things);show(abbot,0);}});
 let pace:((stride:number,gait:number)=>void)|null=null;
 void load('brother').then(g=>{if(!g)return;const own=g.scene.clone(true);pace=legs(own);body.add(own);});
 const chairAt=chair?.position.z??0;
 let last:number|null=null;
 const place=(time:number)=>{
  bernard.position.set(abbot.x,floorUnder(abbot.x,abbot.z),abbot.z);bernard.rotation.y=abbot.yaw;
  if(bernardShadow)bernardShadow.visible=abbot.up>.5;
  if(chair)chair.position.z=chairAt-abbot.chair;
  show?.(abbot,time);
  const floor=augustinFloor(prior.z);
  augustin.position.set(prior.x,floor-AUGUSTIN_SEAT_DROP*(1-prior.up),prior.z);augustin.rotation.y=prior.yaw;
  // No shadow on the stairs, where it would hang in the air, nor under the bench
  if(augustinShadow)augustinShadow.visible=floor===0&&prior.up>.5;
  showPrior?.(prior,time);
  brother.position.set(walk.x,0,walk.z);brother.rotation.y=walk.yaw;
  // Up as the feet pass, over towards the foot he stands on, and a little stooped
  body.position.y=.022*walk.gait*Math.abs(Math.cos(walk.stride));
  body.rotation.set(.04,0,.028*walk.gait*Math.cos(walk.stride));
  pace?.(walk.stride,walk.gait);
 };
 place(0);
 return {group,update:(time,eye)=>{
  const dt=last===null?0:time-last;last=time;
  // Each goes round the other: the abbot has the right of way, being the slower to give it up
  stepBernard(abbot,dt,eye,[walk]);
  stepWalk(walk,dt,eye,{others:abbot.phase==='sitting'?[]:[abbot]});
  stepAugustin(prior,dt,eye);
  place(time);
 }};
}
