/** GUARD of the golden on sitting (docs/SEDANI.md): wood drawn at the height of a seat is either written down as
 * furniture one sits on, or named in NOT_SEATS with the reason. It reads what is drawn: the models of the church and
 * of the crypt under it, the outdoor kits and the house. Seats of stone it cannot tell from any other stone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {CHURCH_FURNITURE,NOT_SEATS,cellaPropFurniture,houseFurniture,placesOf,type Furniture} from './seats';
import {CELLA_ORIGIN,SHIPPED_CELLA_LAYOUT,emptyCellaLayout} from './cellaLayout';
import {createGothicArmchair,createGothicMats,createTrestleTable} from './gothicFurniture';
import {GOTHIC_SCALE,isGothicFurniture} from './gothicFurnitureData';

const LOW=.38,HIGH=.72,NARROW=.35,SHORT=.4;
interface Board {x0:number;x1:number;z0:number;z1:number;y:number}
type Triangle=readonly [THREE.Vector3,THREE.Vector3,THREE.Vector3];

/** The flat tops turned up at the height of a seat, each patch of joined triangles by itself. */
function boards(triangles:Triangle[]):Board[]{
 const up=new THREE.Vector3(),side=new THREE.Vector3(),heights=new Map<string,Triangle[]>();
 for(const t of triangles){
  up.subVectors(t[1],t[0]).cross(side.subVectors(t[2],t[0])).normalize();
  const y=(t[0].y+t[1].y+t[2].y)/3;
  if(up.y<.95||y<LOW||y>HIGH)continue;
  const at=y.toFixed(2);(heights.get(at)??heights.set(at,[]).get(at)!).push(t);
 }
 const out:Board[]=[];
 for(const [y,list] of heights){
  const parent=new Map<string,string>(),key=(v:THREE.Vector3)=>v.x.toFixed(2)+','+v.z.toFixed(2);
  const find=(k:string):string=>{let p=parent.get(k)??k;while(p!==(parent.get(p)??p))p=parent.get(p)!;parent.set(k,p);return p;};
  for(const t of list){const r=find(key(t[0]));parent.set(find(key(t[1])),r);parent.set(find(key(t[2])),r);}
  const patches=new Map<string,Board>();
  for(const t of list)for(const v of t){
   const r=find(key(t[0])),b=patches.get(r)??{x0:v.x,x1:v.x,z0:v.z,z1:v.z,y:Number(y)};
   b.x0=Math.min(b.x0,v.x);b.x1=Math.max(b.x1,v.x);b.z0=Math.min(b.z0,v.z);b.z1=Math.max(b.z1,v.z);patches.set(r,b);
  }
  for(const b of patches.values())if(Math.min(b.x1-b.x0,b.z1-b.z0)>=NARROW&&Math.max(b.x1-b.x0,b.z1-b.z0)>=SHORT)out.push(b);
 }
 return out;
}

/** The wooden triangles of a glTF file, without its pictures. */
function woodOfModel(path:string):Triangle[]{
 const file=fs.readFileSync(path),head=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+head).toString());
 const bin=file.subarray(28+head,28+head+file.readUInt32LE(20+head));
 const views=new Map<number,Uint8Array>();
 const view=(i:number)=>{
  let out=views.get(i);if(out)return out;
  const v=json.bufferViews[i],packed=v.extensions?.EXT_meshopt_compression;
  if(packed){
   out=new Uint8Array(packed.count*packed.byteStride);const from=packed.byteOffset??0;
   MeshoptDecoder.decodeGltfBuffer(out,packed.count,packed.byteStride,bin.subarray(from,from+packed.byteLength),packed.mode,packed.filter);
  }else out=new Uint8Array(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));
  views.set(i,out);return out;
 };
 const WIDTH:Record<number,number>={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
 const accessor=(i:number)=>{
  const a=json.accessors[i],v=json.bufferViews[a.bufferView],size=WIDTH[a.componentType],n=a.type==='SCALAR'?1:Number(a.type[3]);
  const raw=view(a.bufferView),data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const stride=v.byteStride??v.extensions?.EXT_meshopt_compression?.byteStride??n*size;
  const read=(at:number):number=>{
   const c=a.componentType,x=c===5126?data.getFloat32(at,true):c===5125?data.getUint32(at,true):c===5123?data.getUint16(at,true):c===5122?data.getInt16(at,true):c===5121?data.getUint8(at):data.getInt8(at);
   return !a.normalized?x:c===5122?Math.max(x/32767,-1):c===5123?x/65535:c===5120?Math.max(x/127,-1):x/255;
  };
  return Array.from({length:a.count*n},(_,k)=>read((a.byteOffset??0)+Math.floor(k/n)*stride+(k%n)*size));
 };
 const out:Triangle[]=[];
 const walk=(i:number,under:THREE.Matrix4)=>{
  const node=json.nodes[i],own=new THREE.Matrix4();
  if(node.matrix)own.fromArray(node.matrix);
  else own.compose(new THREE.Vector3(...(node.translation??[0,0,0])),new THREE.Quaternion(...(node.rotation??[0,0,0,1])),new THREE.Vector3(...(node.scale??[1,1,1])));
  own.premultiply(under);
  if(node.mesh!==undefined)for(const part of json.meshes[node.mesh].primitives){
   if(!/oak|wood|timber/i.test(json.materials[part.material]?.name??''))continue;
   const p=accessor(part.attributes.POSITION),at=Array.from({length:p.length/3},(_,k)=>new THREE.Vector3(p[k*3],p[k*3+1],p[k*3+2]).applyMatrix4(own));
   const index=part.indices===undefined?at.map((_,k)=>k):accessor(part.indices);
   for(let t=0;t<index.length;t+=3)out.push([at[index[t]],at[index[t+1]],at[index[t+2]]]);
  }
  for(const child of node.children??[])walk(child,own);
 };
 for(const root of json.scenes[json.scene??0].nodes)walk(root,new THREE.Matrix4());
 return out;
}

/** The wooden triangles of one part of an outdoor kit (positions in 2 mm steps). */
function woodOfKit(part:{p:string;s:string;i:string}):Triangle[]{
 const bytes=(text:string)=>new Uint8Array(Buffer.from(text,'base64'));
 const p=new Int16Array(bytes(part.p).buffer),count=bytes(part.s).length,raw=bytes(part.i).buffer;
 const index=count<65536?new Uint16Array(raw):new Uint32Array(raw);
 const at=(k:number)=>new THREE.Vector3(p[k*3]/500,p[k*3+1]/500,p[k*3+2]/500);
 const out:Triangle[]=[];
 for(let t=0;t<index.length;t+=3)out.push([at(index[t]),at(index[t+1]),at(index[t+2])]);
 return out;
}

const within=(b:Board,x:number,z:number)=>x>b.x0-.08&&x<b.x1+.08&&z>b.z0-.08&&z<b.z1+.08;
/** Boards that are neither furniture nor excused. */
function unknown(where:string,found:Board[],furniture:readonly Furniture[]):string[]{
 const sat=[...furniture,...furniture.flatMap(placesOf)];
 return found
  .filter(b=>!sat.some(s=>within(b,s.x,s.z)))
  .filter(b=>!NOT_SEATS.some(n=>n.where===where&&(b.x0+b.x1)/2>n.x0&&(b.x0+b.x1)/2<n.x1&&(b.z0+b.z1)/2>n.z0&&(b.z0+b.z1)/2<n.z1))
  .map(b=>`${where}: wood at ${((b.x0+b.x1)/2).toFixed(2)},${((b.z0+b.z1)/2).toFixed(2)}, top ${b.y}, ${(b.x1-b.x0).toFixed(2)} x ${(b.z1-b.z0).toFixed(2)} m`);
}
/** Furniture whose seat has no wood of its height under it: a list that drifted from what is drawn. */
const adrift=(found:Board[],furniture:readonly Furniture[])=>furniture.filter(f=>f.family!=='bed')
 .flatMap(placesOf).filter(s=>!found.some(b=>Math.abs(b.y-s.top)<.05&&within(b,s.x,s.z)))
 .map(s=>`${s.x.toFixed(2)},${s.z.toFixed(2)} top ${s.top}`);

const ADVICE='\nWrite it down in src/game/seats.ts: as furniture of its family, or in NOT_SEATS with the reason (docs/SEDANI.md).';
/** Which plan each model of the church folder is measured in. A new file must be told apart here. */
const FRAME:Record<string,'church'|'crypt'>={kostel_inner:'church',kostel_outer:'church',kostel_lod:'church',krypta:'crypt',chodba:'crypt',portal:'crypt'};

test('the church and the crypt under it: every wooden seat of their models can be sat on',async()=>{
 await MeshoptDecoder.ready;
 const dir='src/assets/subterraneum/church',church:Board[]=[],crypt:Board[]=[];
 for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.glb')).map(n=>n.slice(0,-4))){
  assert.ok(FRAME[name],`${name}.glb: say in FRAME which plan it stands in`);
  (FRAME[name]==='church'?church:crypt).push(...boards(woodOfModel(`${dir}/${name}.glb`)));
 }
 assert.deepEqual([...unknown('church',church,CHURCH_FURNITURE),...unknown('crypt',crypt,[])],[],ADVICE);
 assert.deepEqual(adrift(church,CHURCH_FURNITURE),[],'a seat listed where no seat is drawn');
});

test('the outdoor kits hold no wooden seat that is not written down',()=>{
 const found:string[]=[];
 for(const kit of ['cemetery','cloister','shelters']){
  const parts=JSON.parse(fs.readFileSync(`src/assets/subterraneum/${kit}/kit.json`,'utf8')) as Record<string,Record<string,{p:string;s:string;i:string}>>;
  for(const [name,materials] of Object.entries(parts))for(const [material,mesh] of Object.entries(materials))
   if(/oak|wood|timber/i.test(material))found.push(...unknown(`${kit}/${name}`,boards(woodOfKit(mesh)),[]));
 }
 assert.deepEqual(found,[],ADVICE);
});

/** The triangles of the meshes that `keep` takes. */
function trianglesOf(root:THREE.Object3D,keep:(mesh:THREE.Mesh)=>boolean):Triangle[]{
 const out:Triangle[]=[];root.updateMatrixWorld(true);
 root.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.isMesh||!keep(mesh))return;
  const p=mesh.geometry.getAttribute('position'),index=mesh.geometry.index;
  const at=(k:number)=>new THREE.Vector3().fromBufferAttribute(p,index?index.getX(k):k).applyMatrix4(mesh.matrixWorld);
  for(let t=0;t<(index?index.count:p.count);t+=3)out.push([at(t),at(t+1),at(t+2)]);
 });
 return out;
}

test('the house: every wooden seat drawn can be sat on',()=>{
 // the Gothic pieces of the editor stand at any angle, where a box along the axes says nothing: the next test has them
 const layout={...SHIPPED_CELLA_LAYOUT,props:SHIPPED_CELLA_LAYOUT.props.filter(p=>!isGothicFurniture(p.asset))};
 const root=new THREE.Group();buildMonasteryLevel(root,createMonasteryFloor(layout),null,()=>null);
 root.getObjectByName('refectory-figures')!.removeFromParent();
 // oak and dark wood, by their colours; `adrift` below fails if they stop being found
 const WOOD=['65432b','33261c'];
 const found=boards(trianglesOf(root,m=>WOOD.includes((m.material as THREE.MeshStandardMaterial).color?.getHexString()))),furniture=houseFurniture(layout);
 assert.deepEqual(unknown('house',found,furniture),[],ADVICE);
 assert.deepEqual(adrift(found,furniture),[],'a seat listed where no seat is drawn');
});

test('the Gothic armchair is sat on where it is drawn, and the trestle table is a seat at no size',()=>{
 const mats=createGothicMats(undefined,new THREE.MeshStandardMaterial(),[]);
 for(const scale of [GOTHIC_SCALE.min,1,GOTHIC_SCALE.max]){
  const drawn=(model:THREE.Group)=>{model.scale.setScalar(scale);return boards(trianglesOf(model,()=>true));};
  assert.deepEqual(drawn(createTrestleTable(mats)),[],`table at ${scale}`);
  const [chair]=cellaPropFurniture({...emptyCellaLayout(),props:[{id:'prop-chair',asset:'armchair',pose:{x:7.5,y:0,z:7.5,yaw:0,scale}}]});
  const seat={...chair,x:chair.x-CELLA_ORIGIN.x-7.5,z:chair.z-CELLA_ORIGIN.z-7.5},found=drawn(createGothicArmchair(mats));
  assert.deepEqual(unknown('gothic',found,[seat]),[],ADVICE);
  assert.deepEqual(adrift(found,[seat]),[],`chair at ${scale}`);
 }
});
