/** The guard of the floors and stairs of the west tower against the model of the church as the game loads it: the eye
 * comes nowhere near enough to a wall, rail or beam for the picture to flicker, and stands on something everywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {FLIGHTS,FLOORS,type FloorId} from './churchTower';
import {openPassages} from './churchView';
import {modelClearance,type ModelClearance} from './modelClearance';
import {inRect,type Rect} from './stairFlight';

/** The eye of one walking, and the height of the shoulders. */
const HEIGHTS=[1.46,.8];
/** Nearer than this the lens cuts into what is there. */
const LEAST=.2;

/** A model of the church as the game loads it, less its pictures, which Node cannot decode. */
async function load(file:Buffer):Promise<THREE.Group>{
 const length=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+length).toString()),binary=file.subarray(20+length);
 delete json.images;delete json.textures;delete json.samplers;
 for(const m of json.materials){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;
  delete m.pbrMetallicRoughness?.baseColorTexture;delete m.pbrMetallicRoughness?.metallicRoughnessTexture;}
 let text=JSON.stringify(json);while(Buffer.byteLength(text)%4)text+=' ';
 const head=Buffer.alloc(20);
 head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+Buffer.byteLength(text)+binary.length,8);
 head.writeUInt32LE(Buffer.byteLength(text),12);head.write('JSON',16);
 const out=Buffer.concat([head,Buffer.from(text),binary]);
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 return gltf.scene;
}
let loaded:Promise<THREE.Group[]>|undefined;
const church=()=>loaded??=Promise.all([
 load(readFileSync(new URL('../assets/subterraneum/church/kostel_inner.glb',import.meta.url))),
 load(readFileSync(new URL('../assets/subterraneum/church/kostel_outer.glb',import.meta.url))),
]).then(([inner,outer])=>{openPassages(outer);return [inner,outer];});

const steps=(from:number,to:number,by:number)=>{
 const n=Math.max(1,Math.ceil((to-from)/by));
 return Array.from({length:n+1},(_,i)=>from+(to-from)*i/n);
};
/** What is wrong with a place: too near to something, or nothing underfoot. */
function fault(model:ModelClearance,x:number,y:number,z:number,ground=true):string|undefined{
 for(const h of HEIGHTS){
  const d=model.near(x,y+h,z);
  if(d<LEAST)return `${d.toFixed(2)} m at ${x.toFixed(2)},${(y+h).toFixed(2)},${z.toFixed(2)}`;
 }
 if(ground&&model.under(x,z,y)===undefined)return `nothing underfoot at ${x.toFixed(2)},${z.toFixed(2)}`;
}
const report=(faults:string[])=>`${faults.length} places, e.g. ${faults.slice(0,4).join('; ')}`;

for(const id of Object.keys(FLOORS) as FloorId[]){
 const floor=FLOORS[id];
 test(`church floors: ${id} — the body of the free view is nowhere in the walls, and the floor is under it`,async()=>{
  const model=modelClearance(await church(),[floor.height-.5,floor.height+2]),faults:string[]=[];
  for(const [x0,x1,z0,z1] of floor.rects)for(const x of steps(x0,x1,.1))for(const z of steps(z0,z1,.1)){
   const bad=fault(model,x,floor.height,z);if(bad)faults.push(bad);
  }
  assert.equal(faults.length,0,report(faults));
 });
 test(`church floors: ${id} — the grid stands and walks clear of the walls`,async()=>{
  const model=modelClearance(await church(),[floor.height-.5,floor.height+2]),faults:string[]=[];
  for(const [key,[x,z]] of Object.entries(floor.spots)){
   const bad=fault(model,x,floor.height,z);if(bad)faults.push(`${key}: ${bad}`);
   const [col,row]=key.split(',').map(Number);
   for(const next of [(col+1)+','+row,col+','+(row+1)]){
    const to=floor.spots[next];if(!to)continue;
    const n=Math.ceil(Math.hypot(to[0]-x,to[1]-z)/.05);
    for(let i=1;i<n;i++){
     const way=fault(model,x+(to[0]-x)*i/n,floor.height,z+(to[1]-z)*i/n,false);
     if(way){faults.push(`${key} > ${next}: ${way}`);break;}
    }
   }
  }
  assert.equal(faults.length,0,report(faults));
 });
}

test('church floors: on every floor one can walk from the stair to every place to stand',()=>{
 const STEP=.05,within=(rects:readonly Rect[],x:number,z:number)=>
  rects.some(([x0,x1,z0,z1])=>inRect([x0-1e-9,x1+1e-9,z0-1e-9,z1+1e-9],x,z));
 for(const id of Object.keys(FLOORS) as FloorId[]){
  const floor=FLOORS[id],[sx,sz]=floor.spots['2,2']??floor.spots['2,4'];
  // a flood over the rails, a few centimetres at a time
  const key=(i:number,j:number)=>i+','+j,start=[Math.round(sx/STEP),Math.round(sz/STEP)],seen=new Set([key(start[0],start[1])]),queue=[start];
  for(let q=queue.pop();q;q=queue.pop())for(const [i,j] of [[q[0]+1,q[1]],[q[0]-1,q[1]],[q[0],q[1]+1],[q[0],q[1]-1]]){
   if(seen.has(key(i,j))||!within(floor.rects,i*STEP,j*STEP))continue;
   seen.add(key(i,j));queue.push([i,j]);
  }
  for(const [spot,[x,z]] of Object.entries(floor.spots))
   assert.ok([0,1].some(a=>[0,1].some(b=>seen.has(key(Math.floor(x/STEP)+a,Math.floor(z/STEP)+b)))),`${id} ${spot} cannot be walked to`);
 }
});

test('church floors: the stairs of the tower lead the eye clear of the walls',async()=>{
 const models=await church(),faults:string[]=[];
 for(const flight of Object.values(FLIGHTS)){
  const path=flight.path,ys=steps(0,path.length,.5).map(s=>path.at(s).y);
  const model=modelClearance(models,[Math.min(...ys)-.5,Math.max(...ys)+2]);
  for(const s of steps(0,path.length,.05)){
   const p=path.at(s),d=model.near(p.x,p.y+1.46,p.z);
   if(d<LEAST)faults.push(`${flight.id} at ${s.toFixed(1)} m: ${d.toFixed(2)} m at ${p.x.toFixed(2)},${(p.y+1.46).toFixed(2)},${p.z.toFixed(2)}`);
  }
 }
 assert.equal(faults.length,0,report(faults));
});
