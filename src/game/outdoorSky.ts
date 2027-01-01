/** The rule of the sky out in the open: the light of sun and moon, the painted heaven, what falls
 * from it, and the year on the things that grow. Nothing out there decides these for itself.
 *
 * A material that is lit by lights needs nothing. A material without light of its own is dimmed
 * with the day unless it says `userData.selfLit` ('window', 'fire', 'far', 'moon'). What follows
 * the year says `userData.season` ('tree' or 'ground').
 */
import * as THREE from 'three';
import {lightning,type Sky} from './sky';
import {starsUp} from './skyPaint';

const css=(hex:number)=>'#'+hex.toString(16).padStart(6,'0');
const rad=Math.PI/180;
/** Where the sun or the moon stands, in the world of the game: north is -z, east +x. */
export const skyDirection=(azimuth:number,elevation:number,out=new THREE.Vector3())=>
 out.set(Math.sin(azimuth*rad)*Math.cos(elevation*rad),Math.sin(elevation*rad),-Math.cos(azimuth*rad)*Math.cos(elevation*rad));

export function outdoorLight(sky:Sky,time:number,hemi:THREE.HemisphereLight,sun:THREE.DirectionalLight):void{
 const flash=lightning(sky,time),day=sky.daylight,snow=sky.season==='winter';
 hemi.color.setHex(0x3a4a78).lerp(new THREE.Color(sky.cover>.5?0xc4ccd8:0xcfe0f5),day);
 hemi.groundColor.setHex(0x14130f).lerp(new THREE.Color(snow?0x9aa6b8:0x6d6655),day);
 hemi.intensity=.06+day*1.45*(1-sky.cover*.12)+sky.moon*(snow?.34:.22)+flash*1.6;
 // One lamp in the sky: the sun while it is up, the moon after it.
 const bySun=sky.elevation>-4;
 if(bySun){sun.color.setHex(sky.tint);sun.intensity=day*(1-sky.cover)**1.4*1.5;skyDirection(sky.azimuth,Math.max(6,sky.elevation),sun.position).multiplyScalar(24);}
 // Moonlight comes from where the Moon stands; low over the land it would only draw endless shadows.
 else{sun.color.setHex(0x9db4e0);sun.intensity=sky.moon*.5;skyDirection(sky.moonAt.azimuth,Math.max(18,sky.moonAt.elevation),sun.position).multiplyScalar(24);}
}

export const fogDensity=(sky:Sky):number=>({clear:.019,cloudy:.021,fog:.064,rain:.029,snow:.033,storm:.034} as const)[sky.weather];

/** The heaven as a panorama: colours by the hour, the painted twilight where it belongs, clouds, stars, the sun. */
export function paintSkyDome(sky:Sky,twilightArt:CanvasImageSource|null):THREE.CanvasTexture|null{
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const g=canvas.getContext('2d');if(!g)return null;
 const fill=g.createLinearGradient(0,0,0,256);
 fill.addColorStop(0,css(sky.zenith));fill.addColorStop(.62,css(new THREE.Color(sky.zenith).lerp(new THREE.Color(sky.horizon),.55).getHex()));fill.addColorStop(1,css(sky.horizon));
 g.fillStyle=fill;g.fillRect(0,0,1024,256);
 const night=1-Math.min(1,sky.daylight*6),dusk=Math.max(0,1-Math.abs(sky.elevation+2)/9);
 // The painting belongs to the dusk; its clouds would only hide the real stars of a clear night.
 const art=Math.max(dusk*(1-sky.cover*.75),night*.2*(1-sky.cover*.8));
 if(twilightArt&&art>.02){g.globalAlpha=art;g.drawImage(twilightArt,0,0,1024,512);g.globalAlpha=1;}
 /** Anything that crosses the seam of the panorama is drawn on both sides of it. */
 const wrapped=(x:number,r:number,draw:(x:number)=>void)=>{draw(x);if(x<r)draw(x+1024);if(x>1024-r)draw(x-1024);};
 const PX=1024/360;
 for(const star of starsUp(sky)){
  const d=skyDirection(star.azimuth,star.elevation);
  const x=(Math.atan2(d.z,d.x)/(Math.PI*2)+.5)*1024,y=256-star.elevation/180*512;
  // the panorama is stretched sideways towards the zenith, so a star is drawn that much wider there
  const r=star.size*PX,wide=Math.min(6,1/Math.cos(star.elevation*rad));
  wrapped(x,r*4*wide,cx=>{
   g.save();g.translate(cx,y);g.scale(wide,1);
   if(star.glow){const halo=g.createRadialGradient(0,0,0,0,0,r*3.2);halo.addColorStop(0,`rgba(${star.rgb},${star.alpha*.3})`);halo.addColorStop(1,`rgba(${star.rgb},0)`);g.fillStyle=halo;g.fillRect(-r*3.2,-r*3.2,r*6.4,r*6.4);}
   g.fillStyle=`rgba(${star.rgb},${star.alpha})`;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
   g.restore();
  });
 }
 let n=11;const random=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};
 const blot=(x:number,y:number,r:number,rgb:string,alpha:number,flat=1)=>wrapped(x,r,cx=>{
  g.save();g.translate(cx,y);g.scale(1,flat);
  const puff=g.createRadialGradient(0,0,0,0,0,r);puff.addColorStop(0,`rgba(${rgb},${alpha})`);puff.addColorStop(1,`rgba(${rgb},0)`);
  g.fillStyle=puff;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.restore();
 });
 if(sky.elevation>-3&&sky.cover<.8){
  const d=skyDirection(sky.azimuth,sky.elevation);
  const x=(Math.atan2(d.z,d.x)/(Math.PI*2)+.5)*1024,y=256-sky.elevation/180*512;
  const rgb=sky.elevation<8?'255,170,100':'255,240,200',strength=1-sky.cover;
  blot(x,y,120,rgb,.45*strength);
  wrapped(x,10,cx=>{g.fillStyle=`rgba(${rgb},${strength})`;g.beginPath();g.arc(cx,y,7,0,Math.PI*2);g.fill();});
 }
 const cloud=new THREE.Color(sky.horizon).lerp(new THREE.Color(sky.daylight>.5?0xffffff:0x2a3146),sky.cover>.8?.14:.55);
 if(sky.weather==='storm')cloud.setHex(sky.zenith).multiplyScalar(.68);
 const hex=cloud.getHex(),rgb=`${hex>>16},${(hex>>8)&255},${hex&255}`;
 for(let i=0;i<14+sky.cover*230;i++){
  const y=50+random()*195,near=(y-50)/195;
  blot(random()*1024,y,(18+random()*62)*(1.15-near*.6),rgb,.16+sky.cover*.3,.34);
 }
 // Below the horizon the air itself: it matches the fog, so the end of the world does not show.
 g.fillStyle=css(sky.horizon);g.fillRect(0,256,1024,256);
 const texture=new THREE.CanvasTexture(canvas);
 texture.mapping=THREE.EquirectangularReflectionMapping;texture.colorSpace=THREE.SRGBColorSpace;
 texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
 return texture;
}

/** Rain and snow round the one who walks there. */
/** Two for the church, eight for the shelters of the farmyard. */
export const DRY_PLACES=10;
export function createFallingWeather(){
 const root=new THREE.Group();root.name='weather';
 const TALL=9,HALF=13;
 let n=5;const random=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};
 const scatter=(count:number,each:(x:number,y:number,z:number,out:number[])=>void)=>{
  const out:number[]=[];
  for(let i=0;i<count;i++){
   let x=(random()*2-1)*HALF;const y=random()*TALL,z=(random()*2-1)*HALF;
   if(Math.hypot(x,z)<1.4)x+=x<0?-1.4:1.4; // a flake right before the eye would be a square as big as a hand
   each(x,y,z,out);each(x,y+TALL,z,out);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));return g;
 };
 const rainMat=new THREE.LineBasicMaterial({transparent:true,opacity:.42,depthWrite:false,toneMapped:false});
 const snowMat=new THREE.PointsMaterial({size:.06,toneMapped:false});
 const rain=new THREE.LineSegments(scatter(1500,(x,y,z,o)=>o.push(x,y,z,x-.04,y-.34,z)),rainMat);
 const snow=new THREE.Points(scatter(1700,(x,y,z,o)=>o.push(x,y,z)),snowMat);
 rain.frustumCulled=snow.frustumCulled=false;rain.visible=snow.visible=false;root.add(rain,snow);
 // Under a roof nothing falls: rectangles of the world (x0,z0,x1,z1) where drops and flakes are not drawn
 const roofs={value:Array.from({length:DRY_PLACES},()=>new THREE.Vector4())};
 for(const m of [rainMat,snowMat]){
  m.onBeforeCompile=shader=>{
   shader.uniforms.roofs=roofs;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vOver;')
    .replace('#include <project_vertex>','#include <project_vertex>\nvOver=(modelMatrix*vec4(transformed,1.0)).xz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vOver;\nuniform vec4 roofs['+DRY_PLACES+'];')
    .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfor(int i=0;i<'+DRY_PLACES+';i++)if(vOver.x>roofs[i].x&&vOver.y>roofs[i].y&&vOver.x<roofs[i].z&&vOver.y<roofs[i].w)discard;');
  };
  m.customProgramCacheKey=()=>'falling-under-roofs';
 }
 return {root,
  keepDry(rects:ReadonlyArray<readonly [number,number,number,number]>){roofs.value.forEach((v,i)=>{const r=rects[i];if(r)v.set(r[0],r[1],r[2],r[3]);else v.set(0,0,0,0);});},
  update(sky:Sky,time:number,x:number,z:number,eye=0){
   const flash=lightning(sky,time),light=.22+sky.daylight*.72+flash;
   rain.visible=sky.rain>0;snow.visible=sky.snowfall>0;
   // the fall reaches some way over the ground: for one high up it is lifted to him
   root.position.set(x,Math.max(0,eye-6),z);
   if(rain.visible){
    rainMat.color.setHex(0xb8c8dc).multiplyScalar(light);rainMat.opacity=.26+sky.rain*.22;
    rain.position.y=-((time*(7+sky.wind*4))%TALL);rain.rotation.z=-sky.wind*.1;
   }
   if(snow.visible){
    snowMat.color.setHex(0xe4ecf8).multiplyScalar(light);
    snow.position.set(Math.sin(time*.45)*(.25+sky.wind),-((time*.65)%TALL),Math.cos(time*.31)*.2);
   }
  },
  dispose(){rain.geometry.dispose();snow.geometry.dispose();rainMat.dispose();snowMat.dispose();},
 };
}

/** The colour a growing thing takes from the time of year. */
export function seasonColor(sky:Sky,as:'tree'|'ground',out=new THREE.Color()):THREE.Color{
 const {fresh,gold}=sky.foliage;
 // What is left on a bare branch, a bramble or a fern in the cold months is brown.
 if(as==='tree'&&sky.foliage.leaf<.35)return out.setRGB(1.2,.92,.72);
 if(as==='tree')return out.setRGB(.95,1.08,.86).lerp(new THREE.Color().setRGB(1.2,1.45,.82),fresh).lerp(new THREE.Color().setRGB(2.3,1.05,.34),gold);
 if(sky.season==='winter')return out.setRGB(1,1,1);
 return out.setRGB(1,1,1).lerp(new THREE.Color().setRGB(.94,1.12,.9),fresh).lerp(new THREE.Color().setRGB(1.2,.98,.72),Math.max(gold,sky.foliage.leaf<.35?.6:0));
}

type Coloured=THREE.Material&{color:THREE.Color};
type Glowing=THREE.Material&{emissive:THREE.Color;emissiveIntensity:number};

/** Gathers from a built scene what the sky has to touch by hand. `keep` are flames and the like, left as they are.
 * Some materials are shared with other places, so `restore` puts every one back before the scene is left. */
export function outdoorDressing(root:THREE.Object3D,keep:ReadonlySet<THREE.Material>){
 const unlit=new Set<Coloured>(),seasonal=new Map<Coloured,'tree'|'ground'>(),glowing=new Set<Glowing>(),leaves:THREE.Object3D[]=[];
 root.traverse(o=>{
  const forest=o.name.startsWith('SILVA ')?o.name.slice(6):'';
  if(forest==='leaf')leaves.push(o);
  const material=(o as THREE.Mesh).material;
  for(const m of Array.isArray(material)?material:material?[material]:[]){
   if(keep.has(m))continue;
   const as=(m.userData.season as 'tree'|'ground'|undefined)??(forest==='leaf'?'tree':forest==='grass'||forest==='green'?'ground':undefined);
   if(as)seasonal.set(m as Coloured,as);
   if(m instanceof THREE.MeshBasicMaterial||m instanceof THREE.SpriteMaterial)unlit.add(m);
   const lit=m as Glowing;
   if(lit.emissive&&lit.emissive.getHex()!==0&&!m.userData.selfLit)glowing.add(lit);
  }
 });
 // The first colour is remembered on the material itself: the forest is kept between visits.
 const base=(m:Coloured)=>(m.userData.skyBase??=m.color.getHex()) as number;
 const light=new THREE.Color(),tone=new THREE.Color();
 let seen='';
 const apply=(sky:Sky,time:number)=>{
  const flash=lightning(sky,time),state=sky.key+(flash>0?'|'+flash.toFixed(2):'');
  if(state===seen)return;
  seen=state;
  light.setHex(sky.tint).multiplyScalar(Math.min(1.15,sky.brightness*(sky.rain>0?.82:1)+flash));
  for(const m of unlit){
   const self=m.userData.selfLit as string|undefined;
   base(m);
   if(self==='fire')continue;
   if(self==='window')m.color.setHex(base(m)).multiplyScalar(1.1-sky.daylight*.6);
   else if(self==='far')m.color.setHex(sky.horizon).multiplyScalar(.62);
   else if(self==='moon'){
    m.visible=sky.daylight<.4&&sky.cover<.75&&sky.moonAt.elevation>-.5&&sky.moonAt.lit>.02;
    (m.userData.wear as ((moon:Sky['moonAt'])=>void)|undefined)?.(sky.moonAt);
   }
   else m.color.setHex(base(m)).multiply(light);
  }
  for(const [m,as] of seasonal){
   if(!unlit.has(m))m.color.setHex(base(m));
   m.color.multiply(seasonColor(sky,as,tone));
  }
  for(const m of glowing)m.emissiveIntensity=((m.userData.skyGlow??=m.emissiveIntensity) as number)*(.04+sky.daylight*.96);
  for(const o of leaves)o.visible=sky.foliage.leaf>.35;
 };
 const restore=()=>{
  for(const m of [...unlit,...seasonal.keys()]){if(m.userData.skyBase!==undefined)m.color.setHex(m.userData.skyBase as number);m.visible=true;}
  for(const m of glowing)if(m.userData.skyGlow!==undefined)m.emissiveIntensity=m.userData.skyGlow as number;
  seen='';
 };
 return {apply,restore};
}
