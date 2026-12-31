import {isCellaFriend} from './cellaSpider';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {catPlacement,catRestTile,localFriendlyCat,catFacing,catSafeTile,CAT_DELTAS,type FriendlyCat} from './friendlyCat';
import type {GameState} from './types';
import {CELL_SIZE} from './gothicVaultGeo';

type Part={geometry:THREE.BufferGeometry;color:number};
/** The camera on the floor plane: position and view direction in world units. */
export interface CatView {x:number;z:number;fx:number;fz:number;moving:boolean}
/** Seconds the party stands still before she comes round to the front. */
const SETTLE=1;
/** How far to the side she passes the camera, in tiles. */
const PASS_SIDE=.3;
type CatBehavior='pause'|'watch'|'sit'|'lie'|'sleep'|'rub'|'arch'|'stretch'|'prowl';
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);

function wedge(points:number[],faces:number[]){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 g.setIndex(faces);
 const flat=g.toNonIndexed();
 g.dispose();
 flat.computeVertexNormals();
 return flat;
}

/** Connects ordered convex rings into a crisp faceted low-poly hull with outward normals. */
function loft(rings:THREE.Vector3[][],capStart=true,capEnd=true):THREE.BufferGeometry{
 const m=rings[0].length,pos:number[]=[];
 const pushTri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>{
  pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
 };
 for(let r=0;r<rings.length-1;r++){
  const A=rings[r],B=rings[r+1];
  for(let k=0;k<m;k++){
   const kn=(k+1)%m;
   pushTri(A[k],A[kn],B[kn]);
   pushTri(A[k],B[kn],B[k]);
  }
 }
 const centroid=(ring:THREE.Vector3[])=>{
  const c=new THREE.Vector3();
  for(const p of ring)c.add(p);
  return c.divideScalar(ring.length);
 };
 if(capStart){
  const A=rings[0],c=centroid(A);
  for(let k=0;k<m;k++)pushTri(c,A[(k+1)%m],A[k]);
 }
 if(capEnd){
  const B=rings[rings.length-1],c=centroid(B);
  for(let k=0;k<m;k++)pushTri(c,B[k],B[(k+1)%m]);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.computeVertexNormals();
 return g;
}

/** 6-sided angular cross-section in XY plane (CCW from +Z) for Z-progressing lofts. */
function hexZ(z:number,yBot:number,yTop:number,wLower:number,wUpper:number,yLowerFrac=.30,yUpperFrac=.72,cx=0):THREE.Vector3[]{
 const yL=yBot+(yTop-yBot)*yLowerFrac;
 const yU=yBot+(yTop-yBot)*yUpperFrac;
 return [
  v(cx,yTop,z),
  v(cx-wUpper,yU,z),
  v(cx-wLower,yL,z),
  v(cx,yBot,z),
  v(cx+wLower,yL,z),
  v(cx+wUpper,yU,z),
 ];
}

/** 4-sided faceted cross-section in XZ plane (CCW from +Y) for upward-progressing leg lofts. */
function quadY(x:number,y:number,z:number,rx:number,rzFront:number,rzBack=rzFront):THREE.Vector3[]{
 return [
  v(x,y,z+rzFront),
  v(x+rx,y,z),
  v(x,y,z-rzBack),
  v(x-rx,y,z),
 ];
}

const part=(geometry:THREE.BufferGeometry,color:number):Part=>({geometry,color});
const fur=0x35353d,back=0x484751,ruff=0x4d4b55,side=0x2e2f36,under=0x23242a,face=0x3e3d46,stripe=0x25252c;
const SPINE_Y=.295,SPINE_Z=-.020;

/** Local hex section relative to the mid-spine pivot so front & rear torso bend seamlessly. */
const spineHex=(z:number,yBot:number,yTop:number,wLower:number,wUpper:number,yLowerFrac=.30,yUpperFrac=.72,cx=0)=>
 hexZ(z-SPINE_Z,yBot-SPINE_Y,yTop-SPINE_Y,wLower,wUpper,yLowerFrac,yUpperFrac,cx);

function assemble(pieces:Part[],material:THREE.Material):THREE.Mesh {
 const geos=pieces.map(({geometry:g,color})=>{
  if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}
  for(const key of Object.keys(g.attributes))if(key!=='position')g.deleteAttribute(key);
  g.computeVertexNormals();
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),colors=new Float32Array(p.count*3);
  const c=new THREE.Color(color);
  for(let i=0;i<p.count;i++){
   const ny=n.getY(i),nz=n.getZ(i);
   const ridge=.76+.30*Math.max(0,ny)+.08*Math.max(0,nz)-.12*Math.max(0,-ny);
   const grain=.055*Math.sin(p.getX(i)*68+p.getY(i)*59+p.getZ(i)*63);
   const light=Math.max(.52,ridge+grain);
   colors.set([c.r*light,c.g*light,c.b*light],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return g;
 });
 const result=mergeGeometries(geos)!;
 geos.forEach(g=>g.dispose());
 return new THREE.Mesh(result,material);
}

/** Wide-set, lower, broader manul-style ears angled slightly outward. */
function ear(sign:number){
 const x=.084*sign;
 const pts=[
  x-sign*.036,.016,.024,
  x+sign*.052,-.020,-.002,
  x+sign*.054,.076,-.014,
  x-sign*.028,.010,-.034,
  x+sign*.048,-.024,-.042,
  x+sign*.050,.068,-.038,
 ];
 const faces=[0,1,2,3,5,4,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0];
 const shell=wedge(pts,sign===1?faces:faces.slice().reverse());
 const inset=wedge([
  x-sign*.014,.020,.028,
  x+sign*.038,-.004,.008,
  x+sign*.040,.056,-.004,
 ],sign===1?[0,1,2,0,2,1]:[0,2,1,0,1,2]);
 return [part(shell,back),part(inset,0x4b3a3d)];
}

/** Faceted angular cheek fur ruff flaring outward on each side of the wide head. */
function cheekTuft(sign:number):Part[]{
 const tuft=loft([
  hexZ(-.055,-.052,.010,.024,.022,.35,.70,sign*.088),
  hexZ(-.012,-.076,.024,.044,.038,.32,.68,sign*.112),
  hexZ(.034,-.068,.014,.032,.028,.35,.68,sign*.096),
  hexZ(.068,-.046,-.004,.014,.014,.40,.65,sign*.072),
 ]);
 return [part(tuft,ruff)];
}

/** Faceted tapered prism (6-sided for thick plush tail, 4-sided for whiskers). */
function taperedPrism(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,sides=6){
 const g=new THREE.CylinderGeometry(r2,r1,a.distanceTo(b),sides,1);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize()));
 g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
 return g;
}

/** Local golden-amber manul eye + slit pupil centered at the eye socket origin. */
function localManulEye():Part[]{
 const w=.030,h=.022,d=.016;
 const eye=loft([
  [v(0,h,-d*.4),v(-w,0,-d*.4),v(0,-h,-d*.4),v(w,0,-d*.4)],
  [v(0,h*.78,d),v(-w*.86,0,d*.75),v(0,-h*.78,d),v(w*.86,0,d*.75)],
 ]);
 const pupil=loft([
  [v(0,h*.72,d*.65),v(-.0065,0,d*.65),v(0,-h*.72,d*.65),v(.0065,0,d*.65)],
  [v(0,h*.62,d+.006),v(-.0055,0,d+.006),v(0,-h*.62,d+.006),v(.0055,0,d+.006)],
 ]);
 return [part(eye,0xdeb03c),part(pupil,0x111114)];
}

/** Upper eyelid cover anchored at its top hinge (y = 0 -> extends downward to -0.046). */
function localEyelid():Part[]{
 const w=.033,h=.046,z0=-.002,z1=.021;
 const lid=loft([
  [v(-w*.85,0,z0),v(-w*.95,-h,z0),v(w*.95,-h,z0),v(w*.85,0,z0)],
  [v(-w*.80,0,z1),v(-w*.90,-h,z1),v(w*.90,-h,z1),v(w*.80,0,z1)],
 ]);
 const lash=loft([
  [v(-w*.92,-h+.006,z1),v(-w*.94,-h,z1),v(w*.94,-h,z1),v(w*.92,-h+.006,z1)],
  [v(-w*.90,-h+.006,z1+.004),v(-w*.92,-h,z1+.004),v(w*.92,-h,z1+.004),v(w*.90,-h+.006,z1+.004)],
 ]);
 return [part(lid,0x33323a),part(lash,0x17171c)];
}

function shadowTexture(){
 const data=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const k=(y*32+x)*4,d=((x-15.5)/15.5)**2+((y-15.5)/15.5)**2;
  data[k+3]=Math.round(152*Math.max(0,1-d)**2);
 }
 const t=new THREE.DataTexture(data,32,32,THREE.RGBAFormat);t.needsUpdate=true;t.magFilter=THREE.NearestFilter;return t;
}

function angleDiff(target:number,current:number){
 return Math.atan2(Math.sin(target-current),Math.cos(target-current));
}

/** Standalone real-time 3D asset: chunky, fluffy faceted manul-style black cat
 * with stepping turns, blinking eyelids, back-arching, stretching, lying & sleeping. */
export class FriendlyCatModel {
 readonly root=new THREE.Group();
 private readonly body=new THREE.Group();
 private readonly frontTorso=new THREE.Group();
 private readonly rearTorso=new THREE.Group();
 private readonly head=new THREE.Group();
 private readonly ears:THREE.Group[]=[];
 private readonly eyes:THREE.Mesh[]=[];
 private readonly eyelids:THREE.Mesh[]=[];
 private readonly legs:{upper:THREE.Group;lower:THREE.Group;phase:number;front:boolean;sign:number}[]=[];
 private readonly tail:THREE.Group[]=[];
 private readonly furMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x11121a,emissiveIntensity:.30});
 private readonly eyeMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x74581a,emissiveIntensity:.36});
 private readonly tex=shadowTexture();
 private readonly shadow=new THREE.Mesh(new THREE.PlaneGeometry(.68,1.02),new THREE.MeshBasicMaterial({map:this.tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 private lastFloor:number|null=null;
 private lastRun:string|number|null=null;
 private lastTarget=new THREE.Vector3();
 private target=new THREE.Vector3();
 private path:THREE.Vector3[]=[];
 private localPath:THREE.Vector3[]=[];
 private gait=0;
 private speed=0;
 private turnBlend=0;
 private turnDir=0;
 private sitBlend=0;
 private lieBlend=0;
 private sleepBlend=0;
 private rubBlend=0;
 private archBlend=0;
 private stretchBlend=0;
 private sniffBlend=0;
 private blinkValue=0;
 private blinkTimer=2.4;
 private blinkDuration=.18;
 private blinkElapsed=1;
 private petCooldown=0;
 private headYaw=0;
 private headPitch=0;
 private headRoll=0;
 private behavior:CatBehavior='pause';
 private behaviorTimer=1.0;
 private behaviorStep=0;
 private desiredYaw:number|null=null;
 private rubSide=1;
 private curlSide=1;
 private stoodAt='';
 private still=0;
 /** Her place in front of the standing party; null on the march. */
 /** She stays put for a moment when the party only turns. */
 private restStale=false;
 private facing=-1;
 private rest:ReturnType<typeof catPlacement>|null=null;

 constructor(){
  this.root.name='Felis · black cat';
  this.root.visible=false;this.root.add(this.body);

  // Split torso pivoted cleanly at mid-spine so she can arch her back, stretch & curl up to sleep.
  this.frontTorso.position.set(0,SPINE_Y,SPINE_Z);
  this.rearTorso.position.set(0,SPINE_Y,SPINE_Z);
  this.body.add(this.frontTorso,this.rearTorso);

  const torsoFront=loft([
   spineHex(-.105,.154,.432,.140,.136,.30,.70),
   spineHex(-.020,.135,.450,.158,.152,.28,.72),
   spineHex(.130,.145,.445,.150,.148,.30,.72),
   spineHex(.245,.175,.425,.124,.128,.32,.70),
   spineHex(.308,.230,.392,.072,.076,.36,.68),
  ]);
  const chestRuff=loft([
   spineHex(.135,.155,.390,.156,.144,.25,.70),
   spineHex(.230,.140,.415,.142,.138,.24,.72),
   spineHex(.298,.182,.385,.096,.100,.30,.70),
   spineHex(.334,.235,.355,.048,.052,.36,.68),
  ]);
  const neck=loft([
   spineHex(.165,.290,.445,.106,.110),
   spineHex(.245,.320,.462,.094,.098),
   spineHex(.300,.345,.468,.078,.082),
  ]);
  const flankFrontL=loft([
   spineHex(-.085,.178,.382,.030,.028,.34,.68,-.144),
   spineHex(.030,.170,.390,.034,.030,.32,.70,-.148),
   spineHex(.145,.188,.372,.026,.024,.35,.68,-.136),
  ]);
  const flankFrontR=loft([
   spineHex(-.085,.178,.382,.030,.028,.34,.68,.144),
   spineHex(.030,.170,.390,.034,.030,.32,.70,.148),
   spineHex(.145,.188,.372,.026,.024,.35,.68,.136),
  ]);
  this.frontTorso.add(assemble([
   part(torsoFront,fur),
   part(chestRuff,ruff),
   part(neck,back),
   part(flankFrontL,side),
   part(flankFrontR,side),
  ],this.furMat));

  const torsoRear=loft([
   spineHex(-.345,.215,.390,.095,.100,.34,.68),
   spineHex(-.225,.152,.442,.146,.148,.28,.72),
   spineHex(-.065,.136,.449,.157,.151,.28,.72),
   spineHex(.055,.152,.434,.140,.136,.30,.70),
  ]);
  const flankRearL=loft([
   spineHex(-.260,.195,.365,.028,.026,.35,.68,-.138),
   spineHex(-.120,.168,.392,.035,.031,.32,.70,-.150),
   spineHex(.020,.178,.382,.028,.026,.34,.68,-.142),
  ]);
  const flankRearR=loft([
   spineHex(-.260,.195,.365,.028,.026,.35,.68,.138),
   spineHex(-.120,.168,.392,.035,.031,.32,.70,.150),
   spineHex(.020,.178,.382,.028,.026,.34,.68,.142),
  ]);
  this.rearTorso.add(assemble([
   part(torsoRear,fur),
   part(flankRearL,side),
   part(flankRearR,side),
  ],this.furMat));

  // Big, broad, flat-crowned manul head attached to front torso.
  this.head.position.set(0,.400-SPINE_Y,.292-SPINE_Z);
  this.frontTorso.add(this.head);

  const skull=loft([
   hexZ(-.096,-.068,.088,.084,.082,.32,.72),
   hexZ(-.016,-.084,.102,.126,.112,.30,.72),
   hexZ(.055,-.078,.086,.114,.102,.30,.72),
   hexZ(.102,-.058,.038,.056,.054,.32,.68),
   hexZ(.128,-.038,.012,.028,.028,.36,.66),
  ]);
  const brow=loft([
   hexZ(.028,.044,.086,.098,.088,.30,.75),
   hexZ(.072,.040,.074,.084,.074,.30,.75),
   hexZ(.092,.034,.056,.054,.048,.35,.75),
  ]);
  const chin=loft([
   hexZ(.052,-.084,-.048,.052,.058),
   hexZ(.102,-.064,-.038,.032,.038),
   hexZ(.124,-.046,-.028,.018,.022),
  ]);
  const nose=loft([
   hexZ(.120,-.022,.004,.020,.022),
   hexZ(.138,-.018,-.002,.011,.013),
  ]);

  const whiskers:Part[]=[];
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const start=v(sign*.046,-.028+i*.010,.106);
   const end=v(sign*(.148+i*.010),-.044+i*.026,.098-i*.014);
   whiskers.push(part(taperedPrism(start,end,.0028,.0009,4),0x78747d));
  }

  this.head.add(assemble([
   part(skull,face),
   part(brow,back),
   part(chin,under),
   part(nose,0x5a4444),
   ...cheekTuft(-1),
   ...cheekTuft(1),
   ...whiskers,
  ],this.furMat));

  // Articulated ears + blinking eye sockets with animated eyelids.
  for(const sign of [-1,1]){
   const e=new THREE.Group();
   e.position.set(0,.054,-.014);
   e.add(assemble(ear(sign),this.furMat));
   this.head.add(e);
   this.ears.push(e);

   const socket=new THREE.Group();
   socket.position.set(sign*.050,.020,.084);
   socket.rotation.set(-.04,sign*.20,-sign*.08,'YXZ');
   this.head.add(socket);

   const eyeMesh=assemble(localManulEye(),this.eyeMat);
   socket.add(eyeMesh);
   this.eyes.push(eyeMesh);

   const lidMesh=assemble(localEyelid(),this.furMat);
   lidMesh.position.y=.023;
   lidMesh.scale.y=.05;
   lidMesh.visible=false;
   socket.add(lidMesh);
   this.eyelids.push(lidMesh);
  }

  // Shorter, sturdy, plush legs with wide fluffy paws (all paws grounded cleanly at y = 0).
  for(const front of [true,false])for(const sign of [-1,1]){
   const upper=new THREE.Group();
   const lower=new THREE.Group();
   if(front){
    upper.position.set(sign*.088,.255,.175);
    lower.position.set(0,-.115,-.008);
    const upperGeo=loft([
     quadY(0,-.115,-.008,.036,.040,.038),
     quadY(0,-.045,-.002,.046,.052,.048),
     quadY(0,.048,.006,.052,.062,.056),
    ]);
    const lowerGeo=loft([
     quadY(0,-.120,.008,.028,.032,.030),
     quadY(0,-.055,.004,.032,.036,.034),
     quadY(0,.012,0,.036,.040,.038),
    ]);
    const pawGeo=loft([
     quadY(0,-.140,.022,.035,.044,.032),
     quadY(0,-.116,.012,.030,.036,.028),
    ]);
    upper.add(assemble([part(upperGeo,fur)],this.furMat));
    lower.add(assemble([part(lowerGeo,side),part(pawGeo,under)],this.furMat));
   }else{
    upper.position.set(sign*.098,.265,-.195);
    lower.position.set(0,-.140,-.038);
    const thighGeo=loft([
     quadY(0,-.140,-.038,.034,.040,.036),
     quadY(0,-.075,.026,.046,.066,.058),
     quadY(0,.005,.014,.058,.082,.074),
     quadY(0,.056,-.004,.052,.070,.064),
    ]);
    const hockGeo=loft([
     quadY(0,-.105,.008,.028,.032,.030),
     quadY(0,-.048,-.002,.032,.036,.034),
     quadY(0,.012,0,.035,.040,.036),
    ]);
    const pawGeo=loft([
     quadY(0,-.125,.022,.036,.045,.032),
     quadY(0,-.102,.012,.030,.036,.028),
    ]);
    upper.add(assemble([part(thighGeo,back)],this.furMat));
    lower.add(assemble([part(hockGeo,side),part(pawGeo,under)],this.furMat));
   }
   upper.add(lower);
   this.body.add(upper);
   this.legs.push({upper,lower,phase:(front?0:Math.PI)+(sign<0?0:Math.PI),front,sign});
  }

  // Iconic thick, plush, blunt-tipped 5-segment manul tail attached to rear torso.
  let parent:THREE.Group=this.rearTorso;
  const lengths=[.125,.125,.115,.105,.085];
  const radii=[.050,.056,.058,.055,.048,.034];
  const tailColors=[back,ruff,stripe,fur,stripe];
  for(let i=0;i<lengths.length;i++){
   const joint=new THREE.Group();
   if(i===0)joint.position.set(0,.305-SPINE_Y,-.325-SPINE_Z);else joint.position.set(0,lengths[i-1],0);
   joint.add(assemble([part(taperedPrism(v(0,0,0),v(0,lengths[i],0),radii[i],radii[i+1],6),tailColors[i])],this.furMat));
   parent.add(joint);this.tail.push(joint);parent=joint;
  }

  this.shadow.rotation.x=-Math.PI/2;
  this.shadow.position.set(0,.016,-.010);
  this.root.add(this.shadow);
  this.root.scale.setScalar(1.06);
 }

 /** Call when the player clicks/pets the cat: triggers an immediate affectionate arch & slow blink. */
 pet(){
  if(!this.root.visible)return;
  this.petCooldown=2.2;
  this.triggerBlink(.78);
  if(this.behavior==='sleep'||this.behavior==='lie'){
   // Cozy response without startling her awake: lift gaze briefly and stay curled.
   this.behavior='lie';
   this.behaviorTimer=3.6;
   return;
  }
  this.localPath=[];
  this.behavior='arch';
  this.behaviorTimer=2.6;
  this.desiredYaw=null;
 }

 private triggerBlink(duration=.18){
  this.blinkDuration=duration;
  this.blinkElapsed=0;
 }

 /** Picks the next natural idle/affectionate behavior after a pause or completed action. */
 private pickNextBehavior(s:GameState,playerX:number,playerZ:number,onSill:boolean,sideSign:number){
  this.behaviorStep++;
  this.localPath=[];
  const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
  const roll=((s.steps*7+this.behaviorStep*13)%12);

  // Natural feline sleep cycle: sit -> lie -> sleep -> wake with a big stretch!
  if(this.behavior==='sit'&&roll<6){
   this.behavior='lie';
   this.curlSide=this.behaviorStep%2===0?1:-1;
   this.desiredYaw=null;
   this.behaviorTimer=4.2+(roll%3)*1.1;
   this.triggerBlink(.65);
   return;
  }
  if(this.behavior==='lie'&&roll<8){
   this.behavior='sleep';
   this.desiredYaw=null;
   this.behaviorTimer=8.5+(roll%4)*1.8;
   return;
  }
  if(this.behavior==='sleep'){
   this.behavior=onSill?'lie':'stretch';
   this.desiredYaw=null;
   this.behaviorTimer=onSill?2.8:2.7;
   this.triggerBlink(.60);
   return;
  }

  if(onSill){
   if(roll<5){
    this.behavior='sit';
    this.desiredYaw=toPlayer+sideSign*.45;
    this.behaviorTimer=3.8+(roll%3)*1.0;
   }else if(roll<9){
    this.behavior='lie';
    this.curlSide=sideSign;
    this.desiredYaw=toPlayer+sideSign*.72;
    this.behaviorTimer=4.5+(roll%3)*1.2;
   }else{
    this.behavior='watch';
    this.desiredYaw=toPlayer+sideSign*.65;
    this.behaviorTimer=2.4+(roll%3)*.8;
   }
   return;
  }

  // Pushy / affectionate rubbing arc right in front of the player's legs.
  if(this.behavior!=='rub'&&roll<3&&!s.activeEnemyId){
   this.behavior='rub';
   this.rubSide=this.behaviorStep%2===0?1:-1;
   const [fx,fy]=CAT_DELTAS[s.dir];
   const rx=fy,rz=-fx;
   const anchorX=THREE.MathUtils.lerp(this.target.x,playerX+fx*.95,.55);
   const anchorZ=THREE.MathUtils.lerp(this.target.z,playerZ+fy*.95,.55);
   const sweep=.34*this.rubSide;
   const p1=v(anchorX-rx*sweep,0,anchorZ-rz*sweep);
   const p2=v(anchorX+fx*.14,0,anchorZ+fy*.14);
   const p3=v(anchorX+rx*sweep*.95,0,anchorZ+rz*sweep*.95);
   const p4=v(this.target.x+rx*(sweep*.35),0,this.target.z+rz*(sweep*.35));
   this.localPath=[p1,p2,p3,p4];
   this.desiredYaw=null;
   this.behaviorTimer=4.8;
   return;
  }

  // Occasional spontaneous affectionate back-arch or front bow stretch.
  if(this.behavior!=='arch'&&this.behavior!=='stretch'&&roll<5&&!s.activeEnemyId){
   this.behavior=roll===3?'arch':'stretch';
   this.desiredYaw=null;
   this.behaviorTimer=2.5;
   this.triggerBlink(.65);
   return;
  }

  // Settle down and sit (which naturally flows into lying down and falling asleep).
  if(this.behavior!=='sit'&&roll<9){
   this.behavior='sit';
   this.desiredYaw=toPlayer+(this.behaviorStep%2?-.42:.42);
   this.behaviorTimer=3.8+(roll%3)*1.0;
   return;
  }

  // Curious slow prowl / sniff a couple of steps aside.
  if(this.behavior!=='prowl'&&roll<11){
   this.behavior='prowl';
   const ang=toPlayer+(this.behaviorStep%2?1.25:-1.25);
   const offset=.34;
   this.localPath=[v(this.target.x+Math.sin(ang)*offset,0,this.target.z+Math.cos(ang)*offset)];
   this.desiredYaw=null;
   this.behaviorTimer=2.8;
   return;
  }

  // Calmly turn slightly to keep an eye on the player.
  this.behavior='watch';
  this.desiredYaw=toPlayer+sideSign*(.35+(roll%3)*.18);
  this.behaviorTimer=2.2+(roll%3)*.9;
 }

 /** Behind the camera, still on the party's tile. */
 private heel(s:GameState,cat:FriendlyCat,view:CatView):ReturnType<typeof catPlacement>{
  if(cat.x!==s.x||cat.y!==s.y)return catPlacement(s,cat);
  const inside=(p:number,tile:number)=>THREE.MathUtils.clamp(p/CELL_SIZE,tile+.14,tile+.86);
  return {x:inside(view.x-view.fx*CELL_SIZE*.36-view.fz*CELL_SIZE*.17,s.x),y:inside(view.z-view.fz*CELL_SIZE*.36+view.fx*CELL_SIZE*.17,s.y),side:1};
 }

 /** Where the standing party sees her: the free camera may stand anywhere on its tile, she keeps the same distance. */
 private front(s:GameState,cat:FriendlyCat,view:CatView):ReturnType<typeof catPlacement>{
  const tile=catRestTile(s),place=catPlacement(s,{...cat,...tile}),[dx,dy]=CAT_DELTAS[s.dir];
  if(tile.x===s.x&&tile.y===s.y)return place;
  const along=(p:number,d:number,t:number)=>THREE.MathUtils.clamp(p/CELL_SIZE+d*1.05,t+.15,t+.85);
  if(dx)place.x=along(view.x,dx,tile.x);else place.y=along(view.z,dy,tile.y);
  return place;
 }

 /** Beside the camera on the party's tile, on the side where she already is. */
 private pass(s:GameState,view:CatView):THREE.Vector3{
  const rx=-view.fz,rz=view.fx,side=(this.root.position.x-view.x)*rx+(this.root.position.z-view.z)*rz<0?-1:1;
  const inside=(p:number,tile:number)=>THREE.MathUtils.clamp(p,(tile+.14)*CELL_SIZE,(tile+.86)*CELL_SIZE);
  return v(inside(view.x+rx*side*PASS_SIDE*CELL_SIZE,s.x),0,inside(view.z+rz*side*PASS_SIDE*CELL_SIZE,s.y));
 }

 update(s:GameState,t:number,dt:number,view:CatView={x:(s.x+.5)*CELL_SIZE,z:(s.y+.5)*CELL_SIZE,fx:CAT_DELTAS[s.dir][0],fz:CAT_DELTAS[s.dir][1],moving:false}){
  const cat=localFriendlyCat(s);
  this.root.visible=!!cat&&cat.hp>0;
  if(!cat||cat.hp<=0){this.lastFloor=null;return;}

  const stepDt=Math.min(.1,Math.max(.001,dt));
  if(this.petCooldown>0)this.petCooldown=Math.max(0,this.petCooldown-stepDt);
  // On the march she trots behind; when the party stops, she comes round by the side.
  const spot=[s.expeditionId,s.floor,s.x,s.y].join();
  const danger=!!s.activeEnemyId||s.enemies.some(e=>!isCellaFriend(e)&&!e.defeated&&e.floor===s.floor&&Math.abs(e.x-s.x)+Math.abs(e.y-s.y)<=3);
  if(this.stoodAt!==spot||view.moving||danger){
   if(this.stoodAt!==spot||danger)this.rest=null;
   this.still=0;
  }else this.still+=stepDt;
  if(this.facing!==s.dir){this.still=0;this.facing=s.dir;this.restStale=true;}
  this.stoodAt=spot;
  if(this.still>=SETTLE&&(!this.rest||this.restStale)){this.rest=this.front(s,cat,view);this.restStale=false;}
  const place=this.rest??this.heel(s,cat,view);
  const onSill=Boolean(place.lift);
  const playerX=(s.x+.5)*CELL_SIZE,playerZ=(s.y+.5)*CELL_SIZE;
  this.target.set(place.x*CELL_SIZE,0,place.y*CELL_SIZE);
  const run=s.expeditionId??s.seed;

  if(this.lastFloor!==s.floor||this.lastRun!==run){
   this.root.position.copy(this.target);this.lastTarget.copy(this.target);
   this.path=[];this.localPath=[];
   this.root.rotation.y=catFacing(s.dir)+Math.PI*.75;
   this.speed=0;this.sitBlend=0;this.lieBlend=0;this.sleepBlend=0;
   this.rubBlend=0;this.archBlend=0;this.stretchBlend=0;
   this.behavior='pause';this.behaviorTimer=.9;this.desiredYaw=null;
  }else if(this.target.distanceToSquared(this.lastTarget)>(this.rest?.001:.36)){ // at heel the target drifts with the camera
   this.lastTarget.copy(this.target);
   this.localPath=[];
   this.behavior='pause';
   this.behaviorTimer=.85+((s.steps*3)%5)*.16;
   this.desiredYaw=null;
   const tx=Math.floor(this.root.position.x/CELL_SIZE),ty=Math.floor(this.root.position.z/CELL_SIZE);
   const goal={x:Math.floor(place.x),y:Math.floor(place.y)};
   const queue=[{x:tx,y:ty,trail:[] as {x:number;y:number}[]}],visited=new Set([tx+','+ty]);
   let route:{x:number;y:number}[]|null=null;
   for(let i=0;i<queue.length;i++){
    const n=queue[i];
    if(n.x===goal.x&&n.y===goal.y){route=n.trail;break;}
    if(n.trail.length>=8)continue;
    for(const [dx,dy] of CAT_DELTAS){
     const x=n.x+dx,y=n.y+dy,key=x+','+y;
     if(visited.has(key)||!(x===s.x&&y===s.y)&&!catSafeTile(s,x,y))continue;
     visited.add(key);queue.push({x,y,trail:[...n.trail,{x,y}]});
    }
   }
   this.path=[];
   const own=(n:{x:number;y:number})=>n.x===s.x&&n.y===s.y;
   const ahead=(this.root.position.x-view.x)*view.fx+(this.root.position.z-view.z)*view.fz>0;
   if(!route){
    // No dry way: she turns up behind the camera, never in front of it.
    const back=this.heel(s,cat,view);
    this.root.position.set(back.x*CELL_SIZE,0,back.y*CELL_SIZE);
    route=[{x:s.x,y:s.y}];
   }else if(own({x:tx,y:ty}))route=[{x:tx,y:ty},...route];
   // The last tile is the target itself; on the party's tile she keeps to the side of the camera.
   route.forEach((n,i)=>{
    if(own(n)&&(this.rest||!own(goal)||ahead))this.path.push(this.pass(s,view));
    else if(i<route!.length-1)this.path.push(v((n.x+.5)*CELL_SIZE,0,(n.y+.5)*CELL_SIZE));
   });
   this.path.push(this.target.clone());
  }
  this.lastFloor=s.floor;this.lastRun=run;

  // 1. Primary tile-following walk OR gentle local micro-walk (rub / prowl).
  let moving=false;
  let walkPace=1;
  let yawApplied=0;

  const activeQueue=this.path.length?this.path:this.localPath;
  const next=activeQueue[0];
  const isMainWalk=this.path.length>0;

  if(next){
   const dx=next.x-this.root.position.x,dz=next.z-this.root.position.z,d=Math.hypot(dx,dz);
   if(d<.03){
    activeQueue.shift();
    if(isMainWalk&&this.path.length===0){
     // Arrived at new tile: hold heading briefly and look with head first (no wheel-spin!).
     this.behavior='pause';
     this.behaviorTimer=.75+((s.steps*5+this.behaviorStep)%4)*.22;
     this.desiredYaw=null;
    }else if(!isMainWalk&&this.localPath.length===0){
     const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
     this.behavior=this.behavior==='rub'?'arch':'pause';
     this.desiredYaw=this.behavior==='arch'?null:toPlayer+this.rubSide*.28;
     this.behaviorTimer=this.behavior==='arch'?2.1:1.1;
     if(this.behavior==='arch')this.triggerBlink(.65);
    }
   }else if(this.sitBlend<.28&&this.lieBlend<.28&&this.sleepBlend<.20){
    // Wait a split second to rise from sitting/lying before striding off.
    moving=true;
    walkPace=isMainWalk?1:(this.behavior==='rub'?.48:.40);
    const maxSpeed=isMainWalk?Math.min(5.0,2.0+d*.65):(this.behavior==='rub'?.82:.68);
    const travel=Math.min(d,stepDt*maxSpeed);
    const moveYaw=Math.atan2(dx,dz);
    const diff=Math.abs(angleDiff(moveYaw,this.root.rotation.y));
    const forwardFactor=diff>1.1?.25:1;
    this.root.position.x+=dx/d*travel*forwardFactor;
    this.root.position.z+=dz/d*travel*forwardFactor;
    this.gait+=travel*forwardFactor*22;
    yawApplied=this.turn(moveYaw,stepDt*(isMainWalk?8.5:5.0));
   }
  }else{
   this.behaviorTimer-=stepDt;
   if(this.behaviorTimer<=0){
    this.pickNextBehavior(s,playerX,playerZ,onSill,place.side);
   }
   if(this.desiredYaw!==null&&this.behavior!=='pause'&&this.behavior!=='sleep'){
    const rem=angleDiff(this.desiredYaw,this.root.rotation.y);
    if(Math.abs(rem)>.06){
     const rate=this.behavior==='sit'||this.behavior==='lie'?2.4:3.2;
     yawApplied=this.turn(this.desiredYaw,stepDt*rate);
    }else{
     this.desiredYaw=null;
    }
   }
  }

  // Up to a window sill (and down again) in one jump at the end of the walk.
  const jump=1-Math.min(1,Math.hypot(this.target.x-this.root.position.x,this.target.z-this.root.position.z)/.9);
  const height=(place.lift??0)*jump*jump*(3-2*jump);
  this.root.position.y=place.lift?height:Math.max(0,this.root.position.y-stepDt*4);

  // 2. Drive paw-stepping when turning in place so she never spins like on wheels.
  const yawSpeed=Math.abs(yawApplied)/stepDt;
  const turningInPlace=!moving&&yawSpeed>.18;
  if(turningInPlace){
   this.gait+=Math.abs(yawApplied)*17;
   this.turnDir=Math.sign(yawApplied);
  }
  const damp=1-Math.exp(-stepDt*10);
  const poseDamp=1-Math.exp(-stepDt*(isMainWalk?9.5:4.8));
  this.speed=THREE.MathUtils.lerp(this.speed,moving?walkPace:0,damp);
  this.turnBlend=THREE.MathUtils.lerp(this.turnBlend,turningInPlace?Math.min(1,yawSpeed/1.5):0,damp);

  const wantSit=!moving&&!isMainWalk&&this.behavior==='sit'&&this.turnBlend<.25;
  const wantLie=!moving&&!isMainWalk&&(this.behavior==='lie'||this.behavior==='sleep')&&this.turnBlend<.25;
  const wantSleep=!moving&&!isMainWalk&&this.behavior==='sleep'&&this.lieBlend>.72;
  const wantRub=this.behavior==='rub'&&moving;
  const wantArch=!moving&&!isMainWalk&&this.behavior==='arch';
  const wantStretch=!moving&&!isMainWalk&&this.behavior==='stretch';
  const wantSniff=this.behavior==='prowl'&&moving;

  this.sitBlend=THREE.MathUtils.lerp(this.sitBlend,wantSit?1:0,poseDamp);
  this.lieBlend=THREE.MathUtils.lerp(this.lieBlend,wantLie?1:0,poseDamp);
  this.sleepBlend=THREE.MathUtils.lerp(this.sleepBlend,wantSleep?1:0,1-Math.exp(-stepDt*3.0));
  this.rubBlend=THREE.MathUtils.lerp(this.rubBlend,wantRub?1:0,poseDamp);
  this.archBlend=THREE.MathUtils.lerp(this.archBlend,wantArch?1:0,poseDamp);
  this.stretchBlend=THREE.MathUtils.lerp(this.stretchBlend,wantStretch?1:0,poseDamp);
  this.sniffBlend=THREE.MathUtils.lerp(this.sniffBlend,wantSniff?1:0,poseDamp);

  // 3. Body & split-spine posture: walking, sitting, lying loaf, curled sleep, back-arch, bow-stretch.
  const stepAmp=Math.min(1,Math.max(this.speed,this.turnBlend*.85));
  const bob=Math.sin(this.gait*2)*.011*stepAmp;
  const breathRate=THREE.MathUtils.lerp(2.2,1.15,this.sleepBlend);
  const breathAmp=THREE.MathUtils.lerp(.004,.009,this.sleepBlend);
  const breath=Math.sin(t*breathRate)*breathAmp;

  this.body.position.y=bob+breath
   -this.sitBlend*.050
   -this.lieBlend*.142
   +this.rubBlend*.016
   +this.archBlend*.038
   -this.stretchBlend*.028;

  const walkPitch=Math.cos(this.gait*2)*.020*this.speed;
  this.body.rotation.x=walkPitch
   -this.sitBlend*.44
   +this.sniffBlend*.12
   -this.rubBlend*.08;

  const waddleRoll=Math.sin(this.gait)*.045*this.speed;
  const turnShift=Math.sin(this.gait)*.055*this.turnBlend*this.turnDir;
  const rubLean=-this.rubSide*.20*this.rubBlend;
  const sleepRoll=this.curlSide*.07*this.sleepBlend;
  this.body.rotation.z=waddleRoll+turnShift+rubLean+sleepRoll;

  // Split-spine articulation:
  // - Arch: front pitches down (+X) & rear pitches down (-X) around lifted mid-spine -> convex cat arch!
  // - Stretch: front bows low (+X) & rear lifts high (+X).
  // - Lie / Sleep: curls sideways into a cozy ball + gentle breathing expansion.
  const curlAmount=this.lieBlend*.12+this.sleepBlend*.24;
  this.frontTorso.rotation.set(
   this.archBlend*.28+this.stretchBlend*.36+this.sleepBlend*.10+breath*1.4,
   this.curlSide*curlAmount+Math.sin(this.gait)*.035*this.speed,
   this.archBlend*Math.sin(t*2.4)*.04
  );
  this.rearTorso.rotation.set(
   -this.archBlend*.26+this.stretchBlend*.22-this.sleepBlend*.05-breath*1.1,
   -this.curlSide*(curlAmount*.85)-Math.sin(this.gait)*.035*this.speed,
   0
  );
  this.shadow.scale.set(1+this.lieBlend*.18,1+this.lieBlend*.08+this.stretchBlend*.12,1);

  // 4. Articulated legs: stride, lateral paw-stepping, sitting, tucked loaf, and forward stretch.
  const grounded=Math.max(0,1-this.sitBlend-this.lieBlend-this.stretchBlend);
  for(const leg of this.legs){
   const wave=Math.sin(this.gait+leg.phase)*stepAmp*grounded;
   const lift=Math.max(0,-wave);
   const lateralStep=Math.cos(this.gait+leg.phase)*.16*this.turnBlend*(leg.front?1:-.85)*this.turnDir*grounded;
   if(leg.front){
    leg.upper.rotation.x=wave*.36
     +this.sitBlend*.44
     -this.lieBlend*1.18
     -this.stretchBlend*.88
     -this.archBlend*.10;
    leg.upper.rotation.z=lateralStep
     -this.sitBlend*.03*leg.sign
     +this.lieBlend*.09*leg.sign;
    leg.lower.rotation.x=lift*.50
     +this.lieBlend*2.32
     +this.stretchBlend*.10;
   }else{
    leg.upper.rotation.x=wave*.34
     -this.sitBlend*.72
     -this.lieBlend*1.15
     +this.stretchBlend*.18
     +this.archBlend*.12;
    leg.upper.rotation.z=lateralStep
     +this.sitBlend*.10*leg.sign
     +this.lieBlend*.17*leg.sign;
    leg.lower.rotation.x=-lift*.42
     +this.sitBlend*1.02
     +this.lieBlend*2.62
     -this.stretchBlend*.12;
   }
  }

  // 5. Expressive head: looks at player first, tucks peacefully on paws when asleep, lifts when arching.
  const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
  const relLook=THREE.MathUtils.clamp(angleDiff(toPlayer,this.root.rotation.y),-.85,.85);
  const sleepHeadOffsetY=-this.sleepBlend*.056+this.archBlend*.022-this.stretchBlend*.024;
  this.head.position.set(
   this.curlSide*this.sleepBlend*.016,
   .400-SPINE_Y+sleepHeadOffsetY,
   .292-SPINE_Z+this.stretchBlend*.022
  );

  const awakeHeadYaw=wantSniff
   ?Math.sin(t*3.2)*.24
   :wantRub
   ?THREE.MathUtils.clamp(relLook*.75-this.rubSide*.28,-.75,.75)
   :relLook*(moving?.45:.85)+Math.sin(t*.85)*.08;
  const targetHeadYaw=THREE.MathUtils.lerp(awakeHeadYaw,this.curlSide*.52,this.sleepBlend);

  const awakeHeadPitch=wantSniff
   ?.34+Math.sin(t*6.5)*.04
   :wantSit
   ?.26+Math.sin(t*1.2)*.03
   :wantArch
   ?-.42+Math.sin(t*2.6)*.05
   :wantStretch
   ?-.28+Math.sin(t*2.0)*.04
   :wantRub
   ?-.10+Math.sin(t*3.5)*.04
   :(moving?-.02:-.12)+Math.sin(t*1.4)*.025;
  const targetHeadPitch=THREE.MathUtils.lerp(awakeHeadPitch,.26+Math.sin(t*1.15)*.02,this.sleepBlend);

  const awakeHeadRoll=wantRub
   ?this.rubSide*.28
   :wantArch
   ?this.rubSide*.16*Math.sin(t*1.9)
   :(!moving&&Math.abs(relLook)<.55?Math.sin(t*.55)*.11:0);
  const targetHeadRoll=THREE.MathUtils.lerp(awakeHeadRoll,this.curlSide*.22,this.sleepBlend);

  const headDamp=1-Math.exp(-stepDt*(this.sleepBlend>.5?3.2:6.5));
  this.headYaw=THREE.MathUtils.lerp(this.headYaw,targetHeadYaw,headDamp);
  this.headPitch=THREE.MathUtils.lerp(this.headPitch,targetHeadPitch,headDamp);
  this.headRoll=THREE.MathUtils.lerp(this.headRoll,targetHeadRoll,headDamp);
  this.head.rotation.set(this.headPitch,this.headYaw,this.headRoll);

  // Ears: alert twitches while awake, relaxed outward tilt when sleepy/petted.
  for(let i=0;i<this.ears.length;i++){
   const twitch=Math.pow(Math.max(0,Math.sin(t*1.7+i*4.1)),18)*.26*(1-this.sleepBlend*.85);
   const sgn=i===0?-1:1;
   this.ears[i].rotation.y=Math.sin(t*1.9+i*3)*.06*(1-this.sleepBlend*.7)-sgn*twitch;
   this.ears[i].rotation.z=sgn*(this.rubBlend*.10+this.archBlend*.14+this.sleepBlend*.18);
  }

  // 6. Natural blinking, affectionate slow blinks & fully closed eyes in sleep.
  this.blinkTimer-=stepDt;
  if(this.blinkTimer<=0){
   const sleepy=this.lieBlend>.5||this.sitBlend>.5;
   const slowBlink=sleepy||this.petCooldown>0||((Math.floor(t*7)+this.behaviorStep)%4===0);
   this.triggerBlink(slowBlink?.58:.17);
   this.blinkTimer=(sleepy?2.2:3.1)+(((Math.sin(t*12.7+this.behaviorStep)+1)*.5)*2.4);
  }
  let pulseBlink=0;
  if(this.blinkElapsed<this.blinkDuration){
   this.blinkElapsed+=stepDt;
   const u=Math.min(1,this.blinkElapsed/this.blinkDuration);
   pulseBlink=Math.sin(u*Math.PI);
   // Hold eyes softly shut briefly at the peak of a slow blink.
   if(this.blinkDuration>.35)pulseBlink=Math.min(1,pulseBlink*1.35);
  }
  const moodSquint=Math.max(
   this.sleepBlend>.05?THREE.MathUtils.smoothstep(this.sleepBlend,.18,.78):0,
   this.lieBlend*.32*(1-this.sleepBlend),
   this.archBlend*.58,
   this.rubBlend*.42,
   this.petCooldown>0?.65:0
  );
  const targetBlink=Math.min(1,Math.max(pulseBlink,moodSquint));
  this.blinkValue=THREE.MathUtils.lerp(this.blinkValue,targetBlink,1-Math.exp(-stepDt*22));

  this.eyeMat.emissiveIntensity=.36*(1-this.blinkValue*.92);
  for(let i=0;i<this.eyes.length;i++){
   const open=1-this.blinkValue;
   this.eyes[i].visible=open>.12;
   this.eyes[i].scale.y=Math.max(.08,open);
   this.eyelids[i].visible=this.blinkValue>.06;
   this.eyelids[i].scale.y=Math.max(.06,this.blinkValue);
  }

  // 7. Tail mood: low sweep, high quivering arch, graceful stretch, or wrapped tight in sleep.
  const basePitch=[-1.68+.16*this.speed,.22,.28,.24,.18];
  const rubPitch=[-.52,.18,.26,.34,.38];
  const archPitch=[-.24,.10,.16,.24,.30];
  const stretchPitch=[-.56,.24,.28,.22,.14];
  const sitPitch=[-1.78,.16,.24,.28,.22];
  const liePitch=[-1.88,.10,.16,.20,.16];

  for(let i=0;i<this.tail.length;i++){
   let p=basePitch[i];
   p=THREE.MathUtils.lerp(p,rubPitch[i],this.rubBlend);
   p=THREE.MathUtils.lerp(p,archPitch[i],this.archBlend);
   p=THREE.MathUtils.lerp(p,stretchPitch[i],this.stretchBlend);
   p=THREE.MathUtils.lerp(p,sitPitch[i],this.sitBlend);
   p=THREE.MathUtils.lerp(p,liePitch[i],this.lieBlend);

   const calm=1-this.sitBlend*.55-this.lieBlend*.75-this.sleepBlend*.20;
   const sway=Math.sin(t*(1.9+this.rubBlend*1.4)-i*.52)*(.075+i*.042)*Math.max(.06,calm);
   const happyQuiver=this.archBlend*(i>=2?Math.sin(t*18+i)*.055:0);
   const sitCurl=this.sitBlend*(.26+i*.14)*this.rubSide;
   const lieWrap=this.lieBlend*(.36+i*.18)*this.curlSide;
   this.tail[i].rotation.x=p+Math.sin(t*1.6-i*.45)*.028*Math.max(.15,calm);
   this.tail[i].rotation.z=sway+happyQuiver+sitCurl+lieWrap;
  }
 }

 private turn(angle:number,amount:number):number{
  const delta=angleDiff(angle,this.root.rotation.y);
  const applied=delta*(1-Math.exp(-amount));
  this.root.rotation.y+=applied;
  return applied;
 }

 hit(ray:THREE.Raycaster):THREE.Intersection|undefined {
  if(!this.root.visible)return;
  return ray.intersectObject(this.body,true)[0];
 }

 dispose(){
  this.root.removeFromParent();
  this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
  this.shadow.material.dispose();
  this.tex.dispose();
  this.furMat.dispose();
  this.eyeMat.dispose();
 }
}
