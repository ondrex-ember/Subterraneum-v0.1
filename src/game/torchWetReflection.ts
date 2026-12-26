import * as THREE from 'three';
import {makeMatte,retainMatteHook} from './matteMaterial';

type WetSurface='water'|'puddle'|'caveWater'|'dampRock'|'dampFloor';
const MAX_LIGHTS=3;

/** Shared, bounded, analytical reflection. It is not a second render of the
 * scene, an environment map, or re-enabled PBR gloss. Only water, damp flagstones
 * and the vertex-masked parts of damp rock can receive it. */
export const wetRockMask=(damp:number,kind:'floor'|'wall'|'roof'|'water'|'ledge',y:number)=>{
 const n=THREE.MathUtils.smoothstep(damp,.38,.95);
 if(kind==='floor')return n*.26;
 if(kind==='wall'||kind==='ledge')return n*(.12+.10*(1-THREE.MathUtils.smoothstep(y,.1,1.8)));
 return 0;
};
export class TorchWetReflection{
 readonly positions={value:Array.from({length:MAX_LIGHTS},()=>new THREE.Vector4())};
 readonly colors={value:Array.from({length:MAX_LIGHTS},()=>new THREE.Vector4())};
 readonly clock={value:0};
 private readonly attached=new WeakMap<THREE.MeshStandardMaterial,THREE.Material['onBeforeCompile']>();
 private readonly pos=new THREE.Vector3();
 beginFrame(t:number){this.clock.value=t;for(const p of this.positions.value)p.w=0;}
 /** Slot zero is the hand torch; the other two may be actually visible wall flames. */
 setLight(slot:number,l:THREE.PointLight){
  if(slot<0||slot>=MAX_LIGHTS||!l.visible||l.intensity<=0||l.distance<=0)return;
  l.getWorldPosition(this.pos);
  this.positions.value[slot].set(this.pos.x,this.pos.y,this.pos.z,l.intensity);
  this.colors.value[slot].set(l.color.r,l.color.g,l.color.b,l.distance);
 }
 bind(mat:THREE.MeshStandardMaterial,surface:WetSurface){
  // Keep the existing diffuse-only shader, including its palette hook. Art loading
  // may replace the hook once; re-bind after that without double wrapping.
  if(this.attached.get(mat)===mat.onBeforeCompile)return;
  makeMatte(mat);
  const old=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
  const masked=surface==='dampRock'||surface==='caveWater',rock=surface==='dampRock',floor=surface==='dampFloor';
  const decl=masked?'attribute float torchWetness; varying float vTorchWetness;\n':'';
  const hook:THREE.Material['onBeforeCompile']=(shader,renderer)=>{
   old(shader,renderer);
   shader.uniforms.torchWetLightPos=this.positions;shader.uniforms.torchWetLightColor=this.colors;shader.uniforms.torchWetClock=this.clock;
   shader.vertexShader='varying vec3 vTorchWetWorld;\n'+decl+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vTorchWetWorld=(modelMatrix*vec4(transformed,1.0)).xyz;
    ${masked?'vTorchWetness=torchWetness;':''}`);
   shader.fragmentShader=`varying vec3 vTorchWetWorld;
    ${masked?'varying float vTorchWetness;':''}
    uniform vec4 torchWetLightPos[3];
    uniform vec4 torchWetLightColor[3];
    uniform float torchWetClock;
    float torchWetHash(vec2 q){
      vec3 p=fract(vec3(q.xyx)*0.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    vec3 torchWetGlints(vec3 P, vec3 N, float moisture){
      if(moisture<0.008) return vec3(0.0);
      vec3 V=normalize(cameraPosition-P);
      float nv=max(0.0,dot(N,V));
      // World-locked clusters, with a much finer, moving set of broken ripple facets.
      vec2 q=${rock?'vec2(P.x+P.z,P.y)':'P.xz'};
      float grain;
      ${rock?`
        float wetPatch=smoothstep(.35,.76,torchWetHash(floor(q*2.7)));
        grain=wetPatch*smoothstep(.44,.9,torchWetHash(floor(q*vec2(16.0,12.0))));
      `:floor?`
        // Broken damp stone streaks: damp corridor pools + worn slab tops + fine bevel grain.
        float pool=smoothstep(.24,.78,torchWetHash(floor(q*1.15)+vec2(3.1,7.4)));
        float slab=smoothstep(.20,.86,torchWetHash(floor(q*3.4)));
        float micro=smoothstep(.32,.90,torchWetHash(floor(q*12.0)));
        grain=(.28+.72*pool)*(.45+.55*slab)*(.36+.64*micro);
      `:`
        float tick=floor(torchWetClock*9.0)/9.0;
        vec2 shift=vec2(0.23*sin(q.y*5.0+tick*2.5),tick*.17);
        float seam=torchWetHash(floor((q+shift)*vec2(6.0,19.0)));
        float facet=fract(sin(q.x*3.2+q.y*2.7+tick*2.2)*.7+seam);
        grain=smoothstep(.42,.88,facet)*smoothstep(.24,.74,seam);
      `}
      vec3 reflection=vec3(0.0);
      for(int i=0;i<3;i++){
        vec4 s=torchWetLightPos[i]; if(s.w<=0.0) continue;
        vec4 c=torchWetLightColor[i];
        vec3 delta=s.xyz-P; float dist=length(delta);
        if(dist>=c.w||dist<.02)continue;
        vec3 L=delta/dist;
        vec3 H=normalize(L+V+vec3(0.00001));
        float nDotL=max(0.0,dot(N,L));
        // Rough ripples broaden the nearby carried flame. A distant sconce
        // has a tighter elongated glimmer between itself and the viewer.
        float lobe=pow(max(0.0,dot(N,H)),${rock?'13.0':floor?'i==0?6.8:13.5':'i==0?4.8:11.0'});
        float reach=1.0-smoothstep(c.w*.38,c.w,dist);
        float energy=min(1.0,s.w/(2.2+dist*dist*.60))*reach;
        float grazing=.46+.54*(1.0-nv)*(1.0-nv);
        float glint=energy*lobe*grazing*nDotL;
        float bands=floor(grain*4.0+.5)/4.0;
        reflection+=c.rgb*glint*(${rock?'.08+1.45*bands':floor?'.12+2.15*bands':'.18+2.35*bands'});
      }
      return min(reflection,vec3(${rock?'.26':floor?'.40':'.42'}))*moisture;
    }
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float wetAmount=${masked?'vTorchWetness':surface==='puddle'?'.68':floor?'.84':'1.0'};
     vec3 wetN=${rock?'normalize(inverseTransformDirection(normal,viewMatrix))':floor?'normalize(mix(vec3(0.0,1.0,0.0),normalize(inverseTransformDirection(normal,viewMatrix)),0.68))':'vec3(0.0,1.0,0.0)'};
     outgoingLight+=torchWetGlints(vTorchWetWorld,wetN,wetAmount);
     #include <opaque_fragment>
   `);
  };
  mat.onBeforeCompile=hook;mat.customProgramCacheKey=()=>key+'|lux-wet-'+surface;
  this.attached.set(mat,hook);retainMatteHook(mat);mat.needsUpdate=true;
 }
}
