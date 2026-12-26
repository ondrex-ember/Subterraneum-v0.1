import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {catPlacement,localFriendlyCat,catFacing,catSafeTile,CAT_DELTAS} from './friendlyCat';
import type {GameState} from './types';
import {CELL_SIZE} from './gothicVaultGeo';

type Part={geometry:THREE.BufferGeometry;color:number};
type CatBehavior='pause'|'watch'|'sit'|'rub'|'prowl';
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

/** Prominent golden-amber forward-set manul eyes with crisp slit pupil. */
function manulEye(sign:number):Part[]{
 const w=.030,h=.022,d=.016;
 const eye=loft([
  [v(0,h,-d*.4),v(-w,0,-d*.4),v(0,-h,-d*.4),v(w,0,-d*.4)],
  [v(0,h*.78,d),v(-w*.86,0,d*.75),v(0,-h*.78,d),v(w*.86,0,d*.75)],
 ]);
 const pupil=loft([
  [v(0,h*.72,d*.65),v(-.0065,0,d*.65),v(0,-h*.72,d*.65),v(.0065,0,d*.65)],
  [v(0,h*.62,d+.006),v(-.0055,0,d+.006),v(0,-h*.62,d+.006),v(.0055,0,d+.006)],
 ]);
 const tilt=new THREE.Euler(-.04,sign*.20,-sign*.08,'YXZ');
 const mat=new THREE.Matrix4().makeRotationFromEuler(tilt);
 eye.applyMatrix4(mat);pupil.applyMatrix4(mat);
 eye.translate(sign*.050,.020,.084);pupil.translate(sign*.050,.020,.084);
 return [part(eye,0xdeb03c),part(pupil,0x111114)];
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
 * with stepping turns, natural settle pauses, sitting and affectionate rubbing. */
export class FriendlyCatModel {
 readonly root=new THREE.Group();
 private readonly body=new THREE.Group();
 private readonly head=new THREE.Group();
 private readonly ears:THREE.Group[]=[];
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
 private rubBlend=0;
 private sniffBlend=0;
 private headYaw=0;
 private headPitch=0;
 private headRoll=0;
 private behavior:CatBehavior='pause';
 private behaviorTimer=1.0;
 private behaviorStep=0;
 private desiredYaw:number|null=null;
 private rubSide=1;
 private previousTile:{x:number;y:number}|null=null;

 constructor(){
  this.root.name='Felis · black cat';
  this.root.visible=false;this.root.add(this.body);

  // Plump, low-slung barrel torso with thick winter coat.
  const torso=loft([
   hexZ(-.345,.215,.390,.095,.100,.34,.68),
   hexZ(-.225,.152,.442,.146,.148,.28,.72),
   hexZ(-.040,.135,.450,.158,.152,.28,.72),
   hexZ(.130,.145,.445,.150,.148,.30,.72),
   hexZ(.245,.175,.425,.124,.128,.32,.70),
   hexZ(.308,.230,.392,.072,.076,.36,.68),
  ]);

  // Fluffy chest mane / winter ruff tucked under the chin.
  const chestRuff=loft([
   hexZ(.135,.155,.390,.156,.144,.25,.70),
   hexZ(.230,.140,.415,.142,.138,.24,.72),
   hexZ(.298,.182,.385,.096,.100,.30,.70),
   hexZ(.334,.235,.355,.048,.052,.36,.68),
  ]);

  // Thick, short neck nestled tightly into the shoulder fur.
  const neck=loft([
   hexZ(.165,.290,.445,.106,.110),
   hexZ(.245,.320,.462,.094,.098),
   hexZ(.300,.345,.468,.078,.082),
  ]);

  // Fluffy flank mantles for extra angular volume.
  const flankL=loft([
   hexZ(-.260,.195,.365,.028,.026,.35,.68,-.138),
   hexZ(-.060,.165,.395,.036,.032,.32,.70,-.152),
   hexZ(.140,.185,.375,.028,.026,.35,.68,-.138),
  ]);
  const flankR=loft([
   hexZ(-.260,.195,.365,.028,.026,.35,.68,.138),
   hexZ(-.060,.165,.395,.036,.032,.32,.70,.152),
   hexZ(.140,.185,.375,.028,.026,.35,.68,.138),
  ]);

  this.body.add(assemble([
   part(torso,fur),
   part(chestRuff,ruff),
   part(neck,back),
   part(flankL,side),
   part(flankR,side),
  ],this.furMat));

  // Big, broad, flat-crowned manul head nestled close to the shoulders.
  this.head.position.set(0,.400,.292);
  this.body.add(this.head);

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

  for(const sign of [-1,1]){
   const e=new THREE.Group();
   e.position.set(0,.054,-.014);
   e.add(assemble(ear(sign),this.furMat));
   this.head.add(e);
   this.ears.push(e);
   this.head.add(assemble(manulEye(sign),this.eyeMat));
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

  // Iconic thick, plush, blunt-tipped 5-segment manul tail with subtle dark banding.
  let parent=this.body;
  const lengths=[.125,.125,.115,.105,.085];
  const radii=[.050,.056,.058,.055,.048,.034];
  const tailColors=[back,ruff,stripe,fur,stripe];
  for(let i=0;i<lengths.length;i++){
   const joint=new THREE.Group();
   if(i===0)joint.position.set(0,.305,-.325);else joint.position.set(0,lengths[i-1],0);
   joint.add(assemble([part(taperedPrism(v(0,0,0),v(0,lengths[i],0),radii[i],radii[i+1],6),tailColors[i])],this.furMat));
   parent.add(joint);this.tail.push(joint);parent=joint;
  }

  this.shadow.rotation.x=-Math.PI/2;
  this.shadow.position.set(0,.016,-.010);
  this.root.add(this.shadow);
  this.root.scale.setScalar(1.06);
 }

 /** Picks the next natural idle/affectionate behavior after a pause or completed action. */
 private pickNextBehavior(s:GameState,playerX:number,playerZ:number,onSill:boolean,sideSign:number){
  this.behaviorStep++;
  this.localPath=[];
  const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
  const roll=((s.steps*7+this.behaviorStep*13)%10);

  if(onSill){
   if(roll<6){
    this.behavior='sit';
    this.desiredYaw=toPlayer+sideSign*.45;
    this.behaviorTimer=4.2+(roll%3)*1.1;
   }else{
    this.behavior='watch';
    this.desiredYaw=toPlayer+sideSign*.75;
    this.behaviorTimer=2.4+(roll%3)*.8;
   }
   return;
  }

  // Pushy / affectionate rubbing arc right in front of the player's legs (safely outside camera near plane).
  if(this.behavior!=='rub'&&roll<4&&!s.activeEnemyId){
   this.behavior='rub';
   this.rubSide=this.behaviorStep%2===0?1:-1;
   const [fx,fy]=CAT_DELTAS[s.dir];
   const rx=fy,rz=-fx;
   // Stay safely inside the open space between the player and the cat's anchor tile.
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

  // Settle down and sit, staring up expectantly.
  if(this.behavior!=='sit'&&roll<7){
   this.behavior='sit';
   this.desiredYaw=toPlayer+(this.behaviorStep%2?-.42:.42);
   this.behaviorTimer=4.5+(roll%3)*1.2;
   return;
  }

  // Curious slow prowl / sniff a couple of steps aside.
  if(this.behavior!=='prowl'&&roll<9){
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

 update(s:GameState,t:number,dt:number){
  const cat=localFriendlyCat(s);
  this.root.visible=!!cat&&cat.hp>0;
  if(!cat||cat.hp<=0){this.lastFloor=null;return;}

  const stepDt=Math.min(.1,Math.max(.001,dt));
  const place=catPlacement(s,cat);
  const onSill=Boolean(place.lift);
  const playerX=(s.x+.5)*CELL_SIZE,playerZ=(s.y+.5)*CELL_SIZE;
  this.target.set(place.x*CELL_SIZE,0,place.y*CELL_SIZE);
  const run=s.expeditionId??s.seed;

  if(this.lastFloor!==s.floor||this.lastRun!==run||!this.previousTile){
   this.root.position.copy(this.target);
   this.path=[];this.localPath=[];
   this.root.rotation.y=catFacing(s.dir)+Math.PI*.75;
   this.speed=0;this.sitBlend=0;this.rubBlend=0;
   this.behavior='pause';this.behaviorTimer=.9;this.desiredYaw=null;
  }else if(this.target.distanceToSquared(this.lastTarget)>.001){
   // New tile goal: cancel idle/rubbing immediately and trot along open tiles.
   this.localPath=[];
   this.behavior='pause';
   this.behaviorTimer=.85+((s.steps*3)%5)*.16;
   this.desiredYaw=null;
   const tx=Math.floor(this.root.position.x/CELL_SIZE),ty=Math.floor(this.root.position.z/CELL_SIZE);
   const queue=[{x:tx,y:ty,trail:[] as {x:number;y:number}[]}],visited=new Set([tx+','+ty]);
   let route:{x:number;y:number}[]|null=null;
   for(let i=0;i<queue.length;i++){
    const n=queue[i];
    if(n.x===cat.x&&n.y===cat.y){route=n.trail;break;}
    if(n.trail.length>=4)continue;
    for(const [dx,dy] of CAT_DELTAS){
     const x=n.x+dx,y=n.y+dy,key=x+','+y;
     if(visited.has(key)||!(x===s.x&&y===s.y)&&!catSafeTile(s,x,y))continue;
     visited.add(key);queue.push({x,y,trail:[...n.trail,{x,y}]});
    }
   }
   this.path=[];
   if(route){
    if(route.length){
     this.path.push(v((tx+.5)*CELL_SIZE,0,(ty+.5)*CELL_SIZE));
     for(const n of route)this.path.push(v((n.x+.5)*CELL_SIZE,0,(n.y+.5)*CELL_SIZE));
    }
    this.path.push(this.target.clone());
   }else this.root.position.copy(this.target);
  }
  this.lastTarget.copy(this.target);this.lastFloor=s.floor;this.lastRun=run;this.previousTile={x:cat.x,y:cat.y};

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
     // Finished rubbing or prowling -> pause and look up at player.
     const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
     this.behavior=this.behavior==='rub'?'watch':'pause';
     this.desiredYaw=this.behavior==='watch'?toPlayer+this.rubSide*.28:null;
     this.behaviorTimer=this.behavior==='watch'?2.0:1.1;
    }
   }else if(this.sitBlend<.25){
    moving=true;
    walkPace=isMainWalk?1:(this.behavior==='rub'?.48:.40);
    const maxSpeed=isMainWalk?Math.min(5.0,2.0+d*.65):(this.behavior==='rub'?.82:.68);
    const travel=Math.min(d,stepDt*maxSpeed);
    const moveYaw=Math.atan2(dx,dz);
    const diff=Math.abs(angleDiff(moveYaw,this.root.rotation.y));
    // Turn first with paw steps if facing away, then stride forward cleanly.
    const forwardFactor=diff>1.1?.25:1;
    this.root.position.x+=dx/d*travel*forwardFactor;
    this.root.position.z+=dz/d*travel*forwardFactor;
    this.gait+=travel*forwardFactor*22;
    yawApplied=this.turn(moveYaw,stepDt*(isMainWalk?8.5:5.0));
   }
  }else{
   // Idle state machine: natural pause -> deliberate stepping turn / sit / affectionate rub / prowl.
   this.behaviorTimer-=stepDt;
   if(this.behaviorTimer<=0){
    this.pickNextBehavior(s,playerX,playerZ,onSill,place.side);
   }
   if(this.desiredYaw!==null&&this.behavior!=='pause'){
    const rem=angleDiff(this.desiredYaw,this.root.rotation.y);
    if(Math.abs(rem)>.06){
     // Stand up slightly before turning if sitting, then step around naturally.
     const rate=this.behavior==='sit'?2.4:3.2;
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
  const slowDamp=1-Math.exp(-stepDt*5.5);
  this.speed=THREE.MathUtils.lerp(this.speed,moving?walkPace:0,damp);
  this.turnBlend=THREE.MathUtils.lerp(this.turnBlend,turningInPlace?Math.min(1,yawSpeed/1.5):0,damp);

  const wantSit=!moving&&this.behavior==='sit'&&this.turnBlend<.25;
  const wantRub=this.behavior==='rub'&&moving;
  const wantSniff=this.behavior==='prowl'&&moving;
  this.sitBlend=THREE.MathUtils.lerp(this.sitBlend,wantSit?1:0,slowDamp);
  this.rubBlend=THREE.MathUtils.lerp(this.rubBlend,wantRub?1:0,slowDamp);
  this.sniffBlend=THREE.MathUtils.lerp(this.sniffBlend,wantSniff?1:0,slowDamp);

  // 3. Body posture: walking waddle, stepping weight-shift, affectionate arch/lean, or sitting.
  const stepAmp=Math.min(1,Math.max(this.speed,this.turnBlend*.85));
  const bob=Math.sin(this.gait*2)*.011*stepAmp;
  const breath=Math.sin(t*2.2)*.004;
  this.body.position.y=bob+breath-this.sitBlend*.050+this.rubBlend*.016;

  // Negative X pitch lifts chest/head up and drops haunches onto the floor when sitting.
  const walkPitch=Math.cos(this.gait*2)*.020*this.speed;
  this.body.rotation.x=walkPitch-this.sitBlend*.44+this.sniffBlend*.12-this.rubBlend*.08;

  // Sideways lean into turns & rubbing shoulder toward the player's leg.
  const waddleRoll=Math.sin(this.gait)*.045*this.speed;
  const turnShift=Math.sin(this.gait)*.055*this.turnBlend*this.turnDir;
  const rubLean=-this.rubSide*.20*this.rubBlend;
  this.body.rotation.z=waddleRoll+turnShift+rubLean;

  // 4. Articulated legs: stride + lateral paw-stepping during turns + folded hind legs when sitting.
  for(const leg of this.legs){
   const wave=Math.sin(this.gait+leg.phase)*stepAmp;
   const lift=Math.max(0,-wave);
   const lateralStep=Math.cos(this.gait+leg.phase)*.16*this.turnBlend*(leg.front?1:-.85)*this.turnDir;
   if(leg.front){
    leg.upper.rotation.x=wave*.36+this.sitBlend*.44;
    leg.upper.rotation.z=lateralStep-this.sitBlend*.03*leg.sign;
    leg.lower.rotation.x=lift*.50*(1-this.sitBlend);
   }else{
    leg.upper.rotation.x=wave*.34*(1-this.sitBlend)-this.sitBlend*.72;
    leg.upper.rotation.z=lateralStep+this.sitBlend*.10*leg.sign;
    leg.lower.rotation.x=-lift*.42*(1-this.sitBlend)+this.sitBlend*1.02;
   }
  }

  // 5. Expressive head: looks at the player FIRST before turning the body, tilts curiously, or rubs cheek.
  const toPlayer=Math.atan2(playerX-this.root.position.x,playerZ-this.root.position.z);
  const relLook=THREE.MathUtils.clamp(angleDiff(toPlayer,this.root.rotation.y),-.85,.85);
  const targetHeadYaw=wantSniff
   ?Math.sin(t*3.2)*.24
   :wantRub
   ?THREE.MathUtils.clamp(relLook*.75-this.rubSide*.28,-.75,.75)
   :relLook*(moving?.45:.85)+Math.sin(t*.85)*.08;
  const targetHeadPitch=wantSniff
   ?.34+Math.sin(t*6.5)*.04
   :wantSit
   ?.26+Math.sin(t*1.2)*.03
   :wantRub
   ?-.10+Math.sin(t*3.5)*.04
   :(moving?-.02:-.12)+Math.sin(t*1.4)*.025;
  const targetHeadRoll=wantRub
   ?this.rubSide*.28
   :(!moving&&Math.abs(relLook)<.55?Math.sin(t*.55)*.11:0);

  this.headYaw=THREE.MathUtils.lerp(this.headYaw,targetHeadYaw,1-Math.exp(-stepDt*6.5));
  this.headPitch=THREE.MathUtils.lerp(this.headPitch,targetHeadPitch,1-Math.exp(-stepDt*6.5));
  this.headRoll=THREE.MathUtils.lerp(this.headRoll,targetHeadRoll,1-Math.exp(-stepDt*6.0));
  this.head.rotation.set(this.headPitch,this.headYaw,this.headRoll);

  for(let i=0;i<this.ears.length;i++){
   const twitch=Math.pow(Math.max(0,Math.sin(t*1.7+i*4.1)),18)*.26;
   this.ears[i].rotation.y=Math.sin(t*1.9+i*3)*.06+twitch*(i===0?1:-1);
   this.ears[i].rotation.z=(i===0?-1:1)*this.rubBlend*.10;
  }

  // 6. Tail mood: low relaxed sweep, high curved question-mark when rubbing, tucked around hip when sitting.
  const basePitch=[-1.68+.16*this.speed,.22,.28,.24,.18];
  const rubPitch=[-.52,.18,.26,.34,.38];
  const sitPitch=[-1.78,.16,.24,.28,.22];
  for(let i=0;i<this.tail.length;i++){
   let p=THREE.MathUtils.lerp(basePitch[i],rubPitch[i],this.rubBlend);
   p=THREE.MathUtils.lerp(p,sitPitch[i],this.sitBlend);
   const sway=Math.sin(t*(1.9+this.rubBlend*1.4)-i*.52)*(.075+i*.042)*(1-this.sitBlend*.65);
   const sitCurl=this.sitBlend*(.26+i*.14)*this.rubSide;
   this.tail[i].rotation.x=p+Math.sin(t*1.6-i*.45)*.028;
   this.tail[i].rotation.z=sway+sitCurl;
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
