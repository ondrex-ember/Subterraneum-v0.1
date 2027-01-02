import * as THREE from 'three';
import type {WingedSpell} from './winged';
import {WINGED_ECHO_TILES} from './winged';
import {TILE_METERS} from './world/coords';
/** Visible depth geometry only: no revealing actors or shapes behind an intervening wall. */
export class WingedVision{
 private frame:THREE.FramebufferTexture|null=null;
 private depth:THREE.WebGLRenderTarget|null=null;
 private size=new THREE.Vector2();
 private overlay=new THREE.Scene();
 private camera=new THREE.Camera();
 private geometry=new THREE.PlaneGeometry(2,2);
 private material=new THREE.ShaderMaterial({
  uniforms:{frame:{value:null},depth:{value:null},bat:{value:0},focus:{value:0},echo:{value:0},pulse:{value:0},nearD:{value:.1},farD:{value:100},range:{value:WINGED_ECHO_TILES*TILE_METERS},texel:{value:new THREE.Vector2(1,1)},aspect:{value:1},tanFov:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  varying vec2 vUv;uniform sampler2D frame,depth;uniform float bat,focus,echo,pulse,nearD,farD,range,aspect,tanFov;uniform vec2 texel;
  float metres(vec2 uv){float d=texture2D(depth,uv).r;return nearD*farD/(farD-d*(farD-nearD));}
  float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  void main(){
   vec2 p=vUv-.5;vec3 c=texture2D(frame,vUv).rgb;
   if(bat>.5){
    vec3 smoothC=vec3(0.);
    for(int i=0;i<8;i++){float a=float(i)*.785398;smoothC+=texture2D(frame,vUv+vec2(cos(a)/aspect,sin(a))*.006).rgb;}
    float l=lum((smoothC+c*2.)/10.);
    c=vec3(.44,.67,.81)*pow(l,.85)*.65;
    float z=metres(vUv),dist=z*length(vec3(2.*p.x*tanFov*aspect,2.*p.y*tanFov,1.));
    float edge=max(abs(metres(vUv+vec2(texel.x,0.))-z),abs(metres(vUv+vec2(0.,texel.y))-z));
    float outline=smoothstep(.018,.19,edge/max(.4,z));
    float sweep=mix(pulse,echo,step(0.,echo))*range;
    float wave=exp(-abs(dist-sweep)*1.25);
    float memory=(1.-smoothstep(sweep,sweep+1.4,dist))*(1.-smoothstep(range-.7,range,dist));
    c+=vec3(.39,.73,.96)*((outline*.72+.075)*memory+wave*(.1+.36*outline))*(1.-smoothstep(range-.4,range,dist));
   }else{
    float l=lum(c);c=mix(vec3(l),c,1.16);
    c+=vec3(.11,.015,.15)*max(0.,c.b-c.g*.55)*smoothstep(.15,.55,l);
    c*=smoothstep(.003,.22,l)*.83+.17;
    float outside=smoothstep(.18,.7,length(p*vec2(aspect,1.)));
    vec3 blur=(texture2D(frame,vUv+texel*2.).rgb+texture2D(frame,vUv-texel*2.).rgb)*.5;
    c=mix(c,blur,outside*(.22+focus*.36));c*=1.-outside*(.12+focus*.18);
   }
   gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }`,depthWrite:false,depthTest:false,toneMapped:false,blending:THREE.NoBlending
 });
 constructor(){const mesh=new THREE.Mesh(this.geometry,this.material);mesh.frustumCulled=false;this.overlay.add(mesh);}
 paint(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,spell:WingedSpell,focus:boolean,echoAt?:number){
  renderer.getDrawingBufferSize(this.size);const {x:w,y:h}=this.size;if(!w||!h)return;
  if(!this.frame||this.frame.image.width!==w||this.frame.image.height!==h){
   this.frame?.dispose();this.depth?.dispose();this.frame=new THREE.FramebufferTexture(w,h);
   this.frame.minFilter=this.frame.magFilter=THREE.LinearFilter;
   this.depth=new THREE.WebGLRenderTarget(Math.max(1,w>>1),Math.max(1,h>>1),{depthBuffer:true});
   this.depth.depthTexture=new THREE.DepthTexture(this.depth.width,this.depth.height);
  }
  renderer.copyFramebufferToTexture(this.frame);
  const u=this.material.uniforms,bat=spell==='vespertilio',now=performance.now()/1000;
  if(bat&&this.depth){
   const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
   try{renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(this.depth);renderer.clear();renderer.render(scene,camera);}
   finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto;}
  }
  u.frame.value=this.frame;u.depth.value=this.depth!.depthTexture;u.bat.value=bat?1:0;u.focus.value=focus?1:0;
  u.nearD.value=camera.near;u.farD.value=camera.far;u.aspect.value=camera.aspect;u.tanFov.value=Math.tan(camera.fov*Math.PI/360);
  u.texel.value.set(2/w,2/h);u.pulse.value=(now%1.1)/1.1;
  const age=now-(echoAt??-100);u.echo.value=age>=0&&age<1.2?Math.min(1,age/.42):-1;
  renderer.render(this.overlay,this.camera);
 }
 dispose(){this.frame?.dispose();this.depth?.dispose();this.geometry.dispose();this.material.dispose();}
}
