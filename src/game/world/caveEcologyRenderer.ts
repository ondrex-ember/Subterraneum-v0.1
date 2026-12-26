/** Shared instanced 3D geometry. Small fauna stays in its own tile; luminescence
 * is material-only (no additional lights), and plants never simulate collision. */
import * as THREE from 'three';
import type {EcologyAnchor} from './caveEcology';
type Geo='blob'|'segment'|'cap'|'leaf';
type Part={geo:Geo;glow:boolean;x:number;y:number;z:number;sx:number;sy:number;sz:number;color:number;angle:number;tilt:number;end?:readonly [number,number,number]};
type Pt=readonly [number,number,number];
export interface EcologyNode{count:number;update(time:number):void;dispose():void;}
const TAU=Math.PI*2;
const animated=new Set(['firefly','frog','snake','spider','beetle','centipede']);
export class CaveEcologyRenderer {
 private readonly geometry:Record<Geo,THREE.BufferGeometry>={
  blob:new THREE.IcosahedronGeometry(1,1),
  segment:new THREE.CylinderGeometry(.76,1,1,7,1),
  cap:new THREE.SphereGeometry(1,11,6,0,TAU,0,Math.PI),
  leaf:new THREE.SphereGeometry(1,7,4),
 };
 private readonly solid=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.89,flatShading:true});
 private readonly glowing=new THREE.MeshBasicMaterial({color:0xffffff});
 private disposed=false;
 private parts(anchors:readonly EcologyAnchor[],time:number):Part[]{
  const parts:Part[]=[];
  const shape=(geo:Geo,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,angle=0,tilt=0,glow=false)=>parts.push({geo,x,y,z,sx,sy,sz,color,angle,tilt,glow});
  const blob=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,angle=0,tilt=0,glow=false)=>shape('blob',x,y,z,sx,sy,sz,color,angle,tilt,glow);
  const link=(a:Pt,b:Pt,r:number,color:number)=>parts.push({geo:'segment',x:a[0],y:a[1],z:a[2],sx:r,sy:1,sz:r,color,angle:0,tilt:0,glow:false,end:b});
  for(const a of anchors){
   const {x,y,z,phase,angle}=a,dx=Math.sin(angle),dz=Math.cos(angle),ux=dz,uz=-dx;
   const point=(u:number,v:number,h:number):Pt=>[x+ux*u+dx*v,y+h,z+uz*u+dz*v];
   const pBlob=(u:number,v:number,h:number,sx:number,sy:number,sz:number,color:number,tilt=0,glow=false)=>blob(...point(u,v,h),sx,sy,sz,color,angle,tilt,glow);
   switch(a.kind){
    case 'root': {
     for(let i=0;i<3;i++){
      const u=(i-1)*.23,len=.65+.56*Math.abs(Math.sin(phase+i*1.7)),s=(i-1)*.12;
      const p=[point(u,0,0),point(u+s,-.06,-len*.30),point(u+s*.5,-.15,-len*.66),point(u+s*2,-.18,-len)];
      for(let j=0;j<3;j++)link(p[j],p[j+1],.062-j*.014,0x6a4930);
      link(p[1],point(u+.3,-.13,-len*.62),.026,0x73543b);
      link(p[2],point(u-.27,-.23,-len*.90),.021,0x60412b);
     }break;
    }
    case 'mushroom':case 'glow_mushroom':{
     const glow=a.kind==='glow_mushroom';
     for(let i=0;i<4;i++){
      const u=(i-1.5)*.17,v=Math.sin(i*2.7+phase)*.13,h=.11+.06*i+.05*Math.sin(phase+i),r=.085+.020*i;
      link(point(u,v,0),point(u+.01,v,h),.023,0xd4c0a3);
      shape('cap',...point(u+.01,v,h),r,.036,r,glow?0x769a8d:[0x9d6946,0xab825b,0x8c7557,0xb7a787][i],angle);
      shape('cap',...point(u+.01,v,h-.017),r*.78,.013,r*.78,0xc0ad8e,angle);
      if(glow)shape('cap',...point(u+.01,v,h+.022),r*.63,.018,r*.63,0x83a79a,angle,0,true);
     }break;
    }
    case 'flower':{
     for(let i=0;i<2;i++){
      const u=(i-.5)*.18,h=.32+i*.08;
      link(point(u,0,0),point(u+.04,-.03,h*.58),.013,0x8b9b77);
      link(point(u+.04,-.03,h*.58),point(u+.01,-.06,h),.01,0x8b9b77);
      shape('leaf',...point(u+.09,-.02,h*.43),.087,.014,.032,0x788970,angle+.6,.3);
      for(let j=0;j<5;j++){const t=j/5*TAU;shape('leaf',...point(u+.01+Math.cos(t)*.05,-.06+Math.sin(t)*.05,h),.062,.018,.033,0xc9c7a6,t,Math.sin(t)*.5);}
      pBlob(u+.01,-.06,h+.017,.027,.02,.027,0x9f9b72);
     }break;
    }
    case 'moss':case 'lichen': {
     const wall=a.kind==='lichen';
     for(let i=0;i<(wall?9:13);i++){
      const u=Math.sin(i*2.4+phase)*(.24+i*.013),v=Math.cos(i*2.4+phase)*(.14+i*.008),r=.08+(i%4)*.035;
      if(wall)shape('leaf',...point(u,-.055,Math.cos(i*2.2)*.24),r,r*.83,.028,[0x969b81,0xadb09a,0x747e60][i%3],angle);
      else pBlob(u,v,.014,r,.035+(i%4)*.014,r*.76,[0x536343,0x687d48,0x79845a][i%3]);
     }break;
    }
    case 'firefly': {
     // Minuscule points; deliberately no giant blobs, halos or point-light allocation.
     for(let i=0;i<4;i++){
      const t=time*.47+phase+i*1.71,pulse=Math.pow(Math.max(0,Math.sin(time*1.55+i*2.4+phase)),2);
      const r=.012+pulse*.011;
      blob(x+Math.sin(t*1.16)*.49,y+Math.sin(t*.86+i)*.32,z+Math.cos(t*1.31)*.48,r,r,r,pulse>.4?0xdbd39a:0x747a4f,0,0,true);
     }break;
    }
    case 'frog': {
     const t=time*.38+phase,hop=Math.pow(Math.max(0,Math.sin(t*2.2)),10)*.10;
     const xx=x+Math.sin(t)*.32,zz=z+Math.cos(t)*.29,facing=t;
     const p=(u:number,v:number,h:number,sx:number,sy:number,sz:number,c:number)=>blob(xx+Math.cos(facing)*u+Math.sin(facing)*v,y+h+hop,zz-Math.sin(facing)*u+Math.cos(facing)*v,sx,sy,sz,c,facing);
     p(0,0,.056,.105,.065,.14,0x6d8050);p(0,.092,.075,.088,.055,.079,0x79895a);
     for(const sign of [-1,1]){p(sign*.092,-.041,.039,.065,.046,.09,0x5b7147);p(sign*.081,.112,.105,.031,.028,.03,0x91a36c);p(sign*.081,.131,.113,.012,.013,.012,0x28251c);p(sign*.065,.10,.018,.052,.014,.046,0x8c9167);}
     break;
    }
    case 'snake': {
     const t=time*.6+phase,X=x+Math.sin(t*.7)*.30,Z=z+Math.cos(t*.8)*.26;
     for(let i=0;i<12;i++){
      const v=i/11,r=.034*(1-v*.7),off=(v-.5)*.74;
      blob(X+Math.sin(angle)*off+Math.cos(angle)*Math.sin(t*3-v*7)*.13,y+.015,Z+Math.cos(angle)*off-Math.sin(angle)*Math.sin(t*3-v*7)*.13,i===0?.049:r,r*.76,r*1.23,i%3===0?0x87906a:0x5b684d,angle);
     }break;
    }
    case 'spider':case 'beetle':case 'centipede':{
     const t=time*.64+phase,xx=x+Math.sin(t)*.26,zz=z+Math.cos(t*.85)*.23;
     const name=a.kind,dir=t*.35;
     const P=(u:number,v:number,h:number):Pt=>[xx+Math.cos(dir)*u+Math.sin(dir)*v,y+h,zz-Math.sin(dir)*u+Math.cos(dir)*v];
     const leg=(u:number,v:number,i:number,len:number)=>{for(const sign of [-1,1]){const swing=Math.sin(time*9+i*2+sign)*.026;link(P(sign*u,v,0.015),P(sign*(u+len),v+swing,.005),.007,name==='centipede'?0x7d5133:0x47372d);}};
     if(name==='centipede'){
      for(let i=0;i<9;i++){const v=(i-4)*.036,u=Math.sin(t*2-i*.6)*.034;blob(...P(u,v,.013),.032,.023,.027, i%2?0x92633e:0x765034,dir);leg(.019,v,i,.043);}
     }else{
      blob(...P(0,-.045,.025),.067,.038,.070,name==='spider'?0x5b4b42:0x59644b,dir);
      blob(...P(0,.03,.021),.039,.028,.046,0x4c4034,dir);
      const n=name==='spider'?4:3;
      for(let i=0;i<n;i++)leg(.028,(i-(n-1)/2)*.035,i,name==='spider'?.11:.065);
      if(name==='beetle'){blob(...P(-.027,-.048,.035),.031,.02,.060,0x6b7451,dir);blob(...P(.027,-.048,.035),.031,.02,.060,0x74805a,dir);}
     }break;
    }
   }
  }
  return parts;
 }
 create(parent:THREE.Group,anchors:readonly EcologyAnchor[]):EcologyNode|null{
  if(this.disposed||anchors.length===0)return null;
  const group=new THREE.Group();group.name='generated cave ecology';parent.add(group);
  const stat=anchors.filter(a=>!animated.has(a.kind)),dyn=anchors.filter(a=>animated.has(a.kind));
  const dummy=new THREE.Object3D(),vec=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),color=new THREE.Color();
  const batches=new Map<string,THREE.InstancedMesh>();
  const draw=(items:Part[],prefix:string,create:boolean)=>{
   const split=new Map<string,Part[]>();for(const p of items){const k=p.geo+':'+p.glow;const list=split.get(k)??[];list.push(p);split.set(k,list);}
   for(const [k,list] of split){
    const first=list[0],key=prefix+k;let m=batches.get(key);
    if(create){m=new THREE.InstancedMesh(this.geometry[first.geo],first.glow?this.glowing:this.solid,list.length);m.name=key;if(prefix==='wildlife/')m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(m);batches.set(key,m);}
    if(!m)continue;
    for(let i=0;i<list.length;i++){
     const p=list[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.sx,p.sy,p.sz);
     if(p.end){vec.set(p.end[0]-p.x,p.end[1]-p.y,p.end[2]-p.z);dummy.position.addScaledVector(vec,.5);dummy.scale.y=vec.length();dummy.quaternion.setFromUnitVectors(up,vec.normalize());}
     else dummy.rotation.set(p.tilt,p.angle,0);
     dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,color.setHex(p.color));
    }
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    if(create){m.computeBoundingSphere();if(prefix==='wildlife/'&&m.boundingSphere)m.boundingSphere.radius+=1.2;}
   }
  };
  draw(this.parts(stat,0),'flora/',true);draw(this.parts(dyn,0),'wildlife/',true);
  return {count:anchors.length,update:(time)=>draw(this.parts(dyn,time),'wildlife/',false),dispose:()=>{parent.remove(group);for(const m of batches.values())m.dispose();batches.clear();}};
 }
 dispose(){if(this.disposed)return;this.disposed=true;Object.values(this.geometry).forEach(g=>g.dispose());this.solid.dispose();this.glowing.dispose();}
}
