import type {TitleAtmosphere} from '../titleAtmosphere';
import {createSpiderWeb} from '../spiderWeb';
import {chunkEnemies} from './populate';
import {getChunk} from './worldStore';
import {firesInChunk,fireRemaining} from '../caveFire';
import * as THREE from 'three';
import {makeMatte} from '../matteMaterial';
import {TorchWetReflection,wetRockMask} from '../torchWetReflection';
import {createCaveSurface} from './caveStoneArt';
import {createContactShadowTexture} from '../gothicVaultGeo';
import {DungeonSpriteAtlas,type DungeonSprite} from '../dungeonSprites';
import type {GameState} from '../types';
import {CHUNK,TILE_METERS,chunkOf,chunkKey,hash32,caveChunk,VECTORS} from './coords';
import {getTile,neighborhood} from './worldStore';
import {LANDMARKS} from './caveData';
import {chunkRelief,isCaveExcavation,isCaveRelief} from './caveRelief';
import {caveReliefTriangles} from './caveReliefMesh';
import {worldLayout,isRoom,roomAnchor,LAYOUT_NAMES} from './worldLayout';
import {CaveLifeRenderer,type LifeAnchor,type LifeNode} from './caveLife';
import {ecologyAnchors} from './caveEcology';
import {chunkForage,forageGrowth} from './caveForage';
import {CaveEcologyRenderer,type EcologyNode} from './caveEcologyRenderer';
import {recipeOf} from './recipe';
import {recipeLights} from './recipeLights';
import {CAVE_SKYLIGHT,CAVE_HIGH_DOOR,skylightShape,createCaveDaylight,type CaveDaylightNode} from './caveDaylight';
import {makeRoofSampler,visualProfile,visualStyle,caveStyleName,CAVE_VISUAL_PROFILES,smooth01,caveContactShade} from './caveAppearance';
import {decorateRelief} from './caveReliefDecor';
import {createCaveSpring,type CaveSpring} from './caveSpring';
import {chunkSprings} from './caveSprings';
import {createWallSpring,type WallSpring} from './caveSpringProps';
import type {DripSplash} from '../audio/events';
import {CAVE_CAMP} from './caveRelief';
import {karstForms,basinAt} from './caveKarst';
import {karstTriangles,karstPropTriangles,type KarstTriangle} from './caveKarstMesh';
import {silvaTexture} from '../silvaRenderer';

export interface CaveLight{x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce';}
interface Node{group:THREE.Group;signature:string;cx:number;cy:number;geometry:THREE.BufferGeometry;karstGeometry?:THREE.BufferGeometry;props:THREE.InstancedMesh[];lights:CaveLight[];life:LifeNode|null;ecology:EcologyNode|null;spiderWeb?:ReturnType<typeof createSpiderWeb>;daylight?:CaveDaylightNode;spring?:CaveSpring;fonts:WallSpring[]}
type Point=[number,number,number];
type Surface='floor'|'roof'|'wall'|'water'|'ledge'|'void';
const S=TILE_METERS,NOISE=0x9ca7;
const unit=(x:number,y:number,z:number)=>hash32(NOISE,Math.round(x*8),Math.round(y*8),Math.round(z*8))/4294967296;
const isOpenTile=(t:ReturnType<typeof getTile>)=>Boolean(t&&t.kind!=='wall'&&t.kind!=='fixture');

/** Discrete brightness bands + 4x4 Bayer dithering + subtle cool shadow shift on native pixel grid. */
function applyCavePixelLightRamp<T extends THREE.MeshStandardMaterial>(mat:T):T{
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   vec3 nocturnaColor = gl_FragColor.rgb;
   float lum = dot(nocturnaColor, vec3(0.2126, 0.7152, 0.0722));
   vec2 p4 = mod(floor(gl_FragCoord.xy), 4.0);
   vec2 lo = mod(p4, 2.0);
   vec2 hi = floor(p4 * 0.5);
   float bayer = (4.0 * mod(lo.x * 2.0 + lo.y * 3.0, 4.0) + mod(hi.x * 2.0 + hi.y * 3.0, 4.0) + 0.5) / 16.0 - 0.5;
   float levels = 24.0;
   float band = floor(lum * levels + 0.5 + bayer * 0.95) / levels;
   vec3 graded = nocturnaColor * mix(1.0, band / max(lum, 0.025), 0.56);
   float shadowMask = smoothstep(0.26, 0.03, lum);
   graded = mix(graded, graded * vec3(0.86, 0.94, 1.14), shadowMask * 0.45);
   gl_FragColor.rgb = clamp(graded, 0.0, 1.0);
  `);
 };
 mat.customProgramCacheKey=()=>'nocturna-light-ramp-v2';
 return mat;
}

/** Procedural pixel-art diffuse + normal maps with edge AO for 3D cave props (timber, iron, chalk, fabric). */
function makePropPixelSurface(kind:'wood'|'iron'|'fabric'|'chalk'){
 const n=64,col=new Uint8Array(n*n*4),rel=new Float32Array(n*n),norm=new Uint8Array(n*n*4);
 const wrap=(v:number)=>((v%n)+n)%n;
 const pr=(x:number,y:number,s=0)=>hash32(0x50726f70+s,x,y,kind.charCodeAt(0))/4294967296;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,o=i*4;
  const edge=Math.min(x,y,n-1-x,n-1-y);
  const bevel=Math.min(1,edge/3.2);
  const borderAO=edge<=1?0.52:edge===2?0.78:1.0;
  let lum=205,h=0.55;
  if(kind==='wood'){
   const drift=Math.sin(y*0.16)*2.1;
   const vein=pr(Math.floor(x/2+drift),0,11);
   const fine=pr(x>>1,y>>1,23);
   const grain=Math.round(((vein-0.5)*56+(fine-0.5)*24)/10)*10;
   const check=vein<0.12&&fine>0.32;
   const plankSeam=x%16===0||x%16===15;
   lum=202+grain-(check?76:0)-(plankSeam?64:0);
   h=0.56+(vein-0.5)*0.22-(check?0.36:0)-(plankSeam?0.34:0);
  }else if(kind==='iron'){
   const pit=Math.round((pr(x>>1,y>>1,31)-0.5)*56/8)*8;
   const scratch=pr(x,y>>2,41)<0.07?-26:0;
   const rivet=edge===4&&(x===4||x===n-5||y===4||y===n-5)?36:0;
   lum=210+pit+scratch+rivet;
   h=0.54+pit*0.006+(scratch?-0.16:0)+(rivet?0.32:0);
  }else if(kind==='fabric'){
   const weave=((x+y)&1)?14:-14;
   const fold=Math.round((Math.sin(y*0.34)*22+(pr(x>>1,y>>1,53)-0.5)*24)/8)*8;
   lum=208+weave+fold;
   h=0.52+(weave+fold)*0.006;
  }else{
   const rough=Math.round((pr(x>>1,y>>1,67)-0.5)*48/8)*8;
   const chip=pr(x>>2,y>>2,71)<0.10?-34:0;
   lum=214+rough+chip;
   h=0.55+rough*0.007+(chip?-0.24:0);
  }
  const v=Math.max(42,Math.min(248,Math.round(lum*borderAO)));
  col[o]=v;col[o+1]=kind==='wood'?Math.max(40,v-2):v;col[o+2]=kind==='wood'?Math.max(36,v-8):v;col[o+3]=255;
  rel[i]=Math.max(0,Math.min(1,h*bevel));
 }
 const at=(x:number,y:number)=>rel[wrap(y)*n+wrap(x)];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const dx=(at(x-1,y)-at(x+1,y))*1.15,dy=(at(x,y+1)-at(x,y-1))*1.15;
  const l=Math.hypot(dx,dy,1),o=(y*n+x)*4;
  norm[o]=128+127*dx/l;norm[o+1]=128+127*dy/l;norm[o+2]=128+127/l;norm[o+3]=255;
 }
 const mk=(bytes:Uint8Array)=>{
  const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;
  t.minFilter=THREE.NearestMipmapLinearFilter;t.generateMipmaps=true;
  t.colorSpace=THREE.NoColorSpace;t.needsUpdate=true;return t;
 };
 return {map:mk(col),normalMap:mk(norm)};
}

function computeSmoothNormals(positions:number[]):Float32Array{
 const n=positions.length,out=new Float32Array(n);
 const faceNormals=new Float32Array(n/3);
 const groups=new Map<string,[number,number,number][]>();
 const key=(x:number,y:number,z:number)=>`${Math.round(x*500)},${Math.round(y*500)},${Math.round(z*500)}`;
 for(let i=0,fi=0;i<n;i+=9,fi+=3){
  const ax=positions[i],ay=positions[i+1],az=positions[i+2];
  const e1x=positions[i+3]-ax,e1y=positions[i+4]-ay,e1z=positions[i+5]-az;
  const e2x=positions[i+6]-ax,e2y=positions[i+7]-ay,e2z=positions[i+8]-az;
  const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
  const len=Math.hypot(nx,ny,nz)||1,ux=nx/len,uy=ny/len,uz=nz/len;
  faceNormals[fi]=ux;faceNormals[fi+1]=uy;faceNormals[fi+2]=uz;
  for(let v=0;v<9;v+=3){
   const k=key(positions[i+v],positions[i+v+1],positions[i+v+2]);
   let list=groups.get(k);
   if(!list){list=[];groups.set(k,list);}
   let target=list.find(g=>{
    const gl=Math.hypot(g[0],g[1],g[2])||1;
    return (g[0]*ux+g[1]*uy+g[2]*uz)/gl>=-0.1;
   });
   if(!target){target=[0,0,0];list.push(target);}
   target[0]+=nx;target[1]+=ny;target[2]+=nz;
  }
 }
 for(let i=0,fi=0;i<n;i+=9,fi+=3){
  const ux=faceNormals[fi],uy=faceNormals[fi+1],uz=faceNormals[fi+2];
  for(let v=0;v<9;v+=3){
   const list=groups.get(key(positions[i+v],positions[i+v+1],positions[i+v+2]))!;
   let best=list[0],bestDot=-2;
   for(const g of list){
    const gl=Math.hypot(g[0],g[1],g[2])||1;
    const d=(g[0]*ux+g[1]*uy+g[2]*uz)/gl;
    if(d>bestDot){bestDot=d;best=g;}
   }
   const bl=Math.hypot(best[0],best[1],best[2])||1;
   out[i+v]=best[0]/bl;out[i+v+1]=best[1]/bl;out[i+v+2]=best[2]/bl;
  }
 }
 return out;
}


/** Roof contours use a two-tile halo, including diagonals at the corners. A patch
 * anywhere in that halo must invalidate the neighbor mesh, even beyond one row.
 */
function signature(state:GameState,cx:number,cy:number):string{
 const changes=state.world.changes;
 const own=changes[chunkKey(cx,cy)]??{};
 let s=JSON.stringify(own);
 s+='|fires:'+firesInChunk(state,cx,cy).map(f=>[f.x,f.y,f.stage,fireRemaining(state,f)>0?1:0].join(':')).join(';');
 // Only a stage transition invalidates a loaded mesh, never every clock tick.
 if(Object.values(own).some(p=>p.forageTaken))s+='|growth:'+chunkForage(state,cx,cy).map(a=>forageGrowth(state,a.kind,own[a.index])).join(',');
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy)continue;
  const other=changes[chunkKey(cx+dx,cy+dy)];if(!other)continue;
  const edge=Object.entries(other).filter(([i])=>{
   const x=+i%CHUNK,y=Math.floor(+i/CHUNK);
   return (dx===0|| (dx<0?x>=CHUNK-2:x<2))&&(dy===0||(dy<0?y>=CHUNK-2:y<2));
  });
  if(edge.length)s+='|'+dx+','+dy+':'+JSON.stringify(edge);
 }
 return s;
}
/** Repeating low-contrast ripples on the water surface; no extra animated lights. */
function makeWaterTexture():THREE.DataTexture{
 const n=64,bytes=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=2*Math.PI*x/n,b=2*Math.PI*y/n,r=Math.sin(b*5+.6*Math.sin(a*3))+Math.sin(a*4+b*2)*.48;
  const lum=Math.max(85,Math.min(255,187+r*25)),i=(y*n+x)*4;
  bytes[i]=lum;bytes[i+1]=lum;bytes[i+2]=lum;bytes[i+3]=255;
 }
 const tex=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}

/** Shared instanced volume in place of a crossed cutout. Keep the original prop
 * positions/scales, and the same mat pixel density as the cave wall. */
function karstPropGeometry(kind:'dripstone'|'rubble'){
 const p:number[]=[],uv:number[]=[],col:number[]=[];
 for(const t of karstPropTriangles(kind)){
  const k=t.surface==='calcite'?1.08:1;for(const v of [t.a,t.b,t.c]){p.push(...v);col.push(t.shade*t.tint[0]*k,t.shade*t.tint[1]*k,t.shade*t.tint[2]*k);}
  uv.push(...t.uv);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
export class CaveChunkRenderer{
 readonly root=new THREE.Group();
 private readonly nodes=new Map<string,Node>();
 // Always two light slots, regardless of which authored chunks are streamed
 // or their strength. Never change the shader's spotlight/point-light count.
 private readonly apertureSpot=new THREE.SpotLight(0xffcb69,0,20,.14,.71,2);
 private readonly apertureBounce=new THREE.PointLight(0xffcb69,0,4.8,2);
 private readonly apertureRig=new THREE.Group();
 get daylightGroups(){return Array.from(this.nodes.values()).flatMap(n=>n.daylight?[n.daylight.group]:[]);}

 private readonly lifeRenderer=new CaveLifeRenderer();
 private readonly ecologyRenderer=new CaveEcologyRenderer();
 private readonly surfaceArt=[createCaveSurface('floor'),createCaveSurface('wall'),createCaveSurface('roof')];
 private readonly karstFloraArt=['moss','green','bark','leaves'].map(silvaTexture);
 private readonly karstFloraMats=this.karstFloraArt.map(map=>makeMatte(applyCavePixelLightRamp(new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:1,metalness:0}))));
 private readonly woodSurface=makePropPixelSurface('wood');
 private readonly ironSurface=makePropPixelSurface('iron');
 private readonly chalkSurface=makePropPixelSurface('chalk');
 private readonly fabricSurface=makePropPixelSurface('fabric');
 private readonly waterTex=makeWaterTexture();
 private readonly shadowTex=createContactShadowTexture();
 private readonly shadowGeo=(()=>{const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g;})();
 private readonly shadowMat=new THREE.MeshBasicMaterial({map:this.shadowTex,color:0x05050a,transparent:true,opacity:0.72,depthWrite:false});
 private readonly rockMats=this.surfaceArt.map(a=>makeMatte(applyCavePixelLightRamp(new THREE.MeshStandardMaterial({vertexColors:true,...a,normalScale:new THREE.Vector2(.68,.68),roughness:1,metalness:0,side:THREE.DoubleSide}))));
 private readonly waterMat=makeMatte(applyCavePixelLightRamp(new THREE.MeshStandardMaterial({vertexColors:true,map:this.waterTex,roughness:1,metalness:0,emissive:0x10292e,emissiveIntensity:.19,side:THREE.DoubleSide})));
 private readonly cutouts=new DungeonSpriteAtlas();
 private readonly stalagmiteGeo=karstPropGeometry('dripstone');
 private readonly rubbleGeo=karstPropGeometry('rubble');
 private readonly boneGeo=this.cutouts.geometry(true,'bone');
 private readonly markerGeo=new THREE.BoxGeometry(.8,.55,.55);
 private readonly wickGeo=this.cutouts.geometry(true,'fire');
 private readonly mineralGeo=new THREE.OctahedronGeometry(.28);
 private readonly fungusGeo=this.cutouts.geometry(true,'mushroom');
 private readonly rockPropMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,map:this.surfaceArt[1].map,normalMap:this.surfaceArt[1].normalMap,normalScale:new THREE.Vector2(.65,.65),roughness:1});
 private readonly markerMat=new THREE.MeshStandardMaterial({color:0x98764d,roughness:1,...this.woodSurface,normalScale:new THREE.Vector2(.78,.78)});
 private readonly ironMat=new THREE.MeshStandardMaterial({color:0x666b69,roughness:.57,metalness:.42,...this.ironSurface,normalScale:new THREE.Vector2(.75,.75)});
 private readonly mineralMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.48,metalness:.12,flatShading:true});
 private readonly chalkMat=new THREE.MeshStandardMaterial({color:0xe5dac0,roughness:.9,emissive:0x291e0a,...this.chalkSurface,normalScale:new THREE.Vector2(.65,.65)});
 private readonly fungusMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,emissive:0x222d1b,emissiveIntensity:.3,flatShading:true});
 private readonly fabricMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,...this.fabricSurface,normalScale:new THREE.Vector2(.65,.65)});
 private worldId='';
 private disposed=false;
 private lastBuilt=0;
 get count(){return this.nodes.size;}
 get lights(){return Array.from(this.nodes.values()).flatMap(n=>n.lights);}
 get diagnostics(){return {chunks:this.count,meshBuilds:this.lastBuilt,keys:[...this.nodes.keys()],ambientLife:[...this.nodes.values()].reduce((n,c)=>n+(c.life?.count??0),0),ecology:[...this.nodes.values()].reduce((n,c)=>n+(c.ecology?.count??0),0)};}
 constructor(reflection=new TorchWetReflection()){this.root.name='Subterra/chunks';
  this.apertureRig.name='shared aperture lighting';
  this.apertureSpot.name='steady daylight';this.apertureBounce.name='aperture bounce';
  this.apertureRig.add(this.apertureSpot,this.apertureSpot.target,this.apertureBounce);

  reflection.bind(this.rockMats[0],'dampRock');reflection.bind(this.rockMats[1],'dampRock');reflection.bind(this.waterMat,'caveWater');
  for(const mat of [this.rockPropMat,this.markerMat,this.ironMat,this.mineralMat,this.chalkMat,this.fungusMat,this.fabricMat])makeMatte(applyCavePixelLightRamp(mat));
 }
 ready(state:GameState,x:number,y:number):boolean{
  return this.worldId===`${state.world.seed}:${state.world.generatorVersion}`&&this.nodes.has(chunkKey(chunkOf(x),chunkOf(y)));
 }
 private free(key:string){const n=this.nodes.get(key);if(!n)return;
  this.root.remove(n.group);n.life?.dispose();n.ecology?.dispose();n.spiderWeb?.dispose();n.daylight?.dispose();n.spring?.dispose();for(const f of n.fonts)f.dispose();n.geometry.dispose();n.karstGeometry?.dispose();for(const mesh of n.props)mesh.dispose();this.nodes.delete(key);
 }
 clear(){for(const key of [...this.nodes.keys()])this.free(key);this.worldId='';this.apertureSpot.intensity=0;this.apertureBounce.intensity=0;}
 /** One complete chunk build per invocation/frame. Floor, wall, roof and water use
  * at most four material groups on the SAME merged mesh; props remain instanced.
  */
 /** Somebody has just hit the pool. */
 splash(x:number,z:number,timeSec:number):void{for(const node of this.nodes.values())node.spring?.splash(x,z,timeSec);}
 private drops:DripSplash[]=[];
 /** Drops that have struck the bowl of a dripping spring since the last asking. */
 drainDrops():DripSplash[]{return this.drops.splice(0);}
 update(state:GameState,timeSec=0,camX?:number,camZ?:number,atmosphere?:TitleAtmosphere):void{
  if(this.disposed)return;
  const id=`${state.world.seed}:${state.world.generatorVersion}`;
  if(this.worldId!==id){this.clear();this.worldId=id;}
  const desired=neighborhood(state.x,state.y),cx=chunkOf(state.x),cy=chunkOf(state.y);
  const foe=state.enemies.find(e=>e.id===state.activeEnemyId&&e.floor===3);
  const wanted=new Set(desired.map(d=>d.key));if(foe)wanted.add(chunkKey(chunkOf(foe.x),chunkOf(foe.y)));
  for(const key of [...this.nodes.keys()])if(!wanted.has(key))this.free(key);
  const [dx,dy]=VECTORS[state.dir];
  const priority=(x:number,y:number)=>x===cx&&y===cy?-100:(Math.abs(x-cx)+Math.abs(y-cy))*10-((x-cx)*dx+(y-cy)*dy)*3;
  desired.sort((a,b)=>priority(a.cx,a.cy)-priority(b.cx,b.cy)||a.cy-b.cy||a.cx-b.cx);
  for(const c of desired){
   const sig=signature(state,c.cx,c.cy);
   if(this.nodes.get(c.key)?.signature===sig)continue;
   const node=this.build(state,c.cx,c.cy,sig);this.free(c.key);this.nodes.set(c.key,node);this.root.add(node.group);this.lastBuilt++;break;
  }
  if(!this.apertureRig.parent)this.root.add(this.apertureRig);
  this.waterTex.offset.set(Math.sin(timeSec*.31)*.016,Math.cos(timeSec*.23)*.012);
  const viewX=camX??(state.x+.5)*S,viewZ=camZ??(state.y+.5)*S;
  for(const node of this.nodes.values())node.spring?.update(timeSec);
  for(const node of this.nodes.values())if(node.fonts.length&&Math.max(Math.abs(node.cx-cx),Math.abs(node.cy-cy))<=1)for(const f of node.fonts)f.update(timeSec);
  // Update only nearby chunk animation; the same shared instance buffers are reused.
  for(const node of this.nodes.values())if(node.life||node.ecology||node.daylight){
   const minX=node.cx*CHUNK,maxX=minX+CHUNK,minY=node.cy*CHUNK,maxY=minY+CHUNK;
   const dx=Math.max(minX-state.x,0,state.x-maxX),dy=Math.max(minY-state.y,0,state.y-maxY);
   if(dx*dx+dy*dy<=144){node.life?.update(timeSec,viewX,viewZ);node.ecology?.update(timeSec,viewX,viewZ);}
  }
  // The apertures are 55m apart, their actual light radii do not overlap.
  // Choose the closest landing, not a visibility/frustum test (which would
  // make the light pop when turning the camera away from its source).
  let nearest:CaveDaylightNode|undefined,best=Infinity;
  for(const n of this.nodes.values())if(n.daylight){
   const d=n.daylight,[x,,z]=d.spec.landing,dist=(viewX-x)**2+(viewZ-z)**2;
   d.update(timeSec,atmosphere,dist<26*26);
   if(dist<best){nearest=d;best=dist;}
  }
  const spot=this.apertureSpot,bounce=this.apertureBounce;
  if(nearest){
   const d=nearest;spot.position.copy(d.source);spot.target.position.set(...d.spec.landing);
   spot.angle=d.angle;spot.distance=d.range;spot.color.copy(d.color);spot.intensity=d.intensity;
   bounce.position.copy(d.bouncePosition);bounce.distance=d.bounceRange;bounce.color.copy(d.color);bounce.intensity=d.bounceIntensity;
  }else{spot.intensity=0;bounce.intensity=0;}
 }
 private build(state:GameState,cx:number,cy:number,sig:string):Node{
  const group=new THREE.Group();group.name='Cave '+chunkKey(cx,cy);group.position.set(cx*CHUNK*S,0,cy*CHUNK*S);
  const seed=state.world.seed,version=state.world.generatorVersion,style=visualStyle(seed,cx,cy,version),profile=CAVE_VISUAL_PROFILES[style],authored=caveChunk(cx,cy);
  const layout=version>=2&&!authored?worldLayout(seed,cx,cy,version):null;
  const anchor=layout&&isRoom(layout)?roomAnchor(layout):null;
  group.userData.visualStyle=style;group.userData.visualLabel=layout?LAYOUT_NAMES[layout]:caveStyleName[style];group.userData.layout=layout;
  const surface=()=>({positions:[] as number[],colors:[] as number[],uv:[] as number[],wet:[] as number[]});
  const strata=[surface(),surface(),surface()];
  const waterPos:number[]=[],waterColors:number[]=[],waterUv:number[]=[],waterWet:number[]=[];
  const ox=cx*CHUNK*S,oz=cy*CHUNK*S,color=new THREE.Color();
  // Only 20×20 tile reads; avoids repeatedly touching the global LRU during mesh construction.
  const pad=2,side=CHUNK+2*pad,gridX=cx*CHUNK-pad,gridY=cy*CHUNK-pad;
  const grid=Array.from({length:side*side},(_,i)=>getTile(state,gridX+i%side,gridY+Math.floor(i/side)));
  const tileAt=(x:number,y:number)=>{
   const lx=x-gridX,ly=y-gridY;
   return lx>=0&&lx<side&&ly>=0&&ly<side?grid[ly*side+lx]:getTile(state,x,y);
  };
  const open=(x:number,y:number)=>isOpenTile(tileAt(x,y));
  const roof=makeRoofSampler(seed,open,version);
  // Seeded choices use immutable base cells: marking a tile with chalk never
  // causes the surrounding rocks to jump on a later chunk rebuild. Skip a
  // form only if its actual tile has been replaced by non-floor geometry.
  const base=getChunk(state.world,cx,cy).tiles;
  const karstTile=(x:number,y:number)=>authored?tileAt(x,y):base[(y-cy*CHUNK)*CHUNK+x-cx*CHUNK];
  // FONS: the springs of this stretch; the rock stands back where one comes out and nothing grows over it
  const springs=chunkSprings(state,cx,cy),niches=new Set(springs.map(f=>f.x+','+f.y+','+f.dir));
  const karst=karstForms(seed,version,cx,cy,karstTile,roof).filter(f=>(authored||tileAt(f.tx,f.ty)?.kind==='floor')&&!springs.some(o=>o.x===f.tx&&o.y===f.ty));
  const cutouts=karst.filter(f=>f.kind==='basin');
  // Only the two fixed upper halls. Old saves and either generation version
  // receive the same landmark; edited/blocked cells safely retain ordinary rock.
  const recipe=recipeOf(seed,version),lit=recipeLights(seed,version,cx,cy,base,roof);
  const shaftAt=authored?(cx===CAVE_SKYLIGHT.cx&&cy===CAVE_SKYLIGHT.cy?CAVE_SKYLIGHT:undefined):lit.skylight;
  const shaft=shaftAt&&open(shaftAt.tx,shaftAt.ty)?skylightShape(roof,shaftAt):undefined;
  const door=cx===CAVE_HIGH_DOOR.cx&&cy===CAVE_HIGH_DOOR.cy&&
   open(CAVE_HIGH_DOOR.tx,CAVE_HIGH_DOOR.ty)&&!open(CAVE_HIGH_DOOR.tx,CAVE_HIGH_DOOR.ty-1)&&
   [0,.5,1].every(k=>roof((CAVE_HIGH_DOOR.tx+k)*S,CAVE_HIGH_DOOR.ty*S)>CAVE_HIGH_DOOR.top+.22);
  const materialProfile=new Map<string,ReturnType<typeof visualProfile>>();
  const at=(x:number,z:number)=>{
   const key=Math.round(x*8)+','+Math.round(z*8);let p=materialProfile.get(key);
   if(!p){p=visualProfile(seed,x/S,z/S,version);materialProfile.set(key,p);}return p;
  };
  /** Where the wall being laid is wet from a spring: the foot of the water, or nothing. */
  let soak:[number,number]|null=null;
  const vertex=(v:Point,kind:Surface,form?:KarstTriangle,idx=0)=>{
   const {positions,colors,uv,wet}=strata[kind==='roof'?2:kind==='wall'||kind==='ledge'||kind==='void'?1:0];
   positions.push(v[0]-ox,v[1],v[2]-oz);
   if(form)uv.push(form.uv[idx*2],form.uv[idx*2+1]);else if(kind==='wall')uv.push((v[0]+v[2])*.17,v[1]*.17);else uv.push(v[0]*.17,v[2]*.17);
   const p=at(v[0],v[2]),rgb=kind==='void'?[3,6,7]:kind==='water'?[65,94,98]:kind==='floor'?p.floor:kind==='roof'?p.roof:kind==='ledge'?p.wall:p.wall;
   const n=unit(v[0],v[1],v[2]),shade=kind==='void'?1:caveContactShade(kind,v[0],v[1],v[2],open);
   color.setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace).multiplyScalar((.94+n*.12)*shade*(v[1]<0?.48+.52*Math.exp(v[1]/4):1));
   if(form){const calcite=form.surface==='calcite'?1.30:1; color.r*=calcite*form.shade*form.tint[0];color.g*=calcite*form.shade*form.tint[1];color.b*=calcite*.96*form.shade*form.tint[2];}
   // the rock a spring has run over is darker, and it glints
   const soaked=soak?Math.max(0,1-Math.hypot(v[0]-soak[0],(v[1]-1.1)*.8,v[2]-soak[1])/1.55):0;
   if(soaked)color.multiplyScalar(1-.34*soaked);
   colors.push(color.r,color.g,color.b);wet.push(kind==='void'?0:Math.max(soaked,wetRockMask(p.damp,kind,v[1])));
  };
  const face=(p:Point,q:Point,r:Point,s:Point,kind:Surface)=>{for(const v of [p,q,r,p,r,s])vertex(v,kind);};
  const top=(x:number,z:number):Point=>[x,roof(x,z),z];
  const waterTriangle=(p:Point,q:Point,r:Point,shallow:boolean)=>{
   for(const v of [p,q,r]){
    waterPos.push(v[0]-ox,v[1],v[2]-oz);waterUv.push(v[0]*.26,v[2]*.26);
    const n=unit(v[0],0,v[2]);color.setHex(shallow?0x476d6f:0x467c85).multiplyScalar(.82+n*.32);waterColors.push(color.r,color.g,color.b);waterWet.push(shallow?.65:1);
   }
  };
  const waterQuad=(x0:number,z0:number,x1:number,z1:number)=>{
   const y=.023,a:Point=[x0,y,z0],b:Point=[x1,y,z0],c:Point=[x1,y,z1],d:Point=[x0,y,z1];
   waterTriangle(a,c,b,false);waterTriangle(a,d,c,false);
  };
  const puddle=(mx:number,mz:number,r:number,phase:number)=>{
   const center:Point=[mx,.022,mz],edge:Point[]=[];
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2,k=r*(.76+unit(mx,i,mz)*.24);edge.push([mx+Math.cos(a+phase)*k,.022,mz+Math.sin(a+phase)*k*.64]);}
   for(let i=0;i<edge.length;i++)waterTriangle(center,edge[(i+1)%edge.length],edge[i],true);
  };
  const props:THREE.InstancedMesh[]=[];
  interface Batch{matrices:THREE.Matrix4[];colors:THREE.Color[]}
  const bucket=():Batch=>({matrices:[],colors:[]});
  const rock=bucket(),rubble=bucket(),bones=bucket(),timber=bucket(),iron=bucket(),mineral=bucket(),chalk=bucket(),lamps=bucket(),fungus=bucket(),fabric=bucket(),shadows=bucket();
  const dummy=new THREE.Object3D(),vec=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const store=(b:Batch,tint?:number)=>{dummy.updateMatrix();b.matrices.push(dummy.matrix.clone());if(tint!==undefined)b.colors.push(new THREE.Color(tint));};
  const place=(b:Batch,x:number,y:number,z:number,ax:number,ay:number,az:number,rot=0,tilt=0,tint?:number)=>{
   dummy.position.set(x-ox,y,z-oz);dummy.rotation.set(tilt,rot,0);dummy.scale.set(ax,ay,az);store(b,tint);
  };
  const groundShadow=(x:number,z:number,w:number,d:number)=>{
   if(this.shadowTex)place(shadows,x,0.015,z,w,1,d);
  };
  const box=(b:Batch,x:number,y:number,z:number,w:number,h:number,d:number,rot=0)=>place(b,x,y,z,w/.8,h/.55,d/.55,rot);
  const beam=(b:Batch,a:Point,c:Point,width:number,tint?:number)=>{
   vec.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);const length=vec.length();
   dummy.position.set((a[0]+c[0])/2-ox,(a[1]+c[1])/2,(a[2]+c[2])/2-oz);
   dummy.quaternion.setFromUnitVectors(up,vec.normalize());dummy.scale.set(width/.8,length/.55,width/.55);store(b,tint);
  };
  const lights:CaveLight[]=[],lifeAnchors:LifeAnchor[]=[];
  const clutter:{kind:DungeonSprite;x:number;y:number;z:number;w:number;h:number;yaw:number;flat:boolean}[]=[];
  const wildlifeCandidates:{x:number;y:number;z:number;phase:number;rank:number;kind:'bat'|'rat'|'drip'}[]=[];
  const life=(kind:LifeAnchor['kind'],x:number,y:number,z:number,phase:number)=>lifeAnchors.push({kind,x:x-ox,y,z:z-oz,phase});
  const cloth=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rot=0)=>place(fabric,x,y,z,w/.8,h/.55,d/.55,rot,0,tint);
  const campfire=(x:number,z:number,phase:number)=>{
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2;place(rubble,x+Math.cos(a)*.47,.15,z+Math.sin(a)*.47,.55,.49,.59,a,0,0x9c8e7d);}
   box(timber,x,.13,z,.16,.15,.78,.70);box(timber,x,.14,z,.16,.15,.78,-.75);
   life('fire',x,.18,z,phase);lights.push({x,y:.60,z,color:0xff9a47,baseIntensity:14,distance:17,phase,kind:'sconce'});
  };

  const stool=(x:number,z:number)=>{
   groundShadow(x,z,.96,.90);
   box(timber,x,.49,z,.55,.12,.48);
   for(const u of [-.18,.18])for(const v of [-.15,.15])box(timber,x+u,.23,z+v,.10,.46,.10);
  };
  const camp=(x:number,z:number,phase:number)=>{
   campfire(x-.70,z-.64,phase);stool(x-.88,z+.68);
   // Painted pixel-art bedroll and bundle from DungeonSpriteAtlas instead of flat cloth boxes.
   clutter.push(
    {kind:'camp_bedroll',x:x+.69-ox,y:.038,z:z-.25-oz,w:1.35,h:.78,yaw:.16+Math.PI/2,flat:true},
    {kind:'camp_bundle',x:x+.73-ox,y:.036,z:z-.87-oz,w:.62,h:.48,yaw:.16,flat:true}
   );
   groundShadow(x+.80,z+.97,1.05,.98);
   box(timber,x+.80,.27,z+.97,.62,.48,.56,.14);
   box(iron,x+.80,.52,z+.97,.64,.06,.57,.14);
  };
  const lamp=(x:number,y:number,z:number,power:number,range:number,phase:number)=>{
   // Small iron base, glowing wick and forged cage: no giant emissive blob.
   box(iron,x,y-.13,z,.28,.10,.28);
   for(const a of [-.105,.105])for(const b of [-.105,.105])box(iron,x+a,y-.015,z+b,.033,.24,.033);
   box(iron,x,y+.095,z,.24,.04,.24);place(lamps,x,y+.015,z,.38,.38,.38,phase);
   lights.push({x,y:y+.13,z,color:0xffb66d,baseIntensity:power,distance:range,phase,kind:'sconce'});
  };
  const stoneTint=style==='wet'?0x91a6a0:style==='ochre'?0xa78365:style==='mine'?0x92816d:0xac9f86;
  const mineralTint=style==='ochre'?0xc2955d:style==='wet'?0x9cbbb8:0xc9bb9a;
  // Crossed timber upper gallery: each segment aligns exactly with the next tile.
  // Both walkable chambers remain a single flat collision floor; the upper level is scenery.
  const gallerySpan=(tx:number,ty:number)=>{
   return ((ty===22||ty===10)&&tx>=2&&tx<=13);
  };
  const galleryY=3.63;
  for(let ly=0;ly<CHUNK;ly++)for(let lx=0;lx<CHUNK;lx++){
   const tx=cx*CHUNK+lx,ty=cy*CHUNK+ly,tile=tileAt(tx,ty);
   if(!tile||!isOpenTile(tile))continue;
   const x0=tx*S,z0=ty*S,x1=x0+S,z1=z0+S,mx=x0+S/2,mz=z0+S/2;
   const sides=VECTORS.filter(([dx,dy])=>open(tx+dx,ty+dy)).length,rand=unit(tx,seed%100003,ty);
   const clear=!tile.loot&&!tile.note&&tile.kind==='floor'&&!(authored&&tx===CAVE_CAMP.x&&(ty===CAVE_CAMP.y||ty===CAVE_CAMP.y-1));
   if(clear&&lx>=2&&lx<=13&&ly>=2&&ly<=13){
    const rank=hash32(seed,version,tx,ty,0x6c696665),phase=rank/4294967296*Math.PI*2;
    if(sides===4&&roof(mx,mz)>3.45)wildlifeCandidates.push({x:mx,y:Math.min(3.2,roof(mx,mz)-.95),z:mz,rank,phase,kind:'bat'});
    if(sides>=2&&sides<=3)wildlifeCandidates.push({x:mx,y:.12,z:mz,rank,phase,kind:'rat'});
    if(style==='wet'&&sides>=2){const h=roof(mx,mz)-.14;wildlifeCandidates.push({x:mx+.39,y:h,z:mz-.22,rank,phase,kind:'drip'});}
   }
   if(authored&&((tx===6&&ty===24)||(tx===8&&ty===23)||(tx===7&&ty===8)))life('bat',mx,Math.min(2.9,roof(mx,mz)-.8),mz,rand*6);
   if(authored&&tx===6&&ty===25)life('rat',mx,.1,mz,rand*6);
   if(authored&&tx===6&&ty===24)camp(mx,mz,rand*6);
   if(authored&&style==='wet'&&tile.kind==='water'&&lx===8&&ly===10)life('drip',mx,roof(mx,mz)-.1,mz,rand*6);
   if(layout&&anchor&&lx===anchor[0]&&ly===anchor[1]){
    if(layout==='camp')camp(mx,mz,rand*6);
    if(layout==='chapel'){
     groundShadow(mx,mz-.97,2.65,1.15);
     box(chalk,mx,.49,mz-.97,2.25,.98,.69);
     box(chalk,mx,1.08,mz-.97,2.40,.20,.88);
     cloth(mx,1.20,mz-.93,1.0,.07,.63,0x78563c);
     box(chalk,mx,1.90,mz-1.10,.17,1.52,.18);box(chalk,mx,2.25,mz-1.10,.91,.16,.18);
     for(const q of [-.88,.88]){box(chalk,mx+q,1.34,mz-.92,.11,.34,.11);lamp(mx+q,1.56,mz-.92,4.5,11,rand*6+q);}
    }
    if(layout==='ossuary'){
     groundShadow(mx+.87,mz-.91,1.30,1.02);
     box(chalk,mx+.87,.45,mz-.91,.84,.88,.61);
     box(chalk,mx+.87,.96,mz-.91,.96,.15,.73);
     for(let i=0;i<4;i++){const x=mx+.57+(i%2)*.42,z=mz-.95+Math.floor(i/2)*.25;place(rubble,x,1.15,z,.26,.29,.26,i,0,0xd4c4a4);}
     lamp(mx-.83,1.2,mz-.83,5.8,12,rand*6);
    }
    if(layout==='cistern'){
     for(const z of [-1.03,.96]){groundShadow(mx+.81,mz+z,.60,.60);box(timber,mx+.81,1.18,mz+z,.22,2.36,.22);}
     box(timber,mx+.81,2.35,mz,.23,.24,2.28);box(iron,mx+.81,1.72,mz,.1,.92,.1);
     groundShadow(mx+.81,mz,.86,.86);
     box(timber,mx+.81,.63,mz,.48,.54,.49);lamp(mx-.83,.69,mz-.83,5.8,12,rand*6);
    }
    if(layout==='forge'){
     box(iron,mx-.85,.035,mz-.75,1.10,.07,.95);campfire(mx-.85,mz-.75,rand*6);
     groundShadow(mx+.75,mz-.77,1.05,.92);
     box(iron,mx+.75,.26,mz-.77,.60,.48,.5);box(iron,mx+.75,.58,mz-.77,.36,.25,.35);box(iron,mx+.75,.82,mz-.77,.86,.24,.45);
     groundShadow(mx+.8,mz+.73,1.24,.96);
     box(timber,mx+.8,.37,mz+.73,.83,.72,.56);box(iron,mx+.76,.77,mz+.73,.49,.10,.15,.35);
    }
   }
   if(layout==='cistern'&&tile.kind==='water')for(const [dx,dy] of VECTORS)if(tileAt(tx+dx,ty+dy)?.kind!=='water'){
    const angle=dx!==0?Math.PI/2:0;box(chalk,mx+dx*1.41,.10,mz+dy*1.41,2.95,.20,.20,angle);
   }
   const shaftHere=shaft&&tx===shaftAt!.tx&&ty===shaftAt!.ty;
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const a=x0+i*S/2,b=z0+j*S/2,c=a+S/2,d=b+S/2;
    if(!isCaveExcavation(tile.kind)&&!basinAt(cutouts,a,b))face([a,0,b],[c,0,b],[c,0,d],[a,0,d],tile.kind==='water'?'water':'floor');
    if(!shaftHere)face(top(a,b),top(a,d),top(c,d),top(c,b),'roof');
   }
   if(shaftHere){
    // Replace only this cell's roof triangles with a continuous rock ring and
    // a short, crooked throat. The surrounding ceiling stays exactly joined.
    const {outer,mouth,neck,crown}=shaft;
    for(let i=0;i<outer.length;i++){
     const j=(i+1)%outer.length;
     face(outer[i],mouth[i],mouth[j],outer[j],'roof');
     face(mouth[i],mouth[j],neck[j],neck[i],'wall');
     face(neck[i],neck[j],crown[j],crown[i],'wall');
    }
   }
   if(tile.kind==='water')waterQuad(x0,z0,x1,z1);
   // Damp, shallow decorative water never changes tile.kind or the player's movement.
   else if(!authored&&style==='wet'&&sides>=2&&!tile.loot&&!tile.chalkMark&&!tile.note&&rand>.59&&!cutouts.some(f=>f.tx===tx&&f.ty===ty))puddle(mx+.26,mz-.15,.67+rand*.55,rand*6);
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];if(open(tx+dx,ty+dy))continue;
    const a=d===0?[x0,z0]:d===1?[x1,z0]:d===2?[x1,z1]:[x0,z1];
    const b=d===0?[x1,z0]:d===1?[x1,z1]:d===2?[x0,z1]:[x0,z0];
    const niche=niches.has(tx+','+ty+','+d);
    soak=niche?[mx+dx*1.5,mz+dy*1.5]:null;
    const wallPoint=(k:number,h:number):Point=>{
    const x=a[0]+(b[0]-a[0])*k,z=a[1]+(b[1]-a[1])*k,height=roof(x,z);
    // sin^2(k*PI) ma na krajich nulovou derivaci -> hladky prechod i mezi sousednimi chunky
    const sk=Math.sin(k*Math.PI);
    const stand=niche?.1+.9*Math.max(0,Math.min(1,(height*h-2.25)/.7)):1;
    const push=sk*sk*Math.sin(h*Math.PI)*(.23+.32*unit(x,h*8,z))*stand;
    return [x-dx*push,height*h,z-dy*push];
    };
    const doorHere=door&&tx===CAVE_HIGH_DOOR.tx&&ty===CAVE_HIGH_DOOR.ty&&d===CAVE_HIGH_DOOR.face;
    if(doorHere){
     // Hollow a real recess in the upper wall. Absolute vertical bands share
     // their edges with the original irregular wall, not a plane stuck on it.
     const {left,right,base:bottom,top:upper}=CAVE_HIGH_DOOR;
     const ks=[0,left,.33,.50,.67,right,1],backZ=z0-.68;
     const height=(k:number)=>roof(x0+k*S,z0);
     const wp=(k:number,y:number)=>wallPoint(k,y/height(k));
     const back=(k:number,y:number):Point=>[x0+k*S,y,backZ];
     const band=(k:number,l:number,lo:(u:number)=>number,hi:(u:number)=>number,steps:number)=>{
      for(let j=0;j<steps;j++){
       const y=(u:number,v:number)=>lo(u)+(hi(u)-lo(u))*v;
       face(wp(k,y(k,j/steps)),wp(l,y(l,j/steps)),wp(l,y(l,(j+1)/steps)),wp(k,y(k,(j+1)/steps)),'wall');
      }
     };
     for(let i=0;i<ks.length-1;i++){
      const k=ks[i],l=ks[i+1];
      band(k,l,()=>0,()=>bottom,4);band(k,l,()=>upper,height,2);
      if(k<left||l>right)band(k,l,()=>bottom,()=>upper,4);
      else{
       face(wp(k,bottom),wp(l,bottom),back(l,bottom),back(k,bottom),'ledge');
       face(wp(l,upper),wp(k,upper),back(k,upper),back(l,upper),'roof');
       face(back(k,bottom),back(l,bottom),back(l,upper),back(k,upper),'wall');
      }
     }
     for(const k of [left,right])for(let i=0;i<4;i++){
      const y=bottom+(upper-bottom)*i/4,h=bottom+(upper-bottom)*(i+1)/4;
      face(wp(k,y),back(k,y),back(k,h),wp(k,h),'wall');
     }
    }else for(let i=0;i<4;i++)for(let j=0;j<6;j++)face(wallPoint(i/4,j/6),wallPoint((i+1)/4,j/6),wallPoint((i+1)/4,(j+1)/6),wallPoint(i/4,(j+1)/6),'wall');
    soak=null;
    const jitter=unit(tx,d,ty),wx=mx+dx*1.03,wz=mz+dy*1.03;
    if(!niche){
    if((style==='wet'||style==='limestone')&&jitter>.79&&clear){
     const h=.30+(1-jitter)*.31;
     place(fungus,wx-dx*.12,h*.43,wz-dy*.12,.72,h,.72,jitter*5,0,0xf6f1dc);
    }
    if(clear&&(style==='mine'||style==='entry'||style==='hall')&&jitter>.88){
     const x=wx-dx*.23,z=wz-dy*.23;
     const flat=jitter<.965;
     clutter.push({kind:flat?'rotten_boards':'broken_jar',x:x-ox,y:flat?.016:.17,z:z-oz,w:flat?.85:.43,h:flat?.46:.34,yaw:jitter*6,flat});
    }
    if(layout==='ossuary'&&jitter>.56&&clear){
     box(chalk,wx,.17,wz,d%2?.46:1.55,.33,d%2?1.55:.46);
     for(let i=0;i<3;i++){
      const shift=(i-1)*.38,x=wx+dy*shift,z=wz-dx*shift;
      place(bones,x,.45,z,.45,.26,.45,i,0,0xe8dfce);
      box(chalk,x,.37,z,.11,.09,.38,i*1.7);
     }
    }
    if(jitter>.53&&tile.kind!=='water'&&!tile.loot&&!tile.note){
     // Loose talus against the wall, with a low profile and a free central lane.
     for(let i=0;i<2;i++){
      const shift=(i?-.46:.42)+(jitter-.5)*.24,k=.78+jitter*.34;
      place(rubble,wx+dy*shift-dx*.09,.14+jitter*.10,wz-dx*shift-dy*.09,k,.48+i*.13,k*.92,jitter*5+i,.18,stoneTint);
     }
    }
    if(style==='mine'&&jitter>.46){
     // Retaining timbers also identify wide, abandoned mine chambers. No new obstacles.
     const h=Math.min(3.55,roof(wx,wz)-.18),angle=d%2?Math.PI/2:0;
     groundShadow(wx,wz,.62,.62);
     box(timber,wx,h/2,wz,.26,h,.27,angle);
     box(timber,wx+dx*.06,h-.13,wz+dy*.06,2.7,.24,.25,angle);
     beam(timber,[wx,h-.93,wz],[wx-dx*.65,h-.10,wz-dy*.65],.14);
     if(jitter>.94)lamp(wx-dx*.23,Math.min(2.2,h-.45),wz-dy*.23,5.8,11,tx+ty+d);
    }
    if(!doorHere&&jitter>1-.48*profile.formations){
     const h=.55+jitter*1.22,height=roof(wx,wz);
     place(rock,wx,h/2,wz,.50,h,.42,jitter*6,0,stoneTint);
     place(rubble,wx-dx*.20,.17,wz-dy*.20,.81,.53,.73,jitter*6,0,stoneTint);
     // Paired upper dripstones leave the central walkable volume entirely clear.
     if(height>3.1){const drop=Math.min(height-2.22,.66+jitter*1.55);
      place(rock,wx,height-drop/2,wz,.54,drop,.48,jitter*5,Math.PI,stoneTint);
     }
    }
    if(!authored&&(style==='wet'||style==='ochre')&&jitter>.90){
     // Distinct pale calcite / iron-stained facets; decorative, never collectable.
     for(let i=0;i<3;i++){const h=.16+i*.18+unit(tx,d+i,ty)*.22;
      place(mineral,wx-dx*.07+(dy!==0?(i-1)*.18:0),h,wz-dy*.07+(dx!==0?(i-1)*.18:0),.40+i*.15,.8+i*.20,.45,jitter*5+i,.3,mineralTint);}
    }
    }
    // Real rock-backed ledges with a visible thick fascia and support, not a hairline.
    const ah=roof(a[0],a[1]),bh=roof(b[0],b[1]);
    if((style==='entry'||style==='hall')&&authored&&Math.min(ah,bh)>galleryY+1.50){
     const y=galleryY,depth=doorHere?.48:.88;
     const pa:Point=[a[0],y,a[1]],pb:Point=[b[0],y,b[1]],pc:Point=[b[0]-dx*depth,y,b[1]-dy*depth],pd:Point=[a[0]-dx*depth,y,a[1]-dy*depth];
     face(pa,pb,pc,pd,'ledge');face([pd[0],y-.29,pd[2]],[pc[0],y-.29,pc[2]],pc,pd,'ledge');
     face([pa[0],y-.29,pa[2]],[pd[0],y-.29,pd[2]],[pc[0],y-.29,pc[2]],[pb[0],y-.29,pb[2]],'ledge');
     if((tx+ty+d)%2===0)beam(timber,[mx+dx*1.38,y-1.10,mz+dy*1.38],[mx+dx*.61,y-.22,mz+dy*.61],.15);
     const turn=d%2?Math.PI/2:0;
     if(!doorHere){
      box(timber,mx+dx*.62,y+.67,mz+dy*.62,3.01,.105,.10,turn);
      box(timber,mx+dx*.62,y+.13,mz+dy*.62,3.01,.105,.10,turn);
      box(timber,mx+dx*.62,y+.35,mz+dy*.62,.10,.80,.10);
     }
    }
   }
   if(tile.loot&&!tile.loot.collected&&!isCaveRelief(tile.kind)){
    groundShadow(mx,mz,1.08,.96);
    box(timber,mx,.24,mz,.68,.45,.56,.27);box(iron,mx,.46,mz,.72,.07,.61,.27);
   }
   if(tile.chalkMark&&!isCaveRelief(tile.kind)){box(chalk,mx,.018,mz,1.0,.018,.10,Math.PI/4);box(chalk,mx,.018,mz,1.0,.018,.10,-Math.PI/4);}
   // Entrance bridge and a second bridge in the northern hall: unmistakable depth
   // from eye level, a clear underside, railing, transverse planks, support braces.
   if(authored&&gallerySpan(tx,ty)){
    const y=galleryY;
    box(timber,mx,y-.16,mz,3.02,.27,1.52);
    for(const z of [mz-.69,mz+.69]){
     box(timber,mx,y-.32,z,3.02,.18,.18);box(timber,mx,y+.79,z,3.02,.12,.12);
     box(timber,mx,y+.30,z,3.02,.09,.09);
     box(timber,x0+.10,y+.4,z,.15,.86,.15);
     box(timber,mx,y+.4,z,.10,.86,.10);
     if(tx%3===0){
      const x=x0+.13;groundShadow(x,z,.62,.62);box(timber,x,(y-.20)/2,z,.24,y-.20,.23);
      beam(timber,[x,y-1.45,z],[x+.95,y-.31,z],.13);
      beam(timber,[x,y-1.45,z],[x-.89,y-.31,z],.13);
     }
    }
    for(let k=0;k<4;k++)box(timber,x0+.37+k*.75,y-.34,mz,.11,.11,1.72);
    if(tx===5||tx===8||tx===11)lamp(mx,y+1.0,mz+.61,12.5,17,tx+ty);
    if(tx===6||tx===9)lamp(mx,y-.72,mz+.01,9.5,14,tx+ty+.8);
   }

   if(!authored&&style==='mine'&&sides>=2&&sides<=3){
    // Along narrow and transitional passages, timber sets and disused track.
    const ns=open(tx,ty-1)&&open(tx,ty+1),ew=open(tx-1,ty)&&open(tx+1,ty);
    if(ns||ew){
     const rotation=ns?0:Math.PI/2,h=Math.min(3.35,roof(mx,mz)-.29),px=ns?1.13:0,pz=ns?0:1.13;
     for(const sign of [-1,1]){
      const x=mx+px*sign,z=mz+pz*sign;
      if((tx+ty)%2===0){groundShadow(x,z,.60,.60);box(timber,x,h/2,z,.24,h,.26,rotation);beam(timber,[x,h-.82,z],[mx+px*sign*.46,h-.04,mz+pz*sign*.46],.15);}
      // Flattened rusty traces and old sleepers decorate the passage, no collision.
      box(iron,mx+(ns?.33:0)*sign,.052,mz+(ns?0:.33)*sign,.07,.045,2.95,rotation);
     }
     if((tx+ty)%2===0)box(timber,mx,h-.10,mz,2.65,.23,.26,rotation);
     for(const q of [-1.0,0,1.0])box(timber,mx+(ns?0:q),.028,mz+(ns?q:0),1.01,.045,.12,rotation);
     if(rand>.965)lamp(mx+px*.83,Math.min(2.4,h-.35),mz+pz*.83,7,10,tx+ty);
    }
   }
   if(tile.kind==='breach_return'){
    for(const sign of [-1,1]){groundShadow(mx+sign*1.10,mz,.65,.72);box(timber,mx+sign*1.10,1.34,mz,.29,2.67,.37);}
    box(timber,mx,2.76,mz,2.62,.35,.42);
    box(chalk,mx,2.86,mz-.23,.96,.29,.10);
   }
   if(tx===5&&ty===18){
    // Chapel in a side recess: cross plus small grounded altar.
    groundShadow(mx-.88,mz-.10,1.15,.98);
    box(chalk,mx-.92,1.02,mz-.69,.16,1.78,.18);
    box(chalk,mx-.92,1.55,mz-.69,.92,.16,.18);
    box(timber,mx-.88,.37,mz-.10,.76,.70,.62);
    lamp(mx-.92,.83,mz-.10,6.6,10,18);
   }
   if(tx===24&&ty===24){
    const h=Math.min(3.55,roof(mx,mz)-.22);
    for(const sign of [-1,1]){groundShadow(mx+sign*1.12,mz,.68,.68);box(timber,mx+sign*1.12,h/2,mz,.33,h,.34);}
    box(timber,mx,h,mz,2.78,.31,.36);
    beam(timber,[mx-1.12,h-.83,mz],[mx-.46,h-.1,mz],.15);
    beam(timber,[mx+1.12,h-.83,mz],[mx+.46,h-.1,mz],.15);
   }
   if(tx===24&&ty===8){
    for(let i=0;i<5;i++)place(rubble,mx+.97*Math.cos(i*1.26),.23,mz+.97*Math.sin(i*1.26),.71,.96,.8,i*.7,0,stoneTint);
   }
   if(tx===8&&ty===7){
    // Low layered stone at the inscription instead of three giant flat spikes.
    for(let i=0;i<3;i++)place(rubble,mx+1.12*Math.cos(i*2.1),.19,mz+1.12*Math.sin(i*2.1),.68,.44,.63,i,0,stoneTint);
   }
   if(tile.kind==='breach_return'||LANDMARKS.some(p=>p.x===tx&&p.y===ty)){
    groundShadow(mx+.60,mz-.33,.58,.58);
    box(timber,mx+.60,.41,mz-.33,.26,.78,.26);lamp(mx+.60,.92,mz-.33,8.5,14,tx+ty);
   }
  }
  // The cutouts replace the four original floor squares, then share the
  // existing rock, water and contact-shaded chunk material groups.
  const relief=chunkRelief(cx,cy);
  for(const feature of relief)for(const {a,b,c,surface} of caveReliefTriangles(feature.kind)){
   if(surface==='water')waterTriangle(a,b,c,false);
   else for(const v of [a,b,c])vertex(v,surface);
  }
  group.userData.relief=relief.map(r=>r.kind);
  // CARSUS geometry shares the existing rock/water buffers; the four SILVA flora
  // materials occupy a single additional merged mesh, never one mesh per object.
  const floraKinds=['moss','green','bark','leaf'] as const;
  const floraBuffers=floraKinds.map(()=>({positions:[] as number[],colors:[] as number[],uv:[] as number[]}));
  for(const f of karst)for(const t of karstTriangles(f)){
   if(t.surface==='water'){waterTriangle(t.a,t.b,t.c,true);continue;}
   if(t.surface==='rock'||t.surface==='calcite'){[t.a,t.b,t.c].forEach((v,i)=>vertex(v,'wall',t,i));continue;}
   const n=floraKinds.indexOf(t.surface),b=floraBuffers[n];if(!b)continue;
   for(const v of [t.a,t.b,t.c]){b.positions.push(v[0]-ox,v[1],v[2]-oz);b.colors.push(t.tint[0]*t.shade,t.tint[1]*t.shade,t.tint[2]*t.shade);}
   b.uv.push(...t.uv);
  }
  group.userData.karst=karst.map(f=>({kind:f.kind,x:f.x,y:f.y,z:f.z,rx:f.rx,rz:f.rz,h:f.h}));
  let karstGeometry:THREE.BufferGeometry|undefined;
  if(floraBuffers.some(b=>b.positions.length)){
   karstGeometry=new THREE.BufferGeometry();const p:number[]=[],c:number[]=[],uv:number[]=[];
   for(let i=0;i<floraBuffers.length;i++){const b=floraBuffers[i];if(!b.positions.length)continue;karstGeometry.addGroup(p.length/3,b.positions.length/3,i);p.push(...b.positions);c.push(...b.colors);uv.push(...b.uv);}
   karstGeometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));karstGeometry.setAttribute('color',new THREE.Float32BufferAttribute(c,3));karstGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));karstGeometry.computeVertexNormals();
   const floraMesh=new THREE.Mesh(karstGeometry,this.karstFloraMats);floraMesh.name='CARSUS skylight growth';group.add(floraMesh);
  }

  for(const l of lit.lanterns){
   if(!open(l.tx,l.ty)||open(l.tx+l.dx,l.ty+l.dy))continue;
   const x=(l.tx+.5+l.dx*.40)*S,z=(l.ty+.5+l.dy*.40)*S,h=Math.min(2.15,roof(x,z)-.5);
   beam(iron,[x+l.dx*.32,h+.42,z+l.dy*.32],[x,h+.30,z],.05);beam(iron,[x,h+.30,z],[x,h+.10,z],.035);
   lamp(x,h,z,9,13,l.phase);
  }
  decorateRelief(relief.map(r=>r.kind),{timber,iron,rubble,bones,mineral,fungus,fabric,box,beam,cloth,place,lamp,shadow:groundShadow,
   glow:(x,y,z,color,power,range,phase)=>lights.push({x,y,z,color,baseIntensity:power,distance:range,phase,kind:'sconce'})});
  const spring=relief.some(r=>r.kind==='cave_pool')?createCaveSpring([ox,0,oz]):undefined;
  if(spring)group.add(spring.group);
  const fonts=springs.map(f=>{
   const [dx,dy]=VECTORS[f.dir],x=(f.x+.5+dx*.5)*S,z=(f.y+.5+dy*.5)*S,splash={tile:{x:f.x,y:f.y},at:{x:f.x+dx*.35,y:f.y+dy*.35}};
   const made=createWallSpring(f.kind,this.rockPropMat,()=>{this.drops.push(splash);});
   made.group.position.set(x-ox,0,z-oz);made.group.rotation.y=-f.dir*Math.PI/2;group.add(made.group);
   // a faint cold glint, so the water is not lost in the dark
   lights.push({x:x-dx*.75,y:1.65,z:z-dy*.75,color:0x8fc4d8,baseIntensity:1.4,distance:4.2,phase:f.x+f.y,kind:'sconce'});
   return made;
  });
  group.userData.springs=springs.map(f=>f.kind);
  if(!authored){
   wildlifeCandidates.sort((a,b)=>a.rank-b.rank);
   for(const kind of ['bat','rat','drip'] as const){
    const candidates=wildlifeCandidates.filter(a=>a.kind===kind);
    const quota=kind==='bat'?(layout==='dome'?3:1):kind==='rat'?(layout==='camp'||style==='mine'?2:1):2;
    for(const a of candidates.slice(0,quota))life(a.kind,a.x,a.y,a.z,a.phase);
   }
  }
  const geo=new THREE.BufferGeometry(),waterCount=waterPos.length/3;
  const buffers=[...strata,{positions:waterPos,colors:waterColors,uv:waterUv,wet:waterWet}];
  const joined=(key:'positions'|'colors'|'uv'|'wet')=>{const out=new Float32Array(buffers.reduce((n,b)=>n+b[key].length,0));let offset=0;for(const b of buffers){out.set(b[key],offset);offset+=b[key].length;}return out;};
  geo.setAttribute('position',new THREE.BufferAttribute(joined('positions'),3));geo.setAttribute('uv',new THREE.BufferAttribute(joined('uv'),2));geo.setAttribute('color',new THREE.BufferAttribute(joined('colors'),3));
  let offset=0;buffers.forEach((b,index)=>{const count=b.positions.length/3;if(count)geo.addGroup(offset,count,index);offset+=count;});
  geo.setAttribute('torchWetness',new THREE.BufferAttribute(joined('wet'),1));
  const normalChunks=buffers.map(b=>computeSmoothNormals(b.positions));
  const allNormals=new Float32Array(normalChunks.reduce((sum,a)=>sum+a.length,0));
  let nOff=0;for(const chunk of normalChunks){allNormals.set(chunk,nOff);nOff+=chunk.length;}
  geo.setAttribute('normal',new THREE.BufferAttribute(allNormals,3));

  const mesh=new THREE.Mesh(geo,[...this.rockMats,this.waterMat]);mesh.name='merged cave rock';group.add(mesh);
  const batch=(b:Batch,geometry:THREE.BufferGeometry,material:THREE.Material,name:string)=>{
   if(!b.matrices.length)return;const m=new THREE.InstancedMesh(geometry,material,b.matrices.length);
   m.name=name;
   for(let i=0;i<b.matrices.length;i++){m.setMatrixAt(i,b.matrices[i]);if(b.colors.length)m.setColorAt(i,b.colors[i]);}
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();group.add(m);props.push(m);
  };
  // Player-owned fire meshes share existing chunk batches. Only lit/stage
  // transitions rebuild them; refuelling a burning fire leaves mesh identity intact.
  const builtFires=firesInChunk(state,cx,cy);
  for(const f of builtFires){
   const x=(f.x+.5)*S,z=(f.y+.5)*S,lit=fireRemaining(state,f)>0,phase=unit(f.x,17,f.y)*6.28;
   const bed:DungeonSprite=f.stage!=='fire'?(lit?'hearth_bed_lit':'hearth_bed'):(lit?'fire_bed_lit':'fire_bed');
   const size=f.stage!=='fire'?1.50:1.28;
   clutter.push({kind:bed,x:x-ox,y:.035,z:z-oz,w:size,h:size,yaw:phase,flat:true});
   if(f.stage==='camp'){
    // All equipment remains inside the tile and has no collision.
    clutter.push({kind:'camp_bedroll',x:x-ox-.88,y:.040,z:z-oz+.40,w:1.05,h:.58,yaw:Math.PI/2,flat:true});
    clutter.push({kind:'camp_bedroll',x:x-ox+.88,y:.041,z:z-oz+.37,w:1.05,h:.58,yaw:Math.PI/2,flat:true});
    clutter.push({kind:'camp_bundle',x:x-ox+.65,y:.035,z:z-oz-.78,w:.57,h:.45,yaw:.15,flat:true});
   }
   if(lit){
    life('focus_fire',x,.11,z,phase);
    lights.push({x,y:.75,z,color:0xffa45d,baseIntensity:f.stage!=='fire'?12:9,distance:f.stage!=='fire'?11:8,phase,kind:'sconce'});
   }
  }
  group.userData.focusFires=builtFires.map(f=>({x:f.x,y:f.y,stage:f.stage,lit:fireRemaining(state,f)>0}));
  batch(rock,this.stalagmiteGeo,this.rockPropMat,'dripstone');batch(rubble,this.rubbleGeo,this.rockPropMat,'rubble');batch(bones,this.boneGeo,this.cutouts.solid,'bones');
  batch(timber,this.markerGeo,this.markerMat,'timber & gallery');batch(iron,this.markerGeo,this.ironMat,'iron fittings');
  batch(mineral,this.mineralGeo,this.mineralMat,'mineral facets');batch(chalk,this.markerGeo,this.chalkMat,'waymarks');
  batch(lamps,this.wickGeo,this.cutouts.lit,'lantern wicks');
  batch(fungus,this.fungusGeo,this.cutouts.solid,'cave fungi');batch(fabric,this.markerGeo,this.fabricMat,'bedrolls and cloth');
  if(this.shadowTex)batch(shadows,this.shadowGeo,this.shadowMat,'contact shadows');
  for(const flat of [true,false]){
   const items=clutter.filter(c=>c.flat===flat);if(!items.length)continue;
   const m=this.cutouts.batch(items.map(c=>c.kind),!flat);m.name=flat?'weathered mine boards':'broken pottery';
   for(let i=0;i<items.length;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(flat?-Math.PI/2:0,p.yaw,0,'YXZ');dummy.scale.set(p.w,p.h,p.w);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
   m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);props.push(m);
   // Unlike shared prop geometries, the instance UV buffer belongs only to this chunk.
   m.addEventListener('dispose',()=>m.geometry.dispose());
  }
  const lifeNode=this.lifeRenderer.create(group,lifeAnchors);group.userData.lifeAnchors=lifeAnchors.length;
  const allForage=chunkForage(state,cx,cy);
  const sourceCells=new Set(allForage.map(a=>a.tx+','+a.ty));
  const sources=allForage.flatMap(a=>{
   const t=tileAt(a.tx,a.ty),growth=forageGrowth(state,a.kind,t);
   return t?.kind==='floor'&&growth>0?[{...a,growth}]:[];
  });
  const flora=ecologyAnchors(seed,version,cx,cy,tileAt,roof).filter(a=>!sourceCells.has(a.tx+','+a.ty)&&!springs.some(f=>f.x===a.tx&&f.y===a.ty));
  // Where fungi glow all over a world, they give a little light of their own
  if(recipe.light==='glow')for(const a of flora.filter(a=>a.kind==='glow_mushroom'))lights.push({x:a.x+ox,y:.55,z:a.z+oz,color:0x63e0c4,baseIntensity:5.5,distance:9,phase:a.phase,kind:'sconce'});
  const ecology=this.ecologyRenderer.create(group,flora,sources);
  group.userData.forage=sources.map(a=>({kind:a.kind,tx:a.tx,ty:a.ty,growth:a.growth}));
  group.userData.ecology=flora.map(a=>a.kind);
  group.userData.waterVertices=waterCount;
  group.userData.gallery=authored&&(style==='entry'||style==='hall');
  const brood=version>=2&&!authored?chunkEnemies(seed,version,cx,cy,getChunk(state.world,cx,cy).tiles).find(e=>e.sprite==='spider_mother')?.spiderBrood:undefined;
  const spiderWeb=brood?createSpiderWeb(brood,tileAt,ox,oz):undefined;
  if(spiderWeb){group.add(spiderWeb.group);group.userData.spiderNest=brood;}
  const daylight=shaft||door?createCaveDaylight(shaft?'natural_skylight':'high_door',[ox,0,oz],
   {stone:this.surfaceArt[1],wood:this.woodSurface,iron:this.ironSurface},shaft):undefined;
  if(daylight){group.add(daylight.group);group.userData.daylight=daylight.group.name;}
  return {group,signature:sig,cx,cy,geometry:geo,karstGeometry,props,lights,life:lifeNode,ecology,spiderWeb,daylight,spring,fonts};
 }
 dispose(){if(this.disposed)return;this.clear();this.disposed=true;this.apertureRig.removeFromParent();this.apertureSpot.dispose();this.apertureBounce.dispose();this.surfaceArt.forEach(a=>{a.map.dispose();a.normalMap.dispose();});
  for(const m of this.karstFloraMats)m.dispose();for(const t of this.karstFloraArt)t.dispose();
  for(const s of [this.woodSurface,this.ironSurface,this.chalkSurface,this.fabricSurface]){s.map.dispose();s.normalMap.dispose();}
  this.waterTex.dispose();this.shadowTex?.dispose();this.shadowGeo.dispose();this.shadowMat.dispose();
  this.lifeRenderer.dispose();this.ecologyRenderer.dispose();this.cutouts.dispose();
  for(const g of [this.stalagmiteGeo,this.rubbleGeo,this.boneGeo,this.markerGeo,this.wickGeo,this.mineralGeo,this.fungusGeo])g.dispose();
  for(const m of [...this.rockMats,this.waterMat,this.rockPropMat,this.markerMat,this.ironMat,this.mineralMat,this.chalkMat,this.fungusMat,this.fabricMat])m.dispose();
 }
}
