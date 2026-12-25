/** Art Pass 04 · environmental maps and grounded foliage billboards.
 * Art is loaded locally, independently of navigation and dungeon generation.
 */
import * as THREE from 'three';
import { loadMaterialPixels } from './authoredMaterials';
import { loadLocalTexture } from './localArtLoader';

const cryptUrls = {
  wall: new URL('../assets/subterraneum/environment/crypt-wall.png', import.meta.url).href,
  floor: new URL('../assets/subterraneum/environment/crypt-floor.png', import.meta.url).href,
  vault: new URL('../assets/subterraneum/environment/crypt-vault.png', import.meta.url).href,
  water: new URL('../assets/subterraneum/environment/crypt-water.png', import.meta.url).href,
  gas: new URL('../assets/subterraneum/environment/crypt-gas.png', import.meta.url).href,
  iron: new URL('../assets/subterraneum/environment/crypt-iron.png', import.meta.url).href,
} as const;
const outdoorUrls = {
  ground: new URL('../assets/subterraneum/environment/grove-ground.png', import.meta.url).href,
  path: new URL('../assets/subterraneum/environment/grove-path.png', import.meta.url).href,
  wall: new URL('../assets/subterraneum/environment/grove-wall.png', import.meta.url).href,
  coping: new URL('../assets/subterraneum/environment/grove-coping.png', import.meta.url).href,
} as const;

async function loadGroup<T extends Record<string,string>>(urls:T):Promise<{[K in keyof T]:Uint32Array}> {
  const values=await Promise.all(Object.entries(urls).map(async ([name,url])=>[name,await loadMaterialPixels(url)] as const));
  return Object.fromEntries(values) as {[K in keyof T]:Uint32Array};
}
export function loadCryptSurfaces() { return loadGroup(cryptUrls); }
export function loadOutdoorSurfaces() { return loadGroup(outdoorUrls); }

const foliageUrls = {
  oak:new URL('../assets/subterraneum/environment/foliage-oak.png', import.meta.url).href,
  hornbeam:new URL('../assets/subterraneum/environment/foliage-hornbeam.png', import.meta.url).href,
  thorn:new URL('../assets/subterraneum/environment/foliage-thorn.png', import.meta.url).href,
  bramble:new URL('../assets/subterraneum/environment/foliage-bramble.png', import.meta.url).href,
  fern:new URL('../assets/subterraneum/environment/foliage-fern.png', import.meta.url).href,
  meadow:new URL('../assets/subterraneum/environment/foliage-meadow.png', import.meta.url).href,
} as const;
export type FoliageKind=keyof typeof foliageUrls;
export interface FoliageArt { material:THREE.MeshBasicMaterial; aspect:number; bottomRatio:number }
export type FoliageSet=Record<FoliageKind,FoliageArt>;
export interface FoliagePlacement { kind:FoliageKind; x:number; z:number; height:number; seed:number; y?:number }
export interface FoliageBatch {mesh:THREE.InstancedMesh; placements:FoliagePlacement[]; aspect:number; bottomRatio:number}
export async function loadFoliageSet():Promise<FoliageSet>{
  const results=await Promise.allSettled((Object.entries(foliageUrls) as [FoliageKind,string][]).map(async ([id,url])=>[id,await loadLocalTexture(url)] as const));
  const good=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
  if(good.length!==results.length) {
    good.forEach(([,t])=>t.dispose());
    throw new Error('Incomplete foliage atlas');
  }
  return Object.fromEntries(good.map(([id,t])=>{
    t.colorSpace=THREE.SRGBColorSpace;
    t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestMipmapLinearFilter; t.generateMipmaps=true;
    const material=new THREE.MeshBasicMaterial({map:t,color:0xc2c9d2,alphaTest:0.46,side:THREE.DoubleSide,toneMapped:false});
    return [id,{material,aspect:t.image.width/t.image.height,bottomRatio:3/t.image.height}];
  })) as FoliageSet;
}

export async function loadTwilightSky():Promise<THREE.Texture> {
  const texture=await loadLocalTexture(new URL('../assets/subterraneum/environment/grove-sky.png',import.meta.url).href);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;
  texture.needsUpdate=true;
  return texture;
}

export function buildFoliageBatches(root:THREE.Group, art:FoliageSet, placements:FoliagePlacement[]):FoliageBatch[] {
  const result:FoliageBatch[]=[];
  for(const kind of Object.keys(art) as FoliageKind[]){
    const selected=placements.filter(p=>p.kind===kind);
    if(!selected.length) continue;
    const item=art[kind];
    const geometry=new THREE.PlaneGeometry(1,1);
    geometry.translate(0,0.5,0);
    const mesh=new THREE.InstancedMesh(geometry,item.material,selected.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Per-instance facing updates invalidate a static bounding volume; the grove is small.
    mesh.frustumCulled=false;
    mesh.name='environment-foliage-'+kind;
    root.add(mesh);
    result.push({mesh,placements:selected,aspect:item.aspect,bottomRatio:item.bottomRatio});
  }
  return result;
}

const dummy=new THREE.Object3D();
export function faceFoliage(batches:FoliageBatch[],cameraX:number,cameraZ:number,time:number):void{
  for(const b of batches){
    for(let i=0;i<b.placements.length;i++){
      const p=b.placements[i];
      const height=p.height/(1-2*b.bottomRatio);
      const yaw=Math.atan2(cameraX-p.x,cameraZ-p.z);
      const sway=p.kind==='fern'||p.kind==='meadow'?Math.sin(time*1.35+p.seed)*0.018:0;
      dummy.position.set(p.x,(p.y??0)-height*b.bottomRatio,p.z);
      dummy.rotation.set(0,yaw,sway);
      dummy.scale.set(height*b.aspect,height,1);
      dummy.updateMatrix();
      b.mesh.setMatrixAt(i,dummy.matrix);
    }
    b.mesh.instanceMatrix.needsUpdate=true;
  }
}

/** Subtle continuously cycling wave motion; map and normal have distinct phases.
 * No game state, tile or water damage is changed. */
export function waterOffsets(seconds:number):{x:number;y:number;nx:number;ny:number}{
  return {
    x:0.014*Math.sin(seconds*0.52),
    y:0.018*Math.cos(seconds*0.43),
    nx:0.022*Math.sin(seconds*0.78+1.4),
    ny:0.016*Math.cos(seconds*0.65+0.9),
  };
}
