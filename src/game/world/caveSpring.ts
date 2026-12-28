/** The spring of the pool hall: water leaving a crack in the overhang, falling, and breaking the surface.
 * A few small meshes of its own, moved each frame; nothing here belongs to the game state. */
import * as THREE from 'three';
import {CAVE_SPRING} from './caveRelief';

export interface CaveSpring{group:THREE.Group;update(timeSec:number):void;splash(x:number,z:number,timeSec:number):void;dispose():void}
type V=[number,number,number];
/** A point of the falling water, `t` from the mouth (0) to the surface (1). */
export function springPoint(t:number):V{
 const [mx,my,mz]=CAVE_SPRING.mouth,[lx,ly]=CAVE_SPRING.landing;
 // thrown outward, falling ever faster
 return [mx+(lx-mx)*t,my+(ly-my)*(.18*t+.82*t*t),mz+Math.sin(t*7.5)*.012*t];
}
const streaks=()=>{
 const w=8,h=64,data=new Uint8Array(w*h*4);
 for(let x=0;x<w;x++){
  let run=0,level=200;
  for(let y=0;y<h;y++){
   if(--run<=0){run=2+((x*31+y*17)%9);level=120+((x*53+y*29)%136);}
   data.set([215,240,244,level],(y*w+x)*4);
  }
 }
 const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
 return t;
};
export function createCaveSpring(origin:V):CaveSpring{
 const group=new THREE.Group();group.name='cave spring';
 const [ox,,oz]=origin,[lx,ly,lz]=CAVE_SPRING.landing;
 const curve=new THREE.CatmullRomCurve3(Array.from({length:13},(_,i)=>{const p=springPoint(i/12);return new THREE.Vector3(p[0]-ox,p[1],p[2]-oz);}));
 const texture=streaks();texture.repeat.set(1,3);
 const water=(opacity:number,glow:number)=>new THREE.MeshStandardMaterial({
  color:0xbfe6ec,map:texture,emissive:0x3b7682,emissiveIntensity:glow,roughness:.25,metalness:0,transparent:true,opacity,depthWrite:false});
 const coreMat=water(.92,.55),sheetMat=water(.42,.35),dropMat=water(.8,.6);
 const core=new THREE.TubeGeometry(curve,24,.045,6,false),sheet=new THREE.TubeGeometry(curve,24,.10,7,false);
 group.add(new THREE.Mesh(core,coreMat),new THREE.Mesh(sheet,sheetMat));
 const dropGeo=new THREE.OctahedronGeometry(.032);
 const DROPS=20,SPRAY=18,BURST=40;
 const drops=new THREE.InstancedMesh(dropGeo,dropMat,DROPS),spray=new THREE.InstancedMesh(dropGeo,dropMat,SPRAY),burst=new THREE.InstancedMesh(dropGeo,dropMat,BURST);
 for(const m of [drops,spray,burst]){m.frustumCulled=false;group.add(m);}
 const ringGeo=new THREE.RingGeometry(.86,1,28);ringGeo.rotateX(-Math.PI/2);
 const ring=()=>{
  const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0x8fc3c9,transparent:true,opacity:0,depthWrite:false}));
  group.add(m);return m;
 };
 const rings=[ring(),ring(),ring()],wide=[ring(),ring()];
 const dummy=new THREE.Object3D();
 const set=(mesh:THREE.InstancedMesh,i:number,x:number,y:number,z:number,size:number)=>{
  dummy.position.set(x-ox,y,z-oz);dummy.scale.setScalar(size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 };
 let struck:{x:number;z:number;at:number}|null=null;
 return {
  group,
  update(time){
   texture.offset.y=-(time*2.4)%1;
   for(let i=0;i<DROPS;i++){
    const t=(time*1.35+i*.618)%1,p=springPoint(t),a=i*2.4+time*.7;
    set(drops,i,p[0]+Math.cos(a)*.11*t,p[1],p[2]+Math.sin(a)*.11*t,.45+t*.6);
   }
   for(let i=0;i<SPRAY;i++){
    const t=(time*(1.6+(i%3)*.23)+i*.381)%1,a=i*2.399,out=.08+t*(.28+(i%4)*.07);
    set(spray,i,lx+Math.cos(a)*out,ly+Math.sin(t*Math.PI)*(.12+(i%5)*.05),lz+Math.sin(a)*out,(1-t)*.8+.1);
   }
   rings.forEach((m,i)=>{
    const t=(time*.62+i/3)%1;
    m.position.set(lx-ox,ly+.012,lz-oz);m.scale.setScalar(.14+t*1.05);(m.material as THREE.MeshBasicMaterial).opacity=.42*(1-t);
   });
   const since=struck?time-struck.at:9;
   burst.visible=since<1;
   if(struck&&since<1)for(let i=0;i<BURST;i++){
    const a=i*2.399,v=.5+(i%7)*.17,up=2.0+(i%5)*.45,y=ly+up*since-4.9*since*since;
    set(burst,i,struck.x+Math.cos(a)*v*since,Math.max(ly,y),struck.z+Math.sin(a)*v*since,y>ly?1.3-since:0);
   }
   wide.forEach((m,i)=>{
    const t=(since-i*.28)/1.6,on=!!struck&&t>0&&t<1;m.visible=on;
    if(!on)return;
    m.position.set(struck!.x-ox,ly+.015,struck!.z-oz);m.scale.setScalar(.3+t*1.9);(m.material as THREE.MeshBasicMaterial).opacity=.55*(1-t);
   });
   for(const m of [drops,spray,burst])m.instanceMatrix.needsUpdate=true;
  },
  splash(x,z,time){struck={x,z,at:time};},
  dispose(){
   group.removeFromParent();core.dispose();sheet.dispose();dropGeo.dispose();ringGeo.dispose();texture.dispose();
   coreMat.dispose();sheetMat.dispose();dropMat.dispose();
   for(const m of [...rings,...wide])(m.material as THREE.Material).dispose();
   for(const m of [drops,spray,burst])m.dispose();
  },
 };
}
