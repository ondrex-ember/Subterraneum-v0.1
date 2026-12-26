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
/** Discrete brightness bands + 4x4 Bayer dithering + subtle cool shadow hue shift. */
export function applyPixelLightRamp<T extends THREE.MeshStandardMaterial>(mat:T):T{
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   vec3 nocturnaColor = gl_FragColor.rgb;
   float lum = dot(nocturnaColor, vec3(0.2126, 0.7152, 0.0722));
   vec2 p4 = mod(floor(gl_FragCoord.xy), 4.0);
   vec2 lo = mod(p4, 2.0);
   vec2 hi = floor(p4 * 0.5);
   float bayer = (4.0 * mod(lo.x * 2.0 + lo.y * 3.0, 4.0) + mod(hi.x * 2.0 + hi.y * 3.0, 4.0) + 0.5) / 16.0 - 0.5;
   float levels = 20.0;
   float band = floor(lum * levels + 0.5 + bayer * 0.85) / levels;
   vec3 graded = nocturnaColor * mix(1.0, band / max(lum, 0.025), 0.70);
   float shadowMask = smoothstep(0.26, 0.03, lum);
   graded = mix(graded, graded * vec3(0.86, 0.94, 1.14), shadowMask * 0.45);
   gl_FragColor.rgb = clamp(graded, 0.0, 1.0);
  `);
 };
 mat.customProgramCacheKey=()=>'nocturna-light-ramp-v2';
 return makeMatte(mat);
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
