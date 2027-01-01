import * as THREE from 'three';
import {CELL_SIZE} from './gothicVaultGeo';
import {CLOISTER,LINDENS,SIDE_TURN,turned} from './cloisterData';
import {buildCloister} from './cloisterView';
import {foculusRoofOpening,createFoculusChimneyTop} from './foculusHearth';
import {HIGH_ROOFED,ROOFED,buildChurch} from './churchView';
import {CHURCH_AT} from './churchSolids';
import {FLIGHT} from './flight';
import {stairDistance,stairUnder} from './undercroft';
import {buildCryptBelow} from './undercroftView';
import {BIRCHES,GRAVE_COLS,GRAVE_ROWS} from './cemeteryData';
import {WALL_LINES,buildCemetery} from './cemeteryView';
import {GARDEN_BEDS,MAIN_GATE,PLAN,POSTERN,PRECINCT,PRECINCT_H,PRECINCT_W,RESERVE,SITES,WALLS,WOODS,gateOpen,type Site} from './precinctData';
import {BANK_Z,FAR_Z,bankY,buildPonds,openGround} from './pondView';
import {RIVER_LEVEL,groundAt,type PondState} from './ponds';
import {buildSilvaForest} from './silvaRenderer';
import {SHELTER_ROOFS,shelterBoard} from './shelterData';
import {buildShelters} from './shelterView';
import type {FloorMap} from './types';

/** From how far the crypt under the church is brought in, in metres of the stair's opening. */
const CRYPT_NEAR=22;

/** The abbey and the land around it in 3D: finished houses, building sites, walls, gardens, trodden ways and the river. Everything stands still, so
 * it is poured into one mesh per material and part of the map. */
export interface PrecinctArt {
 wall:THREE.MeshStandardMaterial;trim:THREE.MeshStandardMaterial;base:THREE.MeshStandardMaterial;wood:THREE.MeshStandardMaterial;iron:THREE.Material;roof:THREE.Material;
 /** Bare tree for the months without leaves; without it, `leafy`. */
 bareTree?:{map:THREE.Texture;width:number;height:number};leafy?:{map:THREE.Texture|null;aspect:number;bottomRatio:number}|null;
 /** Drawn herbs for the beds. */
 herbs?:readonly {map:THREE.Texture;width:number;height:number}[];
 flame:()=>THREE.Sprite|null;
}
export interface PrecinctLight {x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce'|'shrine'}
export interface PrecinctVisual {lights:PrecinctLight[];update:(time:number,x:number,z:number,wet:boolean,inside:boolean,map:FloorMap,ponds?:PondState,sunk?:readonly string[],frost?:boolean,eye?:number)=>void;
 /** How bright the day is behind the windows. */
 daylight:(day:number)=>void;
 /** The church: how far under its roof the eye is, whether what is under it is in sight, and the ground it keeps dry,
  * seen from below (`dry`) and from the roof storey (`high`). */
 church:()=>{under:number;seen:boolean;dry:ReadonlyArray<readonly [number,number,number,number]>;high:ReadonlyArray<readonly [number,number,number,number]>};
dispose:()=>void}
const C=CELL_SIZE,wx=(x:number)=>(x-PLAN.x0)*C,wz=(y:number)=>(y-PLAN.y0)*C;
const hash=(x:number,y:number,s=0)=>{let n=Math.imul(x+211,374761393)^Math.imul(y+619,668265263)^Math.imul(s+17,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};

/** One picture of the whole ground: grass, trodden earth, dug-over beds and builders' dirt, with ragged borders. Kept
 * between visits; it depends on the season and on the squares painted in the editor. */
const grounds:Partial<Record<'snow'|'green',{of:string;texture:THREE.DataTexture}>>={};
function groundTexture(map:FloorMap,snow:boolean):THREE.DataTexture{
 const key=snow?'snow':'green',of=map.revision??'',old=grounds[key];if(old?.of===of)return old.texture;old?.texture.dispose();
 const N=15,W=map.width*N,H=map.height*N,buf=new Uint8Array(W*H*4);
 const pal={grass:[[86,92,62],[96,101,68],[75,82,57],[106,107,74]],wild:[[84,84,56],[97,94,63],[71,74,50],[112,103,71]],path:[[128,109,84],[141,121,93],[114,96,73],[152,133,104]],bed:[[74,58,44],[84,66,50],[64,50,38],[94,75,56]],site:[[112,98,78],[124,109,87],[100,87,69],[134,120,98]],
  walk:[[118,116,110],[130,127,120],[104,103,98],[142,138,130]],wood:[[70,66,45],[80,72,48],[58,58,40],[92,80,54]],bank:[[116,104,82],[132,120,96],[99,89,70],[150,142,122]],river:[[58,72,80],[66,81,88],[50,64,73],[76,90,96]]} as const;
 type Kind=keyof typeof pal;
 const kind=(x:number,y:number):Kind=>{
  const t=map.tiles[y]?.[x];if(!t)return y<3?'river':'wild';
  switch(t.yard){case 'path':case 'trail':return 'path';case 'bed':return 'bed';case 'walk':return 'walk';case 'scrub':case 'tree':return 'wood';case 'wild':return 'wild';case 'bank':return 'bank';}
  if(!t.site)return 'grass';
  return t.site==='morava'||t.site.startsWith('piscina')?'river':['brod','ledovna'].includes(t.site)?'bank':t.site==='athanor'?'wild':t.site==='studnaZahradni'?'bed':t.site==='kostel'?'walk':['cesta','brana','mlyn','dvur','bovile','stabulum','asinarium','ovile','caprile','suile','gallinarium','cuniculi','columbarium'].includes(t.site)?'path':['zahradaOsetrovny','zelna'].includes(t.site)?'bed':['sad','hrbitov','lavabo','vinohrad'].includes(t.site)?'grass':'site';
 };
 const lattice=(x:number,y:number,s:number)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy);return (hash(ix,iy,s)*(1-a)+hash(ix+1,iy,s)*a)*(1-b)+(hash(ix,iy+1,s)*(1-a)+hash(ix+1,iy+1,s)*a)*b;};
 for(let py=0;py<H;py++)for(let px=0;px<W;px++){
  // Look the square up from a slightly displaced place: no border runs straight
  const u=px/N,v=py/N,wob=(lattice(u*2.3,v*2.3,1)-.5)*.62+(lattice(u*7,v*7,2)-.5)*.24,wob2=(lattice(u*2.3,v*2.3,3)-.5)*.62+(lattice(u*7,v*7,4)-.5)*.24;
  const k=kind(Math.floor(u+wob),Math.floor(v+wob2)),grain=hash(px,py,5),p=pal[k][grain<.5?0:grain<.72?1:grain<.92?2:3];
  const broad=.90+.2*lattice(u*.9,v*.9,6);let r=p[0]*broad,g=p[1]*broad,b=p[2]*broad;
  if(k==='path'&&grain>.965){r=g=b=150;}
  if(snow){
   const cover=lattice(u*1.1,v*1.1,7)*.62+lattice(u*4.2,v*4.2,8)*.38+(k==='river'?-9:k==='path'?-.20:k==='bank'?-.10:k==='walk'?-.13:k==='grass'||k==='wild'?.10:k==='bed'?.04:-.03);
   if(cover>.50){const q=Math.min(.94,.52+(cover-.50)*3.4),tone=grain<.6?0:-9;r+=(200+tone-r)*q;g+=(210+tone-g)*q;b+=(226+tone-b)*q;}
  }
  const i=(py*W+px)*4;buf[i]=r;buf[i+1]=g;buf[i+2]=b;buf[i+3]=255;
 }
 const t=new THREE.DataTexture(buf,W,H);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 grounds[key]={of,texture:t};return t;
}
/** Slow water with long dull streaks, tiling. */
function waterTexture():THREE.DataTexture{
 const n=64,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=Math.sin((y/n)*Math.PI*8+Math.sin(x/n*Math.PI*2)*1.6),b=Math.sin((x/n)*Math.PI*4+(y/n)*Math.PI*14),k=a*.55+b*.45,q=k>.72?26:k>.3?9:k<-.6?-9:0,g=(x*13+y*31+x*y*7)%7-3;
  data.set([54+q+g,69+q+g,78+q+g,255],(y*n+x)*4);
 }
 const t=new THREE.DataTexture(data,n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
/** Names on the boards, one row each. */
function boardTexture(names:string[]):THREE.Texture|null{
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=224;c.height=names.length*32;const q=c.getContext('2d');if(!q)return null;
 names.forEach((name,i)=>{
  q.fillStyle='#8a6b47';q.fillRect(0,i*32,224,32);q.fillStyle='#7b5e3d';for(let k=0;k<9;k++)q.fillRect((k*53+i*17)%200,i*32+3+(k*11)%27,20+(k*7)%30,1);
  q.fillStyle='#4d3823';q.fillRect(0,i*32,224,2);q.fillRect(0,i*32+30,224,2);
  let size=20;q.textAlign='center';q.textBaseline='middle';do{q.font=`700 ${size}px Georgia, serif`;size--;}while(q.measureText(name).width>208&&size>9);
  q.fillStyle='#2a1a0d';q.fillText(name,112,i*32+17);
 });
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearMipmapLinearFilter;return t;
}
class Pour{
 private readonly parts=new Map<string,{mat:THREE.Material;p:number[];n:number[];u:number[]}>();
 private readonly m=new THREE.Matrix4();private readonly r=new THREE.Matrix3();private readonly e=new THREE.Euler();private readonly q=new THREE.Quaternion();
 private readonly at=new THREE.Vector3();private readonly one=new THREE.Vector3(1,1,1);private readonly v=new THREE.Vector3();
 add(g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,rx=0,ry=0,rz=0):void{
  const key=mat.uuid+'|'+Math.floor(x/42)+'|'+Math.floor(z/42);let b=this.parts.get(key);if(!b)this.parts.set(key,b={mat,p:[],n:[],u:[]});
  this.m.compose(this.at.set(x,y,z),this.q.setFromEuler(this.e.set(rx,ry,rz,'YXZ')),this.one);this.r.setFromMatrix4(this.m);
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index,count=ix?.count??p.count;
  for(let i=0;i<count;i++){
   const j=ix?ix.getX(i):i;
   this.v.fromBufferAttribute(p,j).applyMatrix4(this.m);b.p.push(this.v.x,this.v.y,this.v.z);
   this.v.fromBufferAttribute(n,j).applyMatrix3(this.r);b.n.push(this.v.x,this.v.y,this.v.z);b.u.push(u.getX(j),u.getY(j));
  }
  g.dispose();
 }
 /** Texture density stays the same whatever the size of the block. */
 box(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number,ry=0,rx=0,rz=0,unit=2.7):void{
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]],o=hash(Math.round(x*7),Math.round(z*7),Math.round(y*5));
  for(let i=0;i<uv.count;i++){const [a,b]=dim[Math.floor(i/4)];uv.setXY(i,uv.getX(i)*a/unit+o,uv.getY(i)*b/unit+o*3);}
  this.add(g,mat,x,y,z,rx,ry,rz);
 }
 into(root:THREE.Group):void{
  for(const {mat,p,n,u} of this.parts.values()){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
   if((mat as THREE.MeshStandardMaterial).vertexColors)g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(1),3));
   root.add(new THREE.Mesh(g,mat));
  }
 }
}
let kept:{snow:boolean;of:string;part:THREE.Group;woods:ReturnType<typeof buildSilvaForest>}|null=null;
export function buildPrecinct(root:THREE.Group,map:FloorMap,art:PrecinctArt,snow:boolean):PrecinctVisual{
 const extra:THREE.Material[]=[],textures:THREE.Texture[]=[],lights:PrecinctLight[]=[],pour=new Pour();
 const own=<M extends THREE.Material>(m:M):M=>{extra.push(m);return m;};
 const flat=(color:number)=>own(new THREE.MeshLambertMaterial({color}));
 const {wall,trim,base,wood,iron,roof}=art;
 /** What takes its colour from the time of year (outdoorSky.ts). */
 const grows=<M extends THREE.Material>(m:M,as:'tree'|'ground'):M=>{m.userData.season=as;return m;};
 const pale=own(wood.clone());pale.color.multiplyScalar(1.5);
 const white=flat(0xc6d2e0),straw=flat(0x9d8550),green=grows(flat(0x5d6b45),'ground'),leafy=grows(flat(0x76825a),'ground'),rope=flat(0x8b7650),dark=own(new THREE.MeshBasicMaterial({color:0x191a20})),lit=own(new THREE.MeshBasicMaterial({color:0xc99a55,toneMapped:false})),dim=own(new THREE.MeshBasicMaterial({color:0x3b4a57,toneMapped:false})),earth=flat(0x5c4a39),glow=own(new THREE.MeshBasicMaterial({color:0xd8602a,toneMapped:false})),ice=flat(snow?0x7d92a3:0x43565f);
 lit.userData.selfLit='window';glow.userData.selfLit='fire';
 const top=snow?white:base;
 const box=pour.box.bind(pour);
 const cyl=(mat:THREE.Material,a:number,b:number,h:number,x:number,y:number,z:number,n=8,rx=0,ry=0,rz=0)=>pour.add(new THREE.CylinderGeometry(a,b,h,n),mat,x,y,z,rx,ry,rz);
 const cone=(mat:THREE.Material,r:number,h:number,x:number,y:number,z:number,n=8,ry=0)=>pour.add(new THREE.ConeGeometry(r,h,n),mat,x,y,z,0,ry);
 const stick=(mat:THREE.Material,a:readonly [number,number,number],b:readonly [number,number,number],r=.05)=>{
  const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length(),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),'YXZ');
  pour.add(new THREE.CylinderGeometry(r,r,len,5),mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,e.x,e.y,e.z);
 };
 const quad=(mat:THREE.Material,p:readonly (readonly [number,number,number])[],unit=2)=>{
  const g=new THREE.BufferGeometry(),d=(a:number,b:number)=>Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1],p[a][2]-p[b][2])/unit;
  g.setAttribute('position',new THREE.Float32BufferAttribute([...p[0],...p[1],...p[2],...p[p.length-1]],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d(0,1),0,d(0,1),d(1,2),0,d(1,2)],2));g.setIndex(p.length>3?[0,1,2,0,2,3]:[0,1,2]);g.computeVertexNormals();pour.add(g,mat,0,0,0);
 };
 const lamp=(x:number,y:number,z:number,strong=6)=>{
  box(iron,.10,.10,.42,x,y+.28,z);box(iron,.24,.05,.24,x,y+.20,z);box(iron,.22,.05,.22,x,y-.18,z);box(lit,.16,.30,.16,x,y,z);
  lights.push({x,y,z,color:0xffbd78,baseIntensity:strong,distance:9,phase:x+z,kind:'sconce'});
 };
 // Ground, and the land beyond the walls. Both are open where the ponds are dug and end at the crest of the river bank
 const ground=grows(own(new THREE.MeshLambertMaterial({map:groundTexture(map,snow)})),'ground');
 const W=PRECINCT_W*C,H=PRECINCT_H*C;
 // The forest brings its own ground, which starts at zero; the painted one goes under it
 const field=new THREE.Mesh(openGround(0,BANK_Z,W,H,(x,z)=>[x/W,z/H]),ground);field.position.y=-.03;root.add(field);
 const land=grows(flat(snow?0x9fabbb:0x4b5440),'ground');
 for(const [z0,z1] of [[BANK_Z,H/2+280],[H/2-280,FAR_Z-1.6]]){const m=new THREE.Mesh(openGround(W/2-280,z0,W/2+280,z1),land);m.position.y=-.12;root.add(m);}
 // Trees are two crossed sheets
 const bare=art.bareTree,leaf=art.leafy;
 const treeMat=own(new THREE.MeshLambertMaterial({map:bare?art.bareTree!.map:leaf?.map??null,color:bare?0xb4bdca:leaf?.map?0xc3cdd0:0x3c5143,alphaTest:.46,side:THREE.DoubleSide}));
 if(!bare)grows(treeMat,'tree');
 // A sheet seen almost along itself samples its picture so coarsely that a thin dark stripe
 // shows above the crown. The other sheet of the pair faces the viewer then, so this one dissolves
 // (about 14 to 8 degrees from edge-on) and is left out.
 treeMat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(smoothstep(.14,.24,abs(dot(normal,normalize(vViewPosition))))<=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;');};
 treeMat.customProgramCacheKey=()=>'tree-sheet';
 const tree=(x:number,z:number,h:number)=>{
  if(!treeMat.map){cone(treeMat,h*.33,h,x,h/2,z,7);return;}
  const w=h*(bare?art.bareTree!.width/art.bareTree!.height:leaf!.aspect),y=h*(.5-(bare?0:leaf!.bottomRatio)),a=hash(Math.round(x),Math.round(z),9)*Math.PI;
  for(const k of [0,1])pour.add(new THREE.PlaneGeometry(w,h),treeMat,x,y,z,0,a+k*Math.PI/2);
 };
 const herbMats=(art.herbs??[]).map(a=>grows(own(new THREE.MeshLambertMaterial({map:a.map,color:snow?0xd9dcc8:0xf0f1dd,emissive:0x2a2f22,alphaTest:.5,side:THREE.DoubleSide})),'tree'));
 const herb=(x:number,z:number,h:number,seed:number,y=0)=>{
  if(!herbMats.length){cone(green,h*.3,h,x,y+h/2,z,5);return;}
  const k=Math.floor(hash(seed,3)*herbMats.length),a=art.herbs![k],w=h*a.width/a.height,t=hash(seed,4)*3;for(const o of [0,1])pour.add(new THREE.PlaneGeometry(w,h),herbMats[k],x,y+h/2,z,0,t+o*Math.PI/2);
 };
 /** A flat uneven pillow of snow. */
 const drift=(x:number,z:number,r:number,y:number,seed:number)=>{const g=new THREE.SphereGeometry(r,7,3,0,Math.PI*2,0,Math.PI/2);g.scale(1,.38,.7+hash(seed,6)*.5);pour.add(g,white,x,y,z,0,hash(seed,7)*3);};
 for(let i=0;i<152;i++){
  // To the north they stand on the far bank of the Morava
  const side=i%4,t=(Math.floor(i/4)+hash(i,1))/38,off=5+hash(i,2)*19,x=side===0||side===1?t*W:side===2?-off:W+off,z=side===0?FAR_Z-2-off:side===1?H+off:t*H;
  if(side>1&&z<BANK_Z+1)continue;
  tree(x,z,5.5+hash(i,3)*4.5);
 }
 // Abbey wall
 const high=3.3,mid=(v:number)=>v+C/2;
 const length=(x0:number,z0:number,x1:number,z1:number)=>{
  const along=x1>x0,len=along?x1-x0:z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,w=along?len:.9,d=along?.9:len;
  box(wall,w,high,d,x,high/2,z);box(base,w+(along?0:.22),.42,d+(along?.22:0),x,.21,z);box(top,w+(along?0:.34),.20,d+(along?.34:0),x,high+.08,z);
  for(let i=4;i<len-1;i+=9){const px=along?x0+i:x,pz=along?z:z0+i;box(wall,along?.8:1.7,2.5,along?1.7:.8,px,1.25,pz);box(top,along?.92:1.85,.14,along?1.85:.92,px,2.55,pz);}
 };
 const gate=wx(POSTERN.x),inN=mid(wz(WALLS.northWest)),inW=mid(wx(WALLS.west)),inE=mid(wx(WALLS.east)),inS=mid(wz(WALLS.south)),upN=mid(wz(WALLS.northEast)),g0=wz(MAIN_GATE.ys[0]),g1=wz(MAIN_GATE.ys[1]+1);
 length(inW,inN,gate+.35,inN);length(gate+2.65,inN,wx(WALLS.step)+1.2,inN);length(wx(WALLS.step)+.3,upN,inE,upN);{const b=WALLS.bulge,w=mid(wx(b.west)),e=mid(wx(b.east)),s=mid(wz(b.south));length(inW,inS,w,inS);length(w,inS,w,s);length(w,s,e,s);length(e,inS,e,s);length(e,inS,inE,inS);}
 length(inE,upN,inE,inS);length(inW,inN,inW,g0);length(inW,g1,inW,inS);
 // The small gate in the north wall: its leaf stands open to the yard
 for(const s of [0,1]){const x=gate+(s?2.75:.25);box(trim,.62,3.9,1.2,x,1.95,inN);box(top,.8,.18,1.4,x,3.98,inN);}
 box(wall,3.1,.8,1.0,gate+1.5,3.55,inN);box(top,3.5,.16,1.25,gate+1.5,4.02,inN);box(wood,.12,2.7,1.15,gate+.62,1.4,inN+.95);box(iron,.05,.09,1.0,gate+.70,.9,inN+.95);box(iron,.05,.09,1.0,gate+.70,2.1,inN+.95);
 lamp(gate+3.1,2.35,inN+.85,5);lamp(gate-.05,2.45,inN-.85,5);
 // The river, and what grows by it. It lies lower than the bottoms of the ponds. Trees of the open land stand on squares of their own
 const water=waterTexture();textures.push(water);
 const stream=new THREE.PlaneGeometry(560,BANK_Z+.4-FAR_Z);stream.rotateX(-Math.PI/2);{const uv=stream.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*560/9,uv.getY(i)*(BANK_Z+.4-FAR_Z)/9);}
 const river=new THREE.Mesh(stream,own(new THREE.MeshLambertMaterial({map:water,color:0xc8d6de})));river.position.set(W/2,RIVER_LEVEL,(BANK_Z+.4+FAR_Z)/2);root.add(river);
 /** The stretch of bank where the ford goes down: nothing grows there. */
 const ford=(x:number)=>x>wx(-2)-.3&&x<wx(1)+.3;
 for(let i=0;i<190;i++){const x=hash(i,1,31)*W,z=BANK_Z-1.7+hash(i,2,31)*2.3,h=.8+hash(i,3,31)*.9,y=Math.max(RIVER_LEVEL-.1,bankY(z));if(!ford(x))for(let k=0;k<3;k++)stick(straw,[x+k*.13,y,z+hash(i,k,32)*.3],[x+k*.13+(hash(i,k,33)-.5)*.5,y+h*(.7+k*.15),z],.022);}
 if(snow)for(let i=0;i<46;i++){const x=hash(i,1,41)*W,z=BANK_Z-1.7-hash(i,2,41)*1.6,w=.8+hash(i,3,41)*2.4;if(!ford(x))box(white,w,.05,.5+hash(i,4,41)*.9,x,RIVER_LEVEL+.02,z,hash(i,5,41)*.6-.3);}
 map.tiles.forEach((row,j)=>row.forEach((t,i)=>{if(t.yard!=='tree')return;
  const x=(i+.5)*C+(hash(i,j,51)-.5)*.8,z=(j+.5)*C+(hash(i,j,52)-.5)*.8,k=hash(i,j,53);
  tree(x,z,4.6+k*3.6);
  for(let n=0;n<2;n++){const a=hash(i,j,54+n)*6.3,q=.25+hash(i,j,56+n)*.4;box(n?base:wall,q*1.5,q,q*1.1,x+Math.cos(a)*(.7+q),q*.3,z+Math.sin(a)*(.7+q),a,.15);}
  if(snow&&k>.4)drift(x-.3,z+.4,.9,.0,i*7+j);}));
 // The ford: flat stones and broken ice; the road to the mill ends at a post
 for(let i=0;i<13;i++){const z=BANK_Z+.3-i*.75,x=wx(-1)+1.5+(hash(i,1,81)-.5)*2.6,y=z>5.1?Math.max(RIVER_LEVEL+.03,-.02+(RIVER_LEVEL+.02-.03)*(9.7-z)/4.6)+.04:RIVER_LEVEL+.03;box(i%3?base:wall,1.0+hash(i,2,81)*.5,.16,.7,x,y,z,hash(i,3,81));}
 {const x=wx(PLAN.x1)+.9,z=mid(wz(-15));box(wood,.18,2.7,.18,x,1.35,z-1.2);box(pale,1.5,.34,.07,x+.3,2.35,z-1.2,-.2);box(pale,.13,.13,2.8,x+.5,1.0,z);for(const k of [-1.3,1.3])box(wood,.2,1.1,.2,x+.5,.55,z+k);}
 // Signpost and a pole across the road where the map ends
 {const x=wx(PLAN.x0)+2.2,z=g0;box(wood,.18,2.7,.18,x,1.35,z-.4);box(pale,1.5,.34,.07,x-.4,2.35,z-.4,.25);box(pale,1.2,.30,.07,x+.45,1.95,z-.4,-.35);for(const k of [.4,5.6])box(wood,.24,1.15,.24,x-.7,.57,z+k);box(pale,.13,.13,5.6,x-.7,1.0,z+3);}
 // The main gate: two leaves that swing in once the bar is off
 const leaves=([[g0+.12,1],[g1-.12,-1]] as const).map(([z,way])=>{
  const leaf=new THREE.Group(),l=new Pour(),w=2.86;leaf.position.set(inW,0,z);
  l.box(wood,.14,3.7,w,0,1.9,way*w/2);for(let i=0;i<7;i++)l.box(pale,.08,3.6,.36,.10,1.9,way*(.25+i*.40));for(const y of [.7,1.9,3.1])l.box(iron,.05,.14,w-.1,.16,y,way*w/2);
  if(way===1)l.box(wood,.20,.24,1.4,.26,1.55,w-.75);l.into(leaf);root.add(leaf);return {leaf,way};
 });

 // Pointed windows and doors on finished walls; `yaw` looks out of the wall
 const point=(w:number,h:number)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(-w/2,h*.62);s.quadraticCurveTo(-w*.42,h*.85,0,h);s.quadraticCurveTo(w*.42,h*.85,w/2,h*.62);s.lineTo(w/2,0);s.closePath();return s;};
 const open=(x:number,y:number,z:number,yaw:number,w:number,h:number,fill:THREE.Material)=>{
  const o=(d:number)=>[x+Math.sin(yaw)*d,z+Math.cos(yaw)*d] as const,put=(mat:THREE.Material,s:THREE.Shape,d:number,yy=y)=>{const [a,b]=o(d);pour.add(new THREE.ShapeGeometry(s,8),mat,a,yy,b,0,yaw);};
  put(trim,point(w+.42,h+.32),.02,y-.12);put(dark,point(w+.10,h+.06),.04);put(fill,point(w-.06,h-.04),.06);
  const [a,b]=o(.09);box(trim,.07,h*.86,.05,a,y+h*.43,b,yaw);box(trim,w+.55,.14,.34,a,y-.10,b,yaw);if(snow)box(white,w+.5,.05,.30,a,y,b,yaw);
 };
 const door=(x:number,z:number,yaw:number)=>{
  const o=(d:number,s=0)=>[x+Math.sin(yaw)*d+Math.cos(yaw)*s,z+Math.cos(yaw)*d-Math.sin(yaw)*s] as const;
  const put=(mat:THREE.Material,s:THREE.Shape,d:number)=>{const [a,b]=o(d);pour.add(new THREE.ShapeGeometry(s,10),mat,a,.05,b,0,yaw);};
  put(trim,point(2.3,3.25),.06);put(dark,point(1.86,2.92),.10);put(wood,point(1.76,2.84),.13);
  for(let i=-2;i<=2;i++){const [a,b]=o(.17,i*.34);box(wood,.30,2.05-Math.abs(i)*.02,.05,a,1.08,b,yaw);}
  for(const y of [.6,1.75]){const [a,b]=o(.21);box(iron,1.55,.09,.04,a,y,b,yaw);}
  const [sx,sz]=o(.42);box(base,2.5,.12,.7,sx,.06,sz,yaw);const [lx,lz]=o(.38,1.62);lamp(lx,2.35,lz,7);
 };
 // Foculus and kitchen under one ridge, the refectory across it, the Winter Garden leaning on the kitchen
 const gable=(x0:number,x1:number,z0:number,z1:number,eave:number,ridge:number,alongX:boolean,hearthChimney=false)=>{
  const o=.5,xm=(x0+x1)/2,zm=(z0+z1)/2;box(wall,x1-x0,eave,z1-z0,xm,eave/2,zm);box(base,x1-x0+.22,.6,z1-z0+.22,xm,.3,zm);box(trim,x1-x0+.2,.18,z1-z0+.2,xm,eave-.12,zm);
  const cover=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(cover as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  if(alongX){
   quad(cover,[[x0-o,eave-.2,z1+o],[x1+o,eave-.2,z1+o],[x1+o,ridge,zm],[x0-o,ridge,zm]]);// The north slope is cut around the actual hollow chimney, rather than a
   // solid roof polygon passing through the flue.
   if(hearthChimney){
    const c=foculusRoofOpening(),a=wx(0),b=wz(0);
    const roofY=(z:number)=>eave-.2+(ridge-eave+.2)*(z-(z0-o))/(zm-(z0-o));
    const patch=(l:number,r:number,n:number,s:number)=>quad(cover,[[r,roofY(n),n],[l,roofY(n),n],[l,roofY(s),s],[r,roofY(s),s]]);
    patch(x0-o,a+c.x0,z0-o,zm);patch(a+c.x1,x1+o,z0-o,zm);
    patch(a+c.x0,a+c.x1,z0-o,b+c.z0);patch(a+c.x0,a+c.x1,b+c.z1,zm);
   }else quad(cover,[[x1+o,eave-.2,z0-o],[x0-o,eave-.2,z0-o],[x0-o,ridge,zm],[x1+o,ridge,zm]]);
   quad(wall,[[x0,eave,z0],[x0,eave,z1],[x0,ridge-.15,zm]],2.7);quad(wall,[[x1,eave,z1],[x1,eave,z0],[x1,ridge-.15,zm]],2.7);box(top,x1-x0+1.1,.2,.32,xm,ridge+.03,zm);
  }else{
   quad(cover,[[x1+o,eave-.2,z1+o],[x1+o,eave-.2,z0-o],[xm,ridge,z0-o],[xm,ridge,z1+o]]);quad(cover,[[x0-o,eave-.2,z0-o],[x0-o,eave-.2,z1+o],[xm,ridge,z1+o],[xm,ridge,z0-o]]);
   quad(wall,[[x0,eave,z1],[x1,eave,z1],[xm,ridge-.15,z1]],2.7);quad(wall,[[x1,eave,z0],[x0,eave,z0],[xm,ridge-.15,z0]],2.7);box(top,.32,.2,z1-z0+1.1,xm,ridge+.03,zm);
  }
 };
 const S=0,E=Math.PI/2,N=Math.PI,WW=-Math.PI/2;
 const bx=(x:number)=>wx(x)+.35;
 gable(bx(0),wx(13)-.35,bz(0),bz(7)-.7,6.0,10.6,true,true);
 function bz(y:number){return wz(y)+.35;}
 door(wx(3)+1.5,bz(7)-.7,S);
 open(wx(5)+1.5,1.5,bz(7)-.7,S,1.1,1.9,lit);open(wx(1)+1.5,1.7,bz(7)-.7,S,1.0,1.8,dim);open(wx(2)+1.5,4.1,bz(7)-.7,S,.8,1.2,dim);open(wx(5)+.4,4.1,bz(7)-.7,S,.8,1.2,lit);
 for(const x of [1.7,9.2,11.2])open(wx(x),1.8,bz(0),N,1.0,2.0,x===9.2?lit:dim);
 // The north wing: a long house with the old west front, which the renderer sets before it, as its middle
 gable(wx(3)+1.1,wx(8)-.35,wz(-11)+.35,bz(0)+.1,5.7,10.4,false);
 for(let y=-10;y<=-2;y+=2)open(wx(8)-.35,1.95,mid(wz(y)),E,1.1,2.2,y===-6||y===-2?lit:dim),open(wx(8)-.35,4.35,mid(wz(y)),E,.75,1.0,dim);
 open(wx(3)+1.1,1.8,wz(-9)-1.3,WW,.9,1.7,dim);open(wx(3)+1.1,1.8,wz(-1)-.6,WW,.9,1.7,lit);
 open(bx(0),7.0,wz(3)+1.5,WW,.8,1.3,dim);
 // The Cella, a lower house against the Foculus: a bifora to the garden and a round window with a cross to the west
 {
  gable(bx(-6),bx(0),bz(0),bz(7)-.7,3.9,6.3,true);
  for(const k of [-.55,.55])open(wx(-3)+1.5+k,1.15,bz(7)-.7,S,.85,1.75,lit);box(trim,.16,1.9,.16,wx(-3)+1.5,2.1,bz(7)-.62);
  const x=bx(-6),y=2.35,z=wz(2)+1.5,disc=(mat:THREE.Material,r:number,d:number)=>pour.add(new THREE.CircleGeometry(r,28),mat,x-d,y,z,0,WW);
  disc(trim,.95,.02);disc(dark,.80,.04);disc(lit,.72,.06);
  box(trim,.07,1.6,.13,x-.09,y,z);box(trim,.07,.13,1.6,x-.09,y,z);
  for(const a of [1,3,5,7]){const q=a*Math.PI/4;box(trim,.06,.20,.20,x-.09,y+Math.sin(q)*.40,z+Math.cos(q)*.40,0,Math.PI/4);}
 }
 // Foculus: from the real hearth centre and flue. The kitchen keeps its
 // separate old stack, with no change to its location or the precinct map.
 {
  const chimney=createFoculusChimneyTop(wall,trim,top,dark);
  chimney.position.x+=wx(0);chimney.position.z+=wz(0);
  chimney.updateMatrixWorld(true);
  // Same material batches as the rest of the precinct.
  chimney.traverse(o=>{if(o instanceof THREE.Mesh&&!Array.isArray(o.material)){
   const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-chimney.position.x,0,-chimney.position.z);pour.add(g,o.material,chimney.position.x,0,chimney.position.z);o.geometry.dispose();
  }});
  const cx=wx(8),cz=wz(3.40);box(wall,1.1,3.2,1.1,cx,10.6,cz);box(top,1.35,.2,1.35,cx,12.25,cz);
 }
 {
  const x0=wx(6)+.35,x1=wx(13),z0=bz(7)-.8,z1=wz(10)-.35,e=4.95;box(wall,x1-x0,e,z1-z0,(x0+x1)/2,e/2,(z0+z1)/2);box(base,x1-x0+.2,.6,z1-z0+.2,(x0+x1)/2,.3,(z0+z1)/2);
  const cover=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(cover as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  quad(cover,[[x0-.4,e-.1,z1+.5],[x1,e-.1,z1+.5],[x1,6.3,z0],[x0-.4,6.3,z0]]);quad(wall,[[x0,e,z0],[x0,e,z1],[x0,6.25,z0]],2.7);
  for(let i=7;i<=11;i++){open(wx(i)+1.5,1.0,z1,S,1.75,3.3,lit);if(i<11)box(wall,.5,4.1,.7,wx(i+1),2.05,z1+.25);}
  door(x0,wz(8)+1.5,WW);
 }
 gable(wx(12)+1.6,wx(18)-.35,bz(0)-.1,wz(10)-.35,6.4,11.6,false);
 for(let y=1;y<=8;y++)if(y!==3)open(wx(18)-.35,1.95,wz(y)+1.5,E,1.3,2.5,y%3===0?dim:lit);
 for(let x=13;x<=16;x++)open(wx(x)+1.5,1.95,wz(10)-.35,S,1.3,2.5,x===14?lit:dim);open(wx(15),7.4,wz(10)-.35,S,1.1,1.8,dim);
 for(let y=1;y<=9;y+=2)box(wall,.8,4.7,.55,wx(18)-.05,2.35,wz(y));

 // Building sites
 const boards:{s:Site;x:number;z:number;yaw:number}[]=[];
 const tileAt=(x:number,y:number)=>map.tiles[y-PLAN.y0]?.[x-PLAN.x0];
 const rubble=(x:number,z:number,n:number,seed:number,r=1)=>{for(let i=0;i<n;i++){const a=hash(i,seed,1)*7,d=Math.sqrt(hash(i,seed,2))*r,s=.22+hash(i,seed,3)*.34,h=Math.max(0,(1-d/r)*.55);box(i%4?wall:base,s*1.3,s*.8,s,x+Math.cos(a)*d,s*.35+h,z+Math.sin(a)*d,a,hash(i,seed,4)*.5-.25);}if(snow)box(white,r*.7,.05,r*.6,x,.92*r,z,seed);};
 const timber=(x:number,z:number,yaw:number,len=2.6)=>{for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){const o=(i-(3-j)/2)*.27;cyl(j%2?pale:wood,.12,.12,len,x+Math.cos(yaw)*o,.13+j*.22,z-Math.sin(yaw)*o,7,Math.PI/2,yaw);}if(snow)box(white,.5,.04,len*.9,x,.75,z,yaw);};
 /** A course of wall along a line, some stretches higher than others, with gaps where stones are still missing. */
 const course=(x0:number,z0:number,x1:number,z1:number,seed:number,low:number,more:number,gap=-1)=>{
  const len=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.round(len/1.05)),yaw=-Math.atan2(z1-z0,x1-x0);
  for(let i=0;i<n;i++){
   if(i===gap||i===gap+1&&gap>=0)continue;
   const t=(i+.5)/n,k=Math.floor(i/3),h=Math.max(.25,low+more*(hash(k,seed,1)*.7+hash(i,seed,2)*.3)-(hash(i,seed,3)>.86?low*.5:0));
   box(wall,len/n-.02,h,.72,x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,yaw);if(h>.75||snow)box(top,len/n-.06,.09,.62,x0+(x1-x0)*t,h+.04,z0+(z1-z0)*t,yaw);
  }
  box(base,len+.5,.18,1.05,(x0+x1)/2,.09,(z0+z1)/2,yaw);
 };
 const scaffold=(x:number,z:number,yaw:number,len:number,h=3.4)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw),p=(a:number,b:number,y:number)=>[x+a*c+b*s,y,z-a*s+b*c] as const,n=Math.max(1,Math.round(len/2.2));
  for(let i=0;i<=n;i++)for(const b of [0,1.05])stick(pale,p(i/n*len-len/2,b,0),p(i/n*len-len/2+(hash(i,7)-.5)*.1,b,h+.55),.065);
  for(const y of [h*.5,h]){for(const b of [0,1.05])stick(pale,p(-len/2-.3,b,y),p(len/2+.3,b,y),.05);const [a,,b]=p(0,.52,0);box(pale,len+.3,.07,.95,a,y+.09,b,yaw);if(snow)box(white,len*.7,.04,.7,a,y+.14,b,yaw);}
  stick(pale,p(-len/2,1.05,0),p(len/2,1.05,h),.04);
  for(const b of [-.22,.22])stick(wood,p(len*.2+b,1.75,0),p(len*.2+b,1.12,h+.5),.04);for(let i=1;i<10;i++){const f=i/10;stick(wood,p(len*.2-.22,1.75-.63*f,(h+.5)*f),p(len*.2+.22,1.75-.63*f,(h+.5)*f),.03);}
 };
 const fence=(x0:number,z0:number,x1:number,z1:number)=>{
  const len=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.round(len/1.5)),yaw=-Math.atan2(z1-z0,x1-x0);
  for(let i=0;i<=n;i++){const t=i/n,h=1.05+hash(i,Math.round(x0+z0),5)*.2;cyl(wood,.055,.07,h,x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,6);}
  for(const y of [.32,.55,.78])box(y===.55?wood:pale,len,.16,.055,(x0+x1)/2,y,(z0+z1)/2,yaw);if(snow)box(white,len,.05,.10,(x0+x1)/2,.89,(z0+z1)/2,yaw);
 };
 const around=(s:Site,inset:number,f:(x0:number,z0:number,x1:number,z1:number,i:number)=>void)=>{const x0=wx(s.x)+inset,z0=wz(s.y)+inset,x1=wx(s.x+s.w)-inset,z1=wz(s.y+s.h)-inset;f(x0,z0,x1,z0,0);f(x1,z0,x1,z1,1);f(x0,z1,x1,z1,2);f(x0,z0,x0,z1,3);};
 const pegs=(s:Site)=>{const x0=wx(s.x)+.3,z0=wz(s.y)+.3,x1=wx(s.x+s.w)-.3,z1=wz(s.y+s.h)-.3,c=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];c.forEach(([x,z],i)=>{cyl(pale,.05,.05,.8,x,.4,z,5);const [a,b]=c[(i+1)%4];stick(rope,[x,.68,z],[a,.68,b],.016);});};
 let ambit:ReturnType<typeof buildCloister>|null=null,churchyard:ReturnType<typeof buildCemetery>|null=null,church:ReturnType<typeof buildChurch>|null=null,crypt:ReturnType<typeof buildCryptBelow>|null=null;
 let dry:ReadonlyArray<readonly [number,number,number,number]>=[],dryHigh=dry;
 /** The churchyard: wall, graves and chapel come from the model, the birches and the snow are added here. */
 const buildChurchyard=(s:Site)=>{
  const ox=wx(s.x),oz=wz(s.y);
  const tiles=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(tiles as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  const built=buildCemetery(root,{x:ox,z:oz},{trim,wall,base,wood,iron,soil:earth,dark,glass:lit,flame:glow,water:dim,roof:tiles});
  BIRCHES.forEach(([col,row],i)=>tree(ox+col*C,oz+row*C,6.5+hash(i,5,91)*2.5));
  if(snow){
   for(const l of WALL_LINES)box(white,Math.abs(l.x1-l.x0)||.5,.07,Math.abs(l.z1-l.z0)||.5,ox+(l.x0+l.x1)/2,1.02,oz+(l.z0+l.z1)/2);
   for(const row of GRAVE_ROWS)for(const col of GRAVE_COLS)if(hash(col,row,92)>.35)drift(ox+(col+.5)*C+(hash(col,row,93)-.5),oz+(row+.5)*C+(hash(col,row,94)-.5),.55,.18,col*31+row);
  }else{
   // Rank grass and weeds: along both faces of the wall and round the graves
   WALL_LINES.forEach((l,n)=>{const len=Math.hypot(l.x1-l.x0,l.z1-l.z0),flat=l.z0===l.z1;for(let d=.4,i=0;d<len;d+=1.3,i++){const t=d/len,side=(hash(i,n,95)<.5?-1:1)*(.55+hash(i,n,96)*.35);herb(ox+l.x0+(l.x1-l.x0)*t+(flat?0:side),oz+l.z0+(l.z1-l.z0)*t+(flat?side:0),.22+hash(i,n,97)*.34,i*13+n*101);}});
   for(const row of GRAVE_ROWS)for(const col of GRAVE_COLS)for(let i=0;i<3;i++){const a=hash(col,row,98+i)*6.3,x=ox+(col+.5)*C+Math.cos(a)*1.35,z=oz+(row+.5)*C+Math.sin(a)*1.35;herb(x,z,.18+hash(col,row,101+i)*.24,col*37+row*7+i);}
  }
  return built;
 };
 /** Roofs over the ambit, its beds and its two lindens; the stone itself comes from the model (cloisterView.ts). */
 const buildAmbit=()=>{
  const built=buildCloister(root,{trim,wall,base,wood,iron,soil:earth,dark,glass:lit,flame:glow,water:dim});
  const {x:ox,z:oz}=CLOISTER;
  const cover=snow?own((roof as THREE.MeshStandardMaterial).clone()):roof;if(snow)(cover as THREE.MeshStandardMaterial).color.setHex(0xf0f4fa);
  const on=(side:number,x:number,y:number,z:number)=>{const [a,b]=turned(side,x,z);return [ox+a,y,oz+b] as const;};
  for(let side=0;side<4;side++){
   // Lean-to roof of the walk. On the north it runs up under the library instead of reaching the outer wall
   const [r,h]=side===0?[18.35,5.7]:[22.3,6.15];
   quad(cover,[on(side,-16.15,4.8,-16.15),on(side,16.15,4.8,-16.15),on(side,r,h,-r),on(side,-r,h,-r)]);
   if(side){const [a,,b]=on(side,0,0,-21.7);box(wall,43.8,.66,.45,a,5.83,b,SIDE_TURN[side]);box(top,43.9,.1,.6,a,6.2,b,SIDE_TURN[side]);}
   // The corner has no vault: a flat ceiling closes it
   quad(base,[on(side,-19.6,4.62,-19.6),on(side,-19.6,4.62,-16.4),on(side,-16.4,4.62,-16.4),on(side,-16.4,4.62,-19.6)]);
  }
  // Roof of the library over the north side
  for(const [z0,z1] of [[17.8,20.25],[22.6,20.25]] as const){
   const north=z0>z1,p=[on(0,-21.6,8.72,-z0),on(0,21.6,8.72,-z0),on(0,21.6,9.8,-z1),on(0,-21.6,9.8,-z1)];
   quad(cover,north?[p[1],p[0],p[3],p[2]]:p);
  }
  // Herbs in the beds along the inner edge of the walk; in winter the earth lies bare under patches of snow
  for(let side=0;side<4;side++)for(let i=0;i<28;i++){
   const x=-14.6+i*1.08+(hash(i,side,61)-.5)*.4;if(Math.abs(x)<2.2)continue;
   const [a,,b]=on(side,x,0,-14.9);
   if(!snow)herb(a,b,.22+hash(i,side,62)*.3,i*7+side*53,.06);else if(hash(i,side,63)>.7)drift(a,b,.45,.07,i+side*31);
  }
  if(!snow)for(let i=0;i<6;i++){const a=i*Math.PI/3+.3,x=ox+12+Math.cos(a)*.4,z=oz-12+Math.sin(a)*.4;stick(dim,[ox+12+Math.cos(a)*.3,1.44,oz-12+Math.sin(a)*.3],[x+Math.cos(a)*.3,.58,z+Math.sin(a)*.3],.014);}
  for(const [x,z] of LINDENS)tree(ox+x,oz+z,8.5);
  return built;
 };
 SITES.forEach((s,n)=>{
  const cx=wx(s.x)+s.w*C/2,cz=wz(s.y)+s.h*C/2,ww=s.w*C,hh=s.h*C;
  if(s.style==='found'){
   const some=hash(n,1),low=.35+some*.55;pegs(s);
   around(s,.85,(a,b,c,d,i)=>course(a,b,c,d,n*7+i,low,1.0+hash(n,2)*.9,i===2?Math.floor(ww/2.4):-1));
   if(ww*hh>90){if(ww>hh)course(cx,wz(s.y)+1.2,cx,wz(s.y+s.h)-1.2,n+90,.3,.5);else course(wx(s.x)+1.2,cz,wx(s.x+s.w)-1.2,cz,n+90,.3,.5);}
   if(ww>8&&hh>8){const west=hash(n,4)>.5;scaffold(west?wx(s.x)+2.6:wx(s.x+s.w)-2.6,cz-hh*.12,west?-Math.PI/2:Math.PI/2,Math.min(5,hh*.4));}
   rubble(cx-ww*.18,cz+hh*.16,13,n,Math.min(1.4,hh*.18));timber(cx+ww*.17,cz-hh*.10,hash(n,5)*3);
  }else if(s.style==='yard'){
   const L=wx(s.x)+.5,T=wz(s.y)+.5,R=wx(s.x+s.w)-.5,B=wz(s.y+s.h)-.5,gs=wx(s.x+8),ge=wz(9);
   fence(L,T,R,T);fence(L,T,L,B);fence(L,B,gs,B);fence(gs+6,B,R,B);fence(R,T,R,ge);fence(R,ge+6,R,B);
   for(const [x,z] of [[gs,B],[gs+6,B],[R,ge],[R,ge+6]]){box(wood,.28,1.9,.28,x,.95,z);if(snow)box(white,.32,.07,.32,x,1.93,z);}
   // Threshing floor of beaten clay, stacks and a trough
   {const x=wx(s.x+9)+.4,z=wz(6)+1.6;cyl(earth,3.4,3.5,.06,x,.0,z,14);for(let i=0;i<5;i++)cone(straw,.42,.9,x-3.6+i*.7,.45,z-3.1-(i%2)*.4,7);stick(pale,[x+1.4,.08,z-.8],[x+2.6,.10,z+.7],.04);stick(pale,[x+2.6,.10,z+.7],[x+3.0,.08,z+1.3],.055);}
   for(const [x,z,r] of [[wx(s.x+5)+1.1,wz(7)+1,1.0],[wx(s.x+11)-.2,wz(14)+1.4,1.1]])cone(straw,r,r*1.6,x,r*.8,z,9);
   timber(wx(s.x+14)+.7,wz(14)+1.2,.1,2.2);
  }else if(s.style==='barn'){
   // The granary: stone up to the sill, timber frame above, no thatch yet
   box(wall,ww-1.6,1.5,hh-1.6,cx,.75,cz);box(top,ww-1.4,.14,hh-1.4,cx,1.55,cz);
   for(let i=0;i<=5;i++)for(const k of [-1,1])box(wood,.24,2.8,.24,cx-(ww-2)/2+i*(ww-2)/5,2.9,cz+k*(hh-2)/2);
   for(const k of [-1,1])box(wood,ww-1.6,.24,.26,cx,4.3,cz+k*(hh-2)/2);
   for(let i=0;i<=5;i++){const x=cx-(ww-2)/2+i*(ww-2)/5;for(const k of [-1,1])stick(wood,[x,4.3,cz+k*(hh-1.4)/2],[x,7.2,cz],.10);stick(wood,[x,5.6,cz-2.6],[x,5.6,cz+2.6],.07);}
   box(wood,ww-1.4,.22,.22,cx,7.2,cz);scaffold(cx+2,wz(s.y+s.h)-1.3,0,5,3.0);timber(cx-ww*.3,wz(s.y+s.h)-.9,Math.PI/2,2.6);
   {const x=wx(s.x)+.75;box(dark,.06,1.3,1.1,x+.02,.72,cz);}
  }else if(s.style==='vines'){
   around(s,.4,(a,b,c,d)=>fence(a,b,c,d));
   for(let r=0;r<6;r++){const z=wz(s.y)+2.0+r*2.8;box(earth,ww-3,.14,.8,cx,.05,z);for(const y of [.8,1.3])stick(rope,[wx(s.x)+1.6,y,z],[wx(s.x+s.w)-1.6,y,z],.016);
    for(let i=0;i<20;i++){const x=wx(s.x)+1.8+i*(ww-3.6)/19;cyl(pale,.035,.045,1.6,x,.8,z,5);const lean=(hash(i,r,61)-.5)*.5;stick(wood,[x+.2,0,z],[x+.2+lean*.4,.75,z+.05],.045);stick(wood,[x+.2+lean*.4,.75,z+.05],[x+.9,.85+hash(i,r,62)*.4,z],.022);if(!snow)for(let k=0;k<3;k++)box(k%2?leafy:green,.34,.28,.05,x+.3+k*.35,.95+hash(i,k,63)*.4,z,.3*k);}}
   if(snow)for(let i=0;i<26;i++)drift(wx(s.x)+2+hash(i,1,64)*(ww-4),wz(s.y)+1.5+hash(i,2,64)*(hh-3),.6,.0,i+640);
  }else if(s.style==='pond'){
   // A bank of stones and reeds all round; the dug basin, the water and the sluices are pondView.ts
   const n=26,rx=ww/2-1.1,rz=hh/2-1.1;
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=cx+Math.cos(a)*(rx+.25),z=cz+Math.sin(a)*(rz+.25),q=.3+hash(i,s.w,71)*.35;box(i%3?base:wall,q*1.7,q,q*1.2,x,q*.25,z,a+hash(i,2,71));
    if(i%3===0)for(let k=0;k<4;k++){const px=x-Math.cos(a)*.6+k*.12,pz=z-Math.sin(a)*.6+hash(i,k,72)*.2,y=groundAt(px/C+PLAN.x0,pz/C+PLAN.y0);stick(straw,[px,y,pz],[px+(hash(i,k,73)-.5)*.4,y+.7+hash(i,k,73)*.7,pz],.02);}}
  }else if(s.style==='pit'){
   cyl(base,1.9,2.1,.5,cx,.2,cz,10);cyl(dark,1.5,1.5,.02,cx,.46,cz,10);cone(snow?white:straw,2.5,1.7,cx,1.75,cz,9);for(let i=0;i<4;i++){const a=i*Math.PI/2+.7;cyl(wood,.08,.09,1.1,cx+Math.cos(a)*1.8,.75,cz+Math.sin(a)*1.8,6);}rubble(cx+3,cz+.6,6,911,.6);
  }else if(s.style==='athanor'){
   // A squat brick furnace that nobody tends. Something glows inside
   cyl(wall,1.05,1.3,1.5,cx,.75,cz,10);cyl(trim,1.15,1.15,.14,cx,1.52,cz,10);cyl(wall,.55,.95,.9,cx,2.0,cz,10);cyl(dark,.30,.30,.02,cx,2.46,cz,8);
   box(dark,.10,.55,.6,cx-1.2,.55,cz);box(glow,.06,.36,.42,cx-1.23,.50,cz);box(trim,.2,.14,.8,cx-1.2,.88,cz);rubble(cx+1.4,cz+1.3,9,921,.7);timber(cx+.4,cz-1.9,Math.PI/2,1.8);
   lights.push({x:cx-1.7,y:.6,z:cz,color:0xff8a48,baseIntensity:5,distance:7,phase:2,kind:'sconce'});
  }else if(s.style==='well'){
   cyl(wall,1.25,1.35,.95,cx,.47,cz,12);cyl(dark,1.0,1.0,.03,cx,.96,cz,12);cyl(top,1.34,1.34,.10,cx,.94,cz,12);cyl(dark,.98,.98,.04,cx,1.0,cz,12);
   for(const k of [-1,1])box(wood,.18,2.7,.18,cx+k*1.35,1.35,cz);cyl(pale,.12,.12,2.8,cx,2.05,cz,8,0,0,Math.PI/2);cyl(rope,.17,.17,.5,cx,2.05,cz,8,0,0,Math.PI/2);stick(rope,[cx,2.0,cz+.14],[cx,1.25,cz+.14],.02);cyl(wood,.17,.13,.3,cx,1.15,cz+.14,8);
   const r=snow?white:roof;quad(r,[[cx-1.9,2.6,cz+1.25],[cx+1.9,2.6,cz+1.25],[cx+1.9,3.6,cz],[cx-1.9,3.6,cz]]);quad(r,[[cx+1.9,2.6,cz-1.25],[cx-1.9,2.6,cz-1.25],[cx-1.9,3.6,cz],[cx+1.9,3.6,cz]]);
   box(base,5.2,.10,5.2,cx,.02,cz);
  }else if(s.style==='gate'){
   for(const [x0,y0,w,h] of [[s.x,s.y,s.w,s.h],...(s.more??[])]){const x=wx(x0)+w*C/2-.2,z=wz(y0)+h*C/2,way=z<cz+3?1:-1;box(wall,5.7,7.6,5.5,x,3.8,z);box(base,6.0,.8,5.8,x,.4,z);box(trim,6.0,.22,5.8,x,5.2,z);box(top,6.1,.2,5.9,x,7.65,z);cone(snow?white:roof,4.7,4.0,x,9.7,z,4,Math.PI/4);open(x+2.85,5.6,z,E,.6,1.2,way===1?lit:dark);open(x+2.85,1.6,z,E,.8,1.6,way===1?dim:lit);open(x-2.85,5.6,z,WW,.5,1.1,dim);}
   box(wall,1.7,2.0,g1-g0+.4,inW,4.9,(g0+g1)/2);box(top,2.0,.18,g1-g0+.6,inW,5.98,(g0+g1)/2);for(const z of [g0-.1,g1+.1])box(trim,1.4,4.0,.5,inW,2.0,z);
   lamp(wx(MAIN_GATE.x+3)+.2,2.6,g0-.6,6);lamp(inW-.95,2.6,g0-.7,5);
  }else if(s.style==='ruin'){
   around(s,.7,(a,b,c,d,i)=>course(a,b,c,d,300+i,1.3,3.2,i===2?6:-1));
   const x=wx(s.x+s.w)-.9;box(wall,.9,6.4,2.0,x,3.2,cz-3.2);box(wall,.9,5.4,1.8,x,2.7,cz+3.1);box(wall,.9,1.6,8.2,x,.8,cz);open(x-.46,1.7,cz,WW,2.6,4.2,dim);
   rubble(cx-4,cz+.5,22,41,2.0);rubble(cx+3,cz-1.5,14,42,1.4);tree(cx-1,cz-1,4.6);
  }else if(s.style==='cloister'){
   ambit=buildAmbit();lights.push(...ambit.lights);
  }else if(s.style==='church'){
   church=buildChurch(root,wx(s.x),wz(s.y),[[s.x,s.y,s.w,s.h],...(s.more??[])].map(([px,py,w,h])=>({x:wx(px)-wx(s.x),z:wz(py)-wz(s.y),w:w*C,d:h*C})),snow);
   lights.push(...church.lights);const world=([x0,x1,z0,z1]:readonly [number,number,number,number])=>[wx(s.x)+x0,wz(s.y)+z0,wx(s.x)+x1,wz(s.y)+z1] as const;
   dry=ROOFED.map(world);dryHigh=HIGH_ROOFED.map(world);
   // The crypt under it, in sight down the well of the stair: the floor below counts x-24, y+3.2, z+28
   crypt=buildCryptBelow(root,CHURCH_AT.x+24,.015-FLIGHT.drop,CHURCH_AT.z-28);lights.push(...crypt.lights);
  }else if(s.style==='graves'){
   churchyard=buildChurchyard(s);lights.push(...churchyard.lights);
  }else if(s.style==='beds'){
   around(s,.35,(a,b,c,d)=>fence(a,b,c,d));const herbs=s.id!=='zelna';
   for(let r=0;r<s.h-1;r++){const z=wz(s.y)+2.6+r*((hh-4.4)/(s.h-2));box(earth,ww-3,.24,1.35,cx,.10,z);
    for(let i=0;i<(herbs?26:22);i++){const x=wx(s.x)+2.1+i*((ww-4.2)/(herbs?25:21)),k=.17+hash(i,r,n)*.12;if(hash(i,r,n+3)>.88)continue;
     if(snow&&hash(i,r,n+5)>.5)drift(x,z,k*2.2,.20,i*31+r);else if(herbs)herb(x,z,.24+k*1.1,i*31+r+n,.2);else{const g=new THREE.IcosahedronGeometry(k*1.15,0);g.scale(1,.8,1);pour.add(g,green,x,.30,z,0,i);for(let q=0;q<4;q++)box(leafy,k*1.5,.025,k*1.1,x+Math.cos(q*1.57+i)*k*.9,.27,z+Math.sin(q*1.57+i)*k*.9,-q*1.57-i,0,.45);}}}
   cyl(pale,.04,.04,1.9,wx(s.x)+3,.95,wz(s.y)+1.5,5);box(straw,.75,.55,.3,wx(s.x)+3,1.35,wz(s.y)+1.5);box(pale,1.3,.06,.06,wx(s.x)+3,1.5,wz(s.y)+1.5);
  }else if(s.style==='orchard'){
   around(s,.4,(a,b,c,d)=>fence(a,b,c,d));
   for(let r=0;r<10;r++)for(let i=0;i<6;i++)tree(wx(s.x)+3.2+i*5.8+(hash(i,r,1)-.5),wz(s.y)+3.2+r*5.3+(hash(i,r,2)-.5),3.6+hash(i,r,3)*1.5);
   for(let i=0;i<9;i++){const x=wx(s.x)+3+i*3.5,z=wz(s.y+s.h)-2.1;box(wood,1.0,.35,.8,x,.18,z);cyl(straw,.30,.40,.62,x,.66,z,9);cone(snow?white:straw,.36,.36,x,1.14,z,9);box(dark,.14,.08,.04,x,.46,z-.40);}
  }
  if(s.sign===false)return;
  if(s.style==='pen'){boards.push({s,...shelterBoard(s.id)});return;}
  // The board stands where most people pass
  const sides=[{yaw:N,n:s.w,at:(i:number)=>[s.x+i,s.y-1],p:(i:number)=>[wx(s.x+i)+1.5,wz(s.y)+.12]},{yaw:S,n:s.w,at:(i:number)=>[s.x+i,s.y+s.h],p:(i:number)=>[wx(s.x+i)+1.5,wz(s.y+s.h)-.12]},{yaw:WW,n:s.h,at:(i:number)=>[s.x-1,s.y+i],p:(i:number)=>[wx(s.x)+.12,wz(s.y+i)+1.5]},{yaw:E,n:s.h,at:(i:number)=>[s.x+s.w,s.y+i],p:(i:number)=>[wx(s.x+s.w)-.12,wz(s.y+i)+1.5]}];
  let best:{score:number;x:number;z:number;yaw:number}|null=null;
  for(const side of sides)for(let i=0;i<side.n;i++){const [a,b]=side.at(i),t=tileAt(a,b),own=tileAt(...([[s.x+i,s.y],[s.x+i,s.y+s.h-1],[s.x,s.y+i],[s.x+s.w-1,s.y+i]] as const)[sides.indexOf(side)]);if(t?.kind!=='floor'||own?.site!==s.id)continue;const score=(t.yard==='path'?10:1)-Math.abs(i-(side.n-1)/2)*.5;if(!best||score>best.score){const [x,z]=side.p(i);best={score,x,z,yaw:side.yaw};}}
  if(best)boards.push({s,...best});
 });
 const shelters=buildShelters(root,{wood,iron,straw,white},snow);
 dry=[...dry,...SHELTER_ROOFS];dryHigh=[...dryHigh,...SHELTER_ROOFS];
 const names=boardTexture(boards.map(b=>b.s.name));if(names)textures.push(names);
 const written=own(new THREE.MeshLambertMaterial(names?{map:names}:{color:0x8a6b47}));
 boards.forEach(({x,z,yaw},i)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);for(const k of [-.86,.86])box(wood,.10,1.75,.10,x+k*c,.87,z-k*s,yaw);
  box(wood,2.05,.50,.07,x,1.45,z,yaw);if(snow)box(white,2.05,.05,.14,x,1.73,z,yaw);
  const g=new THREE.PlaneGeometry(1.96,.44),uv=g.attributes.uv;for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1-uv.getY(j))/boards.length);
  pour.add(g,written,x+s*.045,1.45,z+c*.045,0,yaw);
 });
 // Cloister garden: four raised beds, herbs, a low hedge with two openings
 for(const [bx0,by0,bw,bh] of GARDEN_BEDS){
  const w=bw*C-1.0,d=bh*C-1.0,x=wx(bx0)+bw*C/2,z=wz(by0)+bh*C/2;box(earth,w,.34,d,x,.15,z);for(const k of [-1,1]){box(base,w+.4,.42,.26,x,.21,z+k*(d/2+.06));box(base,.26,.42,d+.4,x+k*(w/2+.06),.21,z);}
  const nx=Math.round(w/1.0),nz=Math.round(d/1.0),mid0=bx0===-1&&by0===12;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const k=.15+hash(i,j,bx0+by0)*.14,px=x-w/2+(i+.5)*w/nx,pz=z-d/2+(j+.5)*d/nz;if(mid0&&Math.hypot(px-x,pz-wz(12)-1.5)<1.5)continue;if(snow&&hash(i,j,by0+3)>.62)drift(px,pz,k*2.6,.31,i*17+j);else herb(px,pz,.26+k*1.1,i*17+j*5+bx0+by0*3+40,.3);}
  // The old garden well stands in the middle bed
  if(mid0){const q=wz(12)+1.5;cyl(wall,.95,1.05,.9,x,.45,q,10);cyl(dark,.72,.72,.02,x,.92,q,10);cyl(top,1.02,1.02,.10,x,.90,q,10);cyl(dark,.72,.72,.03,x,.955,q,10);for(const k of [-1,1])box(wood,.14,1.5,.14,x+k*.9,1.6,q);box(wood,2.1,.14,.16,x,2.35,q);stick(rope,[x,2.3,q],[x,1.0,q],.02);}
 }
 // Every square of hedge, the garden's own and whatever was planted in the editor, runs along its neighbours
 const hedge=(i:number,j:number)=>map.tiles[j]?.[i]?.yard==='hedge';
 for(let j=0;j<map.height;j++)for(let i=0;i<map.width;i++){if(!hedge(i,j))continue;const x=i+PLAN.x0,y=j+PLAN.y0,along=(hedge(i,j-1)||hedge(i,j+1))&&!(hedge(i-1,j)||hedge(i+1,j)),cx=wx(x)+1.5,cz=wz(y)+1.5;
  if(along){box(green,.80,.72,3.02,cx,.36,cz);for(let k0=0;k0<34;k0++){const k=.16+hash(k0,y,2)*.17;box(k0%3?green:leafy,k,k,k,cx+(k0%2?1:-1)*(.38+hash(k0,y,5)*.08),.14+hash(k0,y,4)*.72,cz-1.4+hash(k0,y,3)*2.8,hash(k0,y,6)*2);}if(snow)for(let k0=0;k0<5;k0++)drift(cx+(hash(k0,y,7)-.5)*.3,cz-1.2+k0*.6,.42,.70,k0+y*9);continue;}
  box(green,3.02,.72,.80,cx,.36,cz);for(let i=0;i<34;i++){const k=.16+hash(i,x,2)*.17;box(i%3?green:leafy,k,k,k,cx-1.4+hash(i,x,3)*2.8,.14+hash(i,x,4)*.72,cz+(i%2?1:-1)*(.38+hash(i,x,5)*.08),hash(i,x,6)*2);}if(snow)for(let i=0;i<5;i++)drift(cx-1.2+i*.6,cz+(hash(i,x,7)-.5)*.3,.42,.70,i+x*9);}
 // The free plot is pegged out
 {const a=wx(RESERVE.x)+.4,b=wz(RESERVE.y)+.4,c=wx(RESERVE.x+RESERVE.w)-.4,d=wz(RESERVE.y+RESERVE.h)-.4;for(const [x,z] of [[a,b],[c,b],[c,d],[a,d]])cyl(pale,.05,.05,.8,x,.4,z,5);}
 const ponds=buildPonds({root,snow,water,own,grows,textures,wood,pale,iron,stone:base,white,straw,box:(m,w,h,d,x,y,z,ry,rx,rz)=>box(m,w,h,d,x,y,z,ry,rx,rz),stick});
 pour.into(root);
 // Forest and arboretum keep their own trees, rocks and trails. They take the longest to grow, so they are kept between visits
 const {x0,y0,x1,y1}=WOODS,planted=map.tiles.slice(y0-PLAN.y0,y1-PLAN.y0+1).map(r=>r.slice(x0-PLAN.x0,x1-PLAN.x0+1));
 const of=JSON.stringify(planted.map(r=>r.map(t=>[t.kind,t.silva])));
 if(kept?.snow!==snow||kept.of!==of){
  // Replanted in the editor or snowed over: the old trees are let go of
  kept?.part.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();for(const x of [m.material].flat())x?.dispose();(o.userData.silvaTextures as THREE.Texture[]|undefined)?.forEach(t=>t.dispose());});
  const part=new THREE.Group();part.position.set(wx(x0),0,wz(y0));
  const cut:FloorMap={...map,width:x1-x0+1,height:y1-y0+1,tiles:planted,explored:[]};
  kept={snow,of,part,woods:buildSilvaForest(part,cut,{within:true,snow,zone:x=>x<7?'a':x<14?'b':'c'})};
 }
 const {part,woods}=kept!;root.add(part);
 let shown=false;
 return {lights,update:(time,x,z,wet,inside,now,state,sunk,frost,eye)=>{
  ponds.update(time,state,sunk,frost);ambit?.update(x,z);churchyard?.update(x,z);church?.update(x,z,eye);shelters.update(x,z);
  crypt?.update(stairDistance(x,z)<CRYPT_NEAR,stairUnder(PRECINCT,x,z)/FLIGHT.drop);
  woods?.update(time,x-part.position.x,z-part.position.z,wet&&!snow,inside);
  water.offset.set((time*.035)%1,Math.sin(time*.4)*.01);
  const to=gateOpen(now)?Math.PI/2:0;for(const {leaf,way} of leaves)leaf.rotation.y+=(to*way-leaf.rotation.y)*(shown?.06:1);shown=true;
 },daylight:day=>church?.daylight(day),church:()=>({under:church?.under()??0,seen:!!church?.seen(),dry,high:dryHigh}),dispose:()=>{ambit?.dispose();churchyard?.dispose();church?.dispose();crypt?.dispose();shelters.dispose();part.removeFromParent();textures.forEach(t=>t.dispose());extra.forEach(m=>m.dispose());}};
}
