/** Subterra bestiary: genuine sculpted volumes, articulated joints and the
 * original authored sprite pixels, not camera-facing silhouettes. */
import * as THREE from 'three';
import {PaintAtlas,readPaint,V,ringY,ringZ,loft,sample,solid,joint,rod,mapGeo,paintedMaterial,softenOrganic,tintMaterial,disposeActor,limb,solveLimb,clamp,key,type Mapping,type Swatch,type Limb} from './enemyModelArt';
import {CreatureLocomotion,standing,type CreatureGround} from './creatureLocomotion';
import type {EnemyArtId} from './authoredEnemies';
import type {EnemyIntentKind} from './types';
import type {ActorContact} from './bestiaryLocomotion';

export const CAVE_MODEL_ARTS=['cave_dog','giant_rat','giant_snake','giant_toad','miner','miner_wraith','fire_guardian','fire_guardian_olda'] as const;
export type CaveModelArt=typeof CAVE_MODEL_ARTS[number];
export const isCaveModelArt=(id:EnemyArtId):id is CaveModelArt=>CAVE_MODEL_ARTS.includes(id as CaveModelArt);
type Rect=readonly [number,number,number,number];
type Design={size:[number,number];body:Rect;head:Rect;limb:Rect;accent:Rect;dark:number;main:number;light:number;extra:number;};
const DESIGNS:Record<CaveModelArt,Design>={
 cave_dog:{size:[138,116],body:[.40,.19,.72,.56],head:[.09,.34,.34,.61],limb:[.24,.62,.34,.88],accent:[.13,.53,.26,.68],dark:0x403533,main:0x756650,light:0xa2937d,extra:0x322c27},
 giant_rat:{size:[132,98],body:[.42,.14,.73,.60],head:[.13,.40,.36,.67],limb:[.24,.74,.36,.89],accent:[.33,.35,.40,.49],dark:0x44332a,main:0x795b43,light:0xb68b68,extra:0xb47c60},
 giant_snake:{size:[128,100],body:[.42,.63,.79,.78],head:[.18,.16,.50,.31],limb:[.44,.37,.60,.62],accent:[.34,.27,.54,.35],dark:0x53472a,main:0x8e7947,light:0xc2aa76,extra:0x80683c},
 giant_toad:{size:[140,96],body:[.48,.24,.77,.57],head:[.12,.28,.45,.53],limb:[.51,.59,.65,.82],accent:[.27,.49,.48,.66],dark:0x55452a,main:0x8e7539,light:0xc3a267,extra:0x6a572f},
 miner:{size:[108,142],body:[.35,.32,.55,.57],head:[.43,.235,.59,.35],limb:[.25,.62,.44,.88],accent:[.20,.34,.32,.51],dark:0x4c3a2a,main:0x897157,light:0xbba586,extra:0x684d34},
 miner_wraith:{size:[126,142],body:[.36,.27,.62,.65],head:[.40,.10,.55,.25],limb:[.43,.66,.57,.88],accent:[.27,.55,.39,.69],dark:0x343b3c,main:0x656963,light:0xa2a39b,extra:0x41494b},
 fire_guardian:{size:[156,184],body:[.32,.34,.59,.59],head:[.44,.29,.58,.40],limb:[.31,.65,.43,.84],accent:[.23,.29,.43,.43],dark:0x432722,main:0x8d3c20,light:0xe98b2a,extra:0x281f20},
 fire_guardian_olda:{size:[156,184],body:[.43,.35,.57,.63],head:[.435,.30,.555,.415],limb:[.34,.67,.42,.86],accent:[.15,.28,.41,.42],dark:0x302b2b,main:0x773015,light:0xff9f19,extra:0x393336}
};
const artCache=new WeakMap<THREE.Texture,{atlas:PaintAtlas;refs:number}>();
const box=(x:number,y:number,z:number,w:number,h:number,d:number,a:PaintAtlas,k:string)=>{const g=mapGeo(new THREE.BoxGeometry(w,h,d),a,k);g.translate(x,y,z);return g;};
type Pose={time:number;ground?:CreatureGround;attackElapsed:number;attackKind?:EnemyIntentKind;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number};
type Leg={rig:Limb;foot:THREE.Group;rest:THREE.Vector3;side:number;fore:boolean};
export class CaveCreatureModel{
 readonly root=new THREE.Group();readonly atlas:PaintAtlas;readonly material:THREE.MeshStandardMaterial;readonly locomotion:CreatureLocomotion;
 readonly shadow:[number,number];
 private body=new THREE.Group();private head?:THREE.Group;private jaw?:THREE.Group;private tail:THREE.Group[]=[];private legs:Leg[]=[];private arms:THREE.Group[]=[];private forearms:THREE.Group[]=[];private robes:THREE.Group[]=[];private flames:THREE.Mesh[]=[];private mats:THREE.Material[]=[];private flameMat?:THREE.MeshBasicMaterial;private snakeParts:THREE.Group[]=[];private disposed=false;private source:THREE.Texture;
 private type:'dog'|'rat'|'snake'|'toad'|'human'|'ghost'|'guardian';
 constructor(readonly art:CaveModelArt,source:THREE.Texture,id:string){
  const d=DESIGNS[art], [w,h]=d.size;
  this.type=art==='cave_dog'?'dog':art==='giant_rat'?'rat':art==='giant_snake'?'snake':art==='giant_toad'?'toad':art==='miner'?'human':art==='miner_wraith'?'ghost':'guardian';
  const sw=(key:string,r:Rect,base:number,fur=false,tip?:number):Swatch=>({key,rect:[Math.floor(r[0]*w),Math.floor(r[1]*h),Math.floor(r[2]*w),Math.floor(r[3]*h)],base,fur,tip,fold:.055});
  const fur=['dog','rat','snake','toad'].includes(this.type);
  this.source=source;let cached=artCache.get(source);if(!cached){cached={atlas:new PaintAtlas(readPaint(source,w,h),[sw('body',d.body,d.main,fur),sw('head',d.head,d.main,fur),sw('leg',d.limb,d.main,fur,d.light),sw('accent',d.accent,d.light),sw('dark',d.limb,d.dark),sw('extra',d.accent,d.extra)],art+' / original painting'),refs:0};artCache.set(source,cached);}cached.refs++;this.atlas=cached.atlas;
  this.material=paintedMaterial(this.atlas,this.type==='guardian'?.42:this.type==='ghost'?.27:.20);this.mats.push(this.material);
  this.root.name=art+' · sculpted pixel 3D';this.body.name='body / centre of mass';this.root.add(this.body);
  const c:ActorContact['kind']=this.type==='rat'?'rat':this.type==='dog'?'paw':this.type==='snake'?'snake':this.type==='toad'?'toad':this.type==='ghost'?'glide':'boot';
  this.locomotion=new CreatureLocomotion(id,c,this.type==='snake'?.55:this.type==='toad'?.78:this.type==='rat'?.34:this.type==='dog'?.40:.53,this.type==='ghost'?2.15:2.9);
  this.shadow=this.type==='snake'?[1.65,1.8]:this.type==='toad'?[1.6,1.25]:this.type==='dog'?[.95,1.95]:this.type==='rat'?[1.05,1.52]:[.97,.78];
  if(this.type==='snake')this.buildSnake(d);
  else if(this.type==='dog'||this.type==='rat'||this.type==='toad')this.buildBeast(d);
  else this.buildHumanoid(d);
  this.pose({time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0});
 }
 private sculpt(parent:THREE.Object3D,n:string,p:THREE.Vector3,g:THREE.BufferGeometry[],organic=true){return solid(parent,n,this.material,p,organic?g.map(softenOrganic):g);}
 private patch(r:Rect,axis:'front'|'side',minX:number,maxX:number,minY:number,maxY:number,k:string):Mapping{
  const a=this.atlas;return (p,n,s,t)=>{
   if(axis==='front'?n.z>.30:Math.abs(n.x)>.35){
    const u=clamp(((axis==='front'?p.x:-p.z)-minX)/(maxX-minX)),v=clamp((maxY-p.y)/(maxY-minY));
    return a.paint((r[0]+(r[2]-r[0])*u)*a.width,(r[1]+(r[3]-r[1])*v)*a.height);
   }return a.material(k,s,t);
  };
 }
 private buildBeast(d:Design){
  const a=this.atlas,rat=this.type==='rat',toad=this.type==='toad';
  const w=toad?.53:rat?.35:.23,h=toad?.62:rat?.63:.72,z=toad?.45:rat?.43:.59;
  const bodyMap=this.patch(d.body,'side',-z,z,h-.31,h+.37,'body');
  if(rat){this.root.scale.y=.84;this.root.scale.x=1.12;}
  this.sculpt(this.body,'ribcage, flank, tapered haunch',V(),[loft([ringZ(-z,0,h,w*.66,.17),ringZ(-z*.65,0,h,w,.29),ringZ(0,0,h,w*(rat?1.13:1),toad?.34:rat?.37:.25),ringZ(z*.67,0,h-.02,w*.88,.26),ringZ(z,0,h-.015,w*.56,.18)],bodyMap,14)]);
  const hp=V(0,toad?.65:rat?.59:.77,z*.72);this.head=joint(this.body,hp,V(),'head');const hh=hp.y,zz=hp.z;
  const headMap=this.patch(d.head,'side',-zz-.5,-zz+.25,hh-.22,hh+.27,'head');
  this.sculpt(this.head,'face, cheekbones and muzzle',hp,[loft([ringZ(zz-.16,0,hh,w*.53,.16),ringZ(zz+.05,0,hh+.04,w*(toad?.89:.69),toad?.24:.20),ringZ(zz+.23,0,hh,w*(toad?.85:.57),.15),ringZ(zz+.40,0,hh-.07,w*(toad?.74:.28),.075)],headMap,12),
   loft([ringZ(zz+.37,0,hh-.065,w*(toad?.69:.29),.045),ringZ(zz+.43,0,hh-.065,w*(toad?.60:.19),.021)],sample(a,'dark'),9)]);
  const jp=V(0,hh-.12,zz+.05);this.jaw=joint(this.head,jp,hp,'hinged jaw');
  this.sculpt(this.jaw,'lower jaw',jp,[loft([ringZ(zz+.015,0,hh-.12,w*.42,.068),ringZ(zz+.21,0,hh-.145,w*.56,.063),ringZ(zz+.40,0,hh-.12,w*.28,.033)],sample(a,'accent'),10)]);
  const eyes=new THREE.MeshStandardMaterial({color:toad?0xb7a046:0x8a603e,emissive:0x4c2b13,emissiveIntensity:.42,roughness:1});this.mats.push(eyes);
  const pupil=new THREE.MeshStandardMaterial({color:0x161310,roughness:1});this.mats.push(pupil);
  for(const s of [-1,1]){
   const e=V(s*w*(toad?.69:.47),hh+(toad?.19:.12),zz+(toad?.24:.23));
   if(toad)this.sculpt(this.head,'raised eye socket '+s,hp,[loft([ringY(e.y-.115,e.x,e.z,.12,.12),ringY(e.y-.035,e.x,e.z,.13,.115),ringY(e.y+.028,e.x,e.z,.065,.06)],sample(a,'head'),9)]);
   else this.sculpt(this.head,rat?'round fleshy ear':'drooping pointed ear',hp,[loft([ringY(hh+.10,s*w*.42,zz-.025,.082,.065),ringY(hh+.23,s*w*.58,zz-.055,rat?.083:.057,.052),ringY(hh+(rat?.30:.35),s*w*.61,zz-.07,rat?.048:.012,.027)],sample(a,'accent'),10)]);
   const eye=new THREE.Mesh(new THREE.SphereGeometry(toad?.072:.031,9,6),eyes);eye.position.copy(e.clone().sub(hp));this.head.add(eye);
   const dot=new THREE.Mesh(new THREE.SphereGeometry(toad?.024:.013,7,5),pupil);dot.position.copy(e.clone().sub(hp).add(V(s*.013,0,toad?.062:.028)));this.head.add(dot);
   if(!toad){for(let j=0;j<2;j++){const tooth=new THREE.ConeGeometry(rat?.019:.012,rat?.075:.055,5);tooth.rotateZ(Math.PI);tooth.translate(s*(.055+j*.025),hh-.10,zz+.35-j*.045);const m=solid(this.head,'incisor / canine',new THREE.MeshStandardMaterial({color:0xcfc0a1,roughness:1}),hp,[tooth]);this.mats.push(m.material as THREE.Material);}}
  }
  for(let i=0;i<4;i++){
   const s=i%2?1:-1,fore=i<2;
   const hip=V(s*w*.65,toad?.42:rat?.43:.64,fore?z*.55:-z*.64);
   const knee=V(s*w*(toad?1.20:.77),toad?.21:rat?.24:.32,hip.z+(fore?-.09:.15));
   const ankle=V(s*w*(toad?1.21:.77),.065,hip.z+(fore?.14:-.04));
   const up=joint(this.body,hip,V(),'leg '+i),low=joint(up,knee,hip,'joint '+i),foot=joint(this.root,ankle,V(),'grounded foot '+i);
   const thick=toad?(fore?.09:.18):rat?.085:.070;
   this.sculpt(up,'muscle and thigh',hip,[rod(hip,knee,thick*1.1,thick*.68,a,'leg',10)]);
   this.sculpt(low,'shank',knee,[rod(knee,ankle,thick*.68,thick*.50,a,'leg',8)]);
   this.sculpt(foot,'paw and individual toes',ankle,[loft([ringY(.10,ankle.x,ankle.z,thick*.6,.07),ringY(.035,ankle.x,ankle.z+.07,thick,.12),ringY(.005,ankle.x,ankle.z+.07,thick*.94,.11)],sample(a,'leg'),9),...[-1,0,1].map(j=>rod(V(ankle.x+j*thick*.5,.035,ankle.z+.09),V(ankle.x+j*thick*.64,.025,ankle.z+.17),thick*.20,.008,a,'accent',6))]);
   this.legs.push({rig:limb(up,low,hip,knee,ankle),foot,rest:ankle,side:s,fore});
  }
  if(!toad){
   let prev=this.body,from=V(),p=V(0,h-.035,-z);
   for(let j=0;j<(rat?7:4);j++){const next=p.clone().add(V(j%2?.025:-.015,rat?-.055:-.10,-(rat?.13:.105))),g=joint(prev,p,from,'tail segment '+j);this.tail.push(g);this.sculpt(g,'tapered tail',p,[rod(p,next,(rat?.064:.09)*(1-j/(rat?8:5)),(rat?.064:.09)*(1-(j+1)/(rat?8:5)),a,rat?'accent':'body',9)]);prev=g;from=p;p=next;}
  }
 }
 private buildSnake(d:Design){
  const a=this.atlas;
  // Continuous, overlapping tapered sections form the grounded coil; the neck
  // has an independent hierarchy so the head can reach towards the player.
  for(let i=0;i<19;i++){const g=new THREE.Group();this.body.add(g);this.snakeParts.push(g);
   const r=.18*(.52+.48*i/18);
   this.sculpt(g,'scaled coil '+i,V(),[loft([ringZ(-.13,0,0,r*.92,r*.76),ringZ(0,0,0,r,r*.79),ringZ(.13,0,0,r*.92,r*.76)],(p,n,s,t)=>a.material(n.y<-.3?'accent':'body',s,t),12)]);
  }
  const neck=V(0,.35,.22);this.head=joint(this.body,neck,V(),'raised striking neck');
  this.sculpt(this.head,'curved neck and skull',neck,[loft([ringY(.24,0,.24,.17,.14),ringY(.50,-.05,.20,.16,.145),ringY(.75,.02,.10,.13,.14),ringY(.96,.04,.16,.12,.12),ringY(1.09,0,.29,.14,.16)],sample(a,'body'),13),loft([ringZ(.16,0,1.10,.12,.12),ringZ(.30,0,1.15,.18,.13),ringZ(.49,0,1.14,.20,.106),ringZ(.68,0,1.12,.13,.067)],this.patch(d.head,'side',-.69,-.15,1.02,1.29,'head'),12)]);
  const j=V(0,1.065,.31);this.jaw=joint(this.head,j,neck,'hinged snake jaw');this.sculpt(this.jaw,'underside of jaw',j,[loft([ringZ(.29,0,1.06,.12,.035),ringZ(.49,0,1.035,.16,.045),ringZ(.67,0,1.07,.10,.027)],sample(a,'accent'),10)]);
  const eyeMat=new THREE.MeshStandardMaterial({color:0xc6a855,emissive:0x8f6e22,emissiveIntensity:.4,roughness:1});const teeth=new THREE.MeshStandardMaterial({color:0xe6d6ad,roughness:1});this.mats.push(eyeMat,teeth);
  for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.028,8,6),eyeMat);e.position.set(s*.174,1.17-neck.y,.48-neck.z);this.head.add(e);const f=new THREE.ConeGeometry(.019,.12,6);f.rotateZ(Math.PI);f.translate(s*.095,1.035,.61);solid(this.head,'fang',teeth,neck,[f]);}
 }
 private buildHumanoid(d:Design){
  const a=this.atlas,ghost=this.type==='ghost',guard=this.type==='guardian',olda=this.art==='fire_guardian_olda',wide=guard?.29:.23;
  const torso=this.patch(d.body,'front',-wide,wide,.74,1.43,'body');
  this.sculpt(this.body,'layered torso and belt',V(),[loft([ringY(.76,0,0,wide*.74,.15),ringY(.94,0,0,wide,.17),ringY(1.10,0,0,wide*.92,.17),ringY(1.32,0,0,wide,.19),ringY(1.43,0,0,wide*.78,.15)],torso,12),loft([ringY(.86,0,0,wide*1.02,.185),ringY(.94,0,0,wide*1.03,.185)],sample(a,'dark'),10)],!guard);
  const hp=V(0,1.43,0);this.head=joint(this.body,hp,V(),'head / helmet');this.sculpt(this.head,guard?'horned helmet':ghost?'weathered hood':'hood and human face',hp,[loft([ringY(1.43,0,0,.12,.11),ringY(1.54,0,.015,.15,.13),ringY(1.71,0,0,.16,.135),ringY(1.80,0,-.015,.11,.10),ringY(1.845,0,-.02,.047,.05)],this.patch(d.head,'front',-.16,.16,1.44,1.84,'head'),12)],!guard);
  if(!guard&&!ghost){
   this.sculpt(this.head,'facial relief and nose',hp,[loft([ringY(1.48,0,.103,.071,.036),ringY(1.55,0,.121,.092,.050),ringY(1.65,0,.127,.097,.043),ringY(1.72,0,.105,.087,.028)],
    this.patch([.487,.275,.594,.36],'front',-.10,.10,1.48,1.72,'head'),10),loft([ringY(1.574,0,.176,.025,.023),ringY(1.635,0,.167,.019,.019)],this.patch([.53,.29,.56,.323],'front',-.025,.025,1.574,1.635,'head'),8)]);
  }
  if(guard){
   // The original child's fiery cross is a raised visor with its own firelit
   // colour, so it remains recognisable under the dim cave illumination.
   const visor=new THREE.MeshStandardMaterial({color:olda?0xff5420:0xc44a1b,emissive:olda?0xff6a16:0xd54d0a,emissiveIntensity:olda?1.25:.72,roughness:1});
   const core=new THREE.MeshStandardMaterial({color:0xffe6a0,emissive:0xffac37,emissiveIntensity:.9,roughness:1});this.mats.push(visor,core);
   const vbox=(x:number,y:number,z:number,w:number,h:number,depth:number,mat:THREE.Material)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,depth),mat);mesh.position.copy(V(x,y,z).sub(hp));this.head!.add(mesh);};
   vbox(0,1.63,.143,olda?.097:.074,olda?.16:.119,.026,visor);
   vbox(0,1.63,.161,.018,olda?.136:.088,.012,core);
   vbox(0,1.666,.161,olda?.072:.057,.018,.012,core);
  }
  if(guard){for(const s of [-1,1]){
   const pts=[V(s*.12,1.72,-.04),V(s*.23,1.80,-.04),V(s*.27,1.96,-.02),V(s*.19,2.035,.02)];
   this.sculpt(this.head,'curved horn',hp,pts.slice(1).map((p,i)=>rod(pts[i],p,.055-i*.013,.045-i*.013,a,'dark',7)),false);
  }}
  for(const s of [-1,1]){
   const hip=V(s*.13,.84,0),knee=V(s*.135,.43,.035),ankle=V(s*.14,.095,0);
   if(!ghost){
    const u=joint(this.body,hip,V(),'hip '+s),l=joint(u,knee,hip,'knee '+s),f=joint(this.root,ankle,V(),'boot '+s);
    this.sculpt(u,'thigh',hip,[loft([ringY(.87,hip.x,0,.118,.123),ringY(.65,hip.x,.01,.101,.103),ringY(.43,knee.x,knee.z,.079,.084)],sample(a,'leg'),10)],!guard);
    this.sculpt(l,'armoured shank / gaiter',knee,[loft([ringY(.47,knee.x,knee.z,.085,.09),ringY(.30,ankle.x,.015,.079,.077),ringY(.095,ankle.x,0,.078,.073)],sample(a,'leg'),10)],!guard);
    this.sculpt(f,'heavy boot',ankle,[loft([ringY(.18,ankle.x,.025,.077,.09),ringY(.07,ankle.x,.084,.093,.173),ringY(.012,ankle.x,.08,.096,.164)],sample(a,'dark'),10)],false);
    this.legs.push({rig:limb(u,l,hip,knee,ankle),foot:f,rest:ankle,side:s,fore:true});
   }
   const sh=V(s*(wide+.055),1.35,0),el=V(s*(wide+.09),1.02,.02),hand=V(s*(wide+.05),.78,.10);
   const upper=joint(this.body,sh,V(),'shoulder '+s),lower=joint(upper,el,sh,'elbow '+s);this.arms.push(upper);this.forearms.push(lower);
   this.sculpt(upper,'upper arm and shoulder protection',sh,[rod(sh,el,guard?.115:.088,.075,a,'accent',10),...(guard?[loft([ringY(1.52,sh.x,0,.11,.12),ringY(1.44,sh.x+s*.065,0,olda?.235:.19,.17),ringY(1.29,sh.x+s*.06,0,.18,.14),ringY(1.20,sh.x,0,.104,.11)],this.patch(olda?(s<0?[.23,.37,.45,.54]:[.56,.37,.78,.54]):(s<0?[.22,.33,.41,.49]:[.59,.33,.73,.49]),'front',sh.x-.24,sh.x+.24,1.20,1.52,'accent'),12)]:[])],!guard);
   this.sculpt(lower,'forearm, glove and fingers',el,[rod(el,hand,.079,.067,a,'leg',9),loft([ringY(.68,hand.x,hand.z,.061,.071),ringY(.80,hand.x,hand.z,.079,.080),ringY(.85,hand.x,hand.z,.069,.069)],sample(a,'accent'),9)],!guard);
   if(s===1){
    const grip=V(hand.x,.76,.10),end=V(hand.x,.76,.72);
    const weapon=[rod(V(grip.x,.76,-.28),end,.032,.029,a,'extra',7)];
    if(guard)weapon.push(box(end.x,end.y,end.z,.24,.34,.24,a,'dark'),box(end.x,end.y,end.z+.13,.237,.29,.033,a,'accent'),box(end.x,end.y,end.z-.13,.237,.29,.033,a,'accent'));
    else weapon.push(rod(V(end.x,.55,end.z),V(end.x,.94,end.z),.037,.048,a,'dark',7),rod(V(end.x,.94,end.z),V(end.x,.91,end.z+.20),.048,.008,a,'accent',6),rod(V(end.x,.55,end.z),V(end.x,.48,end.z+.19),.035,.008,a,'dark',6));
    this.sculpt(lower,guard?'forged hammer':'iron pickaxe',el,weapon,false);
   }
  }
  if(ghost)for(let i=0;i<9;i++){
   const angle=i/9*Math.PI*2,x=Math.sin(angle)*.21,z=Math.cos(angle)*.15,p=V(x,.95,z),g=joint(this.body,p,V(),'torn cloth '+i);
   this.robes.push(g);this.sculpt(g,'ragged spectral cloth',p,[loft([ringY(1.02,x,z,.13,.07),ringY(.70,x*1.15,z*1.13,.13,.083),ringY(.34,x*1.3,z*1.3,.10,.06,.08),ringY(.15+(i%3)*.10,x*1.4,z*1.4,.015,.02,.05)],sample(a,'body'),8)]);
  }
  if(guard){
   this.flameMat=new THREE.MeshBasicMaterial({color:0xff8a26,transparent:true,opacity:.83,depthWrite:false,vertexColors:true});this.mats.push(this.flameMat);
   const anchors=[this.head,...this.forearms,...this.legs.map(l=>l.foot)].filter((o):o is THREE.Group=>!!o);
   for(const [i,p] of anchors.entries())for(let j=0;j<3;j++){
    const g=new THREE.BoxGeometry(.035,.12,.035);const n=g.getAttribute('position').count,col=[];for(let k=0;k<n;k++){const y=g.getAttribute('position').getY(k);col.push(1,y<0?.94:.41,y<0?.20:.045);}g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    const m=new THREE.Mesh(g,this.flameMat);m.name='rising flame '+i+' '+j;m.userData={i,j,y:i===0?.37:i<3?-.17:.07};p.add(m);this.flames.push(m);
   }
  }
 }
 advance(t:number,x:number,z:number,yaw:number,engaged=false,realtime=false){return this.locomotion.update(t,x,z,yaw,engaged,realtime);}
 pose(a:Pose){
  const g=a.ground??standing(),phase=g.phase*Math.PI*2,pace=g.pace,move=g.motion!=='idle';
  const t=a.attackElapsed,k=Number.isFinite(t)&&t>=0&&t<.82?t:-1,wind=a.windup+(k>=0?key(k,[[0,0],[.13,1],[.24,0],[.82,0]]):0),strike=k>=0?key(k,[[0,0],[.13,0],[.26,1],[.38,.8],[.82,0]])*(a.blocked?.52:1):0;
  const beast=this.type==='rat'||this.type==='dog'||this.type==='toad',frog=this.type==='toad';
  const hop=frog&&move?Math.pow(Math.max(0,Math.sin(phase)),1.4)*.24*pace:0;
  this.root.rotation.set(0,g.yaw,0);this.root.position.y=0;
  this.body.position.set(Math.sin(phase)*.012*pace,hop+(beast?.027:.036)*Math.abs(Math.sin(phase))*pace-(a.wounded?.06:0)-(a.unbalanced?.04:0)+((frog?.16:.035)*strike),.29*strike-.07*wind-.10*a.hit);
  this.body.rotation.set((beast?-.12:.12)*strike+.08*wind,0,(a.unbalanced?.10:0));
  if(this.head)this.head.rotation.set(-.18*strike+.07*wind+(a.wounded?.12:0),Math.sin(a.time*2)*.034,0);
  if(this.jaw)this.jaw.rotation.x=.025+.035*Math.sin(a.time*3)+.58*strike;
  for(let i=0;i<this.legs.length;i++){
   const l=this.legs[i],p=phase+(l.side>0?Math.PI:0)+(beast&&!l.fore?Math.PI:0);
   const stride=g.motion==='turn'?.12:beast?.20:.26;
   const swing=Math.sin(p)*pace*(move?1:.4),lift=Math.max(0,Math.cos(p))*pace*(beast?.14:.18);
   const target=l.rest.clone().add(V(g.motion==='turn'?swing*.08:0,lift+hop*.70+(frog&&strike>0?.15*strike:0),swing*stride+(beast&&l.fore?.32*strike:0)));
   l.foot.position.copy(target);l.foot.rotation.set(-swing*.22,0,0);
   solveLimb(l.rig,target.clone().sub(this.body.position).applyQuaternion(this.body.quaternion.clone().invert()),V(l.side*.12,0,beast?(l.fore?-1:1):1));
  }
  this.tail.forEach((g,i)=>{g.rotation.y=Math.sin(a.time*(move?8:3)+i*.5)*(.17+.14*pace);g.rotation.x=.07*Math.sin(a.time*3+i)-.12*strike+(a.wounded?.06:0);});
  this.arms.forEach((arm,i)=>{const weapon=i===1;arm.rotation.set((weapon?1: -1)*Math.sin(phase)*.36*pace+(weapon?(-.85*wind-1.10*strike):.23*strike),weapon?.17*wind-.23*strike:0,(i?1:-1)*.07);this.forearms[i].rotation.x=weapon?-.35-.55*wind+.50*strike:-.20-.16*strike;});
  this.robes.forEach((r,i)=>{r.rotation.x=.09*Math.sin(a.time*3+i*.72)+.19*pace-.23*strike;r.rotation.z=.07*Math.sin(a.time*2+i);});
  this.snakeParts.forEach((s,i)=>{const u=i/(this.snakeParts.length-1),angle=(u-1)*Math.PI*3.1,r=.45+.13*Math.sin(u*Math.PI);const curlX=Math.sin(angle)*r,curlZ=Math.cos(angle)*r-.18;
   s.position.set(THREE.MathUtils.lerp(curlX,Math.sin(u*8-phase)*Math.sin(u*Math.PI)*.21,pace),.14+Math.max(0,Math.sin(angle))* .13*(1-pace),THREE.MathUtils.lerp(curlZ,.24-(1-u)*1.8,pace));s.rotation.y=THREE.MathUtils.lerp(angle+Math.PI/2,Math.cos(u*8-phase)*.52,pace);
  });
  this.flames.forEach((f,i)=>{const {j,y}=f.userData;const p=((a.time*(1.9+(i%4)*.18)+i*.37)%1);f.position.set(Math.sin(a.time*9+i)*.052,y+p*.35,Math.cos(a.time*7+i)*.056);f.scale.set(1-p*.65,.75+(1-p)*1.4,1-p*.6);f.rotation.z=Math.sin(a.time*7+i)*.24;f.visible=p<.89;});
 }
 appearance(c:THREE.Color,e:THREE.Color,emission:number,opacity=1){
  tintMaterial(this.material,c,e,Math.max(this.type==='guardian'?.42:this.type==='ghost'?.27:.20,emission+.065),opacity);
  for(const m of this.mats)if(m!==this.material){m.opacity=m===this.flameMat?opacity*.83:opacity;const fade=m.opacity<.999;if(m.transparent!==fade){m.transparent=fade;m.depthWrite=!fade;m.needsUpdate=true;}}
 }
 fall(t:number){this.root.rotation.z=t*(this.type==='ghost'?.25:1.32);this.root.position.y=-t*(this.type==='ghost'?.14:.24);this.flames.forEach((f,i)=>f.visible=t<.7&&i%2===0);}
 dispose(){if(this.disposed)return;this.disposed=true;const cached=artCache.get(this.source);if(cached&&--cached.refs===0){cached.atlas.texture.dispose();artCache.delete(this.source);}disposeActor(this.root,this.mats,this.atlas,false);}
}
