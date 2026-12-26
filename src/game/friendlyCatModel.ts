import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {catPlacement,localFriendlyCat,catFacing,catSafeTile,CAT_DELTAS} from './friendlyCat';
import type {GameState} from './types';
import {CELL_SIZE} from './gothicVaultGeo';

type Part={geometry:THREE.BufferGeometry;color:number};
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

/** 6-sided angular cross-section in XY plane (CCW from +Z) for Z-progressing lofts (body, neck, head). */
function hexZ(z:number,yBot:number,yTop:number,wLower:number,wUpper:number,yLowerFrac=.32,yUpperFrac=.72):THREE.Vector3[]{
 const yL=yBot+(yTop-yBot)*yLowerFrac;
 const yU=yBot+(yTop-yBot)*yUpperFrac;
 return [
  v(0,yTop,z),
  v(-wUpper,yU,z),
  v(-wLower,yL,z),
  v(0,yBot,z),
  v(wLower,yL,z),
  v(wUpper,yU,z),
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
const fur=0x34343b,back=0x46454e,side=0x2d2e35,under=0x24252b,face=0x3c3b43;

function assemble(pieces:Part[],material:THREE.Material):THREE.Mesh {
 const geos=pieces.map(({geometry:g,color})=>{
  if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}
  for(const key of Object.keys(g.attributes))if(key!=='position')g.deleteAttribute(key);
  // Always compute crisp per-face normals after de-indexing for clean angular planes.
  g.computeVertexNormals();
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),colors=new Float32Array(p.count*3);
  const c=new THREE.Color(color);
  for(let i=0;i<p.count;i++){
   const ny=n.getY(i),nz=n.getZ(i);
   const ridge=.78+.28*Math.max(0,ny)+.08*Math.max(0,nz)-.10*Math.max(0,-ny);
   const grain=.045*Math.sin((p.getX(i)*71+p.getY(i)*53+p.getZ(i)*67));
   const light=Math.max(.55,ridge+grain);
   colors.set([c.r*light,c.g*light,c.b*light],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return g;
 });
 const result=mergeGeometries(geos)!;
 geos.forEach(g=>g.dispose());
 return new THREE.Mesh(result,material);
}

function ear(sign:number){
 const x=.054*sign;
 // Tall, pointed, slightly outward-angled angular cat ear with crisp recessed inner plane.
 const pts=[
  x-sign*.038,.006,.024,
  x+sign*.044,-.006,.004,
  x+sign*.036,.132,-.014,
  x-sign*.030,.002,-.030,
  x+sign*.042,-.008,-.036,
  x+sign*.035,.124,-.034,
 ];
 const faces=[0,1,2,3,5,4,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0];
 const shell=wedge(pts,sign===1?faces:faces.slice().reverse());
 const inset=wedge([
  x-sign*.018,.024,.028,
  x+sign*.028,.014,.012,
  x+sign*.028,.102,-.004,
 ],sign===1?[0,1,2,0,2,1]:[0,2,1,0,1,2]);
 return [part(shell,back),part(inset,0x49383b)];
}

/** Faceted 4-sided tapered prism (for angular tail segments & delicate whiskers). */
function taperedPrism(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,sides=4){
 const g=new THREE.CylinderGeometry(r2,r1,a.distanceTo(b),sides,1);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize()));
 g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
 return g;
}

/** Slanted angular almond eye prism + sharp vertical slit pupil. */
function almondEye(sign:number):Part[]{
 // 4-point almond diamond extruded slightly forward along +Z.
 const w=.024,h=.015,d=.012;
 const eye=loft([
  [v(0,h,-d*.4),v(-w,0,-d*.4),v(0,-h,-d*.4),v(w,0,-d*.4)],
  [v(0,h*.75,d),v(-w*.85,0,d*.7),v(0,-h*.75,d),v(w*.85,0,d*.7)],
 ]);
 const pupil=loft([
  [v(0,h*.78,d*.6),v(-.0045,0,d*.6),v(0,-h*.78,d*.6),v(.0045,0,d*.6)],
  [v(0,h*.65,d+0.005),v(-.0035,0,d+0.005),v(0,-h*.65,d+0.005),v(.0035,0,d+0.005)],
 ]);
 const tilt=new THREE.Euler(-.06,sign*.38,-sign*.22,'YXZ');
 const mat=new THREE.Matrix4().makeRotationFromEuler(tilt);
 eye.applyMatrix4(mat);pupil.applyMatrix4(mat);
 eye.translate(sign*.043,.017,.065);pupil.translate(sign*.043,.017,.065);
 return [part(eye,0xd2a33c),part(pupil,0x111114)];
}

function shadowTexture(){
 const data=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const k=(y*32+x)*4,d=((x-15.5)/15.5)**2+((y-15.5)/15.5)**2;
  data[k+3]=Math.round(145*Math.max(0,1-d)**2);
 }
 const t=new THREE.DataTexture(data,32,32,THREE.RGBAFormat);t.needsUpdate=true;t.magFilter=THREE.NearestFilter;return t;
}

/** Standalone real-time 3D asset: sculpted low-poly feline with 4 articulated legs,
 * slim tucked waist, chiseled head, ears and 5-link graceful S-curve tail. */
export class FriendlyCatModel {
 readonly root=new THREE.Group();
 private readonly body=new THREE.Group();
 private readonly head=new THREE.Group();
 private readonly ears:THREE.Group[]=[];
 private readonly legs:{upper:THREE.Group;lower:THREE.Group;phase:number;front:boolean}[]=[];
 private readonly tail:THREE.Group[]=[];
 private readonly furMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x101118,emissiveIntensity:.28});
 private readonly eyeMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,emissive:0x6b521a,emissiveIntensity:.32});
 private readonly tex=shadowTexture();
 private readonly shadow=new THREE.Mesh(new THREE.PlaneGeometry(.48,.96),new THREE.MeshBasicMaterial({map:this.tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 private lastFloor:number|null=null;
 private lastRun:string|number|null=null;
 private lastTarget=new THREE.Vector3();
 private target=new THREE.Vector3();
 private path:THREE.Vector3[]=[];
 private gait=0;
 private speed=0;
 private previousTile:{x:number;y:number}|null=null;

 constructor(){
  this.root.name='Felis · black cat';
  this.root.visible=false;this.root.add(this.body);

  // Sleek chiseled torso: muscular haunches -> slim tucked waist -> sculpted shoulders -> tapered chest.
  const torso=loft([
   hexZ(-.335,.325,.405,.046,.050),
   hexZ(-.235,.280,.448,.078,.082,.26,.72),
   hexZ(-.090,.272,.432,.058,.066,.30,.74),
   hexZ(.085,.248,.442,.064,.074,.28,.75),
   hexZ(.205,.246,.458,.070,.076,.30,.74),
   hexZ(.295,.292,.436,.048,.054,.34,.70),
  ]);

  // Subtle dorsal ridge along the shoulders and slim upright feline neck.
  const neck=loft([
   hexZ(.195,.340,.452,.052,.055),
   hexZ(.260,.385,.492,.044,.048),
   hexZ(.310,.458,.548,.038,.042),
  ]);

  this.body.add(assemble([
   part(torso,fur),
   part(neck,back),
  ],this.furMat));

  // Angular wedge-shaped feline head (no puffy cheeks!).
  this.head.position.set(0,.535,.318);
  this.body.add(this.head);

  const skull=loft([
   hexZ(-.072,-.040,.054,.044,.050),
   hexZ(-.012,-.056,.076,.064,.074,.30,.68),
   hexZ(.044,-.054,.062,.056,.066,.28,.66),
   hexZ(.086,-.042,.024,.032,.038,.32,.66),
   hexZ(.118,-.026,.004,.016,.020,.36,.65),
  ]);
  const chin=loft([
   hexZ(.045,-.058,-.034,.034,.040),
   hexZ(.092,-.048,-.028,.020,.026),
   hexZ(.112,-.034,-.022,.011,.015),
  ]);
  const nose=loft([
   hexZ(.112,-.018,.002,.015,.017),
   hexZ(.126,-.014,-.002,.008,.010),
  ]);

  const whiskers:Part[]=[];
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const start=v(sign*.028,-.022+i*.008,.098);
   const end=v(sign*(.106+i*.008),-.034+i*.022,.094-i*.012);
   whiskers.push(part(taperedPrism(start,end,.0024,.0008,4),0x6e6a72));
  }

  this.head.add(assemble([
   part(skull,face),
   part(chin,under),
   part(nose,0x554242),
   ...whiskers,
  ],this.furMat));

  for(const sign of [-1,1]){
   const e=new THREE.Group();
   e.position.set(0,.058,-.010);
   e.add(assemble(ear(sign),this.furMat));
   this.head.add(e);
   this.ears.push(e);
   this.head.add(assemble(almondEye(sign),this.eyeMat));
  }

  // Articulated slender legs: front straight-graceful, hind with crisp feline hock angle.
  for(const front of [true,false])for(const sign of [-1,1]){
   const upper=new THREE.Group();
   const lower=new THREE.Group();
   if(front){
    upper.position.set(sign*.056,.340,.192);
    lower.position.set(0,-.155,-.014);
    const upperGeo=loft([
     quadY(0,-.155,-.014,.021,.024,.024),
     quadY(0,-.065,-.006,.027,.032,.030),
     quadY(0,.032,.004,.034,.044,.040),
    ]);
    const lowerGeo=loft([
     quadY(0,-.166,.010,.016,.020,.018),
     quadY(0,-.080,.004,.018,.021,.020),
     quadY(0,.008,0,.021,.024,.024),
    ]);
    const pawGeo=loft([
     quadY(0,-.185,.024,.022,.030,.022),
     quadY(0,-.164,.014,.018,.024,.018),
    ]);
    upper.add(assemble([part(upperGeo,fur)],this.furMat));
    lower.add(assemble([part(lowerGeo,side),part(pawGeo,under)],this.furMat));
   }else{
    upper.position.set(sign*.064,.350,-.208);
    lower.position.set(0,-.195,-.044);
    // Angular thigh sweeping forward to knee, then back to crisp hock joint.
    const thighGeo=loft([
     quadY(0,-.195,-.044,.020,.026,.022),
     quadY(0,-.112,.024,.028,.046,.042),
     quadY(0,-.015,.012,.038,.066,.058),
     quadY(0,.045,-.006,.034,.054,.048),
    ]);
    const hockGeo=loft([
     quadY(0,-.136,.010,.016,.020,.018),
     quadY(0,-.062,-.002,.018,.022,.020),
     quadY(0,.008,0,.020,.024,.022),
    ]);
    const pawGeo=loft([
     quadY(0,-.155,.024,.022,.032,.022),
     quadY(0,-.134,.014,.018,.024,.018),
    ]);
    upper.add(assemble([part(thighGeo,back)],this.furMat));
    lower.add(assemble([part(hockGeo,side),part(pawGeo,under)],this.furMat));
   }
   upper.add(lower);
   this.body.add(upper);
   this.legs.push({upper,lower,phase:(front?0:Math.PI)+(sign<0?0:Math.PI),front});
  }

  // Graceful 5-segment angular S-curve tail.
  let parent=this.body;
  const lengths=[.13,.13,.12,.105,.085];
  const radii=[.028,.024,.020,.016,.012,.007];
  for(let i=0;i<lengths.length;i++){
   const joint=new THREE.Group();
   if(i===0)joint.position.set(0,.402,-.325);else joint.position.set(0,lengths[i-1],0);
   joint.add(assemble([part(taperedPrism(v(0,0,0),v(0,lengths[i],0),radii[i],radii[i+1],4),i<2?back:fur)],this.furMat));
   parent.add(joint);this.tail.push(joint);parent=joint;
  }

  this.shadow.rotation.x=-Math.PI/2;
  this.shadow.position.set(0,.016,-.010);
  this.root.add(this.shadow);
  this.root.scale.setScalar(1.08);
 }

 update(s:GameState,t:number,dt:number){
  const cat=localFriendlyCat(s);
  this.root.visible=!!cat&&cat.hp>0;
  if(!cat||cat.hp<=0){this.lastFloor=null;return;}
  const place=catPlacement(s,cat);
  this.target.set(place.x*CELL_SIZE,0,place.y*CELL_SIZE);
  const run=s.expeditionId??s.seed;
  if(this.lastFloor!==s.floor||this.lastRun!==run||!this.previousTile){
   this.root.position.copy(this.target);this.path=[];this.root.rotation.y=catFacing(s.dir)+Math.PI*.75;this.speed=0;
  }else if(this.target.distanceToSquared(this.lastTarget)>.001){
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
  const next=this.path[0];
  let moving=false;
  if(next){
   const dx=next.x-this.root.position.x,dz=next.z-this.root.position.z,d=Math.hypot(dx,dz);
   if(d<.018)this.path.shift();
   else{
    moving=true;
    const travel=Math.min(d,dt*Math.min(5.2,2.1+d*.65));
    this.root.position.x+=dx/d*travel;this.root.position.z+=dz/d*travel;
    this.gait+=travel*21;
    this.turn(Math.atan2(dx,dz),dt*10);
   }
  }
  const jump=1-Math.min(1,Math.hypot(this.target.x-this.root.position.x,this.target.z-this.root.position.z)/.9);
  const height=(place.lift??0)*jump*jump*(3-2*jump);
  this.root.position.y=place.lift?height:Math.max(0,this.root.position.y-dt*4);
  this.speed=THREE.MathUtils.lerp(this.speed,moving?1:0,1-Math.exp(-dt*12));
  if(!moving){
   const dx=(s.x+.5)*CELL_SIZE-this.root.position.x,dz=(s.y+.5)*CELL_SIZE-this.root.position.z;
   this.turn(Math.atan2(dx,dz)+place.side*(place.lift?.55:.82),dt*2);
  }

  // Lithe feline stride & subtle breathing.
  const bob=Math.sin(this.gait*2)*.013*this.speed;
  this.body.position.y=bob+Math.sin(t*2.6)*.003;
  this.body.rotation.x=Math.cos(this.gait*2)*.022*this.speed;
  for(const leg of this.legs){
   const wave=Math.sin(this.gait+leg.phase)*this.speed;
   leg.upper.rotation.x=wave*(leg.front?.42:.38);
   // Front elbow folds backward (+X), hind hock flexes forward (-X) during lift.
   leg.lower.rotation.x=leg.front?Math.max(0,-wave)*.58:-Math.max(0,-wave)*.46;
  }
  this.head.rotation.y=Math.sin(t*.92)*.11+(!moving?-place.side*.32:0);
  this.head.rotation.x=Math.sin(t*1.5)*.03-.04;
  for(let i=0;i<this.ears.length;i++)this.ears[i].rotation.y=Math.sin(t*2.1+i*3)*.08;

  // Graceful S-curve tail with travelling sway wave.
  const tailPitch=[-.68-.18*this.speed,.26,.32,-.26,-.24];
  for(let i=0;i<this.tail.length;i++){
   this.tail[i].rotation.x=tailPitch[i]+Math.sin(t*1.9-i*.5)*.035;
   this.tail[i].rotation.z=Math.sin(t*2.3-i*.58)*(.09+i*.055);
  }
 }

 private turn(angle:number,amount:number){
  const delta=Math.atan2(Math.sin(angle-this.root.rotation.y),Math.cos(angle-this.root.rotation.y));
  this.root.rotation.y+=delta*(1-Math.exp(-amount));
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
