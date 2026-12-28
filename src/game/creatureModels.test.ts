/** The shipped model files themselves: every one has to fit its game figure.
 * A deleted file is fine (the built figure returns) and its test is skipped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {CaveCreatureModel} from './caveCreatureModel';
import {WolfModel} from './wolfModel';
import {SpiderModel,spiderStanding} from './spiderModel';
import {rememberClips} from './creatureSkin';

/** Loads a file without its pictures, which need a browser to decode. */
async function load(art:string){
 const file=readFileSync(new URL(`../assets/subterraneum/models/${art}.glb`,import.meta.url));
 const length=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+length).toString()),binary=file.subarray(20+length);
 delete json.images;delete json.textures;delete json.samplers;
 for(const m of json.materials){delete m.normalTexture;delete m.pbrMetallicRoughness?.baseColorTexture;}
 let text=JSON.stringify(json);while(Buffer.byteLength(text)%4)text+=' ';
 const head=Buffer.alloc(20);head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+Buffer.byteLength(text)+binary.length,8);head.writeUInt32LE(Buffer.byteLength(text),12);head.write('JSON',16);
 const out=Buffer.concat([head,Buffer.from(text),binary]);
 const gltf=await new GLTFLoader().parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 rememberClips(gltf.scene,gltf.animations);
 return {gltf,bytes:file.length};
}
const paint=(w:number,h:number)=>new THREE.DataTexture(new Uint8Array(w*h*4).fill(120),w,h);
const calm={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
const FIGURES:Record<string,()=>CaveCreatureModel|WolfModel|SpiderModel>={
 giant_rat:()=>new CaveCreatureModel('giant_rat',paint(132,98),'r'),
 giant_toad:()=>new CaveCreatureModel('giant_toad',paint(140,96),'t'),
 cave_dog:()=>new CaveCreatureModel('cave_dog',paint(138,116),'d'),
 giant_snake:()=>new CaveCreatureModel('giant_snake',paint(128,100),'s'),
 wolf:()=>new WolfModel(paint(378,264),'w'),
 spider_mother:()=>new SpiderModel(true,'m'),
 spiderling:()=>new SpiderModel(false,'y'),
};

for(const [art,make] of Object.entries(FIGURES))test(`${art}: the file drives, attacks, dies and keeps its feet on the floor`,async t=>{
 if(!existsSync(new URL(`../assets/subterraneum/models/${art}.glb`,import.meta.url)))return t.skip('no file, the built figure is used');
 const {gltf,bytes}=await load(art),model=make() as any;
 assert.ok(bytes<900_000,'file stays small');
 assert.deepEqual(gltf.animations.map(a=>a.name).sort(),['Attack','Death','Hit','Idle','Move','Retreat']);
 assert.equal(model.adoptSkin(gltf.scene),true);
 const skin=model.root.getObjectByName('model from file') as THREE.Object3D;
 const ground=art.startsWith('spider')?spiderStanding(0,0,0,model.scale):undefined;
 const check=()=>{model.root.updateMatrixWorld(true);skin.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name));};
 const feet=()=>{const found:number[]=[];skin.traverse(o=>{if(/^(tip_|foot_)/.test(o.name)&&!(art.startsWith('spider')&&o.name.startsWith('foot_')))found.push(o.getWorldPosition(new THREE.Vector3()).y);});return found;};
 model.pose({...calm,ground});check();
 const ys=feet();assert.equal(ys.length,art==='giant_snake'?0:art.startsWith('spider')?8:4);
 for(const y of ys)assert.ok(y>-.12&&y<.3,`foot at ${y}`);
 let meshes=0;const eyes:THREE.MeshStandardMaterial[]=[];
 skin.traverse(o=>{const s=o as THREE.SkinnedMesh;if(!s.isSkinnedMesh)return;meshes++;const m=s.material as THREE.MeshStandardMaterial;if(m.name==='eye')eyes.push(m);});
 assert.equal(meshes,3);assert.equal(eyes.length,1);
 // The game tints figures with a pale glow: an eye has to stay dark under it, or be lit in its own colour.
 const lit=art==='wolf'||art==='cave_dog';
 model.appearance(new THREE.Color(1,1,1),new THREE.Color(1,1,1),.2,1);
 if(lit)assert.ok(!eyes[0].vertexColors&&eyes[0].emissive.getHex()!==0xffffff,'lit eye');
 else assert.equal(eyes[0].customProgramCacheKey(),'creature-coat-v1','dark eye');
 for(const attackKind of ['quick','heavy','howl'] as const)for(let f=0;f<=50;f+=5){model.pose({...calm,ground,time:f/60,attackElapsed:f/60,attackKind});check();}
 model.pose({...calm,ground,hit:1});check();
 for(const t of [.2,.6,1]){model.fall(t);check();}
 model.dispose();
});
