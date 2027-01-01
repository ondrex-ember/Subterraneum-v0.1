import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {FLOORS,LOOKOUT_PASSAGES,SPECULA_HEIGHT,STOREY_CUTS} from './churchTower';
import {openPassages} from './churchView';
import {cutGeometry,endPost,type Box} from './modelPassage';

const triangles=(g:THREE.BufferGeometry,place=new THREE.Matrix4()):THREE.Triangle[]=>{
 const at=g.getAttribute('position'),index=g.getIndex(),n=index?index.count:at.count;
 return Array.from({length:n/3},(_,i)=>{
  const [a,b,c]=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(at,index?index.getX(i*3+k):i*3+k).applyMatrix4(place));
  return new THREE.Triangle(a,b,c);
 });
};
const area=(g:THREE.BufferGeometry)=>triangles(g).reduce((sum,t)=>sum+t.getArea(),0);

test('passage: a wall is cut exactly along the box, and the picture on it stays where it was',()=>{
 const wall=new THREE.BoxGeometry(4,1,.2),cut=cutGeometry(wall,new THREE.Matrix4(),[[-.5,.5,-1,1,-1,1]])!;
 assert.ok(cut);
 // 10 m² of faces, less two of a metre on the sides and two strips of .2 on the top and bottom
 assert.ok(Math.abs(area(cut)-7.6)<1e-5,String(area(cut)));
 assert.ok(triangles(cut).every(t=>{const m=t.getMidpoint(new THREE.Vector3());return Math.abs(m.x)>=.5;}));
 const at=cut.getAttribute('position'),uv=cut.getAttribute('uv'),normal=cut.getAttribute('normal');
 let edge=0;
 for(let i=0;i<at.count;i++)if(Math.abs(at.getX(i)+.5)<1e-6&&normal.getZ(i)>.9){assert.ok(Math.abs(uv.getX(i)-.375)<1e-6);edge++;}
 assert.ok(edge>0);
});

test('passage: the box is in the space of the model, wherever the mesh stands in it, and what it misses is left alone',()=>{
 const wall=new THREE.BoxGeometry(4,1,.2),place=new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(10,0,0);
 assert.equal(cutGeometry(wall,place,[[-.5,.5,-1,1,-1,1]]),null);
 const cut=cutGeometry(wall,place,[[9,11,-1,1,-.5,.5]])!;
 assert.ok(Math.abs(area(cut)-7.6)<1e-5);
});

test('passage: the post that finishes a cut end stands on its foot',()=>{
 const box=new THREE.Box3();
 for(const g of endPost(1.24,.18,.28)){g.computeBoundingBox();box.union(g.boundingBox!);}
 assert.ok(Math.abs(box.min.y)<1e-6&&Math.abs(box.max.y-1.24)<1e-6);
});

/** The shell of the church as the game loads it, less its pictures, which Node cannot decode. */
async function shell():Promise<THREE.Group>{
 const file=readFileSync(new URL('../assets/subterraneum/church/kostel_outer.glb',import.meta.url));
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
 gltf.scene.updateMatrixWorld(true);
 return gltf.scene;
}
const meshes=(root:THREE.Object3D)=>{
 const out:THREE.Mesh[]=[];
 root.traverse(o=>{if((o as THREE.Mesh).isMesh)out.push(o as THREE.Mesh);});
 return out;
};

test('passage: both ways through the balustrade of the lookout are open in the model, and one can walk them',async()=>{
 const model=await shell();
 // a few millimetres inside the boxes, past the rounding of the stored points
 const inside=LOOKOUT_PASSAGES.map(([x0,x1,y0,y1,z0,z1]):Box=>[x0+.005,x1-.005,y0+.005,y1-.005,z0+.005,z1-.005]);
 const standing=()=>meshes(model).filter(m=>m.name!=='passagePost'&&cutGeometry(m.geometry,m.matrixWorld,inside));
 assert.ok(standing().length,'the model lays its balustrade there');
 openPassages(model);model.updateMatrixWorld(true);
 assert.equal(standing().length,0);
 assert.equal(meshes(model).filter(m=>m.name==='passagePost').length,4);
 const near=meshes(model).flatMap(m=>triangles(m.geometry,m.matrixWorld)).filter(t=>
  Math.max(t.a.y,t.b.y,t.c.y)>SPECULA_HEIGHT+.5&&Math.min(t.a.z,t.b.z,t.c.z)<17&&Math.max(t.a.z,t.b.z,t.c.z)>12);
 const spots=FLOORS.specula.spots,p=new THREE.Vector3(),q=new THREE.Vector3();
 for(const [from,to] of [['0,4','0,5'],['2,4','2,5']]){
  let clear=Infinity;
  for(let i=0;i<=40;i++)for(const eye of [.8,1.46]){
   p.set(spots[from][0]+(spots[to][0]-spots[from][0])*i/40,SPECULA_HEIGHT+eye,spots[from][1]+(spots[to][1]-spots[from][1])*i/40);
   for(const t of near)clear=Math.min(clear,t.closestPointToPoint(p,q).distanceTo(p));
  }
  assert.ok(clear>.2,`${from} > ${to} passes ${clear.toFixed(2)} m from the model`);
 }
});

test('passage: what stood in the way on the high floors is cut out of its own stuff only',async()=>{
 const model=await shell();
 const inside=([x0,x1,y0,y1,z0,z1]:Box):Box=>[x0+.005,x1-.005,y0+.005,y1-.005,z0+.005,z1-.005];
 /** How many meshes of that stuff still have something in the box. */
 const standing=(of:(stuff:string)=>boolean,box:Box)=>meshes(model).filter(m=>
  of((m.material as THREE.Material).name)&&cutGeometry(m.geometry,m.matrixWorld,[inside(box)])).length;
 const cuts=STOREY_CUTS.flatMap(({stuff,boxes})=>boxes.map(box=>{
  const listed=(name:string)=>stuff.some(s=>name.includes(s));
  assert.ok(standing(listed,box),`the model has ${stuff.join(' and ')} in ${box}`);
  return {listed,box,others:standing(name=>!listed(name),box)};
 }));
 // the jambs of the doorways under the ridge are of other stone, and run through the boxes
 assert.ok(cuts[0].others&&cuts[1].others);
 openPassages(model);model.updateMatrixWorld(true);
 for(const {listed,box,others} of cuts){
  assert.equal(standing(listed,box),0,`left in ${box}`);
  assert.equal(standing(name=>!listed(name),box),others,`more than its own stuff is cut from ${box}`);
 }
});
