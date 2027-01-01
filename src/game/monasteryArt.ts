import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {makeMatte} from './matteMaterial';
import { loadLocalImage } from './localArtLoader';
import { createPixelDataTexture,createNormalAndRoughnessTextures } from './gothicVaultGeo';
const surfaces=['wall','floor','vault','carved','trim','oak','iron','copper','linen'] as const;
const objects=['herbs','garlic','pitcher','jug','bread','logs','kettle','cheese','censer'] as const;
export type Surface=typeof surfaces[number];
export type ObjectArt=typeof objects[number];
export interface MonasteryArt {
  surfaces:Record<Surface,THREE.MeshStandardMaterial>;
  objects:Record<ObjectArt,{material:THREE.SpriteMaterial;aspect:number}>;
  /** Winter Garden plants by file name (herb-stage, sprout) and the leafless tree outside. */
  garden:Record<string,{map:THREE.Texture;width:number;height:number}>;
  materials:THREE.Material[];textures:THREE.Texture[];
  /** Optional forged utensils: the normal room is still usable if the GLB is missing. */
  hearthTools?:THREE.Group;geometries:THREE.BufferGeometry[];
}
const urls=import.meta.glob<string>('../assets/subterraneum/monastery/*.png',{eager:true,query:'?url',import:'default'});
const gardenUrls=import.meta.glob<string>('../assets/subterraneum/monastery/garden/*.png',{eager:true,query:'?url',import:'default'});
const url=(name:string)=>urls['../assets/subterraneum/monastery/'+name+'.png'];
export async function loadMonasteryArt(aniso:number):Promise<MonasteryArt>{
 const art={surfaces:{},objects:{},garden:{},materials:[],textures:[],geometries:[]} as unknown as MonasteryArt;
 try{
  await Promise.all(surfaces.map(async name=>{
   const im=await loadLocalImage(url(name)); const c=document.createElement('canvas');
   c.width=im.naturalWidth;c.height=im.naturalHeight;const ctx=c.getContext('2d')!;ctx.drawImage(im,0,0);
   const p=new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer);
   const map=createPixelDataTexture(p,c.width,c.height,true,true,aniso);
   const nr=createNormalAndRoughnessTextures(p,c.width,c.height,.85,aniso);
   const mat=new THREE.MeshStandardMaterial({map,...nr,roughness:.89,metalness:name==='iron'||name==='copper'?.38:.01});
   mat.normalScale.set(.27,.27);
   const tint:Record<Surface,number>={wall:0xc9cecb,floor:0xd3d7d4,vault:0xc3c5c6,carved:0xbbad97,trim:0xb19a7e,oak:0xd2c7b9,iron:0xc2bdb4,copper:0xded1b9,linen:0xcec4b3};
   mat.color.setHex(tint[name]);
   art.surfaces[name]=mat;art.materials.push(mat);art.textures.push(map,nr.normalMap,nr.roughnessMap);
  }));
  await Promise.all(objects.map(async name=>{
   const im=await loadLocalImage(url(name));const map=new THREE.Texture(im);
   map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestMipmapLinearFilter;map.needsUpdate=true;
   const material=new THREE.SpriteMaterial({map,alphaTest:.5,color:0xdfc9ad,depthWrite:true});
   art.objects[name]={material,aspect:im.naturalWidth/im.naturalHeight};art.materials.push(material);art.textures.push(map);
  }));
  await Promise.all(Object.entries(gardenUrls).map(async ([path,href])=>{
   const im=await loadLocalImage(href);const map=new THREE.Texture(im);
   map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestMipmapLinearFilter;map.needsUpdate=true;
   art.garden[path.split('/').pop()!.replace('.png','')]={map,width:im.naturalWidth,height:im.naturalHeight};art.textures.push(map);
  }));
  try{
   const gltf=await new GLTFLoader().loadAsync(new URL('../assets/subterraneum/monastery/props/foculus-hearth-tools.glb',import.meta.url).href);
   const geometries=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>(),maps=new Set<THREE.Texture>();
   gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
     if(mat instanceof THREE.MeshStandardMaterial)makeMatte(mat);
     mats.add(mat);for(const v of Object.values(mat))if(v instanceof THREE.Texture){v.magFilter=THREE.NearestFilter;v.needsUpdate=true;maps.add(v);}
    }
   }});
   art.hearthTools=gltf.scene;art.geometries.push(...geometries);art.materials.push(...mats);art.textures.push(...maps);
  }catch(error){console.warn('Foculus hearth tools unavailable; fitted fallback retained',error);}
  return art;
 }catch(error){art.materials.forEach(m=>m.dispose());art.textures.forEach(t=>t.dispose());art.geometries.forEach(g=>g.dispose());throw error;}
}
