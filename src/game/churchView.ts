/** The abbey church: the author's model (Carbunculi v0.6, packed by scripts/pack-church-models.mjs) set on its plot.
 * Far off a light one is shown; close by, the full shell. What is under the roof is not loaded: one cannot walk in yet.
 * The model counts from the north-west
 * corner of the plot, in metres, x east and z south, so it needs no turning and no scaling.
 * The files take a moment to arrive: until then the plot is bare, or the light one stands in for the full one. */
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeMatte} from './matteMaterial';

export type ChurchPart='kostel_lod'|'kostel_outer';
/** Metres from the plot: the full model is fetched, then shown, then given up again (no flicker on the line). */
export const CHURCH_FETCH=45,CHURCH_NEAR=24,CHURCH_AWAY=30;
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
   .catch(e=>{console.warn('['+part+'] church failed to load',e);loaded.delete(part);return null;});
  loaded.set(part,p);
 }
 return p;
}

/** Behind each of the four open doors: shadow and a candle or two. The church is longer than the camera sees, so
 * without it the sky would show through. It goes when one can walk in. Model metres; `open` is the side of the door. */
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

export interface ChurchVisual {
 /** Where the viewer stands, in the world. */
 update:(x:number,z:number)=>void;
 /** The windows are as bright as the day behind them. */
 daylight:(day:number)=>void;
 dispose:()=>void;
}

export function buildChurch(root:THREE.Group,x:number,z:number,plot:readonly Plot[],snow:boolean):ChurchVisual{
 const church=new THREE.Group();church.name='church';church.position.set(x,LIFT,z);root.add(church);
 const parts=new Map<ChurchPart,THREE.Object3D>(),glass=new Map<THREE.MeshStandardMaterial,number>();
 const own=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>(),textures=new Set<THREE.Texture>();
 let gone=false,full=false,fetched=false,day=1;
 const gloom=buildGloom();church.add(gloom.group);gloom.materials.forEach(m=>own.add(m));gloom.geometries.forEach(g=>geometries.add(g));
 const dim=()=>{for(const [m,glow] of glass)m.emissiveIntensity=glow*(.04+day*.96);};
 const show=()=>{
  const light=parts.get('kostel_lod'),near=parts.get('kostel_outer');
  if(light)light.visible=!(full&&near);
  if(near)near.visible=full;
  gloom.group.visible=!!(light||near);
 };
 /** A copy with materials of its own: the snow of one visit must not stay on the next. */
 const dress=(scene:THREE.Object3D)=>{
  const copy=scene.clone(true),twins=new Map<THREE.Material,THREE.MeshStandardMaterial>();
  copy.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
   const was=mesh.material as THREE.MeshStandardMaterial;
   let m=twins.get(was);
   if(!m){
    m=makeMatte(was.clone());twins.set(was,m);own.add(m);
    if(snow&&m.name.includes('roofing')){m.map=null;m.normalMap=null;m.color.setHex(SNOW);}
    if(m.name.includes('stained glass'))glass.set(m,m.emissiveIntensity);
    for(const t of [m.map,m.normalMap,m.emissiveMap])if(t)textures.add(t);
   }
   mesh.material=m;geometries.add(mesh.geometry);
  });
  return copy;
 };
 const add=(part:ChurchPart)=>{void load(part).then(g=>{
  if(gone||!g)return;
  const o=dress(g.scene);parts.set(part,o);church.add(o);dim();show();
 });};
 add('kostel_lod');
 return {
  update(vx,vz){
   const distance=distanceToPlot(plot,vx-x,vz-z);
   if(!fetched&&distance<CHURCH_FETCH){fetched=true;add('kostel_outer');}
   const now=showsFull(distance,full);
   if(now!==full){full=now;show();}
  },
  daylight(next){if(Math.abs(next-day)<.005)return;day=next;dim();},
  dispose(){
   gone=true;church.removeFromParent();
   // Frees the graphics memory; the loaded files stay, and are sent up again on the next visit
   own.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());
  },
 };
}
