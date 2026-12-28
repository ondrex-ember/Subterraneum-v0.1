/** Strážce kadidelnice – 3D sculpt of the actual gray hooded painting.
 * Lit face void, layered ragged cloth, jointed arms, and a hinged bronze censer. */
import * as THREE from 'three';
import {PaintAtlas,readPaint,V,ringY,loft,sample,mapGeo,rod,solid,joint,paintedMaterial,limb,solveLimb,key,keyVec,tintMaterial,disposeActor,type Mapping,type Limb} from './enemyModelArt';
import {WraithLocomotion,wraithStanding,type WraithGround} from './bestiaryLocomotion';
import type {EnemyIntentKind} from './types';
const SWATCHES=[
 {key:'hood',rect:[153,32,165,55] as [number,number,number,number],base:0x555153,fold:.13,kind:'cloth' as const},
 {key:'mantle',rect:[214,111,237,126] as [number,number,number,number],base:0x535154,fold:.14,kind:'cloth' as const},
 {key:'robe',rect:[155,250,169,300] as [number,number,number,number],base:0x4d4b50,fold:.16,kind:'cloth' as const},
 {key:'dark',rect:[195,303,215,335] as [number,number,number,number],base:0x343238,fold:.15,kind:'cloth' as const},
 {key:'rope',rect:[172,179,183,203] as [number,number,number,number],base:0x8c7049,fold:.07,kind:'leather' as const},
 {key:'hand',rect:[222,211,236,230] as [number,number,number,number],base:0x988a78,fold:.04,kind:'skin' as const},
 {key:'bronze',rect:[86,284,103,299] as [number,number,number,number],base:0x806039,fold:.09,kind:'metal' as const},
 {key:'chain',rect:[92,235,101,251] as [number,number,number,number],base:0x594632,fold:.08,kind:'metal' as const},
 {key:'shoe',rect:[127,367,146,378] as [number,number,number,number],base:0x50443a,fold:.06,kind:'leather' as const},
 {key:'void',rect:[177,66,182,76] as [number,number,number,number],base:0x101318,fold:0,kind:'skin' as const},
];
const CENTER=175,S=1.88/(382-18),p=(x:number,y:number,z=0)=>V((x-CENTER)*S,(382-y)*S,z*S);
/** y, left, right, forward depth, rear depth in the original 336×390 painting. */
type Section=readonly [number,number,number,number,number];
export interface WraithPose{time:number;ground?:WraithGround;attackElapsed:number;attackKind?:EnemyIntentKind;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number;}
export class WraithModel{
 readonly root=new THREE.Group();readonly locomotion:WraithLocomotion;readonly atlas:PaintAtlas;readonly material:THREE.MeshStandardMaterial;
 private readonly float=new THREE.Group();private readonly torso:THREE.Group;private readonly hood:THREE.Group;private readonly skirt:THREE.Group;private readonly rear:THREE.Group;
 private readonly arms:Limb[]=[];private readonly wrists:THREE.Group[]=[];private readonly shoes:THREE.Group[]=[];
 private readonly censer:THREE.Group;private readonly bowl:THREE.Group;private readonly eyeMat:THREE.MeshStandardMaterial;private readonly emberMat:THREE.MeshStandardMaterial;
 private readonly smokeMat:THREE.MeshBasicMaterial;private readonly motes:THREE.Mesh[]=[];private dying?:{yaw:number;float:number};private disposed=false;
 constructor(source:THREE.Texture,id='wraith_censer'){
  this.root.name='Přízrak · hood, layered cloth and real censer';this.locomotion=new WraithLocomotion(id);
  this.atlas=new PaintAtlas(readPaint(source,336,390),SWATCHES,'Strážce · original cloth / bronze');const a=this.atlas;
  this.material=paintedMaterial(a,.24);this.material.side=THREE.DoubleSide;
  this.eyeMat=new THREE.MeshStandardMaterial({color:0x48ced4,emissive:0x5ceef2,emissiveIntensity:1.15,roughness:1});
  this.emberMat=new THREE.MeshStandardMaterial({color:0x916039,emissive:0xd4963c,emissiveIntensity:.46,roughness:1});
  this.smokeMat=new THREE.MeshBasicMaterial({color:0x83a6ad,transparent:true,opacity:.32,depthWrite:false});
  const mapping=(cloth:string,front=true):Mapping=>(v,n,u,t)=>front&&n.z>.32?a.paint(CENTER+v.x/S,382-v.y/S):a.material(cloth,u,t);
  const hull=(rows:readonly Section[],cloth:string,rag=0,open=false,front=true,n=16)=>loft(rows.map((r,i)=>{
   const [y,l,h,f,b]=r,c=p((l+h)/2,y,(f+b)/2);return ringY(c.y,c.x,c.z,(h-l)*S/2,(f-b)*S/2,i===rows.length-1?rag:0);
  }),mapping(cloth,front),n,open,.76);
  const m=(parent:THREE.Object3D,name:string,pivot:THREE.Vector3,parts:THREE.BufferGeometry[])=>solid(parent,name,this.material,pivot,parts);
  this.root.add(this.float);this.float.name='hovering body / cloth lag';
  const belt=p(175,168,0);this.torso=joint(this.float,belt,V(),'waist and mantle');
  m(this.torso,'robe chest, crossed mantle and knotted cord',belt,[
   hull([[86,152,204,17,-20],[100,131,222,23,-25],[119,116,237,29,-32],[142,133,218,27,-26],[160,145,204,23,-21],[176,135,210,25,-24]],'robe'),
   hull([[81,149,208,15,-26],[98,125,225,28,-33],[113,118,238,31,-39],[126,110,249,30,-34],[136,118,245,26,-32]],'mantle',.032),
   hull([[161,136,208,26,-24],[167,132,211,31,-28],[175,136,208,29,-26]],'rope'),
  ]);
  // Hanging knotted cord tails keep subtle 3D relief without obscuring the painted front cross.
  const ropeParts:THREE.BufferGeometry[]=[];
  for(const [x0,x1,y1] of [[179,185,274],[173,169,244]]){
   let last=p(x0,174,30);for(let i=1;i<=7;i++){const f=i/7,next=p(x0+(x1-x0)*f+Math.sin(f*8)*1.5,174+(y1-174)*f,29+Math.sin(f*3)*3);ropeParts.push(rod(last,next,.012,.011,a,'rope',6));last=next;}
  }
  m(this.torso,'hanging belt ends',belt,ropeParts);
  const hood=p(177,87,-1);this.hood=joint(this.torso,hood,belt,'hood / head turning');
  m(this.hood,'pointed hood with deep dark face',hood,[hull([
   [18,170,183,5,-12],[24,158,192,14,-20],[36,148,201,23,-24],[52,143,207,30,-27],[68,139,210,31,-29],[82,143,208,29,-24],[96,154,199,22,-19],[104,165,191,12,-13]
  ],'hood',0,false,true,16)]);
  // Crisp cyan spectral eye glints aligned to the shadowed cowl opening.
  for(const x of [172,185]){
   const eye=new THREE.Mesh(new THREE.BoxGeometry(.018,.011,.008),this.eyeMat);eye.name='cyan eye in hood';eye.position.copy(p(x,57,31.5)).sub(hood);this.hood.add(eye);
  }
  this.skirt=joint(this.float,belt,V(),'front drape / hem');
  m(this.skirt,'thick robe skirt with irregular torn hem',belt,[
   hull([[168,137,208,24,-22],[189,129,215,31,-29],[224,122,230,34,-35],[263,114,234,37,-39],[294,116,239,37,-39],[331,106,244,36,-42],[353,105,248,32,-40],[370,103,247,30,-40]],'robe',.085,true),
   // Shorter overlapping fabric layer; open jagged hem with interior dark backing.
   hull([[181,142,209,31,-8],[222,132,228,38,-10],[269,130,233,41,-10],[303,132,226,40,-9],[334,121,233,38,-10]],'robe',.088,true),
  ]);
  this.rear=joint(this.float,p(176,100,-18),V(),'trailing rear cape');const rearPivot=p(176,100,-18);
  m(this.rear,'rear mantle, torn cape folds',rearPivot,[hull([[100,134,221,-15,-40],[139,129,230,-15,-45],[191,123,231,-16,-47],[240,116,241,-18,-49],[299,107,250,-18,-52],[347,102,253,-18,-53],[371,104,245,-15,-48]],'dark',.105,true,false)]);
  for(const [i,s] of [-1,1].entries()){
   const sh=i===0?p(126,127,1):p(228,128,1),el=i===0?p(108,167,6):p(237,174,3),hand=i===0?p(103,201,18):p(227,224,15);
   const upper=joint(this.torso,sh,belt,'shoulder '+i),lower=joint(upper,el,sh,'elbow '+i);this.arms.push(limb(upper,lower,sh,el,hand));
   const U:Section[]=i===0?[[119,117,143,19,-15],[132,109,142,25,-18],[147,100,132,24,-16],[163,94,129,23,-14],[177,98,125,21,-12]]:[[119,214,238,19,-14],[133,217,243,24,-16],[151,220,246,24,-15],[169,225,251,20,-13],[181,221,250,20,-11]];
   const L:Section[]=i===0?[[160,97,125,23,-12],[174,90,120,23,-10],[192,89,116,20,-10],[209,89,119,15,-8]]:[[166,224,250,22,-12],[183,220,252,23,-12],[199,212,253,22,-10],[215,210,248,14,-8]];
   m(upper,'upper sleeve',sh,[hull(U,'mantle',.022)]);m(lower,'hanging ragged sleeve',el,[hull(L,'robe',.064,true)]);
   const wrist=joint(lower,hand,el,'wrist '+i);this.wrists.push(wrist);
   const H:Section[]=i===0?[[185,96,109,20,1],[194,91,114,24,1],[204,92,111,27,3],[213,95,107,22,4]]:[[207,221,237,18,-2],[216,217,242,23,1],[227,218,240,26,2],[240,222,236,19,4]];
   m(wrist,'skeletal hand with individual finger shape',hand,[hull(H,'hand',0,false,true,10)]);
  }
  // The boots are present in the original painting. They hang below the robe
  // and alternate gently under it as the explicitly supernatural body glides.
  for(const i of [0,1]){
   const h=p(i===0?137:209,351,-2),g=joint(this.float,h,V(),'floating foot '+i);this.shoes.push(g);
   const l=i===0?111:189,r=i===0?154:231;
   m(g,'worn pointed leather boot',h,[hull([[350,l+12,r-6,13,-12],[364,l+11,r-5,17,-15],[374,l,r,33,-16],[381,l+1,r-2,31,-16]],'shoe',0,false,true,10)]);
  }
  // Three chains converge on the hand. Fully sculpted thurible cage, lid, cup,
  // tiny openings and feet, all hinged so it can swing in three dimensions.
  const grip=V();this.censer=joint(this.wrists[0],grip,V(),'independently swinging chain');
  const links:THREE.BufferGeometry[]=[],length=.385;
  for(let branch=0;branch<3;branch++){
   const ang=branch*Math.PI*2/3,endpoint=V(Math.cos(ang)*.080,-length,Math.sin(ang)*.080);
   for(let i=0;i<11;i++){const f=(i+.45)/11,g=mapGeo(new THREE.TorusGeometry(.012,.0035,4,8),a,'chain');g.scale(.73,1.35,1);g.rotateY(ang+i%2*Math.PI/2);g.translate(...endpoint.clone().multiplyScalar(f).toArray());links.push(g);}
  }
  m(this.censer,'three interlinked bronze chains',V(),links);
  const bowlPivot=V(0,-length,0);this.bowl=joint(this.censer,bowlPivot,V(),'thurible bowl');
  const bronze=sample(a,'bronze');
  m(this.bowl,'ribbed bronze incense vessel',V(),[
   loft([ringY(.018,0,0,.020,.020),ringY(-.014,0,0,.063,.063),ringY(-.051,0,0,.095,.095),ringY(-.085,0,0,.107,.107),ringY(-.113,0,0,.101,.101),ringY(-.156,0,0,.078,.078),ringY(-.178,0,0,.044,.044),ringY(-.2,0,0,.049,.049),ringY(-.217,0,0,.048,.048)],bronze,12),
   loft([ringY(-.070,0,0,.109,.109),ringY(-.082,0,0,.115,.115),ringY(-.096,0,0,.11,.11)],bronze,12),
   loft([ringY(-.144,0,0,.085,.085),ringY(-.154,0,0,.091,.091),ringY(-.167,0,0,.078,.078)],bronze,12)
  ]);
  const openings:THREE.BufferGeometry[]=[],embers:THREE.BufferGeometry[]=[];
  for(let i=0;i<8;i++){const q=i*Math.PI/4,c=Math.cos(q),s=Math.sin(q),g=mapGeo(new THREE.BoxGeometry(.031,.024,.009),a,'void');g.rotateY(q);g.translate(s*.103,-.113,c*.103);openings.push(g);if(i%2===0){const e=new THREE.BoxGeometry(.010,.012,.007);e.rotateY(q);e.translate(s*.108,-.113,c*.108);embers.push(e);}}
  m(this.bowl,'dark vent openings',V(),openings);solid(this.bowl,'glowing incense through vents',this.emberMat,V(),embers);
  // Lightweight world-space-ish pixel motes emerge close to the vessel. Never a
  // blinding flash, shadow-casting lamp or added gameplay illumination.
  for(let i=0;i<11;i++){const mote=new THREE.Mesh(new THREE.BoxGeometry(.025,.025,.025),this.smokeMat);mote.name='incense mote '+i;mote.visible=false;this.bowl.add(mote);this.motes.push(mote);}
  this.pose({time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0});
 }
 advance(t:number,x:number,z:number,yaw:number,engaged=false,realtime=false){return realtime?this.locomotion.updateContinuous(t,x,z,yaw):this.locomotion.update(t,x,z,yaw,engaged);}
 pose(a:WraithPose){
  const g=a.ground??wraithStanding(),moving=g.motion!=='idle',t=a.attackElapsed,active=Number.isFinite(t)&&t>=0&&t<.76,k=active?t:0,kind=a.attackKind??'curse',heavy=kind==='heavy',drain=kind==='drain_light';
  const load=active?key(k,[[0,0],[.13,1],[.245,.02],[.76,0]]):0;
  const strike=active?key(k,[[0,0],[.13,0],[.245,1],[.38,.82],[.72,0]])*(a.blocked?.52:1):0;
  const drift=g.drift,pace=g.pace,wave=Math.sin(a.time*2.35);
  this.root.rotation.y=g.yaw;this.root.position.y=0;
  // True supernatural hover with visible trailing fabric and a body lean, not
  // the old camera-facing flat sprite sliding along a tile.
  this.float.position.set(.03*Math.sin(a.time*2)*pace,.125+.047*wave+.045*pace+.045*load-.07*strike,.14*strike-.075*load-.09*a.hit);
  this.torso.rotation.set(.035*wave+.095*pace-.18*load+(heavy?.29:.12)*strike+.08*(a.wounded?1:0),-.20*load+.22*strike-.085*drift,.06*(a.unbalanced?1:0));
  this.hood.rotation.set(-.04*wave-.09*load+.12*strike,.10*drift-(heavy?.18:0)*strike,0);
  this.skirt.rotation.set(-.11*pace-.08*strike+.025*Math.sin(a.time*2),-.19*drift+.04*wave,.034*Math.cos(a.time*2));
  this.rear.rotation.set(-.14*pace-.10*load-.12*strike,-.29*drift+.055*Math.sin(a.time*2.2),.045*wave);
  this.shoes.forEach((s,i)=>s.rotation.set(.08*wave*(i===0?1:-1)+.14*Math.sin(g.phase*3*Math.PI+i*Math.PI)*pace,0,.04*wave));
  for(let i=0;i<2;i++){
   const l=this.arms[i],rest=l.upperRest.clone().add(l.lowerRest),target=rest.clone().add(V(0,.035*Math.abs(wave),.08*pace*Math.sin(a.time*3+i*Math.PI)));
   if(active&&((i===0&&(heavy||drain))||(i===1&&!heavy&&!drain))){
    const sign=i===0?-1:1,ready=heavy?V(-.12,.34,-.16):drain?V(-.10,.14,.13):V(.09,.16,.03);
    const reach=heavy?V(.07,-.04,.47):drain?V(.01,.12,.43):V(-.10,.04,.48);
    const follow=heavy?V(.14,-.27,.35):drain?V(-.10,.03,.35):V(.11,-.17,.40);
    target.copy(keyVec(k,[[0,rest],[.13,ready],[.245,rest.clone().lerp(reach,a.blocked?.54:1)],[.38,rest.clone().lerp(follow,a.blocked?.54:1)],[.72,rest]]));
    if(sign===1&&heavy)target.x+=.04;
   }else if(active){target.add(V(i===0?-.035:.085,.065*load,-.07*strike));}
   else if(a.windup)target.add(V(i===0?-.04:.03,.055*a.windup,.045*a.windup));
   solveLimb(l,l.upper.position.clone().add(target),V(i===0?-1:1,-.15,-.25));this.wrists[i].quaternion.identity();
  }
  // Compute chain direction in actor space, then cancel its arm parent rotation.
  // Gravity at rest; backswing and forward chain during the actual contact.
  const down=V(0,-1,0),idle=V(.07*Math.sin(a.time*3)-.14*drift,-1,-.30*pace+.10*Math.sin(a.time*2.1));let dir=idle.clone();
  if(active&&heavy)dir=keyVec(k,[[0,idle],[.13,V(-.18,-.34,-.92)],[.185,V(-.13,.37,-.92)],[.245,V(.12,-.06,.99)],[.36,V(.20,-.73,.65)],[.72,idle]]).lerp(idle,a.blocked?.46:0);
  else if(active&&drain)dir=keyVec(k,[[0,idle],[.13,V(-.18,-1,-.20)],[.245,V(.08,-.83,.56)],[.37,V(.15,-1,.29)],[.72,idle]]);
  const q=this.torso.quaternion.clone().multiply(this.arms[0].upper.quaternion).multiply(this.arms[0].lower.quaternion);
  this.censer.quaternion.setFromUnitVectors(down,dir.normalize().applyQuaternion(q.invert()));
  this.bowl.rotation.set(.10*Math.sin(a.time*3.1)+.25*strike,.35*wave+.34*strike,.12*drift);
  const cast=active&&(drain||!heavy)?key(k,[[0,0],[.12,.5],[.245,1],[.48,.65],[.72,0]]):0;
  this.emberMat.emissiveIntensity=.36+.23*Math.sin(a.time*3.7)+cast*1.35;
  this.eyeMat.emissiveIntensity=.82+.4*cast+.08*wave;
  this.smokeMat.opacity=.19+cast*.31;
  this.motes.forEach((m,i)=>{const f=(a.time*(.31+cast*.55)+i*.173)%1,q=i*2.399+a.time*.62;m.visible=i<3||cast>.12;
   m.position.set(Math.sin(q)*(.035+f*.08),-.04+f*(.29+cast*.24),Math.cos(q)*(.035+f*.08)+f*.10*cast);m.rotation.set(0,i,0);m.scale.setScalar((.58+f*.75)*(1+cast*.5));});
 }
 appearance(c:THREE.Color,e:THREE.Color,emission:number,opacity=1){tintMaterial(this.material,c,e,Math.max(.24,emission+.07),opacity);this.eyeMat.opacity=this.emberMat.opacity=opacity;for(const m of [this.eyeMat,this.emberMat]){const fade=opacity<.999;if(fade!==m.transparent){m.transparent=fade;m.depthWrite=!fade;m.needsUpdate=true;}}if(opacity<.999)this.smokeMat.opacity*=opacity;}
 /** The death, `t` 0…1: it throws its head back and pours down into the floor. The
  * world fades the figure out and draws what it leaves behind. */
 fall(t:number){
  const p=Math.max(0,Math.min(1,t)),ramp=(a:number,b:number)=>{const q=Math.max(0,Math.min(1,(p-a)/(b-a)));return q*q*(3-2*q);};
  const d=this.dying??={yaw:this.root.rotation.y,float:this.float.position.y};
  const jolt=ramp(0,.08)*(1-ramp(.1,.3)),sink=ramp(.2,.92);
  this.root.rotation.set(0,d.yaw+.9*sink,0);this.root.scale.set(1+.22*sink,1-.46*sink,1+.22*sink);
  this.root.position.y=-.6*sink;this.float.position.y=d.float*(1-sink)+.12*jolt;
  this.torso.rotation.x=-.45*jolt+.4*sink;this.skirt.rotation.y=sink*.6;this.rear.rotation.z=sink*.3;
  this.motes.forEach(m=>{m.visible=false;});
 }
 dispose(){if(this.disposed)return;this.disposed=true;disposeActor(this.root,[this.material,this.eyeMat,this.emberMat,this.smokeMat],this.atlas);}
}
