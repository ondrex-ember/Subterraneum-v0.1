/** Two authored, non-interactive glimpses of the surface.
 * Coordinates are visual metadata, NOT new tile kinds or world exits.
 * All geometry is chunk-local; roof and wall cutouts share the cave mesh.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {TILE_METERS,hash32} from './coords';
import {applyPixelLightRamp} from '../matteMaterial';
import type {TitleAtmosphere,WeatherKind} from '../titleAtmosphere';

export type CavePoint=[number,number,number];
export const CAVE_SKYLIGHT={tx:8,ty:20,cx:0,cy:1,kind:'natural_skylight'} as const;
export const CAVE_HIGH_DOOR={tx:6,ty:2,cx:0,cy:0,face:0,base:3.63,top:7.08,left:.17,right:.83,kind:'high_door'} as const;
const S=TILE_METERS;
export type CaveDaylightKind=typeof CAVE_SKYLIGHT.kind|typeof CAVE_HIGH_DOOR.kind;

/** Eight boundary points are identical to the surrounding 1.5m roof subdivision.
 * The shaft narrows irregularly and bends upward into the rock. It is not a
 * decal, a hole through an entire tile, or a transparent patched roof. */
export function skylightShape(roof:(x:number,z:number)=>number,at:{tx:number;ty:number}=CAVE_SKYLIGHT){
 const x0=at.tx*S,z0=at.ty*S,mx=x0+S*.5,mz=z0+S*.5;
 const perimeter:CavePoint[]=[[0,0,0],[1.5,0,0],[3,0,0],[3,0,1.5],[3,0,3],[1.5,0,3],[0,0,3],[0,0,1.5]];
 const outer=perimeter.map(([x,_,z]):CavePoint=>[x0+x,roof(x0+x,z0+z),z0+z]);
 const offsets=[.68,.37,.61,.41,.69,.36,.53,.44];
 const mouth=outer.map(([x,_,z],i):CavePoint=>{
  const angle=Math.atan2(z-mz,x-mx)+(.5-(hash32(432,i)%100)/100)*.11;
  const r=offsets[i],px=mx+Math.cos(angle)*r,pz=mz+Math.sin(angle)*r*.82;
  return [px,roof(px,pz)+[.11,-.08,.04,.16,-.05,.08,-.09,.04][i],pz];
 });
 const y=mouth.reduce((sum,p)=>sum+p[1],0)/mouth.length;
 const neck=mouth.map(([x,h,z],i):CavePoint=>[mx+.11+(x-mx)*.79,h+.60+(i%3)*.10,mz-.15+(z-mz)*.82]);
 const crown=mouth.map(([x,_,z],i):CavePoint=>[mx+.22+(x-mx)*.72,y+1.23+(i%3)*.035,mz-.37+(z-mz)*.78]);
 return {outer,mouth,neck,crown,start:[mx,y-.045,mz] as CavePoint,landing:[mx-.55,.045,mz+2.55] as CavePoint};
}

type Art={map:THREE.Texture;normalMap?:THREE.Texture};
type DaylightArt={stone:Art;wood:Art;iron:Art};
type BeamSpec={start:CavePoint;landing:CavePoint;near:number;far:number;color:number;intensity:number;density:number};
export interface CaveDaylightNode{
 group:THREE.Group;
 /** World-space light parameters, applied by the streamer's fixed light rig. */
 spec:BeamSpec;
 source:THREE.Vector3;
 angle:number;
 range:number;
 bouncePosition:THREE.Vector3;
 bounceRange:number;
 color:THREE.Color;
 intensity:number;
 bounceIntensity:number;
 update(time:number,atmosphere?:TitleAtmosphere,nearby?:boolean):void;
 dispose():void;
}
const rgb=(hex:number)=>new THREE.Color(hex);

const SKY_TRANSMISSION:Record<WeatherKind,number>={clear:1,cloudy:.47,fog:.19,rain:.27,snow:.52,storm:.13};
const smooth=(a:number,b:number,x:number)=>THREE.MathUtils.smoothstep(x,a,b);
export function caveSkyProfile(atmosphere?:TitleAtmosphere){
 // Approximate solar height for explicit title preview fixtures; live weather
 // always supplies Prague's seasonal solar elevation.
 const elevation=atmosphere?.solarElevation??(atmosphere?.dayPhase==='night'?-18:atmosphere?.dayPhase==='dawn'||atmosphere?.dayPhase==='dusk'?2:32);
 const transmission=SKY_TRANSMISSION[atmosphere?.weather??'clear'];
 const sun=smooth(-6,18,elevation),twilight=smooth(-9,0,elevation);
 const moon=(.012+.075*(atmosphere?.moonIllumination??.5))*transmission;
 const strength=moon*(1-twilight)+transmission*(sun*.87+twilight*.07);
 const color=rgb(0x779bc8).lerp(rgb(atmosphere?.weather==='clear'?(elevation<12?0xffc892:0xc2d7e5):0xb2c3d1),twilight);
 return {strength,color};
}

function pixelSurface(art:Art,normalStrength:number){
 return applyPixelLightRamp(new THREE.MeshStandardMaterial({vertexColors:true,...art,side:THREE.DoubleSide,roughness:1,metalness:0,normalScale:new THREE.Vector2(normalStrength,normalStrength)}));
}
/** Per-block UVs use the same material family as the cave, but vary subtly.
 * Baked colors and merged boxes keep the carved frame and planks inexpensive. */
function blocks(parts:THREE.BufferGeometry[],material:THREE.Material,name:string){
 const geometry=mergeGeometries(parts);
 parts.forEach(g=>g.dispose());
 const mesh=new THREE.Mesh(geometry,material);mesh.name=name;return mesh;
}
function block(out:THREE.BufferGeometry[],x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rotation=0,wood=false){
 const g=new THREE.BoxGeometry(w,h,d);
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),col:number[]=[];
 const c=rgb(tint);
 for(let i=0;i<p.count;i++){
  const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),u=nx>.5?p.getZ(i):p.getX(i),v=ny>.5?p.getZ(i):p.getY(i);
  // Preserve longitudinal grain in each board; rock UV stays close to the cave's 6m repeat.
  uv.setXY(i,wood?(u+x)*.74+.5:(u+x)*.29+.17,wood?(v+y)*.48+.18:(v+y)*.29+.39);
  const a=ny>.5?(n.getY(i)>0?1.09:.69):nx>.5?.80:1;
  col.push(c.r*a,c.g*a,c.b*a);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));if(rotation)g.rotateZ(rotation);g.translate(x,y,z);out.push(g);
}
function skyFace(ring:CavePoint[],origin:CavePoint){
 const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false});
 const positions:number[]=[],colors:number[]=[];
 const center=new THREE.Vector3();for(const p of ring)center.add(new THREE.Vector3(...p));center.divideScalar(ring.length);
 const edge=rgb(0x758eaa),bright=rgb(0xe1e8e7);
 const put=(p:THREE.Vector3,c:THREE.Color)=>{positions.push(p.x-origin[0],p.y-origin[1],p.z-origin[2]);colors.push(c.r,c.g,c.b);};
 for(let i=0;i<ring.length;i++){
  put(center,bright);put(new THREE.Vector3(...ring[i]),edge);put(new THREE.Vector3(...ring[(i+1)%ring.length]),edge);
 }
 const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3)).setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const mesh=new THREE.Mesh(geometry,material);mesh.name='distant sky';return mesh;
}

/** An actual tiny oil lamp behind the bars: a dark recess, bronze bowl and
 * warm flame, rather than a uniformly white emissive pane. */
function oilLamp(x:number,y:number,z:number){
 const group=new THREE.Group();group.name='oil lamp in transom';group.position.set(x,y,z);
 const parts:THREE.BufferGeometry[]=[];
 // Recess is deliberately much darker than the flame.
 const back=new THREE.PlaneGeometry(.46,.40);
 const cols:number[]=[];const p=back.getAttribute('position');
 for(let i=0;i<p.count;i++){const c=rgb(p.getY(i)<0?0x50301b:0x33231b);cols.push(c.r,c.g,c.b);}
 back.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));back.translate(0,0,-.055);
 const backdrop=new THREE.Mesh(back,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
 group.add(backdrop);
 const B=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>block(parts,x,y,z,w,h,d,c);
 // Shallow faceted bowl, rim, wick, foot and raised curved tip.
 B(0,-.143,0,.13,.025,.08,0x48351f);
 B(0,-.106,0,.19,.055,.10,0x9f682c);
 B(0,-.073,0,.24,.029,.11,0xdfa34a);
 B(.068,-.054,0,.04,.031,.048,0x44301b);
 group.add(blocks(parts,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'earthen oil bowl'));
 const flame=new THREE.Group();flame.name='oil flame';flame.position.set(.058,-.043,.012);
 const outer=new THREE.Mesh(new THREE.ConeGeometry(.049,.163,7),new THREE.MeshBasicMaterial({color:0xffae27,toneMapped:false}));
 outer.position.y=.075;outer.rotation.z=-.09;
 const inner=new THREE.Mesh(new THREE.ConeGeometry(.031,.102,6),new THREE.MeshBasicMaterial({color:0xffe684,toneMapped:false}));
 inner.position.set(0,.044,.027);
 flame.add(outer,inner);group.add(flame);return {group,flame};
}

/** Bounded translucent 3D shaft, not a screen overlay or opaque cone.
 * For a convex tapered volume, the distance travelled by a view ray inside
 * it gives soft edges and richer haze in the center. Only the entering face
 * is drawn (exiting face when the camera is inside). Depth-tested against
 * the cave, with no post-processing pass or shadow map.
 */
function lightShaft(spec:BeamSpec,origin:CavePoint){
 const start=new THREE.Vector3(...spec.start),end=new THREE.Vector3(...spec.landing);
 const dir=end.clone().sub(start),length=dir.length();dir.divideScalar(length);
 const slope=(spec.far-spec.near)/length;
 const geometry=new THREE.CylinderGeometry(spec.far,spec.near,length,16,1,false);
 geometry.translate(0,length*.5,0);
 const material=new THREE.ShaderMaterial({
  uniforms:{beamStart:{value:start},beamAxis:{value:dir},beamLength:{value:length},nearRadius:{value:spec.near},radiusSlope:{value:slope},shaftColor:{value:rgb(spec.color)},density:{value:spec.density}},
  vertexShader:`
   varying vec3 vWorld;
   void main(){
    vWorld=(modelMatrix*vec4(position,1.0)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);
   }`,
  fragmentShader:`
   uniform vec3 beamStart,beamAxis,shaftColor;
   uniform float beamLength,nearRadius,radiusSlope,density;
   varying vec3 vWorld;
   void main(){
    vec3 eye=cameraPosition-beamStart;
    vec3 ray=normalize(vWorld-cameraPosition);
    float eY=dot(eye,beamAxis);
    vec3 eRad=eye-eY*beamAxis;
    bool inside=eY>0.0 && eY<beamLength && length(eRad)<nearRadius+eY*radiusSlope;
    if((gl_FrontFacing && inside)||(!gl_FrontFacing && !inside))discard;
    vec3 p=vWorld-beamStart;
    float py=dot(p,beamAxis),dy=dot(ray,beamAxis);
    float travel=length(vWorld-cameraPosition);
    if(!inside){
     // The exit cap or the second intersection with the conical side.
     travel=dy>0.0001?(beamLength-py)/dy:dy< -0.0001?-py/dy:beamLength*2.0;
     vec3 r=p-py*beamAxis,v=ray-dy*beamAxis;
     float rad=nearRadius+py*radiusSlope;
     float a=dot(v,v)-radiusSlope*radiusSlope*dy*dy;
     float b=2.0*(dot(r,v)-rad*radiusSlope*dy);
     float c=dot(r,r)-rad*rad;
     if(a>0.00001){
      float disc=b*b-4.0*a*c;
      if(disc>=0.0)travel=min(travel,max(0.0,(-b+sqrt(disc))/(2.0*a)));
     }
    }
    float axial=clamp((py+travel*dy*0.5)/beamLength,0.0,1.0);
    float fog=exp(-0.0022*dot(vWorld-cameraPosition,vWorld-cameraPosition));
    float alpha=min(0.31,1.0-exp(-max(0.0,travel)*density))*mix(1.0,0.57,axial)*fog;
    // Very subtle native-pixel grain, static rather than flickering.
    float grain=fract(dot(mod(floor(gl_FragCoord.xy),vec2(79.0)),vec2(0.75487766,0.56984029)));
    alpha*=mix(0.91,1.04,grain);
    gl_FragColor=vec4(shaftColor,alpha);
    #include <colorspace_fragment>
   }`,
  transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,side:THREE.DoubleSide,toneMapped:false,
 });
 material.forceSinglePass=true;
 const mesh=new THREE.Mesh(geometry,material);mesh.name='daylight volume';mesh.position.set(start.x-origin[0],start.y-origin[1],start.z-origin[2]);
 mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);mesh.renderOrder=3;
 // A tiny pixel dust population restricted to the shaft, deterministic animation.
 const u=new THREE.Vector3(0,1,0).cross(dir);
 if(u.lengthSq()<.00001)u.set(1,0,0);else u.normalize();
 const v=dir.clone().cross(u).normalize();
 const count=16,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
 const pr=(i:number,j:number)=>hash32(0x736b79,i,j)/4294967296;
 const seeds=Array.from({length:count},(_,i)=>[pr(i,1),pr(i,2),pr(i,3),pr(i,4)]);
 for(let i=0;i<count;i++){const c=.21+pr(i,7)*.30;colors.set([c,c*.96,c*.84],i*3);}
 const dustGeo=new THREE.BufferGeometry();
 dustGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 dustGeo.setAttribute('color',new THREE.BufferAttribute(colors,3));
 const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:spec.color,vertexColors:true,size:.031,transparent:true,opacity:.40,depthWrite:false,blending:THREE.AdditiveBlending}));
 dust.name='dust in daylight';dust.renderOrder=4;
 const local=start.clone().sub(new THREE.Vector3(...origin));
 dustGeo.boundingSphere=new THREE.Sphere(local.clone().addScaledVector(dir,length*.5),Math.hypot(length*.5,spec.far));
 let last=-Infinity;
 const update=(time:number)=>{
  if(Math.abs(time-last)<1/24)return;
  last=time;
  for(let i=0;i<count;i++){
   const [s1,s2,s3,s4]=seeds[i],h=(s1+time*(.013+s2*.012))%1;
   const a=s3*Math.PI*2+Math.sin(time*.23+i)*.3,r=(spec.near+(spec.far-spec.near)*h)*(.12+s4*.68);
   const cx=Math.cos(a)*r,cy=Math.sin(a)*r,t=h*length;
   positions[i*3]=local.x+dir.x*t+u.x*cx+v.x*cy;
   positions[i*3+1]=local.y+dir.y*t+u.y*cx+v.y*cy;
   positions[i*3+2]=local.z+dir.z*t+u.z*cx+v.z*cy;
  }
  dustGeo.attributes.position.needsUpdate=true;
 };
 update(0);
 return {mesh,dust,update};
}

export function createCaveDaylight(kind:CaveDaylightKind,origin:CavePoint,art:DaylightArt,shape?:ReturnType<typeof skylightShape>):CaveDaylightNode{
 const group=new THREE.Group();group.name=kind;group.userData.decorativeOnly=true;
 let spec:BeamSpec;
 let sky:ReturnType<typeof skyFace>|undefined,lamp:ReturnType<typeof oilLamp>|undefined;
 if(kind==='natural_skylight'){
  if(!shape)throw new Error('Skylight geometry is required');
  sky=skyFace(shape.crown,origin);group.add(sky);
  spec={start:shape.start,landing:shape.landing,near:.35,far:1.36,color:0xbacfe3,intensity:260,density:.083};
 }else{
  const {tx,ty,base}=CAVE_HIGH_DOOR,mx=(tx+.5)*S,z0=ty*S,dx=mx-origin[0],dz=z0-origin[2];
  const stone:THREE.BufferGeometry[]=[],wood:THREE.BufferGeometry[]=[],iron:THREE.BufferGeometry[]=[];
  // The actual door is inside the irregular rock face; masonry closes the
  // cutout except for the boarded door and a small recessed transom.
  const B=(list:THREE.BufferGeometry[],x:number,y:number,z:number,w:number,h:number,d:number,c:number,rot=0)=>block(list,dx+x,base+y,dz+z,w,h,d,c,rot,list===wood);
  const stoneColors=[0x969185,0x8a867c,0xa39c89,0x999383];
  const Z=.19;
  // Dark door recess behind seven individually laid, aged oak planks.
  B(wood,0,1.04,Z-.06,1.47,2.08,.12,0x493a2d);
  for(let i=0;i<7;i++)B(wood,(i-3)*.208,1.06,Z,.202,2.10,.17,[0x796044,0x6a5038,0x73583f,0x66513b][i%4]);
  for(const yy of [.40,1.61]){
   B(iron,0,yy,Z+.11,1.39,.075,.035,0x434a4a);
   for(const xx of [-.61,-.39,.36,.61])B(iron,xx,yy,Z+.14,.042,.042,.024,0x777366);
   B(iron,-.65,yy,Z+.11,.12,.17,.07,0x444747);
  }
  B(iron,.40,.96,Z+.12,.14,.18,.045,0x3e4140);
  // A small forged ring, formed from faceted segments, remains visible in 3D.
  for(let i=0;i<10;i++){
   const a=i/10*Math.PI*2;B(iron,.40+Math.cos(a)*.078,.93+Math.sin(a)*.078,Z+.165,.050,.024,.024,0x6f6b58,a+Math.PI/2);
  }
  // Individually set ashlar jamb blocks: no repeated floating door sprite.
  for(const sign of [-1,1])for(let i=0;i<5;i++){
   const y=.23+i*.45,w=.29+(i%2)*.045;
   B(stone,sign*(.87+(i%2)*.018),y,Z+.10,w,.435,.42,stoneColors[(i+(sign>0?1:0))%4]);
  }
  B(stone,0,.065,Z+.095,1.91,.13,.55,0x8c8779);
  // A thick, weathered lintel and two shoulders around the transom.
  B(stone,0,2.22,Z+.09,1.91,.23,.46,0xa29b87);
  B(stone,0,2.39,Z+.05,1.94,.13,.39,0x8f8a7b);
  for(const sign of [-1,1]){
   B(stone,sign*.68,2.67,Z+.025,.61,.43,.40,stoneColors[sign>0?2:1]);
   B(stone,sign*.50,3.02,Z+.06,.96,.26,.40,stoneColors[sign>0?1:0]);
   B(stone,sign*.31,2.69,Z+.15,.14,.59,.26,0xaaa18b);
  }
  B(stone,0,3.27,Z+.04,1.94,.35,.40,0x938c7c);
  B(stone,0,2.47,Z+.15,.70,.12,.38,0xa29b87);
  B(stone,0,2.98,Z+.16,.70,.12,.37,0xaaa18b);
  // Light through a narrow barred opening ABOVE the closed, solid door.
  const sy=base+2.725,sz=z0+Z+.135;
  lamp=oilLamp(mx-origin[0],sy-origin[1],sz-origin[2]-.04);group.add(lamp.group);
  for(const xx of [-.12,.12])B(iron,xx,2.725,Z+.175,.038,.44,.038,0x424746);
  B(iron,0,2.725,Z+.179,.46,.033,.038,0x52534b);
  group.add(blocks(stone,pixelSurface(art.stone,.58),'carved stone portal'),blocks(wood,pixelSurface(art.wood,.70),'closed oak door'),blocks(iron,pixelSurface(art.iron,.38),'forged fittings'));
  spec={start:[mx,sy,z0+Z+.16],landing:[mx+.45,.04,z0+6.6],near:.24,far:1.25,color:0xffcb69,intensity:153,density:.061};
 }
 const beam=lightShaft(spec,origin);
 // The beam and bounce are public world-space parameters, no per-chunk
 // lights. The streamer uses ONE stable pair for both distant landmarks.
 const start=new THREE.Vector3(...spec.start),end=new THREE.Vector3(...spec.landing);
 const dir=end.clone().sub(start),length=dir.length(),slope=(spec.far-spec.near)/length,offset=spec.near/slope;
 dir.divideScalar(length);
 const door=kind==='high_door';
 // The real lamp remains behind the grille. Project its transmitted light
 // from the exit plane of the masonry, rather than a shadowless virtual
 // point inside the rock (which could penetrate the solid door and jambs).
 // The outermost sill ends at z0+.56; even the extreme rays of this spot
 // now travel into +Z, never backwards onto the facade.
 const source=door?start.clone().setZ(CAVE_HIGH_DOOR.ty*S+.575).add(new THREE.Vector3(0,-.065,0)):start.clone().addScaledVector(dir,-offset);
 const oldDistance=length+offset,exitDistance=source.distanceTo(end);
 const transmissionScale=door?exitDistance/oldDistance:1;
 // Keep the ground footprint and central irradiance: compensate for
 // inverse-square attenuation and scale the cutoff distance likewise.
 const angle=door?Math.atan(spec.far/exitDistance):Math.atan(slope);
 const range=oldDistance*1.8*transmissionScale;
 const directIntensity=spec.intensity*transmissionScale*transmissionScale;
 // Only a tiny local approximation of diffuse bounce at the illuminated
 // floor. Never a point light in front of the window shining at its face.
 const bouncePosition=door?end.clone().add(new THREE.Vector3(0,.42,0)):start.clone().add(new THREE.Vector3(0,.08,0));
 const bounceRange=door?2.3:3.4,bounceIntensity=door?.045:1.35;
 group.add(beam.mesh,beam.dust);group.userData.beam={...spec};
 let previous:TitleAtmosphere|undefined,profile=caveSkyProfile(),strength=door?1:profile.strength,lastTime:number|undefined;
 const tint=rgb(spec.color),target=rgb(spec.color),oilTint=rgb(spec.color);
 const node:CaveDaylightNode={
  group,spec,source,angle,range,bouncePosition,bounceRange,color:tint,intensity:directIntensity*strength,bounceIntensity:bounceIntensity*strength,
  update(time,atmosphere,nearby=true){
   if(!door&&atmosphere!==previous){profile=caveSkyProfile(atmosphere);previous=atmosphere;}
   const blend=lastTime===undefined?1:1-Math.exp(-Math.min(.5,Math.abs(time-lastTime))*1.5);
   lastTime=time;
   const desired=door?1:profile.strength;
   strength=THREE.MathUtils.lerp(strength,desired,blend);
   target.copy(door?oilTint:profile.color);tint.lerp(target,blend);
   const flicker=door?1+.035*Math.sin(time*5.7)+.018*Math.sin(time*11.4):1;
   node.intensity=directIntensity*strength*flicker;
   node.bounceIntensity=bounceIntensity*strength*flicker;
   beam.mesh.material.uniforms.shaftColor.value.copy(tint);
   beam.mesh.material.uniforms.density.value=spec.density*strength*flicker;
   beam.mesh.visible=strength>.025;
   beam.dust.material.color.copy(tint);
   beam.dust.material.opacity=.34*strength;
   beam.dust.visible=nearby&&strength>.12;
   if(beam.dust.visible)beam.update(time);
   if(sky)sky.material.color.copy(tint).multiplyScalar(Math.max(.035,strength));
   if(lamp&&nearby){lamp.flame.scale.y=.98+.065*Math.sin(time*7.9);lamp.flame.rotation.z=.065*Math.sin(time*5.1);}
  },
  dispose(){
   group.traverse(o=>{
    if(o instanceof THREE.Mesh||o instanceof THREE.Points){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)m.dispose();}
   });
  }
 };
 return node;
}
