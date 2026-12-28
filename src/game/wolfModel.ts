/** Vlk z moravské nivy: solid, painted quadruped. Body and fur use the original
 * three-quarter painting's side colours; the mask uses the actual face pixels. */
import * as THREE from 'three';
import {PaintAtlas,readPaint,V,ringY,ringZ,loft,sample,mapGeo,solid,joint,paintedMaterial,limb,solveLimb,key,clamp,ease,tintMaterial,disposeActor,softenOrganic,type Mapping,type Limb} from './enemyModelArt';
import {WolfLocomotion,WOLF_ANKLE,WOLF_PAWS,wolfStanding,type WolfGround} from './bestiaryLocomotion';
import type {EnemyIntentKind} from './types';
import {DEATH_TIMING} from './deathTiming';
import {loadCreatureSkin,SkinRig} from './creatureSkin';
const SWATCHES=[
 {key:'back',rect:[192,83,242,106] as [number,number,number,number],base:0x65594f,fur:true},
 {key:'ruff',rect:[151,71,179,128] as [number,number,number,number],base:0x5e554d,tip:0x93806a,fur:true},
 {key:'cream',rect:[139,139,157,174] as [number,number,number,number],base:0x8d7e6a,tip:0xc2ac8f,fur:true},
 {key:'dark',rect:[183,148,204,179] as [number,number,number,number],base:0x534a42,tip:0x65594c,fur:true},
 {key:'tail',rect:[288,154,302,191] as [number,number,number,number],base:0x6a5a49,tip:0x453e37,fur:true},
 {key:'foreleg',rect:[153,183,165,208] as [number,number,number,number],base:0x716356,tip:0xc5b296,fur:true},
 {key:'hindleg',rect:[256,124,269,158] as [number,number,number,number],base:0x665747,tip:0xbba68b,fur:true},
 {key:'ear',rect:[74,24,89,44] as [number,number,number,number],base:0x856850,fold:.04},
 {key:'nose',rect:[103,101,116,110] as [number,number,number,number],base:0x241c1b,fold:0},
 {key:'mouth',rect:[104,113,117,117] as [number,number,number,number],base:0x3e201b,fold:0},
];
export interface WolfPose{time:number;ground?:WolfGround;attackElapsed:number;attackKind?:EnemyIntentKind;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number;}
export class WolfModel{
 readonly root=new THREE.Group();readonly locomotion:WolfLocomotion;readonly atlas:PaintAtlas;readonly material:THREE.MeshStandardMaterial;
 private readonly body=new THREE.Group();private readonly neck:THREE.Group;private readonly head:THREE.Group;private readonly jaw:THREE.Group;
 private readonly ears:THREE.Group[]=[];private readonly tail:THREE.Group;private readonly tip:THREE.Group;
 private readonly legs:Limb[]=[];private readonly paws:THREE.Group[]=[];
 private skin?:SkinRig;private dying?:{yaw:number;body:THREE.Vector3;neck:number;head:number;paws:THREE.Vector3[]};
 private readonly jawTeeth:THREE.Mesh[]=[];private readonly accent:THREE.MeshStandardMaterial;private readonly teeth:THREE.MeshStandardMaterial;private disposed=false;
 constructor(source:THREE.Texture,id='wolf_morava'){
  this.root.name='Vlk · four articulated paws / painted fur';this.locomotion=new WolfLocomotion(id);
  this.atlas=new PaintAtlas(readPaint(source,378,264),SWATCHES,'Vlk · original fur / face');const a=this.atlas;
  this.material=paintedMaterial(a,.16);
  this.accent=new THREE.MeshStandardMaterial({color:0xb48b47,emissive:0x9a6018,emissiveIntensity:.42,roughness:1});
  this.teeth=new THREE.MeshStandardMaterial({color:0xc9bca1,roughness:1,emissive:0x433723,emissiveIntensity:.16});
  const side:Mapping=(p,n,s,t)=>Math.abs(n.x)>.52?a.paint(197-p.z*117,250-p.y*192):a.material(n.y<-.3?'dark':'back',s,t);
  const mask:Mapping=(p,n,s,t)=>n.z>.33?a.paint(109+p.x*148,251-p.y*196):a.material(n.y<-.3?'cream':'ruff',s,t);
  const ruff:Mapping=(p,n,s,t)=>a.material(n.z>.24?'cream':'ruff',s,Math.max(0,Math.min(1,(1.025-p.y)/.55)));
  const m=(parent:THREE.Object3D,name:string,pivot:THREE.Vector3,parts:THREE.BufferGeometry[])=>solid(parent,name,this.material,pivot,parts.map(softenOrganic));
  this.body.name='Wolf spine / weight transfer';this.root.add(this.body);
  // Cross sections follow the spine. Deep ribcage tapers to a lean waist, then broad haunch.
  m(this.body,'sculpted rib cage, waist and haunch',V(),[loft([
   ringZ(-.69,0,.68,.095,.135),ringZ(-.59,0,.72,.166,.202),ringZ(-.40,0,.744,.204,.212),ringZ(-.16,0,.747,.165,.180),
   ringZ(.06,0,.747,.184,.212),ringZ(.26,0,.746,.236,.249),ringZ(.43,0,.755,.201,.232),ringZ(.52,0,.765,.127,.167)
  ],side,16)]);
  const neck=V(0,.79,.38);this.neck=joint(this.body,neck,V(),'neck & raised scruff');
  m(this.neck,'layered neck ruff',neck,[loft([ringZ(.24,0,.79,.205,.211),ringZ(.39,0,.805,.234,.250),ringZ(.51,0,.838,.222,.240),ringZ(.63,0,.875,.164,.183),ringZ(.72,0,.897,.106,.114)],ruff,14),
   // Long overlapping cheek and breast fur, not a 2D silhouette.
   loft([ringY(.86,0,.54,.197,.16),ringY(.68,0,.54,.191,.12),ringY(.51,0,.46,.165,.09,.045),ringY(.47,0,.43,.09,.055,.036)],ruff,12),
   ...[-1,1].flatMap(s=>[
    loft([ringY(.93,s*.14,.50,.083,.086),ringY(.81,s*.215,.49,.089,.073),ringY(.68,s*.195,.46,.066,.059),ringY(.59,s*.185,.43,.011,.015)],ruff,8),
    loft([ringY(.90,s*.135,.65,.077,.064),ringY(.76,s*.18,.63,.079,.065),ringY(.65,s*.16,.58,.047,.049),ringY(.57,s*.12,.56,.008,.01)],ruff,8),
   ])]);
  const head=V(0,.90,.63);this.head=joint(this.neck,head,neck,'skull / nose direction');
  m(this.head,'sculpted skull and cheekbones',head,[
   loft([ringZ(.55,0,.903,.103,.119),ringZ(.64,0,.92,.162,.148),ringZ(.73,0,.913,.192,.153),ringZ(.82,0,.887,.171,.128),ringZ(.88,0,.856,.109,.097)],mask,14),
   loft([ringZ(.79,0,.83,.112,.071),ringZ(.90,0,.824,.090,.061),ringZ(.988,0,.822,.065,.044)],mask,12),
   loft([ringZ(.963,0,.828,.058,.042),ringZ(1.010,0,.831,.056,.037),ringZ(1.028,0,.824,.036,.023)],sample(a,'nose'),10)
  ]);
  // The head is genuinely triangular from above, with individually articulated ears.
  for(const s of [-1,1]){
   const e=V(s*.123,1.001,.657);const ear=joint(this.head,e,head,'ear '+s);this.ears.push(ear);
   const earMap:Mapping=(p,n,u,t)=>n.z>.22?a.paint(109+p.x*148,251-p.y*196):a.material('ear',u,t);
   m(ear,'pointed cupped ear',e,[loft([ringY(.976,s*.115,.661,.089,.059),ringY(1.044,s*.142,.652,.083,.045),ringY(1.119,s*.166,.631,.049,.030),ringY(1.173,s*.176,.624,.016,.013),ringY(1.181,s*.17,.625,.004,.004)],earMap,8)]);
   // Eye sockets are sculpted through cheek shape; a small amber cornea sits in each.
   const eye=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),this.accent);eye.name='amber eye';eye.scale.set(.026,.015,.013);eye.position.set(s*.102,.940-head.y,.798-head.z);eye.rotation.y=s*.36;this.head.add(eye);
  }
  const jaw=V(0,.800,.747);this.jaw=joint(this.head,jaw,head,'hinged mandible');
  m(this.jaw,'lower jaw, lips and throat',jaw,[loft([ringZ(.726,0,.786,.093,.044),ringZ(.815,0,.765,.109,.049),ringZ(.929,0,.762,.066,.030),ringZ(.982,0,.776,.045,.022)],mask,12),
   loft([ringZ(.78,0,.794,.081,.017),ringZ(.895,0,.794,.066,.013),ringZ(.966,0,.795,.039,.008)],sample(a,'mouth'),10)]);
  // Teeth inside the mouth. In idle the jaw closes over them; in a snap they are
  // exposed briefly. Keep the pointed canines small and anatomical, not tusks.
  for(const s of [-1,1])for(const upper of [true,false]){
   const holder=upper?this.head:this.jaw,pivot=upper?head:jaw;
   const g=new THREE.ConeGeometry(.012,.065,5);if(upper)g.rotateZ(Math.PI);g.translate(s*.064,.79, .947);
   const small=new THREE.ConeGeometry(.009,.032,5);if(upper)small.rotateZ(Math.PI);small.translate(s*.044,.79,.990);
   this.jawTeeth.push(solid(holder,'canine teeth',this.teeth,pivot,[g,small]));
  }
  // Four separate upper legs, bent shanks and independently positioned paw soles.
  for(let i=0;i<4;i++){
   const f=WOLF_PAWS[i],s=Math.sign(f.x),fore=i<2;
   const hip=fore?V(s*.153,.70,.31):V(s*.14,.707,-.50),knee=fore?V(s*.177,.379,.23):V(s*.158,.395,-.30),ankle=V(f.x,WOLF_ANKLE,f.z);
   const upper=joint(this.body,hip,V(),fore?'front shoulder '+i:'hind haunch '+i),lower=joint(upper,knee,hip,'joint '+i);this.legs.push(limb(upper,lower,hip,knee,ankle));
   const legMap:Mapping=(p,n,u,t)=>a.material(fore?'foreleg':'hindleg',u,Math.max(0,Math.min(1,(.82-p.y)/.82)));
   const U=fore?[
    ringY(.80,s*.155,.32,.108,.142),ringY(.67,s*.17,.32,.105,.127),ringY(.53,s*.18,.29,.082,.096),ringY(.405,s*.177,.24,.066,.071),ringY(.35,s*.177,.23,.054,.056)
   ]:[ringY(.79,s*.15,-.52,.118,.165),ringY(.65,s*.17,-.49,.117,.160),ringY(.49,s*.163,-.35,.087,.118),ringY(.395,s*.158,-.30,.063,.078),ringY(.35,s*.16,-.31,.048,.062)];
   m(upper,fore?'foreleg / shoulder fur':'haunch / thigh',hip,[loft(U,legMap,12)]);
   const L=fore?[ringY(.43,s*.177,.23,.061,.071),ringY(.32,s*.179,.28,.047,.061),ringY(.19,s*.178,.37,.036,.047),ringY(.065,s*.177,.40,.044,.053)]:[
    ringY(.43,s*.158,-.30,.059,.067),ringY(.31,s*.157,-.45,.048,.064),ringY(.22,s*.156,-.56,.040,.048),ringY(.135,s*.155,-.54,.034,.047),ringY(.065,s*.155,-.49,.042,.053)];
   m(lower,fore?'fore shank':'angled hock and metatarsus',knee,[loft(L,legMap,10)]);
   const paw=joint(this.root,ankle,V(),'planted paw '+i);this.paws.push(paw);
   m(paw,'padded paw / toes',ankle,[loft([ringY(.10,f.x,f.z,.047,.053),ringY(.064,f.x,f.z+.031,.065,.091),ringY(.023,f.x,f.z+.035,.073,.101),ringY(0,f.x,f.z+.032,.064,.091)],legMap,10)]);
   const claws=[];for(let j=-1;j<=1;j++){const c=new THREE.BoxGeometry(.016,.017,.024);c.translate(f.x+j*.031,.016,f.z+.125);claws.push(c);}solid(paw,'claws',this.teeth,ankle,claws);
  }
  const tail=V(0,.785,-.62);this.tail=joint(this.body,tail,V(),'tail root');
  m(this.tail,'bushy tapering tail',tail,[loft([ringZ(-.56,0,.79,.085,.076),ringZ(-.72,0,.69,.109,.106),ringZ(-.85,0,.56,.117,.124),ringZ(-.96,0,.43,.092,.116)],sample(a,'tail'),12)]);
  const tip=V(0,.43,-.96);this.tip=joint(this.tail,tip,tail,'tail tip');
  m(this.tip,'dark tail tip',tip,[loft([ringZ(-.90,0,.49,.103,.115),ringZ(-1.035,0,.34,.087,.103),ringZ(-1.095,0,.26,.052,.061),ringZ(-1.13,0,.22,.006,.010)],sample(a,'tail'),12)]);
  this.pose({time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0});
  // A sculpted model from a file replaces the built figure once it has loaded.
  void loadCreatureSkin('wolf').then(scene=>{if(scene&&!this.disposed)this.adoptSkin(scene);});
 }
 /** Returns false (and keeps the built figure) when the file has no usable skeleton. */
 adoptSkin(scene:THREE.Object3D){
  const rig=SkinRig.bind(scene,[{bone:'body',source:this.body,required:true},{bone:'neck',source:this.neck,lift:.3},{bone:'head',source:this.head,required:true,lift:.4},{bone:'jaw',source:this.jaw,lift:.4},
   {bone:'earL',source:this.ears[0]},{bone:'earR',source:this.ears[1]},{bone:'tail1',source:this.tail},{bone:'tail3',source:this.tip}],
   ['FL','FR','BL','BR'],this.paws.map((foot,i)=>({foot,rest:V(WOLF_PAWS[i].x,WOLF_ANKLE,WOLF_PAWS[i].z)})));
  if(typeof rig==='string'){console.warn('[wolf] model from file not used: '+rig);return false;}
  // Seen from above the ears are what says "wolf", so they are drawn larger; and the
  // coat is cooled down, or in torchlight it passes for the brown cave dog.
  for(const n of ['earL','earR'])rig.container.getObjectByName(n)?.scale.setScalar(1.3);
  rig.container.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined;if(m?.name==='skin')m.color.setRGB(.82,.92,1.12);});
  rig.eyes(0xffa916);
  this.skin?.dispose();this.skin=rig;rig.attach(this.root);rig.sync(this.root);return true;
 }
 advance(t:number,x:number,z:number,yaw:number,engaged=false,realtime=false){return realtime?this.locomotion.updateContinuous(t,x,z,yaw):this.locomotion.update(t,x,z,yaw,engaged);}
 pose(a:WolfPose){
  const g=a.ground??wolfStanding(),moving=g.motion!=='idle',stride=moving?Math.sin(g.phase*Math.PI)*g.pace:0;
  const t=a.attackElapsed,active=Number.isFinite(t)&&t>=0&&t<.76,threat=a.attackKind==='howl';
  const k=active?t:0,load=active?key(k,[[0,0],[.13,1],[.245,0],[.76,0]]):0;
  const strike=active&&!threat?key(k,[[0,0],[.13,0],[.245,1],[.34,.83],[.64,0]])*(a.blocked?.52:1):0;
  const air=active&&!threat?key(k,[[0,0],[.13,0],[.20,1],[.29,.85],[.37,0]])*(a.blocked?.46:1):0;
  const growl=active&&threat?key(k,[[0,0],[.09,1],[.42,.84],[.75,0]]):0;
  this.root.rotation.y=g.yaw;this.root.position.y=0;
  const crouch=.075*(growl+load)+.075*a.windup+.065*(a.wounded?1:0);
  const bob=moving?-.075*g.pace+stride*.025:0;
  this.body.position.set((g.pair===0?1:-1)*stride*.012, bob-crouch+.19*air-(a.unbalanced?.025:0),.37*strike-.075*load-.09*a.hit);
  this.body.rotation.set(0,0,0); // independent planted leg IK in body coordinates
  this.neck.rotation.set(.052*Math.sin(a.time*3)+.26*growl+.16*load-.27*strike,.032*Math.sin(a.time*2),0);
  this.head.rotation.set(-.08*growl-.10*load+.22*strike-.15*a.hit,0,(a.unbalanced?.13:0));
  this.jaw.rotation.x=.012+.010*Math.sin(a.time*3.1)+growl*.48+key(k,[[0,0],[.13,0],[.19,.67],[.245,.19],[.32,.42],[.55,0]])*(active&&!threat?1:0);
  this.jawTeeth.forEach(m=>{m.visible=!this.skin&&this.jaw.rotation.x>.17;});
  this.ears.forEach((e,i)=>{e.rotation.set(-.26*growl-.38*load+.14*strike+.07*Math.sin(a.time*3+i*1.7),.12*Math.sin(a.time*2.7+i*2),i===0?-.12*load:.12*load);});
  this.tail.rotation.set(.09*Math.sin(a.time*2.3)+.43*strike-.36*growl,.16*Math.sin(a.time*3.0)+(.12*(g.pair===0?1:-1)*stride),.08*Math.sin(a.time*2));
  this.tip.rotation.set(.14*Math.sin(a.time*3+1),.18*Math.sin(a.time*3.0+1),0);
  const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
  for(let i=0;i<4;i++){
   const f=g.paws[i],dx=f.x-g.x,dz=f.z-g.z,target=V(c*dx-s*dz,WOLF_ANKLE+f.lift,s*dx+c*dz);let pitch=f.pitch;
   // At the bite the front paws leave the ground and reach ahead; hind feet
   // push off last. The guarded version is visibly arrested at shorter reach.
   if(!moving&&active&&!threat){
    const fore=i<2,reach=fore?key(k,[[0,0],[.13,0],[.245,.46],[.36,.40],[.70,0]]):key(k,[[0,0],[.18,0],[.245,.23],[.32,.25],[.48,.21],[.72,0]]);
    target.z+=reach*(a.blocked?.55:1);target.y+=air*(fore?.27:.24);pitch+=air*(fore?-.22:.26);
    if(k>.39&&k<.70)target.y+=Math.sin((k-.39)/.31*Math.PI)*.07;
   }
   this.paws[i].position.copy(target);this.paws[i].rotation.set(pitch,f.yaw-g.yaw,0,'YXZ');
   solveLimb(this.legs[i],target.clone().sub(this.body.position),V((i%2?1:-1)*.09,0,i<2?-.9:1));
  }
  this.skin?.sync(this.root,{time:a.time,attack:active?t:-1});
 }
 appearance(c:THREE.Color,e:THREE.Color,emission:number,opacity=1){this.skin?.tint(c,e,emission,opacity);tintMaterial(this.material,c,e,Math.max(.15,emission+.03),opacity);this.accent.opacity=this.teeth.opacity=opacity;for(const m of [this.accent,this.teeth]){const fade=opacity<.999;if(fade!==m.transparent){m.transparent=fade;m.depthWrite=!fade;m.needsUpdate=true;}}}
 /** The death, `t` 0…1 over DEATH_TIMING.wolf: a jerk, the legs give and he goes
  * over onto his side, turning so that the belly shows. `fall(1)` alone gives the same. */
 fall(t:number){
  const {impact,end}=DEATH_TIMING.wolf,s=clamp(t)*end,ramp=(v:number,a:number,b:number)=>ease((v-a)/(b-a));
  const d=this.dying??={yaw:this.root.rotation.y,body:this.body.position.clone(),neck:this.neck.rotation.x,head:this.head.rotation.x,paws:this.paws.map(p=>p.position.clone())};
  const hit=ramp(s,0,.1)*(1-ramp(s,.14,.34)),weak=ramp(s,.12,impact*.6),over=clamp((s-impact*.42)/(impact*.58));
  const bounce=s>impact&&s<impact+.2?Math.sin((s-impact)/.2*Math.PI):0;
  this.root.rotation.set(0,d.yaw-.85*over,1.47*over*over-.09*bounce);
  // The model is stockier than the built wolf: it lies on the floor, not in it.
  this.root.position.y=(this.skin?.17:.24)*over*over+.04*bounce;
  this.body.position.set(d.body.x,d.body.y*(1-weak)-.13*weak*(1-over),d.body.z-.11*hit);
  this.neck.rotation.x=d.neck*(1-weak)-.35*hit+.22*weak;this.head.rotation.x=d.head*(1-weak)-.3*hit+.14*weak;
  this.jaw.rotation.x=.05+.3*Math.max(hit,weak*(1-.5*over));
  this.paws.forEach((paw,i)=>{const from=d.paws[i];paw.position.copy(from).lerp(V(from.x*.82,from.y+.07,from.z*.86),over);
   solveLimb(this.legs[i],paw.position.clone().sub(this.body.position),V((i%2?1:-1)*.09,0,i<2?-.9:1));});
  this.skin?.sync(this.root,{curl:.6*ramp(s,.15,impact+.15),dead:ramp(s,.2,impact)});
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.skin?.dispose();this.skin=undefined;disposeActor(this.root,[this.material,this.accent,this.teeth],this.atlas);}
}
