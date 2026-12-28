/** View-only local scenery behind an actual architectural opening.
 * No game simulation, collision or second renderer.
 * All geometry lives in the same scene and is occluded by the real masonry.
 * What is outdoors says here what it is made of; the light, the colour of the year and
 * the weather on it come from the sky (sky.ts).
 */
import * as THREE from 'three';
import {CELL_SIZE} from './gothicVaultGeo';
import {CELLA,CELLA_ROSE,CELLA_WINDOW,WING} from './monasteryData';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {FoliageKind,FoliageSet} from './authoredEnvironment';
import {lightning,type Sky} from './sky';
import {paintMoon,starsUp} from './skyPaint';
export interface ExteriorViewArt {
  ground:THREE.MeshStandardMaterial;
  path:THREE.MeshStandardMaterial;
  stone:THREE.MeshStandardMaterial;
  coping:THREE.MeshStandardMaterial;
  foliage:FoliageSet|null;
  sky:THREE.Texture|null;
  /** Winter months: the garden lies under snow. */
  snow?:boolean;
  /** No leaves: under snow, and also in late autumn and early spring without it. */
  bare?:boolean;
  bareTree?:{map:THREE.Texture;width:number;height:number};
  /** Whether a point of the world lies under the roof of the house: no rain, snow or mist gets there. */
  indoors?:(x:number,z:number)=>boolean;
}
/** The house as the floor plan has it: the rooms with the depth of a window reveal round them,
 * and every wall that has a room on both sides. */
export function houseFootprint(map:{tiles:readonly (readonly {kind:string}[])[]},cell:number,reveal=.6){
 const room=(cx:number,cz:number)=>{const t=map.tiles[cz]?.[cx];return !!t&&t.kind!=='wall';};
 return (x:number,z:number):boolean=>{
  for(const dx of [-reveal,0,reveal])for(const dz of [-reveal,0,reveal])if(room(Math.floor((x+dx)/cell),Math.floor((z+dz)/cell)))return true;
  const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
  return room(cx-1,cz)&&room(cx+1,cz)||room(cx,cz-1)&&room(cx,cz+1);
 };
}
/** Soft uneven snow, small and tiling. */
let snowMap:THREE.DataTexture|null=null;
function snowTexture():THREE.DataTexture{
 if(snowMap)return snowMap;
 const n=32,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=Math.sin(x*.39269908)*Math.cos(y*.39269908)*5+(x*37+y*91+x*y*13)%11-5;
  data.set([196+k,210+k,228+k*.7,255],(y*n+x)*4);
 }
 const t=new THREE.DataTexture(data,n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
 t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return snowMap=t;
}
/** What a surface outdoors is made of. It decides how the sky changes it. */
type Stuff='solid'|'leaf'|'bare'|'window'|'sky';
export const applySkyToView=(view:THREE.Group,sky:Sky,time:number):void=>view.userData.applySky?.(sky,time);
/** The painted heaven behind the windows: one picture for each way a window looks, repainted only when the sky changes. */
const painted=new Map<string,{key:string;texture:THREE.CanvasTexture}>();
/** Where the eye is taken to be, in the view's own measure, and how far behind the window the picture hangs. */
const EYE=1.5,FAR=31,LOW=-10,HIGH=30;
/** `heading` is the compass bearing the window looks at, `wide` and `left` the picture's width and middle. */
export function placeInWindow(at:{azimuth:number;elevation:number},heading:number,wide:number,left:number):{u:number;v:number}|null{
 const d=((at.azimuth-heading+540)%360-180)*Math.PI/180,el=at.elevation*Math.PI/180;
 if(Math.abs(d)>1.35||el<0)return null;
 return {u:(FAR*Math.tan(d)-left)/wide+.5,v:1-(EYE+FAR*Math.tan(el)/Math.cos(d)-LOW)/(HIGH-LOW)};
}
function paintedSky(sky:Sky,heading:number,wide:number,left:number):THREE.Texture|null{
 if(typeof document==='undefined')return null;
 const which=heading+':'+wide,kept=painted.get(which);
 if(kept?.key===sky.key)return kept.texture;
 const W=1024,H=512,canvas=(kept?.texture.image as HTMLCanvasElement|undefined)??document.createElement('canvas');
 canvas.width=W;canvas.height=H;
 const g=canvas.getContext('2d')!,css=(hex:number)=>'#'+hex.toString(16).padStart(6,'0');
 const fill=g.createLinearGradient(0,0,0,H);
 fill.addColorStop(0,css(sky.zenith));fill.addColorStop(.72,css(sky.horizon));fill.addColorStop(1,css(sky.horizon));
 g.fillStyle=fill;g.fillRect(0,0,W,H);
 // Pixels to one unit of the view up and across: a wider picture is squeezed here so that it comes out true.
 const tall=H/(HIGH-LOW),squash=W/wide/tall,degree=FAR*Math.PI/180*tall;
 for(const star of starsUp(sky)){
  const at=placeInWindow(star,heading,wide,left);if(!at||at.u<0||at.u>1||at.v<0)continue;
  const r=star.size*degree*.9;
  g.save();g.translate(at.u*W,at.v*H);g.scale(squash,1);
  if(star.glow){const halo=g.createRadialGradient(0,0,0,0,0,r*3.2);halo.addColorStop(0,`rgba(${star.rgb},${star.alpha*.3})`);halo.addColorStop(1,`rgba(${star.rgb},0)`);g.fillStyle=halo;g.fillRect(-r*3.2,-r*3.2,r*6.4,r*6.4);}
  g.fillStyle=`rgba(${star.rgb},${star.alpha})`;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
  g.restore();
 }
 const up=sky.daylight<.4&&sky.cover<.75&&sky.moonAt.lit>.02&&sky.moonAt.elevation>-.5;
 const moon=up?placeInWindow({azimuth:sky.moonAt.azimuth,elevation:Math.max(0,sky.moonAt.elevation)},heading,wide,left):null;
 if(moon){
  const x=moon.u*W,y=moon.v*H,r=1.25*degree;
  g.save();g.translate(x,y);g.scale(squash,1);
  const glow=g.createRadialGradient(0,0,r*.6,0,0,r*4);glow.addColorStop(0,`rgba(190,204,240,${.3*sky.moonAt.lit})`);glow.addColorStop(1,'rgba(190,204,240,0)');
  g.fillStyle=glow;g.fillRect(-r*4,-r*4,r*8,r*8);g.restore();
  paintMoon(g,sky.moonAt,x,y,r,squash);
 }
 let n=7;const random=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};
 const cloud=new THREE.Color(sky.horizon).lerp(new THREE.Color(sky.daylight>.5?0xffffff:0x2a3146),sky.cover>.8?.12:.5);
 if(sky.weather==='storm')cloud.setHex(sky.zenith).multiplyScalar(.7);
 const hex=cloud.getHex(),rgb=`${hex>>16},${(hex>>8)&255},${hex&255}`;
 for(let i=0;i<10+sky.cover*120;i++){
  const x=random()*W,y=(40+random()*165)*2,r=(16+random()*55)*2,puff=g.createRadialGradient(x,y,0,x,y,r);
  puff.addColorStop(0,`rgba(${rgb},${.2+sky.cover*.3})`);puff.addColorStop(1,`rgba(${rgb},0)`);
  g.fillStyle=puff;g.save();g.translate(x,y);g.scale(1,.42);g.translate(-x,-y);g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.restore();
 }
 if(kept){kept.key=sky.key;kept.texture.needsUpdate=true;return kept.texture;}
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 painted.set(which,{key:sky.key,texture});return texture;
}
/** `beds` is the garden without the corridor's gable and `lane` the grove with winter snow: the two windows of the Cella. */
export function createExteriorView(art:ExteriorViewArt,kind:'garden'|'grove'|'court'|'beds'|'lane'):THREE.Group{
 const root=new THREE.Group();root.name='view-'+kind;
 const stuff=new Map<THREE.MeshBasicMaterial,{as:Stuff;base:THREE.Color}>();
 const known=<M extends THREE.MeshBasicMaterial>(m:M,as:Stuff='solid'):M=>{stuff.set(m,{as,base:m.color.clone()});return m;};
 const raw=(color:number,map:THREE.Texture|null=null,as:Stuff='solid')=>known(new THREE.MeshBasicMaterial({color,map,toneMapped:false,fog:false}),as);
 const snow=!!art.snow,leafless=snow||!!art.bare;
 // The painted heaven behind the view: how wide it hangs and where its middle is.
 const picture:[number,number]=kind==='garden'?[110,-9]:[80,0];
 const ground=snow?raw(0xffffff,snowTexture()):raw(0x9ca99e,art.ground.map),pathMat=snow?raw(0xc3cad3,ground.map):raw(0xb9b6a7,art.path.map),
       masonry=raw(0x9ca8b7,art.stone.map),cap=snow?raw(0xf2f6fa,ground.map):raw(0xb9bdc2,art.coping.map),
       soil=snow?ground:raw(0x777663,art.ground.map),sky=raw(art.sky?0xffffff:0x26374d,art.sky,'sky');
 const box=(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{
   const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);root.add(m);return m;
 };
 const plane=(mat:THREE.Material,w:number,h:number,x:number,y:number,z:number,rx=0,repeat=1)=>{
   const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv;
   if(repeat!==1)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/repeat,uv.getY(i)*h/repeat);
   const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.x=rx;root.add(m);return m;
 };
 // Exterior ground is just below the room's finished floor. The sky is distant,
 // on a vertical backdrop behind the real trees and boundary; no colored panes.
 const base=-.55;
 // One garden for both windows: the Foculus casement (local x 0) and the Winter Garden corridor (x -4.5 to -19.5, z to -9).
 plane(ground,kind==='garden'?56:38,27,kind==='garden'?-9:0,base,-14,-Math.PI/2,2.7);
 plane(sky,picture[0],40,picture[1],10,-29);
 const plants=new Map<FoliageKind,THREE.MeshBasicMaterial>();
 // The picture of the bare tree carries snow; without snow it is darkened to wet bark.
 const bare=leafless&&art.bareTree?known(new THREE.MeshBasicMaterial({map:art.bareTree.map,color:snow?0xaeb8c8:0x6e5c4c,alphaTest:.46,side:THREE.DoubleSide,toneMapped:false,fog:false}),'bare'):null;
 const plant=(name:FoliageKind,x:number,z:number,h:number,y=base)=>{
   if(snow&&(name==='fern'||name==='meadow'))return;
   const small=name==='fern'||name==='meadow'||name==='bramble';
   if(bare&&!small){plane(bare,h*art.bareTree!.width/art.bareTree!.height*(Math.round(x*10)%2?-1:1),h,x,y+h/2,z);return;}
   const a=art.foliage?.[name];
   if(!a){
     const fallback=new THREE.Mesh(new THREE.ConeGeometry(h*.36,h,7),raw(0x3c5143,null,'leaf'));
     fallback.position.set(x,y+h/2,z);root.add(fallback);return;
   }
   let m=plants.get(name);if(!m){m=a.material.clone();m.fog=false;m.color.setHex(0xc3cdd0);known(m,'leaf');plants.set(name,m);}
   plane(m,h*a.aspect,h,x,y+h*(.5-a.bottomRatio),z);
 };
 // Low stone garden enclosure and a recessed cloister in the distance.
 const wall=(w:number,x:number,z:number)=>{
   box(masonry,w,1.05,.43,x,base+.525,z);
   box(cap,w+.10,.14,.56,x,base+1.12,z);
 };
 if(kind==='garden'||kind==='beds'){
   // An open path leads through rectangular herb beds, to the orchard.
   plane(pathMat,2.45,16,0,base+.018,-8.55,-Math.PI/2,2.4);
   plane(pathMat,11.7,1.7,1.65,base+.019,-8.7,-Math.PI/2,2.4);
   plane(pathMat,24,1.7,-13.2,base+.019,-11.2,-Math.PI/2,2.4);
   for(const sign of [-1,1])for(const z of [-3.6,-6.8,-11.6]){
     if(kind==='garden'&&sign<0&&z>-10)continue; // the corridor stands there
     const x=sign<0?-2.95:3.1;
     box(soil,2.62,.16,2.65,x,base+.08,z);
     for(const a of [-1,1]){
       box(masonry,2.83,.21,.17,x,base+.105,z+a*1.35);
       box(masonry,.17,.21,2.83,x+a*1.35,base+.105,z);
     }
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)
       plant((i+j)%3===0?'fern':'meadow',x+(i-1)*.68,z+(j-1)*.65,.42+.10*((i+j)%2),base+.15);
   }
   wall(5.5,4.3,-19.6);
   // West gable of the corridor, seen from the Foculus casement; its roof leans on the kitchen wall.
   if(kind==='garden'){
   const gable=new THREE.Shape([[0,base],[9.5,base],[9.5,5.0],[0,6.6]].map(([a,b])=>new THREE.Vector2(a,b)));
   const side=new THREE.Mesh(new THREE.ShapeGeometry(gable),masonry),sideUv=side.geometry.attributes.uv;
   for(let i=0;i<sideUv.count;i++)sideUv.setXY(i,sideUv.getX(i)/2.7,sideUv.getY(i)/2.7);
   side.position.set(-1.46,0,0);side.rotation.y=Math.PI/2;root.add(side);
   const verge=box(cap,.34,.16,9.8,-1.46,5.86,-4.75);verge.rotation.x=-Math.atan2(1.6,9.5);
   box(cap,.30,.20,9.6,-1.30,base+.5,-4.75);
   }
   // Behind the beds lie the arboretum and, before the corridor and the refectory, the forest.
   for(let i=0;i<16;i++)plant(i%3?'hornbeam':'oak',-6-i*2.1,-10.6-(i*7%5)*1.7,5.2+(i*5%4)*.8);
   for(const [x,z,h] of [[-10.2,-12.3,4.8],[5.3,-10.9,5.6],[-8,-14.5,6.8],[3.6,-15.4,4.8],[-1.9,-16.2,5.4],[8.4,-15.7,5.9],[-14.2,-15.2,6.2],[-19.4,-14.9,5.6]])plant('oak',x,z,h);
   for(let i=0;i<15;i++)plant(i%2?'thorn':'hornbeam',(i-9.5)*3.2,-23-(i%3)*.65,5.6+(i%3));
 }else if(kind==='court'){
   // East of the refectory: a yard, the infirmary with its lit windows and the infirmarian's beds south of it.
   plane(pathMat,30,2.3,0,base+.018,-3.4,-Math.PI/2,2.4);plane(pathMat,2.1,8,5,base+.019,-7,-Math.PI/2,2.4);
   const lit=raw(0xd2a562,null,'window'),dark=raw(0x2c3440),roof=raw(snow?0xe6ecf2:0x6f5648,snow?ground.map:art.stone.map);
   box(masonry,17,4.4,6,5.2,base+2.2,-14);box(cap,17.4,.22,6.3,5.2,base+4.45,-14);
   const slope=box(roof,17.8,.22,4.9,5.2,base+6.05,-12.35);slope.rotation.x=.72;
   for(let i=0;i<6;i++){const x=-1.9+i*2.85,door=i===2;box(cap,door?1.5:1.06,door?2.6:1.72,.14,x,base+(door?1.3:2.55),-10.98);box(door?dark:i%2?dark:lit,door?1.14:.72,door?2.35:1.36,.16,x,base+(door?1.17:2.55),-10.95);}
   for(const x of [-7.2,-10.3,-13.4])for(const z of [-7.4,-10.6]){
     box(soil,2.4,.16,2.2,x,base+.08,z);for(const a of [-1,1]){box(masonry,2.6,.2,.16,x,base+.1,z+a*1.12);box(masonry,.16,.2,2.4,x+a*1.22,base+.1,z);}
     for(let i=0;i<3;i++)for(let j=0;j<2;j++)plant((i+j)%2?'fern':'meadow',x+(i-1)*.66,z+(j-.5)*.9,.42+.09*((i+j)%3),base+.15);
   }
   wall(12,-10.5,-13.6);plant('oak',-6.3,-12.6,5.4);plant('hornbeam',-12.4,-15,6.2);plant('oak',14.8,-9.6,5.2);
   for(let i=0;i<12;i++)plant(i%2?'oak':'hornbeam',(i-5.5)*3.3,-21-(i%3)*.8,6.4+(i%3)*.7);
 }else{
   // A different angle: the grove's stone boundary, path and mature trees.
   plane(pathMat,2.6,23,-.8,base+.02,-12,-Math.PI/2,2.4);
   wall(5.2,-4,-7);wall(5.2,4.4,-7);
   plant('oak',-2.6,-5.4,5.2);plant('hornbeam',3.3,-7.2,5.8);
   for(let i=0;i<10;i++)plant(i%2?'oak':'hornbeam',(i-4.5)*3.1,-13-(i%3)*3.2,5.5+(i%4)*.66);
   for(let i=0;i<10;i++)plant(i%3?'fern':'bramble',(i%2?1:-1)*(2.1+(i%3)*.85),-2.8-i*.8,.5+(i%3)*.15);
 }
 // Nothing out there moves: one mesh per material instead of hundreds of small stones.
 const byMaterial=new Map<THREE.Material,THREE.Mesh[]>();
 for(const o of root.children as THREE.Mesh[]){const m=o.material as THREE.Material;byMaterial.set(m,[...(byMaterial.get(m)??[]),o]);}
 for(const [mat,meshes] of byMaterial){
  const parts=meshes.map(o=>{o.updateMatrix();const g=o.geometry.toNonIndexed();g.applyMatrix4(o.matrix);return g;}),merged=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());if(!merged)continue;
  for(const o of meshes){root.remove(o);o.geometry.dispose();}
  root.add(new THREE.Mesh(merged,mat));
 }
 // The yard behind the Foculus is wide, and the Winter Garden reaches into it: its weather goes further out.
 root.userData.applySky=weatherOver(root,stuff,picture,kind==='garden'?[-24,10]:[-9,9],kind==='garden'?22:11,art.indoors);
 return root;
}

/** Light and colour on everything in one view, and the air in front of it: haze, rain, snow. */
function weatherOver(root:THREE.Group,stuff:Map<THREE.MeshBasicMaterial,{as:Stuff;base:THREE.Color}>,picture:[number,number],[x0,x1]:number[],depth:number,indoors?:ExteriorViewArt['indoors']){
 const air=new THREE.Group();air.name='air';root.add(air);
 const veil=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false,fog:false});
 // A view reaches past the house it looks out of. Whatever of its weather would end up under a roof is left out.
 const spot=new THREE.Vector3();
 const roofed=(x:number,z:number)=>{if(!indoors)return false;spot.set(x,0,z).applyMatrix4(root.matrix);return indoors(spot.x,spot.z);};
 let veils:THREE.Mesh[]|null=null;
 const hangVeils=()=>[-5,-9,-14,-20].map(z=>{
  const out:number[]=[],from=(x0+x1)/2-(x1-x0+40)/2,STRIP=1.5;
  for(let x=from;x<from+x1-x0+40;x+=STRIP)if(!roofed(x,z)&&!roofed(x+STRIP/2,z)&&!roofed(x+STRIP,z))
   out.push(x,-1,z,x+STRIP,-1,z,x+STRIP,17,z, x,-1,z,x+STRIP,17,z,x,17,z);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  const m=new THREE.Mesh(g,veil);m.name='veil';air.add(m);return m;
 });
 const FALL=7;
 let n=3;const random=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};
 // Drops and flakes hang twice as high as they fall, so that the whole cloud can slide down and start again.
 const scatter=(count:number,each:(x:number,y:number,z:number,out:number[])=>void)=>{
  const out:number[]=[],width=x1-x0;
  for(let i=0;i<count*width/18*depth/11;i++){const x=x0+random()*width,y=random()*FALL,z=-.9-random()*depth;if(roofed(x-.5,z)||roofed(x,z)||roofed(x+.5,z))continue;each(x,y-.5,z,out);each(x,y+FALL-.5,z,out);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));return g;
 };
 const rainMat=new THREE.LineBasicMaterial({transparent:true,opacity:.55,depthWrite:false,fog:false,toneMapped:false});
 const snowMat=new THREE.PointsMaterial({size:.055,fog:false,toneMapped:false});
 let rain:THREE.LineSegments|null=null,flakes:THREE.Points|null=null,seen='';
 const season=new THREE.Color(),light=new THREE.Color(),white=new THREE.Color(0xffffff);
 return (sky:Sky,time:number)=>{
  // Only now does the view stand where it belongs.
  if(!veils){root.updateMatrix();veils=hangVeils();}
  const flash=lightning(sky,time);
  // Which way this window looks: a turn of the view to the left is a turn of the compass to the left.
  const heading=((Math.round(-root.rotation.y*2/Math.PI)*90)%360+360)%360;
  const state=sky.key+(flash>0?'|'+flash.toFixed(2):'');
  if(state!==seen){
   seen=state;
   const wet=sky.rain>0?.82:1;
   light.setHex(sky.tint).multiplyScalar(sky.brightness*wet+flash*1.6);
   const {fresh,gold}=sky.foliage;
   for(const [mat,{as,base}] of stuff){
    if(as==='sky'){
     const map=paintedSky(sky,heading,picture[0],picture[1]);
     if(map){if(mat.map!==map){mat.map=map;mat.needsUpdate=true;}mat.color.setScalar(1+flash*2.5);}
     else mat.color.setHex(sky.horizon);
     continue;
    }
    // A candle behind a window burns whatever the hour; by day it is hardly seen.
    if(as==='window'){mat.color.copy(base).multiplyScalar(1.15-sky.daylight*.6);continue;}
    mat.color.copy(base).multiply(light);
    if(as==='leaf'){
     season.setRGB(.95,1.1,.84).lerp(white.clone().setRGB(1.25,1.5,.8),fresh).lerp(white.clone().setRGB(2.4,1.05,.32),gold);
     mat.color.multiply(season);
    }
   }
   veil.color.setHex(sky.horizon).multiplyScalar(1+flash);veil.opacity=sky.haze;
   for(const v of veils)v.visible=sky.haze>0;
   rainMat.color.setHex(sky.horizon).lerp(white.setHex(0xcfe0f5),.5).multiplyScalar(.35+sky.daylight*.65+flash);
   snowMat.color.setHex(0xdfe8f5).multiplyScalar(.2+sky.daylight*.8+flash);
   white.setHex(0xffffff);
  }
  if(sky.rain>0&&!rain){rain=new THREE.LineSegments(scatter(1100,(x,y,z,o)=>o.push(x,y,z,x-.05,y-.32,z)),rainMat);air.add(rain);}
  if(sky.snowfall>0&&!flakes){flakes=new THREE.Points(scatter(800,(x,y,z,o)=>o.push(x,y,z)),snowMat);air.add(flakes);}
  // Straight down, or nearly so: what drifted sideways would drift through a wall.
  if(rain){rain.visible=sky.rain>0;rain.position.y=-((time*(6+sky.wind*3))%FALL);}
  if(flakes){flakes.visible=sky.snowfall>0;flakes.position.set(Math.sin(time*.5)*Math.min(.5,.2+sky.wind),-((time*.6)%FALL),0);}
 };
}

/** Every window and door of the house that looks out, set in its place. `inside` and `outside` belong to the Cella
 * and the rest of the house: one set is hidden while the other is looked through. */
export function createHouseViews(art:ExteriorViewArt){
 const at=(kind:Parameters<typeof createExteriorView>[1],x:number,z:number,yaw=0)=>{const v=createExteriorView(art,kind);v.position.set(x,0,z);v.rotation.y=yaw;return v;};
 const grove=at('grove',7.5,3),wing=at('grove',(WING.x0+4)*CELL_SIZE,16.5,-Math.PI/2),garden=at('garden',16.5,18,Math.PI),court=at('court',51,15,-Math.PI/2);
 // The Cella's two windows. Its own views and the yard east of the refectory would reach into each other's rooms.
 const cellaSouth=at('beds',(CELLA_WINDOW.x+.5)*CELL_SIZE,18,Math.PI),cellaWest=at('lane',(CELLA.x0+1)*CELL_SIZE,(CELLA_ROSE.y+.5)*CELL_SIZE,Math.PI/2);
 return {all:[grove,wing,garden,court,cellaSouth,cellaWest],cella:{inside:[cellaSouth,cellaWest],outside:[court]}};
}
