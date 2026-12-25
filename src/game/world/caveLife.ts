/** Visual-only cave wildlife and fire. Anchors are deterministic; time only animates
 * their poses. Nothing is placed in GameState, and nothing collides or rolls dice. */
import * as THREE from 'three';
export type LifeKind='bat'|'rat'|'drip'|'fire';
export interface LifeAnchor {kind:LifeKind;x:number;y:number;z:number;phase:number;}
export interface LifeNode{readonly count:number;update(time:number):void;dispose():void;}
const TAU=Math.PI*2;
function wingGeometry(){
 const g=new THREE.BufferGeometry();
 // One angular membrane wing, from hinge to wrist and pointed fingers.
 const v=[0,0,0,.24,.012,-.12,.54,0,-.015, 0,0,0,.54,0,-.015,.34,0,.16,
  0,0,0,.34,0,.16,.22,0,.10, 0,0,0,.22,0,.10,.10,0,.20];
 g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}
export class CaveLifeRenderer{
 private readonly wing=wingGeometry();
 private readonly body=new THREE.IcosahedronGeometry(1,1);
 private readonly flame=new THREE.ConeGeometry(1,1,7,1);
 private readonly wingMat=new THREE.MeshStandardMaterial({color:0x5b4b42,roughness:.94,side:THREE.DoubleSide});
 private readonly bodyMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,flatShading:true});
 private readonly dropMat=new THREE.MeshStandardMaterial({color:0xb8ded9,roughness:.16,metalness:.1,emissive:0x315960,emissiveIntensity:.3});
 private readonly flameMat=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});
 private disposed=false;
 create(group:THREE.Group,anchors:readonly LifeAnchor[]):LifeNode|null{
  if(!anchors.length||this.disposed)return null;
  const bats=anchors.filter(a=>a.kind==='bat'),rats=anchors.filter(a=>a.kind==='rat'),drops=anchors.filter(a=>a.kind==='drip'),fires=anchors.filter(a=>a.kind==='fire');
  const meshes:THREE.InstancedMesh[]=[];
  const make=(g:THREE.BufferGeometry,m:THREE.Material,count:number,name:string)=>{
   if(!count)return undefined;
   const mesh=new THREE.InstancedMesh(g,m,count);mesh.name=name;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   // Instances move only within their local tile. Avoid expensive per-frame bounds.
   group.add(mesh);meshes.push(mesh);return mesh;
  };
  const wings=make(this.wing,this.wingMat,bats.length*2,'flying bat wings');
  const bodies=make(this.body,this.bodyMat,bats.length+rats.length*3,'small wildlife');
  const water=make(this.body,this.dropMat,drops.length,'falling water');
  const flame=make(this.flame,this.flameMat,fires.length*4,'live campfire');
  const col=new THREE.Color(),dummy=new THREE.Object3D(),yaw=new THREE.Quaternion(),flap=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
  if(bodies){
   for(let i=0;i<bats.length;i++)bodies.setColorAt(i,col.setHex(0x50443c));
   for(let i=0;i<rats.length;i++){bodies.setColorAt(bats.length+i*3,col.setHex(0x756858));bodies.setColorAt(bats.length+i*3+1,col.setHex(0x817366));bodies.setColorAt(bats.length+i*3+2,col.setHex(0x856c60));}
  }
  if(flame)for(let i=0;i<fires.length;i++)for(let j=0;j<4;j++)flame.setColorAt(i*4+j,col.setHex([0xff7224,0xffa326,0xffd66b,0xffedb5][j]));
  if(bodies?.instanceColor)bodies.instanceColor.needsUpdate=true;
  if(flame?.instanceColor)flame.instanceColor.needsUpdate=true;
  const put=(m:THREE.InstancedMesh|undefined,i:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,angle=0,tilt=0)=>{
   if(!m)return;dummy.position.set(x,y,z);dummy.rotation.set(tilt,angle,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
  };
  const update=(time:number)=>{
   for(let i=0;i<bats.length;i++){
    const a=bats[i],t=time*1.07+a.phase,x=a.x+Math.sin(t)*.62,z=a.z+Math.cos(t)*.52,y=a.y+Math.sin(t*2.1)*.18,heading=Math.atan2(Math.cos(t)*.62,-Math.sin(t)*.52);
    put(bodies,i,x,y,z,.095,.085,.20,heading);
    if(wings)for(let side=0;side<2;side++){
     const sign=side===0?1:-1;dummy.position.set(x,y,z);yaw.setFromAxisAngle(Y,heading);flap.setFromAxisAngle(Z,Math.sin(time*16+a.phase)*.88*sign);
     dummy.quaternion.copy(yaw).multiply(flap);dummy.scale.set(sign*1.14,1,1.14);dummy.updateMatrix();wings.setMatrixAt(i*2+side,dummy.matrix);
    }
   }
   for(let i=0;i<rats.length;i++){
    const a=rats[i],t=time*.82+a.phase,x=a.x+Math.sin(t)*.66,z=a.z+Math.sin(t*.89)*.48,angle=Math.atan2(Math.cos(t)*.66,Math.cos(t*.89)*.48*.89);
    const dx=Math.sin(angle),dz=Math.cos(angle),k=bats.length+i*3,hop=Math.abs(Math.sin(time*12+a.phase))*.025;
    put(bodies,k,x,.12+hop,z,.115,.11,.25,angle);
    put(bodies,k+1,x+dx*.20,.15+hop,z+dz*.20,.081,.083,.115,angle);
    put(bodies,k+2,x-dx*.29,.05,z-dz*.29,.019,.02,.22,angle);
   }
   for(let i=0;i<drops.length;i++){
    const a=drops[i],u=((time*.49+a.phase/TAU)%1+1)%1;
    put(water,i,a.x,a.y*(1-u*u)+.07,a.z,.037,.08+u*.16,.037);
   }
   for(let i=0;i<fires.length;i++){
    const a=fires[i];
    for(let j=0;j<4;j++){
     const t=time*(9+j*1.9)+a.phase+j*1.7,f=.74+.25*Math.sin(t)+.10*Math.cos(t*1.7);
     const r=j<2?.21:.12,h=(.49+j*.025)*f;
     put(flame,i*4+j,a.x+Math.sin(j*2.4+t*.14)*.13,a.y+h*.48,a.z+Math.cos(j*2.4+t*.14)*.13,r*f,h,r*f,j*1.7,Math.sin(t*.68)*.17);
    }
   }
   for(const m of meshes)m.instanceMatrix.needsUpdate=true;
  };
  update(0);
  for(const m of meshes){m.computeBoundingSphere();if(m.boundingSphere)m.boundingSphere.radius+=2;}
  return {count:anchors.length,update,dispose:()=>{for(const m of meshes){group.remove(m);m.dispose();}}};
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const g of [this.wing,this.body,this.flame])g.dispose();for(const m of [this.wingMat,this.bodyMat,this.dropMat,this.flameMat])m.dispose();}
}
