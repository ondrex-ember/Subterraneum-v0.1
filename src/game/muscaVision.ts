import * as THREE from 'three';

/** A playable wide front field; do not pretend a flat display sees behind it. */
export function muscaVerticalFov(aspect:number):number {
  const minHorizontal=100*Math.PI/180;
  const forPortrait=2*Math.atan(Math.tan(minHorizontal/2)/Math.max(.25,aspect))*180/Math.PI;
  return Math.min(118,Math.max(94,forPortrait));
}

/** One isotropic hex lattice in screen space, independent of CSS stretching.
 * Keep several existing framebuffer pixels per ommatidium, even on mobile. */
export function muscaFacetGrid(width:number,height:number,aspect:number):{x:number;y:number} {
  const cells=Math.max(28,Math.min(58,Math.round(Math.min(width,height)/4.2)));
  const a=Math.max(.25,aspect);
  return {x:cells*Math.max(1,a),y:cells*Math.max(1,1/a)};
}

const vertexShader=/* glsl */`
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=vec4(position.xy,0.0,1.0);
  }
`;

/** The copied framebuffer is already display RGB (the scene is tone mapped).
 * These are false colours, not a reconstruction of actual UV reflectance. */
const fragmentShader=/* glsl */`
  varying vec2 vUv;
  uniform sampler2D uFrame;
  uniform vec2 uGrid;
  uniform float uDaylight;
  uniform float uMix;

  vec3 insectSpectrum(vec3 c){
    float r=c.r, g=c.g, b=c.b;
    // Long-wave red does not contribute to the receptor intensity. It is
    // only a cue for distinguishing a warm source from vegetation.
    float energy=0.8*g+0.2*b;
    vec3 cool=vec3(0.56*energy+0.24*b,0.82*energy+0.06*b,0.84*energy+0.31*b);
    float vegetation=smoothstep(0.02,0.28,g-max(r,b));
    vec3 leaf=vec3(0.19*g+0.12*b,1.12*g+0.05*b,0.28*g+0.44*b);
    vec3 result=mix(cool,leaf,vegetation*0.96);
    // Warm, bright sources: the orange flame has a green receptor response;
    // the faint ember/red and unlit brown surfaces are much darker.
    float hot=smoothstep(0.40,0.73,g)*smoothstep(0.02,0.20,r-b)
      *smoothstep(-0.02,0.16,r-g)*smoothstep(0.57,0.95,r);
    vec3 flame=mix(vec3(0.76,0.96,0.27),vec3(0.90,1.0,0.78),smoothstep(0.57,0.95,g))
      *min(1.0,0.50+0.65*g);
    result=mix(result,flame,hot);
    // Short-wave proxy: vivid blue/violet daylight, cold stone shadows.
    // RGB textures have no UV channel, so this is deliberately false colour.
    float blue=smoothstep(0.005,0.15,b-max(r,g));
    float uvHint=smoothstep(0.35,0.82,b)*max(blue,smoothstep(0.48,0.92,g)*0.46*uDaylight)*(1.0-hot);
    vec3 violet=vec3(0.54,0.30,1.08)*max(g,b);
    return clamp(mix(result,violet,uvHint*0.90),0.0,1.0);
  }

  vec2 nearestHex(vec2 p){
    // Two staggered rectangular lattices make one hexagonal Voronoi field.
    const vec2 lattice=vec2(1.0,1.7320508);
    vec2 a=p-floor(p/lattice+0.5)*lattice;
    vec2 b=p-floor((p-0.5*lattice)/lattice+0.5)*lattice-0.5*lattice;
    return dot(a,a)<dot(b,b)?a:b;
  }

  void main(){
    vec2 p=(vUv-0.5)*uGrid;
    vec2 d=nearestHex(p);
    vec2 center=0.5+(p-d)/uGrid;
    vec2 stepUV=0.27/uGrid;
    // Each hex integrates the local scene, rather than duplicating a camera.
    // Five fixed taps suppress flicker and preserve broader moving silhouettes.
    vec3 c=texture2D(uFrame,center).rgb*0.36;
    c+=texture2D(uFrame,center+vec2(stepUV.x,0.0)).rgb*0.16;
    c+=texture2D(uFrame,center-vec2(stepUV.x,0.0)).rgb*0.16;
    c+=texture2D(uFrame,center+vec2(0.0,stepUV.y)).rgb*0.16;
    c+=texture2D(uFrame,center-vec2(0.0,stepUV.y)).rgb*0.16;
    float eccentricity=length((vUv-0.5)*2.0);
    // Just a little more definition in front for practical navigation, never
    // a separate sharp human centre or a time-delayed peripheral image.
    c=mix(c,texture2D(uFrame,vUv).rgb,0.14*(1.0-smoothstep(0.1,0.85,eccentricity)));
    float edge=max(abs(d.x),0.5*abs(d.x)+0.8660254*abs(d.y));
    float facet=1.0-0.055*smoothstep(0.42,0.50,edge);
    // A fly makes much of little light: the shadows are lifted, the colours and the bright ends stay.
    vec3 col=pow(insectSpectrum(c),vec3(0.68))*facet*(1.0-0.11*smoothstep(0.65,1.40,eccentricity));
    // The source is already encoded for the canvas; no second tone-map or
    // colorspace_fragment. The HUD is DOM and remains fully readable.
    gl_FragColor=vec4(mix(texture2D(uFrame,vUv).rgb,col,uMix),1.0);
  }
`;

/** A GPU-only copy of the existing low-resolution frame and one full-screen
 * draw. No extra world camera, render target, readback, history or timers. */
export class MuscaVision {
  private frame:THREE.FramebufferTexture|null=null;
  private readonly size=new THREE.Vector2();
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.Camera();
  private readonly geometry=new THREE.PlaneGeometry(2,2);
  private readonly material=new THREE.ShaderMaterial({
    uniforms:{uFrame:{value:null},uGrid:{value:new THREE.Vector2()},uDaylight:{value:0},uMix:{value:1}},
    vertexShader,fragmentShader,
    depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,
  });

  constructor(){
    const screen=new THREE.Mesh(this.geometry,this.material);
    screen.frustumCulled=false;
    this.scene.add(screen);
  }

  /** `sight` below 1 lets the plain picture through, for eyes that are only just becoming a fly's. */
  paint(renderer:THREE.WebGLRenderer,aspect:number,daylight:boolean,sight=1):void {
    renderer.getDrawingBufferSize(this.size);
    const {x:width,y:height}=this.size;
    if(width<1||height<1)return;
    if(!this.frame||this.frame.image.width!==width||this.frame.image.height!==height){
      this.frame?.dispose();
      this.frame=new THREE.FramebufferTexture(width,height);
      // Sampling weights smooth spatial aliasing. Explicitly no colour-space
      // decode: the raw copied bytes are display RGB.
      this.frame.minFilter=this.frame.magFilter=THREE.LinearFilter;
      this.frame.colorSpace=THREE.NoColorSpace;
      this.material.uniforms.uFrame.value=this.frame;
    }
    const grid=muscaFacetGrid(width,height,aspect);
    this.material.uniforms.uGrid.value.set(grid.x,grid.y);
    this.material.uniforms.uDaylight.value=daylight?1:0;
    this.material.uniforms.uMix.value=Math.max(0,Math.min(1,sight));
    renderer.copyFramebufferToTexture(this.frame);
    renderer.render(this.scene,this.camera);
  }

  dispose():void {
    this.frame?.dispose();this.frame=null;
    this.material.uniforms.uFrame.value=null;
    this.geometry.dispose();this.material.dispose();
  }
}
