/** The guard of the golden Písař Ondřej (docs/PISAR-ONDREJ.md): the shipped file, the way he stands with staff and
 * torch, his name in new and old games, and the step the cat takes clear of him. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {CAT_CLEAR,catStart} from './catWays';
import {createInitialGameState} from './engine';
import {HERO,HERO_STAND} from './hero';
import {dressHero} from './heroModel';
import {STORAGE_KEY,loadExpeditionState,readExpedition,serializeExpedition} from './saveState';

/** Loads the file without its pictures, which need a browser to decode. */
async function load(){
 const file=readFileSync(new URL(`../assets/subterraneum/characters/${HERO.model}`,import.meta.url));
 const length=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+length).toString()),binary=file.subarray(20+length);
 delete json.images;delete json.textures;delete json.samplers;
 for(const m of json.materials){delete m.normalTexture;delete m.pbrMetallicRoughness?.baseColorTexture;}
 let text=JSON.stringify(json);while(Buffer.byteLength(text)%4)text+=' ';
 const head=Buffer.alloc(20);head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+Buffer.byteLength(text)+binary.length,8);head.writeUInt32LE(Buffer.byteLength(text),12);head.write('JSON',16);
 const out=Buffer.concat([head,Buffer.from(text),binary]);
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 return {gltf,bytes:file.length};
}
const skinnedBox=(root:THREE.Object3D)=>{
 const box=new THREE.Box3(),v=new THREE.Vector3();let triangles=0;
 root.traverse(o=>{const m=o as THREE.SkinnedMesh;if(!m.isSkinnedMesh)return;
  const at=m.geometry.attributes.position;triangles+=m.geometry.index!.count/3;
  for(let i=0;i<at.count;i++){v.fromBufferAttribute(at,i);m.applyBoneTransform(i,v);box.expandByPoint(v.applyMatrix4(m.matrixWorld));}
 });
 return {box,triangles};
};

test('Písař Ondřej: the file is small and brings his skeleton and movements',async()=>{
 const {gltf,bytes}=await load();
 assert.ok(bytes<1_200_000,`file stays small: ${bytes}`);
 assert.deepEqual(gltf.animations.map(a=>a.name).sort(),[...HERO.clips].sort());
});

test('Písař Ondřej: he stands 1.9 m tall, the staff on the ground, both fists on their shafts',async()=>{
 const {gltf}=await load(),hero=dressHero(gltf);
 hero.root.updateMatrixWorld(true);
 const {box,triangles}=skinnedBox(hero.root);
 assert.ok(triangles<=20_000,`triangles ${triangles}`);
 assert.ok(Math.abs(box.max.y-HERO.height)<.03,`height ${box.max.y}`);
 assert.ok(Math.abs(box.min.y)<.05,`feet ${box.min.y}`);
 const at=(name:string)=>{const o=hero.root.getObjectByName('mixamorig'+name);assert.ok(o,name);return o!.getWorldPosition(new THREE.Vector3());};
 for(const [side,stand] of [['Right',HERO_STAND.torch],['Left',HERO_STAND.staff]] as const){
  const shaft=new THREE.Line3(new THREE.Vector3(...stand.grip as [number,number,number]),new THREE.Vector3(...stand.grip as [number,number,number]).add(new THREE.Vector3(...stand.axis as [number,number,number])));
  const fist=at(side+'Hand').add(at(side+'HandMiddle1')).multiplyScalar(.5);
  assert.ok(fist.distanceTo(shaft.closestPointToPoint(fist,false,new THREE.Vector3()))<.08,`${side} fist is off its shaft`);
 }
 const staff=new THREE.Box3().setFromObject(hero.root.getObjectByName('staff')!);
 assert.ok(Math.abs(staff.min.y)<.03,`staff foot ${staff.min.y}`);
 assert.ok(Math.abs(staff.max.y-HERO_STAND.staff.length)<.05,`staff head ${staff.max.y}`);
 assert.ok(at('RightHand').x<0&&at('LeftHand').x>0,'torch in the right hand, staff in the left');
 // whatever moves him later takes the torch and the staff along
 assert.equal(hero.root.getObjectByName('world-torch')!.parent!.name,'mixamorigRightHand');
 assert.equal(hero.root.getObjectByName('staff')!.parent!.name,'mixamorigLeftHand');
 const flame=hero.root.getObjectByName('body_flame')!;
 hero.update(1,false);assert.equal(flame.visible,false);hero.update(2,true);assert.equal(flame.visible,true);
 hero.dispose();
});

test('Písař Ondřej: a new game carries his name and an old one takes it over',()=>{
 const s=createInitialGameState(1465,true);
 assert.equal(s.party.player.name,HERO.name);
 const old=structuredClone(s);old.party.player.name=HERO.formerNames[0];
 const raw=serializeExpedition(old);
 assert.equal(readExpedition(raw).party.player.name,HERO.name);
 const g=globalThis as any,was=g.window,store=new Map([[STORAGE_KEY,raw]]);
 g.window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}};
 try{assert.equal(loadExpeditionState()!.party.player.name,HERO.name);}finally{if(was===undefined)delete g.window;else g.window=was;}
});

test('Písař Ondřej: the cat takes over a step clear of him and never through a wall',()=>{
 const [far,near]=CAT_CLEAR;
 assert.deepEqual(catStart(5.5,5.5,0,()=>true),[5.5+far,5.5]);
 // a wall a little over a metre ahead: the shorter step still goes forward
 assert.deepEqual(catStart(5.5,5.5,0,x=>x<5.5+near+.05),[5.5+near,5.5]);
 // a thin wall between him and the far place
 const [x]=catStart(5.5,5.5,0,(x,y)=>!(Math.abs(y-5.5)<1e-9&&x>5.6&&x<5.85));
 assert.notEqual(x,5.5+far);
 assert.deepEqual(catStart(5.5,5.5,0,()=>false),[5.5,5.5]);
});
