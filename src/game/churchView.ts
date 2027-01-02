/** The abbey church: the author's model (Carbunculi v0.6, packed by scripts/pack-church-models.mjs) set on its plot.
 * Far off a light one is shown; close by, the full shell; by its doors and inside also what is under the roof.
 * The model counts from the north-west
 * corner of the plot, in metres, x east and z south, so it needs no turning and no scaling.
 * The files take a moment to arrive: until then the plot is bare, or the light one stands in for the full one. */
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeMatte,retainMatteHook} from './matteMaterial';
import {nosingGeometry} from './spiralView';
import {cutModel,endPost} from './modelPassage';
import {KROV_HEIGHT,LOOKOUT_PASSAGES,LOOKOUT_POSTS,SPECULA_HEIGHT,STAIR_NOSINGS,STOREY_CUTS} from './churchTower';

export type ChurchPart='kostel_lod'|'kostel_outer'|'kostel_inner';
/** Metres from the plot: the full model is fetched, then shown, then given up again (no flicker on the line). */
export const CHURCH_FETCH=45,CHURCH_NEAR=24,CHURCH_AWAY=30;
/** Metres from a door within which what is under the roof is shown, and further on put away again. */
export const DOOR_NEAR=14,DOOR_AWAY=17;
/** The four doors of the model, x and z. */
export const DOORS:ReadonlyArray<readonly [number,number]>=[[.9,16.5],[22.3,32.1],[50,.9],[77,3.9]];
/** What the roof covers, as x0,x1,z0,z1: no rain and no snow falls there. */
export const ROOFED:ReadonlyArray<readonly [number,number,number,number]>=[[1,72,1,32],[72,89,4,29]];
/** An eye higher than this is out over the roofs: on the lookout of the tower, or coming up to it. */
export const ABOVE_ROOFS=39.6;
/** An eye between these heights is in the roof space under the ridge, or on the ledges beside it. */
export const ROOF_STOREY:readonly [number,number]=[28,31.4];
/** The ledges at the foot of the high roof, north and south: x0,x1,z0,z1. Up there they lie out in the weather. */
export const LEDGES:ReadonlyArray<readonly [number,number,number,number]>=[[12,76,9.35,10.85],[12,76,22.15,23.65]];
/** What the high roof and the tower cover, seen from up there: on all else, the ledges too, it rains and snows. */
export const HIGH_ROOFED:ReadonlyArray<readonly [number,number,number,number]>=[[1,9,5.5,24.5],[9,89,10.9,22.1]];
const within=(rects:typeof ROOFED,x:number,z:number)=>rects.some(([x0,x1,z0,z1])=>x>x0&&x<x1&&z>z0&&z<z1);
const inRoofStorey=(y:number)=>y>ROOF_STOREY[0]&&y<ROOF_STOREY[1];
export const underRoof=(x:number,z:number,y=0):boolean=>
 y<ABOVE_ROOFS&&within(inRoofStorey(y)?HIGH_ROOFED:ROOFED,x,z);
/** The ground the falling weather spares, seen from an eye at height `y`: `all` that is roofed seen from below,
 * `high` what is covered seen from the roof storey; from over the roofs nothing is spared. */
export const dryFrom=<T,>(y:number,all:readonly T[],high:readonly T[]):readonly T[]=>
 y>ABOVE_ROOFS?[]:inRoofStorey(y)?high:all;
export const showsInside=(x:number,z:number,was:boolean):boolean=>
 underRoof(x,z)||DOORS.some(([a,b])=>Math.hypot(x-a,z-b)<(was?DOOR_AWAY:DOOR_NEAR));
/** One light for each pair of candles of the model: x,y,z. */
const CANDLES:ReadonlyArray<readonly [number,number,number]>=[[80.3,3,15.2],[80.3,3,17.8],[68.8,2.3,5.15],[68.8,2.3,27.85],[21,2.3,3],[33,2.3,30]];
/** How much of the daylight stays on stone under the roof, and the warm dimness that is there day and night. */
const SHADE=.5,EMBER=[.085,.062,.042] as const;
/** A hair above the ground, so that the floor of the church does not fight with it. */
const LIFT=.015;
/** The snow of the other roofs of the grounds. */
const SNOW=0xc6d2e0;

/** A rectangle of the plot in the model's metres. */
export interface Plot {x:number;z:number;w:number;d:number}
export const distanceToPlot=(plot:readonly Plot[],x:number,z:number):number=>
 Math.min(...plot.map(p=>Math.hypot(Math.max(p.x-x,0,x-p.x-p.w),Math.max(p.z-z,0,z-p.z-p.d))));
export const showsFull=(distance:number,was:boolean):boolean=>distance<(was?CHURCH_AWAY:CHURCH_NEAR);

// Only the bundler knows which files exist; tests run without one.
const files:Record<string,string>=(()=>{try{return import.meta.glob('../assets/subterraneum/church/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;}catch{return {};}})();
const loaded=new Map<ChurchPart,Promise<GLTF|null>>();

function load(part:ChurchPart):Promise<GLTF|null>{
 const url=files[`../assets/subterraneum/church/${part}.glb`];
 if(!url)return Promise.resolve(null);
 let p=loaded.get(part);
 if(!p){
  // A failed fetch is forgotten, so the next visit of the grounds tries again
  p=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
   // once for all visits: the copies made for each of them share what is cut here
   .then(g=>{if(part==='kostel_outer')openPassages(g.scene);return g;})
   .catch(e=>{console.warn('['+part+'] church failed to load',e);loaded.delete(part);return null;});
  loaded.set(part,p);
 }
 return p;
}

/** The air between the walls, up to the vaults: x0,x1,z0,z1 and height, in model metres. */
const WITHIN=[1.3,88.8,1.3,31.7,30] as const;
/** With one by a door or inside, the haze of the open air does not reach in: stone under the roof keeps its colour.
 * From further off it is hazed like the rest, or the walls above the aisle roofs would stand out. */
function clearWithin(m:THREE.MeshStandardMaterial,at:{value:THREE.Vector3},near:{value:number}):void{
 const before=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
 m.onBeforeCompile=(shader,renderer)=>{
  before(shader,renderer);
  shader.uniforms.churchAt=at;shader.uniforms.churchNear=near;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vChurch;\nuniform vec3 churchAt;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvChurch=(modelMatrix*vec4(transformed,1.0)).xyz-churchAt;');
  const [x0,x1,z0,z1,top]=WITHIN.map(v=>v.toFixed(1));
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vChurch;\nuniform float churchNear;')
   .replace('#include <fog_fragment>',`if(!(churchNear>0.5&&vChurch.x>${x0}&&vChurch.x<${x1}&&vChurch.z>${z0}&&vChurch.z<${z1}&&vChurch.y<${top})){\n#include <fog_fragment>\n}`);
 };
 m.customProgramCacheKey=()=>key+'|church-air';
 retainMatteHook(m);
}

/** Behind each of the four open doors, seen from further off: shadow and a candle or two, instead of everything that
 * is under the roof. The church is longer than the camera sees from there, so without it the sky would show through.
 * Model metres; `open` is the side of the door. */
export const GLOOM:ReadonlyArray<{x0:number;x1:number;z0:number;z1:number;h:number;open:'west'|'north'|'south';candles:ReadonlyArray<readonly [number,number]>}>=[
 {x0:1.6,x1:6,z0:13.8,z1:19.2,h:7.6,open:'west',candles:[[5.4,15.7],[5.4,17.3]]},
 {x0:20.5,x1:24.1,z0:28,z1:31.4,h:5.6,open:'south',candles:[[23.1,28.6]]},
 {x0:48.2,x1:51.8,z0:1.6,z1:5,h:5.6,open:'north',candles:[[49.2,4.4]]},
 {x0:75.4,x1:78.6,z0:4.6,z1:7.4,h:5,open:'north',candles:[]},
];

function buildGloom():{group:THREE.Group;materials:THREE.Material[];geometries:THREE.BufferGeometry[]}{
 const corners:number[]=[],sticks:THREE.BufferGeometry[]=[],flames:THREE.BufferGeometry[]=[];
 const quad=(a:number[],b:number[],c:number[],d:number[])=>corners.push(...a,...b,...c,...a,...c,...d);
 for(const {x0,x1,z0,z1,h,open,candles} of GLOOM){
  if(open!=='west')quad([x0,0,z0],[x0,0,z1],[x0,h,z1],[x0,h,z0]);
  quad([x1,0,z0],[x1,0,z1],[x1,h,z1],[x1,h,z0]);
  if(open!=='north')quad([x0,0,z0],[x1,0,z0],[x1,h,z0],[x0,h,z0]);
  if(open!=='south')quad([x0,0,z1],[x1,0,z1],[x1,h,z1],[x0,h,z1]);
  quad([x0,h,z0],[x1,h,z0],[x1,h,z1],[x0,h,z1]);
  for(const [x,z] of candles){
   sticks.push(new THREE.BoxGeometry(.09,1.2,.09).translate(x,.6,z));
   flames.push(new THREE.BoxGeometry(.08,.17,.08).translate(x,1.3,z));
  }
 }
 const walls=new THREE.BufferGeometry();walls.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
 const geometries=[walls,mergeGeometries(sticks),mergeGeometries(flames)];
 sticks.forEach(g=>g.dispose());flames.forEach(g=>g.dispose());
 const materials=[new THREE.MeshBasicMaterial({color:0x0d0908,side:THREE.DoubleSide}),new THREE.MeshBasicMaterial({color:0x3a2c1c}),new THREE.MeshBasicMaterial({color:0xffb65c})];
 materials[2].userData.selfLit='fire';
 const group=new THREE.Group();group.name='churchGloom';group.visible=false;
 geometries.forEach((g,i)=>group.add(new THREE.Mesh(g,materials[i])));
 return {group,materials,geometries};
}

/** Takes out of the shell's meshes what stands in the ways of the floors (STOREY_CUTS), and opens the ways through
 * the balustrade of the lookout, with a post at each cut end, of the same stone as the rail. */
export function openPassages(shellRoot:THREE.Object3D):void{
 for(const {stuff,boxes} of STOREY_CUTS)cutModel(shellRoot,boxes,name=>stuff.some(s=>name.includes(s)));
 let stone:THREE.Material|undefined;
 shellRoot.traverse(o=>{const m=(o as THREE.Mesh).material as THREE.Material|undefined;if(m?.name.includes('carved limestone'))stone=m;});
 if(!cutModel(shellRoot,LOOKOUT_PASSAGES).length||!stone)return;
 for(const [x,z] of LOOKOUT_POSTS)for(const g of endPost(1.24,.18,.28)){
  const post=new THREE.Mesh(g,stone);post.name='passagePost';post.position.set(x,SPECULA_HEIGHT,z);
  shellRoot.add(post);
 }
}

/** The light model of the whole church, for a miniature of it (abbeyModel.ts): shared, copy before dressing it. */
export const churchSmall=()=>load('kostel_lod').then(g=>g?.scene??null);

export interface ChurchVisual {
 /** Where the viewer stands, in the world, and how high his eye is. */
 update:(x:number,z:number,y?:number)=>void;
 /** The windows are as bright as the day behind them. */
 daylight:(day:number)=>void;
 /** How far the eye has got used to being under the roof, 0 to 1. */
 under:()=>number;
 /** Is what is under the roof shown? Then the camera has to see the whole length of it. */
 seen:()=>boolean;
 /** The candles, in the world; dark until one is by them. */
 lights:ReadonlyArray<{x:number;y:number;z:number;color:number;baseIntensity:number;distance:number;phase:number;kind:'sconce'}>;
 dispose:()=>void;
}

export function buildChurch(root:THREE.Group,x:number,z:number,plot:readonly Plot[],snow:boolean):ChurchVisual{
 const church=new THREE.Group();church.name='church';church.position.set(x,LIFT,z);root.add(church);
 const parts=new Map<ChurchPart,THREE.Object3D>(),glass=new Map<THREE.MeshStandardMaterial,number>();
 const own=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>(),textures=new Set<THREE.Texture>();
 /** The stone of the shell, with the colour it has out of doors. */
 const shell=new Map<THREE.MeshStandardMaterial,THREE.Color>();
 const corner={value:new THREE.Vector3(x,LIFT,z)},byDoor={value:0};
 const lights=CANDLES.map(([a,b,c])=>({x:x+a,y:LIFT+b,z:z+c,color:0xffbd78,baseIntensity:0,distance:11,phase:a+c,kind:'sconce' as const}));
 let gone=false,full=false,inside=false,fetched=false,day=1,eye=0;
 const gloom=buildGloom();church.add(gloom.group);gloom.materials.forEach(m=>own.add(m));gloom.geometries.forEach(g=>geometries.add(g));
 // The snow lies on the ledges as it does on the roofs over them
 if(snow){
  const white=makeMatte(new THREE.MeshStandardMaterial({color:SNOW,roughness:1}));own.add(white);
  for(const [x0,x1,z0,z1] of LEDGES){
   const g=new THREE.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2).translate((x0+x1)/2,KROV_HEIGHT+.015,(z0+z1)/2);
   geometries.add(g);church.add(new THREE.Mesh(g,white));
  }
 }
 const dim=()=>{for(const [m,glow] of glass)m.emissiveIntensity=glow*(.04+day*.96);};
 /** The walls are seen from both sides: they darken as the eye comes under the roof, not of themselves. */
 const adapt=()=>{for(const [m,colour] of shell){m.color.copy(colour).multiplyScalar(1+(SHADE-1)*eye);m.emissive.setRGB(EMBER[0]*eye,EMBER[1]*eye,EMBER[2]*eye);}};
 const show=()=>{
  const light=parts.get('kostel_lod'),near=parts.get('kostel_outer'),within=parts.get('kostel_inner');
  if(light)light.visible=!(full&&near);
  if(near)near.visible=full;
  if(within)within.visible=inside;
  // From inside, the dark boxes behind the doors would stand in the way
  gloom.group.visible=!!(light||near)&&!inside;
 };
 /** A copy with materials of its own: the snow of one visit must not stay on the next. */
 const dress=(scene:THREE.Object3D,part:ChurchPart)=>{
  const copy=scene.clone(true),twins=new Map<THREE.Material,THREE.MeshStandardMaterial>();
  copy.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
   const was=mesh.material as THREE.MeshStandardMaterial;
   let m=twins.get(was);
   if(!m){
    m=makeMatte(was.clone());twins.set(was,m);own.add(m);
    if(snow&&m.name.includes('roofing')){m.map=null;m.normalMap=null;m.color.setHex(SNOW);}
    if(m.name.includes('stained glass'))glass.set(m,m.emissiveIntensity);
    else if(m.name.includes('candle flame'))m.userData.selfLit='fire';
    else if(part!=='kostel_lod'){
     m.emissiveMap=m.map;m.emissiveIntensity=1;
     if(part==='kostel_outer'){shell.set(m,m.color.clone());m.emissive.setRGB(0,0,0);}
     else{m.color.multiplyScalar(SHADE);m.emissive.setRGB(...EMBER);}
    }
    if(part!=='kostel_lod'&&!m.name.includes('roofing'))clearWithin(m,corner,byDoor);
    for(const t of [m.map,m.normalMap,m.emissiveMap])if(t)textures.add(t);
   }
   mesh.material=m;geometries.add(mesh.geometry);
  });
  return copy;
 };
 /** The stairs of the model are one stuff all over: their treads get their edges here. */
 const nosings=()=>{
  const m=makeMatte(new THREE.MeshStandardMaterial({color:0x5c5044,roughness:1}));
  clearWithin(m,corner,byDoor);own.add(m);
  const group=new THREE.Group();group.name='towerNosings';
  for(const flight of STAIR_NOSINGS){const g=nosingGeometry(flight);geometries.add(g);group.add(new THREE.Mesh(g,m));}
  return group;
 };
 const add=(part:ChurchPart)=>{void load(part).then(g=>{
  if(gone||!g)return;
  const o=dress(g.scene,part);parts.set(part,o);church.add(o);
  if(part==='kostel_inner')o.add(nosings());
  dim();adapt();show();
 });};
 add('kostel_lod');
 return {
  lights,
  update(vx,vz,vy=0){
   const distance=distanceToPlot(plot,vx-x,vz-z);
   if(!fetched&&distance<CHURCH_FETCH){fetched=true;add('kostel_outer');add('kostel_inner');}
   const nowFull=showsFull(distance,full),nowInside=showsInside(vx-x,vz-z,inside);
   if(nowFull!==full||nowInside!==inside){
    full=nowFull;inside=nowInside;byDoor.value=inside?1:0;show();
    for(const l of lights)l.baseIntensity=inside?7:0;
   }
   const want=underRoof(vx-x,vz-z,vy)?1:0;
   if(eye!==want){eye=Math.abs(want-eye)<.02?want:eye+(want-eye)*.09;adapt();}
  },
  daylight(next){if(Math.abs(next-day)<.005)return;day=next;dim();},
  under:()=>eye,
  seen:()=>inside&&parts.has('kostel_inner'),
  dispose(){
   gone=true;church.removeFromParent();
   // Frees the graphics memory; the loaded files stay, and are sent up again on the next visit
   own.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());
  },
 };
}
