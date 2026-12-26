import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {catPlacement,localFriendlyCat,catFacing,catSafeTile,CAT_DELTAS} from './friendlyCat';
import type {GameState} from './types';
import {CELL_SIZE} from './gothicVaultGeo';

type Part={geometry:THREE.BufferGeometry;color:number};
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const ellipsoid=(x:number,y:number,z:number,sx:number,sy:number,sz:number,detail=1)=>{
  const g=new THREE.IcosahedronGeometry(1,detail);g.scale(sx,sy,sz);g.translate(x,y,z);return g;
};
function wedge(points:number[],faces:number[]){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(faces);
 const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return flat;
}
const part=(geometry:THREE.BufferGeometry,color:number):Part=>({geometry,color});
const fur=0x38373d,back=0x454349,side=0x303037,under=0x292a30,face=0x3b3940;
function assemble(pieces:Part[],material:THREE.Material):THREE.Mesh {
  // Vertex-coloured matte geometry in small merged movable groups. The game
  // rasterizes it with its existing low-resolution pixel-art framebuffer.
  const geos=pieces.map(({geometry:g,color})=>{
    if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}
    // Geometry constructors provide UVs inconsistently; this is vertex art.
    for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key);
    if(!g.getAttribute('normal'))g.computeVertexNormals();
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),colors=new Float32Array(p.count*3);
    const c=new THREE.Color(color);
    for(let i=0;i<p.count;i++){
      const light=.82+.25*Math.max(0,n.getY(i))+.09*Math.sin((p.getX(i)+p.getZ(i))*64);
      colors.set([c.r*light,c.g*light,c.b*light],i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return g;
  });
  const result=mergeGeometries(geos)!;geos.forEach(g=>g.dispose());
  return new THREE.Mesh(result,material);
}
function ear(sign:number){
  const x=.081*sign;
  // Thick, tapered triangular ear lobes, not flat cards.
  const pts=[x-sign*.056,.015,.013,x+sign*.060,.007,.005,x+sign*.037,.164,-.020,x-sign*.045,.008,-.046,x+sign*.055,.006,-.051,x+sign*.037,.153,-.049];
  const faces=[0,1,2,3,5,4,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0];
  const shell=wedge(pts,sign===1?faces:faces.slice().reverse());
  const inset=wedge([x-sign*.032,.035,.024,x+sign*.040,.026,.016,x+sign*.031,.127,-.002],[0,1,2,0,2,1]);
  return [part(shell,back),part(inset,0x443536)];
}
function taperedTube(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number){
 const g=new THREE.CylinderGeometry(r2,r1,a.distanceTo(b),6,1);
 g.rotateZ(0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g;
}
function shadowTexture(){
 const data=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const k=(y*32+x)*4,d=((x-15.5)/15.5)**2+((y-15.5)/15.5)**2;
   data[k+3]=Math.round(123*Math.max(0,1-d)**2);
 }
 const t=new THREE.DataTexture(data,32,32,THREE.RGBAFormat);t.needsUpdate=true;t.magFilter=THREE.NearestFilter;return t;
}
/** Standalone real-time 3D asset: 4 articulated legs, neck, ears and four tail links.
 * All materials/geometry are owned here and released together. */
export class FriendlyCatModel {
 readonly root=new THREE.Group();
 private readonly body=new THREE.Group();
 private readonly head=new THREE.Group();
 private readonly ears:THREE.Group[]=[];
 private readonly legs:{upper:THREE.Group;lower:THREE.Group;phase:number}[]=[];
 private readonly tail:THREE.Group[]=[];
 private readonly furMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:false,emissive:0x101014,emissiveIntensity:.3});
 private readonly eyeMat=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x5b4820,emissiveIntensity:.13});
 private readonly tex=shadowTexture();
 private readonly shadow=new THREE.Mesh(new THREE.PlaneGeometry(.69,1.05),new THREE.MeshBasicMaterial({map:this.tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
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
  this.body.add(assemble([
    part(ellipsoid(0,.29,-.035,.13,.142,.32),fur),
    part(ellipsoid(0,.31,-.23,.145,.145,.17),back),
    part(ellipsoid(0,.325,.215,.126,.168,.17),side),
    part(ellipsoid(0,.235,.04,.109,.09,.24),under),
    part(ellipsoid(0,.418,.294,.10,.13,.115),fur),
  ],this.furMat));
  this.head.position.set(0,.485,.345);this.body.add(this.head);
  const whiskers:Part[]=[];
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    const start=v(sign*.053,-.036+i*.012,.113);
    const end=v(sign*(.131+i*.006),-.056+i*.034,.126-i*.01);
    whiskers.push(part(taperedTube(start,end,.0029,.0009),0x625e61));
  }
  this.head.add(assemble([
    part(ellipsoid(0,.01,0,.118,.10,.115),face),
    part(ellipsoid(-.062,-.026,.061,.057,.058,.075),fur),
    part(ellipsoid(.062,-.026,.061,.057,.058,.075),fur),
    part(ellipsoid(0,-.045,.102,.069,.043,.051),0x343238),
    part(ellipsoid(0,-.025,.148,.025,.017,.016,0),0x534342),
    ...whiskers,
  ],this.furMat));
  for(const sign of [-1,1]){
    const e=new THREE.Group();e.position.set(0,.064,-.018);e.add(assemble(ear(sign),this.furMat));this.head.add(e);this.ears.push(e);
    const eye=assemble([part(ellipsoid(.067*sign,.016,.093,.027,.018,.018),0xab8b43),
      part(ellipsoid(.068*sign,.016,.107,.006,.014,.006,0),0x171719)],this.eyeMat);
    eye.rotation.y=sign*.07;this.head.add(eye);
  }
  for(const front of [true,false])for(const sign of [-1,1]){
    const upper=new THREE.Group();upper.position.set(sign*(front?.081:.097),.28,front?.208:-.227);this.body.add(upper);
    const lower=new THREE.Group();lower.position.set(0,-.141,front?-.009:.035);upper.add(lower);
    upper.add(assemble([part(ellipsoid(0,-.052,front?0:.012,front?.045:.067,front?.105:.11,front?.045:.085),fur)],this.furMat));
    lower.add(assemble([part(ellipsoid(0,-.062,0,.026,.071,.032),side),part(ellipsoid(0,-.113,.025,.038,.025,.055),under)],this.furMat));
    this.legs.push({upper,lower,phase:(front?0:Math.PI)+(sign<0?0:Math.PI)});
  }
  let parent=this.body;
  const lengths=[.17,.16,.135,.105],radii=[.045,.038,.029,.019,.009];
  for(let i=0;i<lengths.length;i++){
    const joint=new THREE.Group();
    if(i===0)joint.position.set(0,.335,-.352);else joint.position.set(0,lengths[i-1],0);
    joint.add(assemble([part(taperedTube(v(0,0,0),v(0,lengths[i],0),radii[i],radii[i+1]),i<2?back:fur)],this.furMat));
    parent.add(joint);this.tail.push(joint);parent=joint;
  }
  this.shadow.rotation.x=-Math.PI/2;this.shadow.position.set(0,.018,-.015);this.root.add(this.shadow);
  this.root.scale.setScalar(1.13);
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
    // A small local path search follows actual open tiles; rapid input or a
    // corner never interpolates straight through a closed wall.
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
        // Reach tile centers first to avoid cutting the inner corner.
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
  // Up to a window sill (and down again) in one jump at the end of the walk.
  const jump=1-Math.min(1,Math.hypot(this.target.x-this.root.position.x,this.target.z-this.root.position.z)/.9);
  const height=(place.lift??0)*jump*jump*(3-2*jump);
  this.root.position.y=place.lift?height:Math.max(0,this.root.position.y-dt*4);
  this.speed=THREE.MathUtils.lerp(this.speed,moving?1:0,1-Math.exp(-dt*12));
  if(!moving){
    const dx=(s.x+.5)*CELL_SIZE-this.root.position.x,dz=(s.y+.5)*CELL_SIZE-this.root.position.z;
    // Relax in three-quarter profile, with occasional head movement.
    this.turn(Math.atan2(dx,dz)+place.side*(place.lift?.55:.82),dt*2);
  }
  const bob=Math.sin(this.gait*2)*.012*this.speed;
  this.body.position.y=bob+Math.sin(t*2.8)*.003;
  for(const leg of this.legs){
    const wave=Math.sin(this.gait+leg.phase)*this.speed;
    leg.upper.rotation.x=wave*.43;
    leg.lower.rotation.x=-Math.max(0,-wave)*.66;
  }
  this.head.rotation.y=Math.sin(t*.92)*.10+(!moving?-place.side*.30:0);
  this.head.rotation.x=Math.sin(t*1.6)*.035-.05;
  for(let i=0;i<this.ears.length;i++)this.ears[i].rotation.y=Math.sin(t*2.1+i*3)*.07;
  for(let i=0;i<this.tail.length;i++){
    this.tail[i].rotation.x=i===0?-.92:.17+i*.035;
    this.tail[i].rotation.z=Math.sin(t*2.2+i*.64)*(.12+i*.045);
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
  this.root.removeFromParent();this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
  this.shadow.material.dispose();this.tex.dispose();this.furMat.dispose();this.eyeMat.dispose();
 }
}
