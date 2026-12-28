/** Subterra bestiary: genuine sculpted volumes, articulated joints and the
 * original authored sprite pixels, not camera-facing silhouettes. */
import * as THREE from 'three';
import {PaintAtlas,readPaint,fitPaintToRef,V,ringY,ringZ,loft,sample,solid,joint,rod,mapGeo,paintedMaterial,softenOrganic,tintMaterial,disposeActor,limb,solveLimb,clamp,ease,key,type Mapping,type Swatch,type Limb} from './enemyModelArt';
import {CreatureLocomotion,standing,type CreatureGround,type GaitStyle} from './creatureLocomotion';
import {loadCreatureSkin,SkinRig,type SkinJoint} from './creatureSkin';
import type {EnemyArtId} from './authoredEnemies';
import type {EnemyIntentKind} from './types';
import type {ActorContact} from './bestiaryLocomotion';
import {DEATH_TIMING,type DeathKind} from './deathTiming';
import {layDown,fromFigure,type Held} from './deathProps';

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
/** Canonical 336×390 reference grid matching Pašerák Vít for sculpted miner humanoids. */
const REF_W=336,REF_H=390,REF_GROUND=384,REF_HEIGHT=1.82,REF_SCALE=REF_HEIGHT/(REF_GROUND-18);
const MINER_SWATCHES:readonly Swatch[]=[
 {key:'cap',rect:[142,22,178,42],base:0x7b6a56,kind:'cloth'},
 {key:'vest',rect:[118,92,184,160],base:0x623d28,kind:'leather'},
 {key:'belt',rect:[120,162,174,182],base:0x4b3322,kind:'leather'},
 {key:'sleeve',rect:[82,98,114,146],base:0xa69480,kind:'cloth'},
 {key:'skin',rect:[86,170,116,206],base:0xa4795d,kind:'skin'},
 {key:'pants',rect:[76,250,126,304],base:0x52453a,kind:'cloth'},
 {key:'boot',rect:[64,326,102,372],base:0x5e4631,kind:'leather'},
 {key:'wood',rect:[146,222,220,248],base:0x6e4d2e,kind:'wood'},
 {key:'iron',rect:[252,248,276,282],base:0x6e625a,kind:'metal'},
 {key:'beard',rect:[156,72,186,92],base:0x4a392d,kind:'cloth'},
];
const MINER_WRAITH_SWATCHES:readonly Swatch[]=[
 {key:'hood',rect:[126,22,162,42],base:0x494b4d,kind:'cloth'},
 {key:'mantle',rect:[166,76,206,112],base:0x50565c,kind:'cloth'},
 {key:'robe',rect:[144,152,184,212],base:0x46515b,kind:'cloth'},
 {key:'cloak',rect:[188,218,216,288],base:0x444c54,kind:'cloth'},
 {key:'rope',rect:[148,138,180,150],base:0x685a4a,kind:'leather'},
 {key:'pouch',rect:[128,150,146,174],base:0x5a4c3e,kind:'leather'},
 {key:'bone',rect:[136,46,154,66],base:0x8b8478,kind:'skin'},
 {key:'boot',rect:[180,344,204,378],base:0x4a433c,kind:'leather'},
 {key:'wood',rect:[104,198,146,214],base:0x58493b,kind:'wood'},
 {key:'iron',rect:[80,184,98,228],base:0x595550,kind:'metal'},
];
const HIRES_ART:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/characters/miner*-hires.png',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const hiresCache=new Map<string,Promise<PaintAtlas|null>>();
function loadHiresAtlas(art:'miner'|'miner_wraith'):Promise<PaintAtlas|null>{
 if(typeof Image==='undefined'||typeof document==='undefined')return Promise.resolve(null);
 const hit=hiresCache.get(art);if(hit)return hit;
 const slug=art==='miner'?'miner-hires.png':'miner-wraith-hires.png';
 const url=HIRES_ART[`../assets/subterraneum/characters/${slug}`]??Object.entries(HIRES_ART).find(([k])=>k.endsWith('/'+slug))?.[1];
 if(!url)return Promise.resolve(null);
 const p=new Promise<PaintAtlas|null>(resolve=>{
  const img=new Image();img.crossOrigin='anonymous';
  img.onload=()=>{
   try{
    const c=document.createElement('canvas');c.width=REF_W;c.height=REF_H;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    if(!ctx){resolve(null);return;}
    ctx.drawImage(img,0,0,REF_W,REF_H);
    const data=ctx.getImageData(0,0,REF_W,REF_H).data;
    const sw=art==='miner'?MINER_SWATCHES:MINER_WRAITH_SWATCHES;
    resolve(new PaintAtlas({width:REF_W,height:REF_H,data},sw,art+' / bestiary hires'));
   }catch{resolve(null);}
  };
  img.onerror=()=>resolve(null);
  img.src=url;
 });
 hiresCache.set(art,p);
 return p;
}
/** Sculpted ring in canonical 336×390 reference pixels: [y, left, right, frontZ, backZ]. */
type HullRing=readonly [number,number,number,number,number];
type HullOpts={hem?:boolean;openBottom?:boolean;front?:boolean;facets?:number;roundness?:number;uvShift?:readonly [number,number]};
function sculptHull(atlas:PaintAtlas,center:number,rings:readonly HullRing[],swatch:string,opt:HullOpts={}):THREE.BufferGeometry{
 const n=opt.facets??14,ex=opt.roundness??.76,sx=opt.uvShift?.[0]??0,sy=opt.uvShift?.[1]??0;
 const signed=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),ex);
 const pt=(x:number,y:number,z:number)=>V((x-center)*REF_SCALE,(REF_GROUND-y)*REF_SCALE,z*REF_SCALE);
 type Vtx={vec:THREE.Vector3;x:number;y:number;k:number};
 const rows:Vtx[][]=rings.map((r,ri)=>{
  const [y,left,right,front,back]=r,cx=(left+right)*.5,rx=(right-left)*.5,cz=(front+back)*.5,rz=(front-back)*.5,lower=ri===rings.length-1;
  return Array.from({length:n},(_,k)=>{
   const a=k/n*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
   const py=y+(lower&&opt.hem?[4,-4,7,-5,3,-7,6,-3,5,-8,2,-5,6,-6,4,-3][k%16]:0);
   const x=cx+rx*signed(s),z=cz+rz*signed(c);
   return {vec:pt(x,py,z),x,y:py,k};
  });
 });
 const pos:number[]=[],uv:number[]=[],y0=rings[0][0],y1=rings[rings.length-1][0],dy=Math.max(1,y1-y0+8);
 const tri=(a:Vtx,b:Vtx,c:Vtx,face:number,cap=false)=>{
  const insideFront=!cap&&opt.front!==false&&Math.cos((face+.5)*Math.PI*2/n)>.34;
  const normal=b.vec.clone().sub(a.vec).cross(c.vec.clone().sub(a.vec));
  if(!cap&&normal.z*Math.cos((face+.5)*Math.PI*2/n)+normal.x*Math.sin((face+.5)*Math.PI*2/n)<0)[b,c]=[c,b];
  for(const q of [a,b,c]){
   pos.push(q.vec.x,q.vec.y,q.vec.z);
   if(insideFront)uv.push(...atlas.paint(q.x+sx,q.y+sy));
   else if(cap)uv.push(...atlas.material(swatch,.35+.3*(q.k/n),.10+.8*(q.y-y0)/dy));
   else{let k=q.k;if(face===n-1&&k===0)k=n;uv.push(...atlas.material(swatch,k/n,(q.y-y0)/dy));}
  }
 };
 for(let i=0;i<rows.length-1;i++)for(let k=0;k<n;k++){
  const j=(k+1)%n,A=rows[i],B=rows[i+1];
  tri(A[k],A[j],B[j],k);tri(A[k],B[j],B[k],k);
 }
 const cap=(row:Vtx[],top:boolean)=>{
  const vec=row.reduce((acc,q)=>acc.add(q.vec),V()).multiplyScalar(1/n);
  const mid:Vtx={vec,x:row.reduce((acc,q)=>acc+q.x,0)/n,y:row.reduce((acc,q)=>acc+q.y,0)/n,k:n/2};
  for(let k=0;k<n;k++){
   const a=row[k],b=row[(k+1)%n],ny=a.vec.clone().sub(vec).cross(b.vec.clone().sub(vec)).y;
   if((ny>=0)===top)tri(mid,a,b,k,true);else tri(mid,b,a,k,true);
  }
 };
 cap(rows[0],true);if(!opt.openBottom)cap(rows[rows.length-1],false);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 return geo;
}
const artCache=new WeakMap<THREE.Texture,{atlas:PaintAtlas;refs:number}>();
const box=(x:number,y:number,z:number,w:number,h:number,d:number,a:PaintAtlas,k:string)=>{const g=mapGeo(new THREE.BoxGeometry(w,h,d),a,k);g.translate(x,y,z);return g;};
/** `nextKind` is the blow being wound up, `room` the distance to the party in metres. */
type Pose={time:number;ground?:CreatureGround;attackElapsed:number;attackKind?:EnemyIntentKind;nextKind?:EnemyIntentKind;room?:number;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number};
// Seconds since the blow started → how far the pose has gone.
type Curve=readonly [number,number][];
const BLOW:{quick:{wind:Curve;strike:Curve};heavy:{wind:Curve;strike:Curve}}={
 quick:{wind:[[0,0],[.12,.7],[.2,0],[.82,0]],strike:[[0,0],[.14,0],[.23,1],[.31,.85],[.54,0],[.82,0]]},
 heavy:{wind:[[0,0],[.13,1],[.24,0],[.82,0]],strike:[[0,0],[.13,0],[.27,1],[.44,.9],[.82,0]]},
};
const SNAP:Curve=[[0,0],[.12,.75],[.23,.62],[.32,0],[.82,0]];
/** A heavy animal attack: leap forward and hop back. */
const LEAP:Curve=[[0,0],[.14,0],[.28,1],[.46,1],[.70,0],[.82,0]];
const FLIGHT:Curve=[[0,0],[.14,0],[.20,1],[.28,1],[.38,0],[.50,0],[.58,.6],[.70,0],[.82,0]];
type Leg={rig:Limb;foot:THREE.Group;rest:THREE.Vector3;side:number;fore:boolean};
/** Where a death started from. */
type Dying={yaw:number;root:THREE.Vector3;body:THREE.Vector3;lean:THREE.Quaternion;head:number;arms:THREE.Euler[];forearms:number[];feet:{at:THREE.Vector3;turn:THREE.Quaternion}[];held?:Held;pieces:(Held|undefined)[]};
/** How far the miner turns and slides while falling, and when his hand opens (seconds). */
const HUMAN_TURN=.85,HUMAN_SLIDE=.66,HUMAN_LETS_GO=.32;
const ramp=(v:number,a:number,b:number)=>ease((v-a)/(b-a));
export class CaveCreatureModel{
 readonly root=new THREE.Group();readonly atlas:PaintAtlas;readonly material:THREE.MeshStandardMaterial;readonly locomotion:CreatureLocomotion;
 readonly shadow:[number,number];
 private skin?:SkinRig;private torso?:THREE.Mesh;private held?:THREE.Object3D;private hammer?:THREE.Object3D;private dying?:Dying;
 private body=new THREE.Group();private head?:THREE.Group;private jaw?:THREE.Group;private tail:THREE.Group[]=[];private legs:Leg[]=[];private arms:THREE.Group[]=[];private forearms:THREE.Group[]=[];private robes:THREE.Group[]=[];private flames:THREE.Mesh[]=[];private mats:THREE.Material[]=[];private flameMat?:THREE.MeshBasicMaterial;private snakeParts:THREE.Group[]=[];private disposed=false;private source:THREE.Texture;
 private type:'dog'|'rat'|'snake'|'toad'|'human'|'ghost'|'guardian';
 constructor(readonly art:CaveModelArt,source:THREE.Texture,id:string){
  const d=DESIGNS[art], [w,h]=d.size;
  this.type=art==='cave_dog'?'dog':art==='giant_rat'?'rat':art==='giant_snake'?'snake':art==='giant_toad'?'toad':art==='miner'?'human':art==='miner_wraith'?'ghost':'guardian';
  const sw=(key:string,r:Rect,base:number,fur=false,tip?:number):Swatch=>({key,rect:[Math.floor(r[0]*w),Math.floor(r[1]*h),Math.floor(r[2]*w),Math.floor(r[3]*h)],base,fur,tip,fold:.055});
  const fur=['dog','rat','snake','toad'].includes(this.type);
  this.source=source;let cached=artCache.get(source);
  if(!cached){
   const raw=readPaint(source,w,h);
   const atlas=this.type==='human'
    ?new PaintAtlas(fitPaintToRef(raw,REF_W,REF_H,18,383),MINER_SWATCHES,'miner / sculpted pixel 3D')
    :this.type==='ghost'
     ?new PaintAtlas(fitPaintToRef(raw,REF_W,REF_H,18,383),MINER_WRAITH_SWATCHES,'miner_wraith / sculpted pixel 3D')
     :new PaintAtlas(raw,[sw('body',d.body,d.main,fur),sw('head',d.head,d.main,fur),sw('leg',d.limb,d.main,fur,d.light),sw('accent',d.accent,d.light),sw('dark',d.limb,d.dark),sw('extra',d.accent,d.extra)],art+' / original painting');
   cached={atlas,refs:0};artCache.set(source,cached);
  }
  cached.refs++;this.atlas=cached.atlas;
  this.material=paintedMaterial(this.atlas,this.type==='guardian'?.42:this.type==='ghost'?.24:.20);this.mats.push(this.material);
  this.root.name=art+' · sculpted pixel 3D';this.body.name='body / centre of mass';this.root.add(this.body);
  const c:ActorContact['kind']=this.type==='rat'?'rat':this.type==='dog'?'paw':this.type==='snake'?'snake':this.type==='toad'?'toad':this.type==='ghost'?'glide':'boot';
  this.shadow=this.type==='snake'?[1.65,1.8]:this.type==='toad'?[1.6,1.25]:this.type==='dog'?[.95,1.95]:this.type==='rat'?[1.05,1.52]:[.97,.78];
  if(this.type==='snake')this.buildSnake(d);
  else if(this.type==='dog'||this.type==='rat'||this.type==='toad')this.buildBeast(d);
  else if(this.type==='human')this.buildMiner();
  else if(this.type==='ghost')this.buildMinerWraith();
  else this.buildHumanoid(d);
  const gait:GaitStyle|undefined=this.type==='toad'?{kind:'hop',length:.9,height:.3}
   :this.type==='rat'||this.type==='dog'?{kind:'paws',rest:this.legs.map(l=>[l.rest.x*this.root.scale.x,l.rest.z*this.root.scale.z] as [number,number]),step:this.type==='rat'?.17:.23,maxStep:this.type==='rat'?.32:.44,lift:this.type==='rat'?.07:.10}
   :undefined;
  this.locomotion=new CreatureLocomotion(id,c,this.type==='snake'?.55:this.type==='rat'?.34:this.type==='dog'?.40:.53,this.type==='ghost'?2.15:2.9,gait);
  this.root.rotation.order='YXZ';
  this.pose({time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0});
  if(art==='miner'||art==='miner_wraith'){
   void loadHiresAtlas(art).then(hires=>{
    if(!hires||this.disposed)return;
    this.material.map=hires.texture;this.material.emissiveMap=hires.texture;this.material.needsUpdate=true;
   });
  }
  // A sculpted model from a file replaces the built figure once it has loaded.
  void loadCreatureSkin(art).then(scene=>{if(scene&&!this.disposed)this.adoptSkin(scene);});
 }
 /** Returns false (and keeps the built figure) when the file has no usable skeleton. */
 adoptSkin(scene:THREE.Object3D){
  const four=this.legs.length===4,snake=this.type==='snake';
  const joints:SkinJoint[]=[{bone:'body',source:this.body,required:true}];
  // The dog and the rat carry their heads low; raised a little, their faces show.
  const neck=this.type==='dog'?.3:this.type==='rat'?.15:0,lift=this.type==='dog'?.4:this.type==='rat'?.2:0;
  // The snake strikes from the foot of its raised neck; the loose coils stay as sculpted.
  if(snake&&this.head)joints.push({bone:'neck',source:this.head,required:true});
  else if(this.head)joints.push({bone:'neck',source:this.head,share:.4,lift:neck},{bone:'head',source:this.head,required:true,lift});
  if(this.jaw)joints.push({bone:'jaw',source:this.jaw,lift});
  this.tail.forEach((t,i)=>joints.push({bone:'tail'+(i+1),source:t}));
  this.arms.forEach((a,i)=>joints.push({bone:'arm_'+(i?'L':'R'),source:a,required:true},{bone:'forearm_'+(i?'L':'R'),source:this.forearms[i]}));
  const rig=SkinRig.bind(scene,joints,four?['FL','FR','BL','BR']:snake?[]:['L','R'],this.legs,this.root.scale);
  if(typeof rig==='string'){console.warn('['+this.art+'] model from file not used: '+rig);return false;}
  if(this.type==='dog'){rig.refineCoat(.76);rig.eyes(0xd8461a);}
  this.skin?.dispose();this.skin=rig;rig.attach(this.root,this.flames);rig.sync(this.root);return true;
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
  this.torso=this.sculpt(this.body,'ribcage, flank, tapered haunch',V(),[loft([ringZ(-z,0,h,w*.66,.17),ringZ(-z*.65,0,h,w,.29),ringZ(0,0,h,w*(rat?1.13:1),toad?.34:rat?.37:.25),ringZ(z*.67,0,h-.02,w*.88,.26),ringZ(z,0,h-.015,w*.56,.18)],bodyMap,14)]);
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
  private buildMiner(){
  const a=this.atlas,C=152;
  const h=(rings:readonly HullRing[],sw:string,opt?:HullOpts)=>sculptHull(a,C,rings,sw,opt);
  const pickParts=(handX:number,handY:number,handZ:number)=>{
   const end=V(handX,handY,handZ+.62);
   return [
    rod(V(handX,handY,handZ-.36),end,.029,.027,a,'wood',8),
    box(end.x,end.y,end.z,.075,.11,.085,a,'iron'),
    rod(V(end.x,end.y-.04,end.z),V(end.x,end.y-.22,end.z-.02),.034,.024,a,'iron',7),
    rod(V(end.x,end.y-.22,end.z-.02),V(end.x,end.y-.33,end.z+.16),.024,.006,a,'iron',6),
    rod(V(end.x,end.y+.04,end.z),V(end.x,end.y+.22,end.z-.01),.036,.024,a,'iron',7),
    rod(V(end.x,end.y+.22,end.z-.01),V(end.x,end.y+.31,end.z+.19),.024,.006,a,'iron',6),
   ];
  };
  // Layered leather miner vest, upper clasp, waist belt & brass buckle relief, lower vest hem.
  this.torso=this.sculpt(this.body,'miner leather vest, belt & buckle',V(),[
   h([[84,120,184,18,-22],[100,108,196,26,-28],[128,108,196,31,-28],[156,112,192,30,-25],[184,110,194,29,-25],[208,112,192,26,-23]],'vest',{roundness:.72}),
   h([[160,107,197,33,-27],[168,106,198,35,-28],[180,106,198,35,-28],[186,108,196,32,-26]],'belt',{roundness:.62}),
   h([[164,140,164,38,31],[172,139,165,39,31],[180,140,164,38,31]],'belt',{facets:8,roundness:.55}),
   h([[184,108,196,29,-25],[204,102,202,31,-27],[226,98,206,30,-27]],'vest',{hem:true,openBottom:true,roundness:.65}),
  ],false);
  // Sculpted weathered miner cap, drooping rear brim, bearded head & protruding nose relief.
  const hp=V(0,1.42,0);this.head=joint(this.body,hp,V(),'head / miner cap');
  this.sculpt(this.head,'miner cap & bearded face',hp,[
   h([[18,141,163,11,-14],[26,129,175,20,-24],[40,122,182,27,-28],[56,120,184,32,-28],[72,122,182,32,-25],[86,128,176,26,-21],[98,136,168,16,-14]],'cap',{roundness:.78,uvShift:[16,0]}),
   h([[38,128,176,-12,-27],[56,121,183,-12,-31],[76,123,181,-12,-28],[92,130,174,-12,-21]],'cap',{front:false,roundness:.76}),
   h([[48,146,158,31,26],[56,145,159,37,28],[63,146,158,39,28],[69,147,157,34,27]],'skin',{facets:8,roundness:.85,uvShift:[16,0]}),
  ],false);
  // Articulated legs with patched trousers & mud-caked heavy boots.
  for(const s of [-1,1]){
   const cx=C+s*28,hip=V(s*.14,.83,0),knee=V(s*.14,.43,.025),ankle=V(s*.14,.095,0);
   const u=joint(this.body,hip,V(),'hip '+s),l=joint(u,knee,hip,'knee '+s),f=joint(this.root,ankle,V(),'boot '+s);
   const thighShift:readonly [number,number]=[s<0?-26:-6,0];
   const bootShift:readonly [number,number]=[s<0?-42:8,0];
   this.sculpt(u,'patched miner trouser thigh',hip,[
    h([[212,cx-22,cx+22,22,-22],[242,cx-24,cx+24,26,-24],[272,cx-23,cx+23,25,-22],[298,cx-19,cx+19,21,-19]],'pants',{roundness:.82,uvShift:thighShift}),
   ],false);
   this.sculpt(l,'trouser cuff & boot shaft',knee,[
    h([[292,cx-20,cx+20,22,-19],[310,cx-21,cx+21,22,-18],[322,cx-17,cx+17,19,-16]],'pants',{roundness:.76,uvShift:thighShift}),
    h([[318,cx-17,cx+17,19,-16],[342,cx-16,cx+16,18,-15],[366,cx-16,cx+16,19,-14]],'boot',{roundness:.68,uvShift:bootShift}),
   ],false);
   this.sculpt(f,'heavy mud-caked boot',ankle,[
    h([[358,cx-16,cx+16,19,-15],[368,cx-18,cx+18,28,-16],[378,cx-20,cx+20,38,-17],[384,cx-19,cx+19,37,-16]],'boot',{roundness:.64,uvShift:bootShift}),
   ],false);
   this.legs.push({rig:limb(u,l,hip,knee,ankle),foot:f,rest:ankle,side:s,fore:true});
   // Arms: rounded rolled linen sleeves, weathered muscular forearms & clenched fists.
   const ax=C+s*53,sh=V(s*.265,1.35,0),el=V(s*.285,1.02,.02),hand=V(s*.26,.78,.10);
   const upper=joint(this.body,sh,V(),'shoulder '+s),lower=joint(upper,el,sh,'elbow '+s);
   this.arms.push(upper);this.forearms.push(lower);
   const sleeveShift:readonly [number,number]=[s<0?2:-14,0];
   const armShift:readonly [number,number]=[s<0?6:-14,0];
   this.sculpt(upper,'rolled linen miner sleeve',sh,[
    h([[93,ax-10,ax+10,12,-11],[106,ax-18,ax+18,20,-17],[126,ax-21,ax+21,22,-18],[156,ax-21,ax+21,22,-16],[172,ax-15,ax+15,17,-12]],'sleeve',{roundness:.82,uvShift:sleeveShift}),
   ],false);
   this.sculpt(lower,'weathered forearm & fist',el,[
    h([[164,ax-14,ax+14,17,-11],[188,ax-13,ax+13,18,-10],[208,ax-12,ax+12,19,-8],[222,ax-14,ax+14,23,-6],[232,ax-11,ax+11,19,-4]],'skin',{roundness:.80,uvShift:armShift}),
   ],false);
   if(s===1)this.held=this.sculpt(lower,'forged iron pickaxe',el,pickParts(hand.x,.76,.10),false);
  }
 }
 private buildMinerWraith(){
  const a=this.atlas,C=160;
  const h=(rings:readonly HullRing[],sw:string,opt?:HullOpts)=>sculptHull(a,C,rings,sw,opt);
  // Layered ragged mantle, tattered slate-blue shroud torso, knotted rope belt & pouch.
  this.torso=this.sculpt(this.body,'tattered spectral mantle, rope belt & pouch',V(),[
   h([[90,124,196,19,-22],[112,118,202,25,-26],[142,120,200,28,-26],[172,118,202,27,-25],[204,116,204,26,-25]],'robe',{roundness:.74}),
   h([[68,136,184,18,-22],[82,116,204,28,-33],[106,110,210,32,-35],[134,112,208,30,-31]],'mantle',{hem:true,openBottom:true,roundness:.68,uvShift:[4,0]}),
   h([[136,116,204,31,-28],[144,115,205,33,-29],[152,117,203,30,-27]],'rope',{roundness:.64}),
   h([[146,124,148,38,24],[160,122,150,41,23],[176,125,147,36,24]],'pouch',{facets:10,roundness:.66}),
   h([[150,154,164,34,27],[190,155,163,33,26],[228,156,162,31,25]],'rope',{facets:8,roundness:.70}),
  ],false);
  // Pointed ragged dark cowl, recessed skeletal skull & glowing cyan orbital pinpoints.
  const hp=V(0,1.43,0);this.head=joint(this.body,hp,V(),'head / spectral cowl');
  this.sculpt(this.head,'ragged dark cowl & bone skull',hp,[
   h([[18,150,170,10,-14],[28,136,184,20,-24],[42,128,192,27,-29],[58,124,196,29,-30],[74,126,194,25,-28],[88,134,186,18,-22]],'hood',{roundness:.74,uvShift:[-16,0]}),
   h([[38,146,174,30,22],[50,144,176,34,23],[64,147,173,32,22],[74,151,169,28,21]],'bone',{facets:10,roundness:.80,uvShift:[-16,0]}),
  ],false);
  const eyeMat=new THREE.MeshStandardMaterial({color:0xb6fbff,emissive:0x36dcff,emissiveIntensity:1.65,roughness:1});
  this.mats.push(eyeMat);this.fires.push([eyeMat,eyeMat.emissiveIntensity]);
  for(const s of [-1,1]){
   const eye=new THREE.Mesh(new THREE.BoxGeometry(.017,.013,.014),eyeMat);
   eye.name='spectral cyan eye '+s;eye.position.set(s*.026,1.665-hp.y,.166);
   this.head.add(eye);
  }
  // Gaunt arms with rounded tattered sleeves & skeletal hands + rusted mining pickaxe.
  for(const s of [-1,1]){
   const ax=C+s*48,sh=V(s*.24,1.35,0),el=V(s*.265,1.02,.02),hand=V(s*.235,.78,.10);
   const upper=joint(this.body,sh,V(),'shoulder '+s),lower=joint(upper,el,sh,'elbow '+s);
   this.arms.push(upper);this.forearms.push(lower);
   const sleeveShift:readonly [number,number]=[s<0?18:-18,0];
   const handShift:readonly [number,number]=[s<0?14:-20,0];
   this.sculpt(upper,'tattered upper shroud sleeve',sh,[
    h([[95,ax-9,ax+9,11,-11],[110,ax-16,ax+16,18,-17],[138,ax-19,ax+19,19,-18],[160,ax-20,ax+20,18,-17],[174,ax-16,ax+16,15,-14]],'mantle',{hem:true,openBottom:true,roundness:.74,uvShift:sleeveShift}),
   ],false);
   this.sculpt(lower,'gaunt skeletal forearm & hand',el,[
    h([[166,ax-10,ax+10,13,-10],[194,ax-10,ax+10,15,-8],[216,ax-11,ax+11,18,-6],[232,ax-9,ax+9,16,-4]],'bone',{facets:10,roundness:.78,uvShift:handShift}),
   ],false);
   if(s===1){
    const end=V(hand.x,.76,.72);
    this.held=this.sculpt(lower,'rusted spectral pickaxe',el,[
     rod(V(hand.x,.76,-.26),end,.026,.024,a,'wood',7),
     box(end.x,end.y,end.z,.068,.10,.076,a,'iron'),
     rod(V(end.x,end.y-.04,end.z),V(end.x,end.y-.21,end.z-.02),.030,.020,a,'iron',6),
     rod(V(end.x,end.y-.21,end.z-.02),V(end.x,end.y-.32,end.z+.16),.020,.005,a,'iron',6),
     rod(V(end.x,end.y+.04,end.z),V(end.x,end.y+.21,end.z-.01),.032,.020,a,'iron',6),
     rod(V(end.x,end.y+.21,end.z-.01),V(end.x,end.y+.30,end.z+.18),.020,.005,a,'iron',6),
    ],false);
   }
  }
  // Articulated jagged trailing shroud panels emerging smoothly from beneath the rope belt + inner shadow boots.
  for(let i=0;i<8;i++){
   const ang=i/8*Math.PI*2,frontFace=Math.cos(ang)>.25;
   const x=Math.sin(ang)*.185,z=Math.cos(ang)*.135,p=V(x,.96,z),g=joint(this.body,p,V(),'torn shroud '+i);
   this.robes.push(g);
   const cx=C+x/REF_SCALE,cz=z/REF_SCALE,drop=336+(i%3)*18;
   this.sculpt(g,'ragged spectral shroud',p,[
    h([[184,cx-14,cx+14,cz+8,cz-8],[204,cx-21,cx+21,cz+13,cz-11],[262,cx-24,cx+24,cz+15,cz-13],[310,cx-21,cx+21,cz+13,cz-12],[drop,cx-13,cx+13,cz+8,cz-8]],frontFace?'robe':'cloak',{hem:true,openBottom:true,front:frontFace,facets:10,roundness:.70}),
   ],false);
  }
  for(const s of [-1,1]){
   const bx=C+s*22;
   this.sculpt(this.body,'wraith worn boot '+s,V(),[
    h([[328,bx-14,bx+14,14,-14],[364,bx-15,bx+15,24,-15],[382,bx-16,bx+16,32,-16]],'boot',{facets:10,roundness:.66}),
   ],false);
  }
 }
 private buildHumanoid(d:Design){
  const a=this.atlas,ghost=this.type==='ghost',guard=this.type==='guardian',olda=this.art==='fire_guardian_olda',wide=guard?.29:.23;
  const torso=this.patch(d.body,'front',-wide,wide,.74,1.43,'body');
  this.torso=this.sculpt(this.body,'layered torso and belt',V(),[loft([ringY(.76,0,0,wide*.74,.15),ringY(.94,0,0,wide,.17),ringY(1.10,0,0,wide*.92,.17),ringY(1.32,0,0,wide,.19),ringY(1.43,0,0,wide*.78,.15)],torso,12),loft([ringY(.86,0,0,wide*1.02,.185),ringY(.94,0,0,wide*1.03,.185)],sample(a,'dark'),10)],!guard);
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
   this.fires=[[visor,visor.emissiveIntensity],[core,core.emissiveIntensity]];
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
    const carried=this.sculpt(lower,guard?'forged hammer':'iron pickaxe',el,weapon,false);if(guard)this.hammer=carried;else this.held=carried;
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
  const t=a.attackElapsed,k=Number.isFinite(t)&&t>=0&&t<.82?t:-1;
  const beast=this.type==='rat'||this.type==='dog'||this.type==='toad',frog=this.type==='toad',rat=this.type==='rat',snake=this.type==='snake',man=!beast&&!snake;
  const kind=(k>=0?a.attackKind:a.nextKind??a.attackKind)??'heavy';
  const quick=kind==='quick',cry=kind==='howl',spell=kind==='drain_light'||kind==='curse',heavy=!quick&&!cry&&!spell,blow=quick?BLOW.quick:BLOW.heavy;
  const power=a.blocked?.52:1,hit=clamp(a.hit);
  const wind=Math.min(1.2,a.windup+(k>=0?key(k,blow.wind):0)),strike=k>=0?key(k,blow.strike)*power:0;
  const lunge=cry||spell?0:strike;
  // Standing still: breathing, looking about, the rat sniffing.
  const calm=move||k>=0||a.windup>.05?0:1,breath=Math.sin(a.time*(frog?4.2:rat?6:2.4));
  if(this.torso)this.torso.scale.set(1+.016*breath*calm,1+.026*breath*calm,1);
  // Heavy animal blows are a leap; the leap never carries the animal into the party.
  const leaping=beast&&heavy&&k>=0,room=Math.max(0,(a.room??9)-1.25);
  const travel=leaping?Math.min(rat?.75:.9,room)*key(k,LEAP)*power:0,flight=leaping?key(k,FLIGHT)*power:0;
  const hop=g.hop,air=hop?Math.sin(hop.u*Math.PI):0,load=hop?.load??0;
  const lift=(hop?.height??0)+flight*(frog?.42:.28);
  const sin=Math.sin(g.yaw),cos=Math.cos(g.yaw);
  this.root.rotation.set(0,g.yaw,0);this.root.position.set(sin*travel,lift,cos*travel);
  // Nose up on the way up, nose down on the way down.
  const tip=hop&&hop.u>0&&hop.u<1?-.30*Math.cos(hop.u*Math.PI)*Math.min(1,4*hop.u*(1-hop.u)):0;
  const bob=Math.abs(Math.sin(g.feet?g.phase*Math.PI:phase))*pace*(beast?g.feet?.022:.027:.036);
  const crouch=(a.wounded?.06:0)+(a.unbalanced?.04:0)+load*.08+(beast&&heavy?.10*wind:0)+.03*hit;
  const reach=quick&&beast?.23:.29;
  this.body.position.set(Math.sin(phase)*.012*(g.feet||hop?0:pace),(hop?0:bob)-crouch+((frog?.10:.035)*lunge)+.006*breath*calm+(this.type==='ghost'?.035*Math.sin(a.time*1.7):0),
   reach*lunge-.08*wind-.10*hit-(tip?(frog?.62:.55)*Math.sin(tip):0));
  const lean=man?(heavy?-.14*wind*(1-strike)+.28*strike:spell?.14*Math.max(wind,strike):.14*lunge):(beast?-.12:.12)*lunge+.09*wind;
  this.body.rotation.set(lean+tip-.16*hit,0,(a.unbalanced?.10:0)+.10*hit*Math.sin(a.time*38));
  const sniff=rat?calm*Math.pow(Math.max(0,Math.sin(a.time*1.25)),6):0;
  if(this.head){
   const nod=snake?(heavy?-.55*wind+.55*strike:-.14*wind+.42*strike)
    :cry?-.75*strike-.3*wind
    :-.18*lunge+(beast?.14:.07)*wind+(load*.14);
   this.head.rotation.set(nod+(a.wounded?.12:0)-.34*hit+sniff*(.16+.05*Math.sin(a.time*23)),
    Math.sin(a.time*2)*.034+calm*.13*Math.sin(a.time*.73)*Math.sin(a.time*.31),
    .20*hit+(this.type==='dog'&&quick?.24*strike*Math.sin(a.time*42):0));
  }
  if(this.jaw){
   const open=k<0?.16*wind:quick?key(k,SNAP)*power:cry?.6*strike:(snake?.95:.78)*strike;
   this.jaw.rotation.x=.025+.035*Math.sin(a.time*3)*(snake?1:calm)+open+.22*hit;
  }
  for(let i=0;i<this.legs.length;i++){
   const l=this.legs[i];
   const p=phase+(l.side>0?Math.PI:0)+(beast&&!l.fore?Math.PI:0);
   const stride=g.motion==='turn'?.12:beast?.20:.26;
   const swing=g.feet||hop?0:Math.sin(p)*pace*(move?1:.4),up=g.feet||hop?0:Math.max(0,Math.cos(p))*pace*(beast?.14:.18);
   const target=l.rest.clone().add(V(g.motion==='turn'?swing*.08:0,up,swing*stride));
   const planted=g.feet?.[i];
   if(planted){
    // World-space paw → this figure's own space, so a standing paw does not slide.
    const dx=planted.x-g.x,dz=planted.z-g.z;
    target.set((dx*cos-dz*sin)/this.root.scale.x,l.rest.y+planted.lift/this.root.scale.y,(dx*sin+dz*cos)/this.root.scale.z);
   }
   // The forepaws step into a bite.
   if(beast&&l.fore){target.z+=.24*lunge;target.y+=.06*Math.sin(Math.PI*clamp(lunge));}
   if(flight>0||air>0){
    // Off the floor the legs stretch: hind legs trail, forelegs reach for the landing.
    const off=Math.max(flight,hop?Math.min(1,air*2.5):0);
    const tuck=l.rest.clone().add(V(0,.05,l.fore?.10*(hop?hop.u:1):-.15*(hop?1-hop.u*.7:1)));
    target.lerp(tuck,off);
   }
   l.foot.position.copy(target);l.foot.rotation.set(g.feet?(planted?.pitch??0):-swing*.22,0,0);
   solveLimb(l.rig,target.clone().sub(this.body.position).applyQuaternion(this.body.quaternion.clone().invert()),V(l.side*.12,0,beast?(l.fore?-1:1):1));
  }
  this.tail.forEach((s,i)=>{s.rotation.y=Math.sin(a.time*(move?8:3)+i*.5)*(.17+.14*pace)*(1-.6*wind);s.rotation.x=.07*Math.sin(a.time*3+i)-.12*strike+.07*wind+(a.wounded?.06:0)+.12*hit+.05*flight;});
  this.arms.forEach((arm,i)=>{
   const weapon=i===1,sway=(weapon?1:-1)*Math.sin(phase)*.36*pace;
   let x:number,fore:number,spread=(i?1:-1)*(.07+.28*hit);
   if(spell){const raise=Math.max(wind,strike);x=sway-1.45*raise;fore=-.2-.25*raise;spread+=(i?1:-1)*.22*raise;}
   else if(quick){x=sway+(weapon?.45*wind-1.35*strike:.23*strike);fore=weapon?-.35-.25*wind+1.6*strike:-.2-.16*strike;}
   else{
    // Heavy: up over the head, then down.
    const raised=wind*(1-strike);
    x=sway+(weapon?-2.5*raised-.55*strike:-1.1*raised+.3*strike);
    fore=weapon?-.35-.45*raised+1.15*strike:-.2-.5*raised;
   }
   arm.rotation.set(x,weapon&&!heavy?.1*wind:0,spread);this.forearms[i].rotation.x=fore;
  });
  this.robes.forEach((r,i)=>{r.rotation.x=.09*Math.sin(a.time*3+i*.72)+.19*pace-.23*strike-.3*(spell?strike:0);r.rotation.z=.07*Math.sin(a.time*2+i);});
  this.snakeParts.forEach((s,i)=>{const u=i/(this.snakeParts.length-1),angle=(u-1)*Math.PI*3.1,r=(.45+.13*Math.sin(u*Math.PI))*(1-.12*wind);const curlX=Math.sin(angle)*r,curlZ=Math.cos(angle)*r-.18;
   s.position.set(THREE.MathUtils.lerp(curlX,Math.sin(u*8-phase)*Math.sin(u*Math.PI)*.21,pace),.14+Math.max(0,Math.sin(angle))* .13*(1-pace)+.006*breath*calm*u,THREE.MathUtils.lerp(curlZ,.24-(1-u)*1.8,pace));s.rotation.y=THREE.MathUtils.lerp(angle+Math.PI/2,Math.cos(u*8-phase)*.52,pace);
  });
  this.flames.forEach((f,i)=>{const {j,y}=f.userData;const p=((a.time*(1.9+(i%4)*.18)+i*.37)%1);f.position.set(Math.sin(a.time*9+i)*.052,y+p*.35,Math.cos(a.time*7+i)*.056);f.scale.set(1-p*.65,.75+(1-p)*1.4,1-p*.6);f.rotation.z=Math.sin(a.time*7+i)*.24;f.visible=p<.89;});
  this.skin?.sync(this.root,{time:a.time,attack:k});
 }
 appearance(c:THREE.Color,e:THREE.Color,emission:number,opacity=1){
  // A fallen guardian's iron cools: it darkens and stops glowing by itself.
  const cold=this.cold,tone=cold?c.clone().multiplyScalar(1-.6*cold):c,lit=Math.max(this.type==='guardian'?.42:this.type==='ghost'?.27:.20,emission+.065);
  tintMaterial(this.material,tone,e,THREE.MathUtils.lerp(lit,.06,cold),opacity);
  this.skin?.tint(tone,e,emission*(1-cold),opacity);
  for(const [m,full] of this.fires)m.emissiveIntensity=full*(1-.85*cold);
  for(const m of this.mats)if(m!==this.material){m.opacity=m===this.flameMat?opacity*.83:opacity;const fade=m.opacity<.999;if(m.transparent!==fade){m.transparent=fade;m.depthWrite=!fade;m.needsUpdate=true;}}
 }
 /** The death, `t` 0…1 over DEATH_TIMING of the kind. People go to their knees and
  * topple, animals buckle and roll over; a wraith and a guardian sink into what
  * they leave (the world draws that, and fades the figure). `fall(1)` alone gives
  * the same result, so a loaded game shows it too. Call it on a figure that will
  * not stand up again. */
 fall(t:number){
  const kind:DeathKind=this.type==='human'?'miner':this.type==='ghost'?'wraith':this.type;
  const end=DEATH_TIMING[kind].end,s=clamp(t)*end;
  const d=this.dying??={yaw:this.root.rotation.y,root:this.root.position.clone(),body:this.body.position.clone(),
   lean:this.body.quaternion.clone(),head:this.head?.rotation.x??0,arms:this.arms.map(a=>a.rotation.clone()),forearms:this.forearms.map(a=>a.rotation.x),
   feet:this.legs.map(l=>({at:l.foot.position.clone(),turn:l.foot.quaternion.clone()})),pieces:[]};
  if(this.type==='human'){this.topple(s,d);this.skin?.sync(this.root,{curl:.6*ramp(s,.2,.9)});}
  else if(this.type==='guardian')this.collapse(s,d);
  else if(this.type==='ghost'){this.crumble(clamp(t),d);this.skin?.sync(this.root,{curl:.6*ramp(t,0,.5)});}
  else{this.buckle(s,DEATH_TIMING[kind].impact,d);this.skin?.sync(this.root,{curl:.6*ramp(s,.15,DEATH_TIMING[kind].impact+.15),dead:ramp(s,.2,DEATH_TIMING[kind].impact)});}
 }
 private legsTo(targets:THREE.Vector3[],pole:(l:Leg)=>THREE.Vector3){
  const back=this.body.quaternion.clone().invert();
  this.legs.forEach((l,i)=>solveLimb(l.rig,targets[i].clone().sub(this.body.position).applyQuaternion(back),pole(l).normalize().applyQuaternion(back)));
 }
 /** The miner: struck, down on his knees, the pick drops, then over on his face. */
 private topple(s:number,d:Dying){
  const hit=ramp(s,0,.11)*(1-ramp(s,.2,.52)),kneel=ramp(s,.17,.64);
  const drop=clamp((s-.78)/.37),bounce=s>1.15&&s<1.38?Math.sin((s-1.15)/.23*Math.PI):0;
  const angle=1.47*drop*drop-.065*bounce,sway=ramp(s,.55,.7)*(1-ramp(s,.78,.95));
  const yaw=d.yaw+HUMAN_TURN*ramp(s,.28,1.12),slide=HUMAN_SLIDE*ramp(s,.45,1.15);
  this.root.rotation.set(0,yaw,0);
  this.root.position.copy(d.root).multiplyScalar(1-kneel).add(V(-Math.sin(yaw)*slide,0,-Math.cos(yaw)*slide));
  const knee=V(0,.085,.12),lean=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),angle);
  const stoop=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.16*hit+.11*kneel*(1-drop)+.05*sway);
  const sunk=d.body.clone().lerp(V(0,-.37,-.03),kneel);sunk.z-=.08*hit;
  this.body.quaternion.copy(lean).multiply(d.lean.clone().slerp(new THREE.Quaternion(),kneel)).multiply(stoop);
  this.body.position.copy(sunk.sub(knee).applyQuaternion(lean).add(knee));
  const flat=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),1.12);
  const targets=this.legs.map((l,i)=>{const from=d.feet[i];l.foot.position.copy(from.at).lerp(V(l.side*.155,.12,-.2-.05*drop),kneel);l.foot.quaternion.copy(from.turn).slerp(flat,kneel);return l.foot.position;});
  this.legsTo(targets,l=>V(l.side*.12,0,1).lerp(V(l.side*.12,-.42,1),kneel));
  this.head?.rotation.set(-.55*hit+.42*kneel*(1-drop)-.14*drop,-1.12*ramp(s,.95,1.3),.09*kneel);
  if(this.jaw)this.jaw.rotation.x=.03+.2*hit+.14*drop;
  this.arms.forEach((arm,i)=>{
   const side=i?1:-1,from=d.arms[i];
   // Which way the arm points (x) and how far it is held out, key by key.
   const keys:[number,number,number][]=i
    ?[[.12,-.5,.7],[.34,-.35,.36],[.72,-.1,.13],[.98,-1.25,.22],[1.16,-2.85,.32]]
    :[[.12,-.4,.72],[.46,-.45,.15],[.75,-.15,.11],[.98,-1.1,.3],[1.16,-.1,.24]];
   const at=(j:1|2,first:number)=>key(s,[[0,first],...keys.map(k=>[k[0],j===1?k[1]:k[2]*side] as [number,number])]);
   arm.rotation.set(at(1,from.x),0,at(2,from.z));
   this.forearms[i].rotation.x=key(s,[[0,d.forearms[i]],[.12,-.2],[.72,-.55],[1.16,i?-.12:-.25]]);
  });
  if(this.held&&s>=HUMAN_LETS_GO){
   const u=clamp((s-HUMAN_LETS_GO)/.34),hop=s>HUMAN_LETS_GO+.34&&s<HUMAN_LETS_GO+.48?Math.sin((s-HUMAN_LETS_GO-.34)/.14*Math.PI):0;
   // The haft lies along the floor with the pick head flat.
   const turned=d.yaw+HUMAN_TURN,facing=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),turned);
   const lie=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),.3).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI/2));
   const q=facing.multiply(lie),middle=V(-.04,-.26,.2).applyQuaternion(q);
   d.held=layDown(this.root,this.held,d.held,u,hop,fromFigure(V(.58,.045,.5),turned,HUMAN_SLIDE).sub(middle),q);
  }
 }
 /** Animals: a jerk, the legs give, and they go over onto their side. */
 private buckle(s:number,impact:number,d:Dying){
  const snake=this.type==='snake',toad=this.type==='toad';
  const hit=ramp(s,0,.1)*(1-ramp(s,.14,.34)),weak=ramp(s,.12,impact*.6);
  const over=clamp((s-impact*.42)/(impact*.58)),bounce=s>impact&&s<impact+.2?Math.sin((s-impact)/.2*Math.PI):0;
  // A dog or a rat lands on its side, a toad on its back; each turns as it goes,
  // so that the party sees the belly and legs and not only the face.
  const roll=over*over*(toad?2.9:1.42)-(snake?0:.09*bounce),turn=snake?0:(toad?-.55:-.85)*over;
  this.root.rotation.set(0,d.yaw+turn,snake?0:roll);
  const lift=toad?.86*over*over+.22*Math.sin(Math.PI*over):.17*over*over;
  this.root.position.copy(d.root).multiplyScalar(1-weak).add(V(0,snake?0:lift+.04*bounce,0));
  this.body.position.set(d.body.x,d.body.y*(1-weak)-(snake?0:.13*weak*(1-over)),d.body.z-.11*hit);
  this.body.quaternion.copy(d.lean).slerp(new THREE.Quaternion(),weak);
  if(this.legs.length){
   // The paws are drawn in a little as it dies.
   const targets=this.legs.map((l,i)=>{l.foot.position.copy(d.feet[i].at).lerp(V(d.feet[i].at.x*.82,d.feet[i].at.y+.07,d.feet[i].at.z*.86),over);return l.foot.position;});
   this.legsTo(targets,l=>V(l.side*.12,0,l.fore?-1:1));
  }
  // A snake stays coiled: its neck rears once and drops.
  // (A model's neck is longer: it stops sooner, so the head rests on the coils in sight.)
  if(this.head){
   const flop=clamp((s-impact*.35)/(impact*.65));
   this.head.rotation.x=snake?THREE.MathUtils.lerp(d.head,this.skin?1.15:1.45,flop*flop)-.6*hit-(this.skin?.08:.11)*bounce:d.head*(1-weak)-.34*hit+.28*weak;
  }
  if(this.jaw)this.jaw.rotation.x=.04+.3*Math.max(hit,weak);
  this.tail.forEach((part,i)=>{part.rotation.y=.3*hit*Math.sin(i*1.4)+.12*weak;part.rotation.x=.1*weak;});
  // On its side the sideways bend of a tail would stand up in the air: it is turned back to the floor.
  if(!snake&&!toad&&this.tail.length)this.tail[0].rotation.z=-roll*.85;
 }
 /** A wraith pours into the floor. */
 private crumble(p:number,d:Dying){
  const jolt=ramp(p,0,.08)*(1-ramp(p,.1,.3)),sag=ramp(p,.08,.6),sink=ramp(p,.25,.92);
  this.root.rotation.set(0,d.yaw+.9*sink,0);
  this.root.position.copy(d.root).multiplyScalar(1-sag).add(V(0,-.72*sink,0));
  this.root.scale.set(1+.22*sink,1-.46*sink,1+.22*sink);
  this.body.position.set(d.body.x,d.body.y,d.body.z-.1*jolt);
  this.body.quaternion.copy(d.lean).slerp(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),.34),sag);
  if(this.legs.length)this.legsTo(this.legs.map((l,i)=>{l.foot.position.copy(d.feet[i].at);return l.foot.position;}),l=>V(l.side*.4,0,1));
  if(this.head){this.head.rotation.x=-.5*jolt+.6*sag;this.head.rotation.z=.2*sag;}
  if(this.jaw)this.jaw.rotation.x=.04+.3*sag;
  this.arms.forEach((arm,i)=>{const side=i?1:-1,from=d.arms[i];arm.rotation.set(THREE.MathUtils.lerp(from.x,-1.1,sag),0,THREE.MathUtils.lerp(from.z,side*.8,sag)+side*.5*jolt);this.forearms[i].rotation.x=THREE.MathUtils.lerp(d.forearms[i],-.5,sag);});
  this.robes.forEach(r=>{r.rotation.x=.55*sink;});
 }
 /** 0 while the guardian burns, 1 once his remains have cooled. */
 private cold=0;
 private fires:[THREE.MeshStandardMaterial,number][]=[];
 /** A guardian's fire dies: the knees give, the helmet, the shoulder plates and
  * the hammer drop where they will stay, and the rest sinks into the ash that
  * the world draws under them. The pieces are his own, so each keeps its design. */
 private collapse(s:number,d:Dying){
  const {impact,end}=DEATH_TIMING.guardian;
  const jolt=ramp(s,0,.12)*(1-ramp(s,.16,.42)),sag=ramp(s,.1,.62),sink=ramp(s,impact-.3,end-.25);
  this.cold=ramp(s,impact-.1,end);
  const yaw=d.yaw;
  this.root.rotation.set(0,yaw,0);
  this.root.position.copy(d.root).multiplyScalar(1-sag);
  this.body.position.set(d.body.x,d.body.y-.36*sag-.62*sink,d.body.z-.1*jolt);
  this.body.quaternion.copy(d.lean).slerp(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),.42),sag);
  if(this.legs.length)this.legsTo(this.legs.map((l,i)=>{l.foot.position.copy(d.feet[i].at);return l.foot.position;}),l=>V(l.side*.4,0,1));
  this.torso!.scale.y=1-.8*sink;this.body.visible=sink<.98;
  this.legs.forEach(l=>{l.foot.visible=sink<.6;});this.forearms.forEach(f=>{f.visible=sink<.35;});
  this.flames.forEach((f,i)=>f.visible=s<impact&&i%2===0&&i/this.flames.length>s/impact-.3);
  const facing=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),yaw);
  const turn=(x:number,y:number,z:number)=>facing.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')));
  /** Lays `prop` so that its point `middle` comes to rest at `at` (figure space). */
  const drop=(key:number,prop:THREE.Object3D,from:number,at:THREE.Vector3,q:THREE.Quaternion,middle:THREE.Vector3)=>{
   if(s<from)return;
   const land=impact+.05*key,u=clamp((s-from)/(land-from)),hop=s>land&&s<land+.16?Math.sin((s-land)/.16*Math.PI):0;
   d.pieces[key]=layDown(this.root,prop,d.pieces[key],u,hop,fromFigure(at,yaw,0).sub(middle.clone().applyQuaternion(q)),q);
  };
  // The hammer first: it leaves the hand before the arm itself drops.
  if(this.hammer)drop(0,this.hammer,.26,V(.56,.13,.28),turn(0,.55,Math.PI/2),V(-.04,-.26,.2));
  this.arms.forEach((arm,i)=>{const side=i?1:-1;
   drop(i+1,arm,.44+.06*i,V(side*.36,.17,i?-.16:.14),turn(-.25,side*.5,side*1.38),V(0,.03,0));});
  if(this.head)drop(3,this.head,.38,V(-.02,.2,.3),turn(-.42,.3,.62),V(0,.2,0));
 }
 dispose(){if(this.disposed)return;this.disposed=true;const cached=artCache.get(this.source);if(cached&&--cached.refs===0){cached.atlas.texture.dispose();artCache.delete(this.source);}this.skin?.dispose();this.skin=undefined;disposeActor(this.root,this.mats,this.atlas,false);}
}
