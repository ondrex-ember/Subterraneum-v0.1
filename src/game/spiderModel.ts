/** Aranea. Full-volume, pixel-textured, eight-legged articulated spider.
 * Body and limbs are opaque geometry, not an alpha card; no DOM or GPU needed to build. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {hash32} from './world/coords';
import {ContinuousGait} from './continuousGait';
import {makeMatte} from './matteMaterial';
import {loadCreatureSkin,SkinRig} from './creatureSkin';
import type {ActorContact} from './bestiaryLocomotion';
import type {EnemyIntentKind} from './types';
import {DEATH_TIMING} from './deathTiming';
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const delta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const UP=vec(0,1,0);
const FEET=[[-.88,1.02],[-1.28,.47],[-1.33,-.30],[-.97,-1.03],[.88,1.02],[1.28,.47],[1.33,-.30],[.97,-1.03]] as const;
const pairs=[[0,2,5,7],[1,3,4,6]] as const;
type Foot={x:number;z:number;lift:number};
type Stance={x:number;z:number;yaw:number;feet:Foot[]};
export type SpiderGround=Stance&{motion:'idle'|'walk'|'turn';phase:number;pace:number;pair:number};
type Segment={from:Stance;to:Stance;pair:number;seconds:number;kind:'walk'|'turn'};
function atFoot(x:number,z:number,yaw:number,i:number,s:number):Foot{
 const [u,v]=FEET[i],c=Math.cos(yaw),n=Math.sin(yaw);
 return {x:x+s*(u*c+v*n),z:z+s*(-u*n+v*c),lift:0};
}
export function spiderStanding(x=0,z=0,yaw=0,scale=1):SpiderGround{
 return {x,z,yaw,feet:FEET.map((_,i)=>atFoot(x,z,yaw,i,scale)),motion:'idle',phase:0,pace:0,pair:0};
}
/** Alternating tetrapod groups: four real planted feet hold still in world
 * coordinates. Turn and consecutive tile steps are queued, no skating. */
export class SpiderLocomotion{
 private stance:Stance=spiderStanding();private queue:Segment[]=[];private events:ActorContact[]=[];
 private t=0;private last=0;private ready=false;private pair=0;private x=0;private z=0;
 private continuous:ContinuousGait;private rt=false;
 constructor(private id:string,private scale:number){this.continuous=new ContinuousGait(FEET.map(([x,z])=>[x*scale,z*scale] as const),pairs,scale>.7?.29:.20,.17*scale);}
 drainContacts(){const e=this.events;this.events=[];return e;}
 resetVisual(){this.ready=false;this.queue=[];this.events=[];this.rt=false;this.continuous.reset();}
 private end(){return this.queue.at(-1)?.to??this.stance;}
 private step(x:number,z:number,yaw:number,landX:number,landZ:number,landYaw:number,kind:'walk'|'turn'){
  const from=this.end(),feet=from.feet.slice();
  for(const i of pairs[this.pair])feet[i]=atFoot(landX,landZ,landYaw,i,this.scale);
  this.queue.push({from,to:{x,z,yaw,feet},pair:this.pair,seconds:kind==='turn'?.12:this.scale>.7?.108:.085,kind});this.pair=1-this.pair;
 }
 private turn(yaw:number){const a=this.end(),d=delta(a.yaw,yaw);if(Math.abs(d)<.022)return;
  const n=Math.max(2,Math.ceil(Math.abs(d)/.6)+1);
  for(let i=0;i<n;i++)this.step(a.x,a.z,a.yaw+d*Math.min(1,(i+.5)/(n-1)),a.x,a.z,a.yaw+d*Math.min(1,(i+1)/(n-1)),'turn');
 }
 private walk(x:number,z:number){const end=this.end(),dx=x-end.x,dz=z-end.z,d=Math.hypot(dx,dz);if(d<.003)return;
  this.turn(Math.atan2(dx,dz));const a=this.end(),n=Math.ceil(d/(this.scale>.7?.32:.22))+1;
  for(let i=0;i<n;i++){const t=Math.min(1,(i+.5)/(n-1)),p=Math.min(1,(i+1)/(n-1));this.step(a.x+dx*t,a.z+dz*t,a.yaw,a.x+dx*p,a.z+dz*p,a.yaw,'walk');}
 }
 updateContinuous(time:number,x:number,z:number,yaw:number):SpiderGround{
  if(!this.rt){this.resetVisual();this.rt=true;}
  return this.continuous.update(time,x,z,yaw,(foot,i,motion)=>{if(i===0||i===3||i===4||i===7)this.events.push({enemyId:this.id,x:foot.x,z:foot.z,kind:'spider',motion});});
 }
 update(time:number,x:number,z:number,yaw:number,engaged=false):SpiderGround{
  if(this.rt)this.resetVisual();
  const init=()=>{this.resetVisual();this.ready=true;this.x=x;this.z=z;this.last=time;this.t=0;this.pair=0;return this.stance=spiderStanding(x,z,yaw,this.scale) as SpiderGround;};
  if(!this.ready||time<this.last)return init();
  const dx=x-this.x,dz=z-this.z,shift=Math.hypot(dx,dz);
  if(shift>.003){if(Math.abs(shift-3)>.02||Math.abs(dx)>.01&&Math.abs(dz)>.01)return init();this.walk(x,z);this.x=x;this.z=z;}
  let dt=clamp(time-this.last,0,.15)*(this.queue.length>32?2.3:this.queue.length>18?1.7:engaged?1.3:1);this.last=time;
  if(!this.queue.length)this.turn(yaw);
  while(this.queue.length&&dt>0){const s=this.queue[0],left=s.seconds-this.t;
   if(dt>=left-1e-8){dt-=left;this.t=0;this.queue.shift();this.stance=s.to;
    // Two alternating contact clusters, four actual foot plants, two spatial
    // audio pulses rather than eight overlapping recordings.
    for(const i of [pairs[s.pair][0],pairs[s.pair][3]]){const f=s.to.feet[i];this.events.push({enemyId:this.id,x:f.x,z:f.z,kind:'spider',motion:s.kind});}
    if(!this.queue.length)this.turn(yaw);
   }else{this.t+=dt;dt=0;}
  }
  if(!this.queue.length)return {...this.stance,motion:'idle',phase:0,pace:0,pair:this.pair};
  const s=this.queue[0],t=clamp(this.t/s.seconds),k=ease(t),feet=s.from.feet.slice();
  for(const i of pairs[s.pair]){const a=s.from.feet[i],b=s.to.feet[i];feet[i]={x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k),lift:Math.sin(t*Math.PI)*this.scale*(s.kind==='walk'?.17:.11)};}
  return {x:lerp(s.from.x,s.to.x,t),z:lerp(s.from.z,s.to.z,t),yaw:s.from.yaw+delta(s.from.yaw,s.to.yaw)*k,feet,motion:s.kind,phase:t,pace:Math.sin(t*Math.PI),pair:s.pair};
 }
}
function spiderTexture(young:boolean,variant=0){
 const W=64,H=64,data=new Uint8Array(W*H*4);
 // These are sRGB *albedo* values, not already-lit pixels. The cave's
 // PBR/ACES pipeline supplies the darkness; baking that darkness into
 // the texture again virtually erased the legs in torchlight.
 const palette=young?[[25,24,27],[45,43,47],[71,70,72],[99,96,92],[128,123,115],[153,145,133]]:
 [[31,27,24],[50,42,37],[74,62,51],[98,81,65],[124,103,81],[154,130,101]];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const h=hash32(817+variant,Math.floor(x/3),Math.floor(y/3)),streak=hash32(829+variant,x,Math.floor(y/5));
  const edge=Math.sin(x*.45+y*.14)*.45,shadow=.55*Math.sin(y*.19),n=clamp(Math.round(2.1+(h%100)/100*2+edge+shadow-(streak%12===0?1.6:0)),0,5);
  const c=palette[n],i=(y*W+x)*4;data.set([...c,255],i);
 }
 const t=new THREE.DataTexture(data,W,H);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
type Leg={segments:THREE.Mesh[];joints:THREE.Mesh[]};
export type SpiderPose={time:number;attackElapsed:number;attackKind?:EnemyIntentKind;blocked:boolean;windup:number;wounded:boolean;unbalanced:boolean;hit:number;ground?:SpiderGround;angry?:boolean};
export class SpiderModel{
 readonly root=new THREE.Group();
 readonly locomotion:SpiderLocomotion;
 readonly scale:number;
 private readonly body=new THREE.Group();private readonly thorax=new THREE.Group();
 private readonly legs:Leg[]=[];private readonly legBatches:THREE.InstancedMesh[]=[];private readonly fangs:THREE.Group[]=[];private readonly palps:THREE.Group[]=[];
 private readonly materials:THREE.MeshStandardMaterial[]=[];private readonly materialColors=new Map<THREE.MeshStandardMaterial,THREE.Color>();private readonly geos=new Set<THREE.BufferGeometry>();private readonly maps:THREE.Texture[]=[];
 private ground?:SpiderGround;private dead=false;private dying?:{yaw:number;body:THREE.Vector3;legs:THREE.Vector3[][]};
 private skin?:SkinRig;private disposed=false;
 /** Where each foot is, and how its last segment has turned since standing. */
 private readonly tips:{foot:THREE.Object3D;rest:THREE.Vector3;along:THREE.Vector3}[]=[];
 constructor(readonly mother:boolean,id:string,size=1){
  this.scale=(mother?1:.46)*size;this.locomotion=new SpiderLocomotion(id,this.scale);
  this.root.name=mother?'Aranea / Matka':'Aranea / mládě';this.root.scale.setScalar(this.scale);this.root.add(this.body);
  const t=spiderTexture(!mother),t2=spiderTexture(!mother,2);this.maps.push(t,t2);
  const material=(color:number,map?:THREE.Texture)=>{
   const m=new THREE.MeshStandardMaterial({color,map:map??null,roughness:1,metalness:0,flatShading:true,emissive:0,emissiveIntensity:0});
   const directGain=mother?1.32:1.75;
   // Slightly lift only the real light reflected by this creature. No
   // emissive floor, extra PointLight or extra draw call; shadows, torch
   // range, flicker, colour and darkness still come from the scene.
   m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     reflectedLight.directDiffuse *= ${directGain.toFixed(2)};
   `);};
   m.customProgramCacheKey=()=> 'aranea-diffuse-lux-v1:'+directGain;
   makeMatte(m);this.materials.push(m);this.materialColors.set(m,m.color.clone());return m;
  };
  // Texture × colour is multiplied in linear space. A dark second tint
  // used to make the tiny joints practically black even next to a torch.
  const fur=material(0xffffff,t),shell=material(0xe4dbd3,t2),joint=material(mother?0xc0ad9d:0xcecbc6,t2),tip=material(mother?0x584638:0x615e59),fang=material(mother?0xac8966:0x846e60),fangTip=material(0x674c3c),eye=material(0x29272b),glint=material(0xc7b99b);
  const ellipsoid=(parent:THREE.Object3D,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat:THREE.Material,seg=12,rings=8)=>{
   const g=new THREE.SphereGeometry(1,seg,rings);g.scale(sx,sy,sz);this.geos.add(g);const mesh=new THREE.Mesh(g,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;};
  // Organic abdomen, narrow pedicel, head and shield-shaped carapace.
  ellipsoid(this.body,0,.61,-.35,.49,.42,.64,fur,16,11);
  ellipsoid(this.body,0,.52,.09,.19,.17,.24,joint,10,7);
  ellipsoid(this.body,0,.55,.31,mother?.39:.30,mother?.29:.23,mother?.43:.35,shell,14,9);
  this.thorax.position.set(0,.52,mother?.57:.48);if(!mother)this.thorax.scale.set(.76,.80,.85);this.body.add(this.thorax);
  ellipsoid(this.thorax,0,.02,0,.30,.23,.27,fur,12,8);
  // Eight eyes in two staggered rows (2 central, 2 secondary, 4 lateral),
  // small pale pixel glints instead of oversized cartoon eyes.
  const eyes=[[-.082,.10,.229,.052],[.082,.10,.229,.052],[-.19,.075,.195,.037],[.19,.075,.195,.037],[-.24,.018,.115,.026],[.24,.018,.115,.026],[-.117,.005,.248,.028],[.117,.005,.248,.028]];
  for(const [x,y,z,r] of eyes){ellipsoid(this.thorax,x,y,z,r,r*.91,r*.70,eye,8,6);ellipsoid(this.thorax,x-r*.20,y+r*.25,z+r*.56,r*.25,r*.23,r*.13,glint,5,4);}
  const segment=(parent:THREE.Object3D,r0:number,r1:number,mat:THREE.Material)=>{const g=new THREE.CylinderGeometry(r1,r0,1,7,2);g.computeVertexNormals();this.geos.add(g);const m=new THREE.Mesh(g,mat);parent.add(m);return m;};
  const place=(m:THREE.Mesh,a:THREE.Vector3,b:THREE.Vector3)=>{const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.clone().normalize());m.scale.y=d.length()+.018;};
  // Fleshy chelicerae and two hooked fangs; independent pivots.
  for(const sign of [-1,1]){
   const f=new THREE.Group();f.position.set(sign*.145,-.075,.20);this.thorax.add(f);if(!mother)f.scale.set(.66,.65,.76);this.fangs.push(f);
   ellipsoid(f,0,-.035,.035,.111,.145,.108,fur,10,6);
   const pieces=[vec(sign*.015,-.09,.075),vec(sign*.045,-.21,.11),vec(sign*.022,-.36,.19),vec(-sign*.015,-.42,.25)];
   for(let j=0;j<3;j++){const m=segment(f,[.066,.045,.023][j],[.045,.023,.003][j],j===2?fangTip:fang);place(m,pieces[j],pieces[j+1]);}
   const pal=new THREE.Group();pal.position.set(sign*.26,-.035,.14);this.thorax.add(pal);if(!mother)pal.scale.set(.70,.65,.70);this.palps.push(pal);
   const p0=vec(),p1=vec(sign*.12,-.14,.20),p2=vec(sign*.09,-.22,.39);
   place(segment(pal,.07,.045,fur),p0,p1);place(segment(pal,.045,.021,tip),p1,p2);
  }
  // 3 distinct tapering segments + chitin joints on every leg.
  const slender=mother?1:.56;
  for(let i=0;i<8;i++){const segments=[segment(this.root,.111*slender,.083*slender,fur),segment(this.root,.088*slender,.055*slender,shell),segment(this.root,.055*slender,.014*slender,fur)];
   const joints=[ellipsoid(this.root,0,0,0,.106*slender,.08*slender,.102*slender,joint,9,6),ellipsoid(this.root,0,0,0,.083*slender,.073*slender,.079*slender,joint,9,6),ellipsoid(this.root,0,0,0,.05*slender,.05*slender,.05*slender,tip,8,5)];
   this.legs.push({segments,joints});
  }
  // Six instance batches instead of 48 articulated draw calls. Local
  // transforms still belong to eight independently solved feet.
  for(let k=0;k<6;k++){
   const first=k<3?this.legs[0].segments[k]:this.legs[0].joints[k-3];
   const mesh=new THREE.InstancedMesh(first.geometry,first.material,8);mesh.name='Aranea leg batch '+k;
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.boundingSphere=new THREE.Sphere(vec(0,.5,0),2.3);
   this.root.add(mesh);this.legBatches.push(mesh);
   for(const leg of this.legs)(k<3?leg.segments[k]:leg.joints[k-3]).removeFromParent();
  }
  // Merge immobile surface parts per material; preserve articulated groups.
  const combine=(parent:THREE.Group)=>{
   const byMaterial=new Map<THREE.Material,THREE.Mesh[]>();
   for(const c of parent.children)if(c instanceof THREE.Mesh&&!Array.isArray(c.material)){const list=byMaterial.get(c.material)??[];list.push(c);byMaterial.set(c.material,list);}
   for(const [mat,meshes] of byMaterial)if(meshes.length>1){
    const baked=meshes.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
    const geo=mergeGeometries(baked);baked.forEach(g=>g.dispose());if(!geo)continue;
    this.geos.add(geo);meshes.forEach(m=>m.removeFromParent());parent.add(new THREE.Mesh(geo,mat));
   }
  };
  combine(this.body);combine(this.thorax);for(const g of [...this.fangs,...this.palps])combine(g);
  // Short jagged fur tufts on the mother, across the abdomen and crown.
  if(mother){
   const ps:number[]=[],cs:number[]=[],c=new THREE.Color();
   for(let i=0;i<180;i++){
    const u=(hash32(948,i)%10000)/10000*Math.PI*2,v=(hash32(949,i)%10000)/10000*Math.PI;
    const a=vec(.49*Math.sin(v)*Math.cos(u),.42*Math.cos(v)+.61,.64*Math.sin(v)*Math.sin(u)-.35);
    const n=vec(a.x/.49,(a.y-.61)/.42,(a.z+.35)/.64).normalize();if(n.y<-.3)continue;
    const side=vec(-n.z,0,n.x).normalize().multiplyScalar(.018);const top=a.clone().addScaledVector(n,.035+(i%7)*.006).add(vec(.008,.013,-.012));
    const a0=a.clone().add(side),a1=a.clone().sub(side);ps.push(...a0.toArray(),...a1.toArray(),...top.toArray());
    c.setHex(i%5===0?0xa89172:i%3===0?0x75614e:0x554439);cs.push(c.r,c.g,c.b,c.r,c.g,c.b,c.r,c.g,c.b);
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.computeVertexNormals();this.geos.add(g);
   const m=material(0xffffff);m.side=THREE.DoubleSide;m.vertexColors=true;this.body.add(new THREE.Mesh(g,m));
  }else{
   // Red dorsal emblem is an actual stepped mesh laid over the rounded back.
   // The silhouette is original; the user reference supplies the red-on-black motif.
   const pixels=['..##..##..','..##..##..','..##..##..','.########.','..######..','...####...','....##....','...####...','..##..##..','..##..##..'];
   const pos:number[]=[],rgb:number[]=[],col=new THREE.Color();
   const surface=(x:number,z:number)=>.61+.42*Math.sqrt(Math.max(.02,1-(x/.49)**2-((z+.35)/.64)**2))+.008;
   for(let row=0;row<pixels.length;row++)for(let x=0;x<pixels[row].length;x++)if(pixels[row][x]==='#'){
    const a=(x-5)*.045,b=a+.044,z=-.72+row*.069,w=z+.068;
    for(const [u,v] of [[a,z],[b,z],[b,w],[a,z],[b,w],[a,w]]){pos.push(u,surface(u,v),v);col.setHex((row+x)%5===0?0xa32417:(row+x)%3===0?0xcf3522:0xb51d13);rgb.push(col.r,col.g,col.b);}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.computeVertexNormals();this.geos.add(g);const m=material(0xffffff);m.side=THREE.DoubleSide;m.vertexColors=true;this.body.add(new THREE.Mesh(g,m));
  }
  this.pose({time:0,attackElapsed:-1,windup:0,blocked:false,wounded:false,unbalanced:false,hit:0,ground:spiderStanding(0,0,0,this.scale)});
  // A sculpted model from a file replaces the built figure once it has loaded.
  void loadCreatureSkin(mother?'spider_mother':'spiderling').then(scene=>{if(scene&&!this.disposed)this.adoptSkin(scene);});
 }
 /** Returns false (and keeps the built figure) when the file has no usable skeleton. */
 adoptSkin(scene:THREE.Object3D){
  const rig=SkinRig.bind(scene,[{bone:'body',source:this.body,required:true},{bone:'fangL',source:this.fangs[0]},{bone:'fangR',source:this.fangs[1]},{bone:'palpL',source:this.palps[0]},{bone:'palpR',source:this.palps[1]}],
   ['1L','2L','3L','4L','1R','2R','3R','4R'],this.tips,this.root.scale);
  if(typeof rig==='string'){console.warn('[spider] model from file not used: '+rig);return false;}
  this.skin?.dispose();this.skin=rig;rig.attach(this.root);rig.sync(this.root);return true;
 }
 advance(time:number,x:number,z:number,yaw:number,engaged=false,realtime=false){this.dead=false;this.dying=undefined;return this.ground=realtime?this.locomotion.updateContinuous(time,x,z,yaw):this.locomotion.update(time,x,z,yaw,engaged);}
 pose(p:SpiderPose){
  if(this.dead)return;
  const g=p.ground??this.ground??spiderStanding(0,0,0,this.scale),a=p.attackElapsed;
  this.root.rotation.set(0,g.yaw,0);
  const strike=a>=0&&a<.84?Math.sin(Math.PI*clamp((a-.08)/.61)):0;
  const prep=(a>=0&&a<.16?Math.sin(a/.16*Math.PI*.5):0)+p.windup*.5+(p.angry?.17:0);
  const strength=(p.attackKind==='heavy'?1:.72)*(p.blocked?.52:1);
  const reach=strike*strength*(this.mother?.33:.50);
  const bob=g.motion==='idle'?Math.sin(p.time*2.7)*.012:g.pace*.035;
  this.body.position.set(0,bob+prep*.12-(p.wounded?.045:0)+strike*.025,reach-p.hit*.13);
  this.body.rotation.x=-prep*.13+strike*.16;p.unbalanced&&(this.body.rotation.z=Math.sin(p.time*9)*.055);if(!p.unbalanced)this.body.rotation.z=0;
  this.thorax.rotation.x=-prep*.12+strike*.14;
  for(let i=0;i<2;i++){const sign=i===0?-1:1;this.fangs[i].rotation.z=sign*(.10+prep*.48+strike*.22);this.fangs[i].rotation.x=-strike*.22;this.palps[i].rotation.y=sign*(prep*.22+Math.sin(p.time*4+i)*.04);}
  const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
  const setSegment=(m:THREE.Mesh,a:THREE.Vector3,b:THREE.Vector3)=>{const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.clone().normalize());m.scale.y=d.length()+.012;};
  for(let i=0;i<8;i++){
   const k=i%4,sign=i<4?-1:1,f=g.feet[i],dx=(f.x-g.x)/this.scale,dz=(f.z-g.z)/this.scale;
   const foot=vec(dx*c-dz*s,.025+f.lift/this.scale,dx*s+dz*c);
   const front=k===0;
   if(front&&strike>0){foot.z+=reach*1.35;foot.y+=strike*.17;}else if(front&&prep>0){foot.y+=prep*.21;foot.z-=prep*.1;}
   const hip=vec(sign*((this.mother?.275:.225)+(k===1||k===2?.045:0)),.54+this.body.position.y,[.51,.27,.04,-.22][k]+this.body.position.z);
   const knee=vec(sign*(.71+.12*(k===1||k===2?1:0))+(foot.x-FEET[i][0])*.25,(this.mother?.82:.70)+(front?prep*.27:0)+f.lift*.22,[.85,.40,-.23,-.70][k]+(foot.z-FEET[i][1])*.30+reach*.22);
   const ankle=vec(lerp(knee.x,foot.x,.73),lerp(knee.y,foot.y,.71)+.03,lerp(knee.z,foot.z,.72));
   this.legs[i].joints[0].position.copy(hip);this.legs[i].joints[1].position.copy(knee);this.legs[i].joints[2].position.copy(ankle);
   const along=foot.clone().sub(ankle).normalize();
   if(!this.tips[i])this.tips[i]={foot:new THREE.Object3D(),rest:foot.clone(),along};
   this.tips[i].foot.position.copy(foot);this.tips[i].foot.quaternion.setFromUnitVectors(this.tips[i].along,along);
   setSegment(this.legs[i].segments[0],hip,knee);setSegment(this.legs[i].segments[1],knee,ankle);setSegment(this.legs[i].segments[2],ankle,foot);
  }
  this.syncLegs();
  this.skin?.sync(this.root,{time:p.time,attack:a>=0&&a<.84?a:-1});
 }
 private syncLegs(){for(let k=0;k<6;k++){const batch=this.legBatches[k];for(let i=0;i<8;i++){const m=k<3?this.legs[i].segments[k]:this.legs[i].joints[k-3];m.updateMatrix();batch.setMatrixAt(i,m.matrix);}batch.instanceMatrix.needsUpdate=true;}}
 appearance(color:THREE.Color,emissive:THREE.Color,intensity:number,opacity=1){
  this.skin?.tint(color,emissive,intensity,opacity);
  for(const m of this.materials){m.color.copy(this.materialColors.get(m)!).multiply(color);m.opacity=opacity;m.transparent=opacity<.999;m.depthWrite=opacity>=.999;}
 }
 /** The death, `t` 0…1: a jerk, then over onto its back with the legs curled in. */
 fall(t:number){
  const {impact,end}=DEATH_TIMING[this.mother?'broodmother':'spider'],s=clamp(t)*end;
  const ramp=(a:number,b:number)=>{const q=clamp((s-a)/(b-a));return q*q*(3-2*q);};
  const d=this.dying??={yaw:this.root.rotation.y,body:this.body.position.clone(),
   legs:this.legs.map((l,i)=>[...l.joints.map(j=>j.position.clone()),this.tips[i].foot.position.clone()])};
  this.dead=true;
  // The legs are drawn in while it turns, or the lower ones would pass through the floor.
  const jolt=ramp(0,.08)*(1-ramp(.1,.24)),flip=clamp((s-.18)/(impact-.18)),curl=.85*ramp(.1,impact*.8)+.15*ramp(impact,end);
  const bounce=s>impact&&s<impact+.18?Math.sin((s-impact)/.18*Math.PI):0;
  this.root.rotation.set(0,d.yaw+.6*flip,2.95*flip*flip-.16*bounce);
  this.root.position.set(0,((this.skin?.72:1)*flip*flip+.34*Math.sin(Math.PI*flip)+.06*bounce)*this.scale,0);
  this.body.position.set(d.body.x,d.body.y+.07*jolt,d.body.z-.08*jolt);this.body.rotation.set(0,0,0);
  const segment=(m:THREE.Mesh,from:THREE.Vector3,to:THREE.Vector3)=>{const along=to.clone().sub(from);m.position.copy(from).addScaledVector(along,.5);m.quaternion.setFromUnitVectors(UP,along.clone().normalize());m.scale.y=along.length()+.012;};
  this.legs.forEach((l,i)=>{
   const [hip,knee,ankle,foot]=d.legs[i];
   // On its back, "up" is toward the figure's own floor: the legs fold below the belly.
   const k=knee.clone().lerp(vec(knee.x*.8,.2,knee.z*.85),curl),a=ankle.clone().lerp(vec(ankle.x*.58,.02,ankle.z*.66),curl),f=foot.clone().lerp(vec(foot.x*.28,.12,foot.z*.45),curl);
   a.y+=.18*jolt;f.y+=.3*jolt;
   l.joints[1].position.copy(k);l.joints[2].position.copy(a);this.tips[i].foot.position.copy(f);
   segment(l.segments[0],hip,k);segment(l.segments[1],k,a);segment(l.segments[2],a,f);
  });
  this.syncLegs();this.skin?.sync(this.root,{curl,fold:curl});
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.skin?.dispose();this.skin=undefined;this.legBatches.forEach(m=>m.dispose());this.geos.forEach(g=>g.dispose());this.maps.forEach(t=>t.dispose());this.materials.forEach(m=>m.dispose());this.root.removeFromParent();}
}
