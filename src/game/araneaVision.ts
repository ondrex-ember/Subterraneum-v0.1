import * as THREE from 'three';

/** GOLDEN: a spider's eyes (docs/ARANEA.md). A clear focusing circle in the middle, a soft grey-green
 * blur round it, no facets. A filter over the finished frame, so it works anywhere. The two forms are
 * only two sets of numbers. */
export type SpiderForm='young'|'mother';
export interface SpiderSight{
 /** Radius of the sharp circle, in half screen heights. */ sharp:number;
 /** Where the blur is full. */ soft:number;
 /** Blur reach, as a share of the frame height. */ blur:number;
 /** How much the dark is lifted (1 = not at all). */ gamma:number;
}
export const SPIDER_SIGHT:Readonly<Record<SpiderForm,SpiderSight>>={
 young:{sharp:.52,soft:1.15,blur:.010,gamma:.82},
 mother:{sharp:.40,soft:1.00,blur:.018,gamma:.66},
};

const vertexShader=/* glsl */`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}
`;
const fragmentShader=/* glsl */`
 varying vec2 vUv;
 uniform sampler2D uFrame;
 uniform vec2 uAspect;
 uniform float uSharp,uSoft,uBlur,uGamma;
 void main(){
  vec2 p=(vUv-0.5)*2.0*uAspect;
  float r=length(p);
  float out_=smoothstep(uSharp,uSoft,r);
  vec3 c=texture2D(uFrame,vUv).rgb;
  if(out_>0.0){
   // twelve taps on two rings; cheap enough for the small framebuffer
   vec3 sum=c;
   for(int i=0;i<12;i++){
    float a=float(i)*0.5235988;
    float k=(i/2)*2==i?1.0:0.5;
    sum+=texture2D(uFrame,vUv+vec2(cos(a)/uAspect.x*uAspect.y,sin(a))*uBlur*out_*k).rgb;
   }
   c=sum/13.0;
  }
  c=pow(c,vec3(uGamma));
  float lum=dot(c,vec3(0.25,0.62,0.13));
  c=mix(c,lum*vec3(0.74,1.02,0.82),0.78*out_);
  c*=1.0-0.38*smoothstep(uSoft*0.9,uSoft+0.9,r);
  // the thin ring where the eyes focus
  c+=vec3(0.10,0.16,0.11)*(1.0-smoothstep(0.0,0.014,abs(r-uSharp)));
  gl_FragColor=vec4(c,1.0);
 }
`;

export class AraneaVision{
 private frame:THREE.FramebufferTexture|null=null;
 private readonly size=new THREE.Vector2();
 private readonly scene=new THREE.Scene();
 private readonly camera=new THREE.Camera();
 private readonly geometry=new THREE.PlaneGeometry(2,2);
 private readonly material=new THREE.ShaderMaterial({
  uniforms:{uFrame:{value:null},uAspect:{value:new THREE.Vector2(1,1)},uSharp:{value:0},uSoft:{value:1},uBlur:{value:0},uGamma:{value:1}},
  vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,
 });
 constructor(){const screen=new THREE.Mesh(this.geometry,this.material);screen.frustumCulled=false;this.scene.add(screen);}
 paint(renderer:THREE.WebGLRenderer,aspect:number,form:SpiderForm):void{
  renderer.getDrawingBufferSize(this.size);
  const {x:width,y:height}=this.size;
  if(width<1||height<1)return;
  if(!this.frame||this.frame.image.width!==width||this.frame.image.height!==height){
   this.frame?.dispose();
   this.frame=new THREE.FramebufferTexture(width,height);
   this.frame.minFilter=this.frame.magFilter=THREE.LinearFilter;
   this.frame.colorSpace=THREE.NoColorSpace;
   this.material.uniforms.uFrame.value=this.frame;
  }
  const sight=SPIDER_SIGHT[form],u=this.material.uniforms,a=Math.max(.25,aspect);
  // on a tall screen the circle is measured by the width
  u.uAspect.value.set(Math.max(1,a),Math.max(1,1/a));
  u.uSharp.value=sight.sharp;u.uSoft.value=sight.soft;u.uBlur.value=sight.blur;u.uGamma.value=sight.gamma;
  renderer.copyFramebufferToTexture(this.frame);
  renderer.render(this.scene,this.camera);
 }
 dispose():void{
  this.frame?.dispose();this.frame=null;this.material.uniforms.uFrame.value=null;
  this.geometry.dispose();this.material.dispose();
 }
}
