import * as THREE from 'three';

/**
 * Diffuse lighting, normal maps and emissive art are retained; all PBR reflection
 * terms are removed before the final colour is written. Works with existing
 * MeshStandardMaterial, pixel ramps and alpha-cutout artwork without changing
 * material types, draw calls or lighting in gameplay.
 */
const hooks=new WeakMap<THREE.MeshStandardMaterial,THREE.Material['onBeforeCompile']>();
const exceptions=new WeakSet<THREE.Material>();
export function allowSubtleMetalReflection<T extends THREE.MeshStandardMaterial>(m:T):T{
 exceptions.add(m);return m;
}
export function suppressSpecular(source:string):string{
 return source.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   reflectedLight.directSpecular = vec3(0.0);
   reflectedLight.indirectSpecular = vec3(0.0);
 `);
}
export function makeMatte<T extends THREE.MeshStandardMaterial>(mat:T):T{
 if(exceptions.has(mat))return mat;
 mat.metalness=0;mat.metalnessMap=null;
 mat.roughness=1;mat.roughnessMap=null;
 mat.envMap=null;mat.envMapIntensity=0;
 // An authored material can be rebound after async texture loading, or cloned;
 // retain its own previous hook/key and wrap it only once per active hook.
 if(hooks.get(mat)===mat.onBeforeCompile)return mat;
 const before=mat.onBeforeCompile.bind(mat);
 const previousKey=mat.customProgramCacheKey===THREE.Material.prototype.customProgramCacheKey
  ?mat.onBeforeCompile.toString():mat.customProgramCacheKey();
 const hook:THREE.Material['onBeforeCompile']=(shader,renderer)=>{
  before(shader,renderer);
  shader.fragmentShader=suppressSpecular(shader.fragmentShader);
 };
 mat.onBeforeCompile=hook;
 mat.customProgramCacheKey=()=>previousKey+'|diffuse-only-v1';
 hooks.set(mat,hook);mat.needsUpdate=true;
 return mat;
}
/** Register a shader extension that already calls the previous matte hook. */
export function retainMatteHook(mat:THREE.MeshStandardMaterial):void{
 hooks.set(mat,mat.onBeforeCompile);
}
export function matteTree(root:THREE.Object3D):void{
 root.traverse(obj=>{
  const m=(obj as THREE.Mesh).material;
  for(const mat of Array.isArray(m)?m:m?[m]:[]){
   if((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial)makeMatte(mat as THREE.MeshStandardMaterial);
  }
 });
}
