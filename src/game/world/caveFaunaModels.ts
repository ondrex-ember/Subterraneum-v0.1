/** Decorative wildlife: a few instanced, faceted solids per animal, with
 * pigments taken from the existing 32px pixel paintings. No new gameplay,
 * collision, light sources or per-animal draw calls. */
import * as THREE from 'three';
import {DUNGEON_ATLAS_LAYOUT,dungeonSpritePixels,spriteCell,type DungeonSprite} from '../dungeonSprites';
import {makeMatte} from '../matteMaterial';
export type FaunaKind='frog'|'snake'|'spider'|'beetle'|'centipede'|'rat';
export const isGroundFauna=(kind:string):kind is Exclude<FaunaKind,'rat'>=>['frog','snake','spider','beetle','centipede'].includes(kind);
export type FaunaAnchor={kind:FaunaKind;x:number;y:number;z:number;phase:number};
const PARTS:Record<FaunaKind,number>={frog:12,snake:13,spider:18,beetle:15,centipede:32,rat:17};
const vec=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0),dummy=new THREE.Object3D();
const color=new THREE.Color();
function pigment(kind:FaunaKind){
 const {cell,width,height}=DUNGEON_ATLAS_LAYOUT,bytes=dungeonSpritePixels(),[cx,cy]=spriteCell(kind as DungeonSprite),data=new Uint8Array(cell*cell*4),opaque:number[]=[];
 for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
  const i=(y*cell+x)*4,j=((height/cell-1-cy)*cell+y)*width*4+(cx*cell+x)*4;data.set(bytes.subarray(j,j+4),i);if(data[i+3]>100)opaque.push(i/4);
 }
 // Expand opaque painted texels into transparent border: the original
 // palette wraps a volume rather than cutting holes through its silhouette.
 for(let i=0;i<cell*cell;i++)if(data[i*4+3]<100){
  let nearest=opaque[0]??0,dist=Infinity;
  for(const j of opaque){const d=(i%cell-j%cell)**2+(Math.floor(i/cell)-Math.floor(j/cell))**2;if(d<dist){dist=d;nearest=j;}}
  data.set(data.subarray(nearest*4,nearest*4+3),i*4);data[i*4+3]=255;
 }
 const tex=new THREE.DataTexture(data,cell,cell);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.needsUpdate=true;return tex;
}
export class CaveFaunaModels{
 private resources=new Map<FaunaKind,{geo:THREE.BufferGeometry;mat:THREE.MeshStandardMaterial;tex:THREE.DataTexture}>();
 private resource(kind:FaunaKind){
  let r=this.resources.get(kind);if(r)return r;
  const tex=pigment(kind),geo=new THREE.SphereGeometry(1,9,6);
  const mat=makeMatte(new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.23,roughness:1,metalness:0,flatShading:true,vertexColors:false}));
  r={geo,mat,tex};this.resources.set(kind,r);return r;
 }
 create(parent:THREE.Group,anchors:readonly FaunaAnchor[]){
  const batches:{kind:FaunaKind;mesh:THREE.InstancedMesh;items:FaunaAnchor[]}[]=[];
  for(const kind of Object.keys(PARTS) as FaunaKind[]){
   const items=anchors.filter(a=>a.kind===kind);if(!items.length)continue;
   const r=this.resource(kind);const mesh=new THREE.InstancedMesh(r.geo,r.mat,items.length*PARTS[kind]);mesh.name='wildlife/volumetric '+kind;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);parent.add(mesh);batches.push({kind,mesh,items});
  }
  const update=(time:number)=>{
   for(const {kind,mesh,items} of batches){
    for(let i=0;i<items.length;i++){
     const a=items[i],p=a.phase,timePhase=time*(kind==='rat'?.82:.55)+p,t=time*(kind==='rat'?13:kind==='centipede'?12:8)+p;
     let x=a.x+Math.sin(timePhase)*.22,z=a.z+Math.cos(timePhase*.9)*.22,y=a.y+(kind==='rat'?.03:0),yaw=Math.atan2(Math.cos(timePhase),-.9*Math.sin(timePhase*.9)),sy=Math.sin(yaw),cy=Math.cos(yaw);
     if(kind==='rat'){x=a.x+Math.sin(timePhase)*.56;z=a.z+Math.sin(timePhase*.89)*.43;y=.012;yaw=Math.atan2(.56*Math.cos(timePhase),.43*.89*Math.cos(timePhase*.89));sy=Math.sin(yaw);cy=Math.cos(yaw);}
     const hop=kind==='frog'?Math.pow(Math.max(0,Math.sin(t*.38)),7)*.105:0;y+=hop;
     let j=0;
     const at=(lx:number,ly:number,lz:number)=>new THREE.Vector3(x+lx*cy+lz*sy,y+ly,z-lx*sy+lz*cy);
     const set=(pos:THREE.Vector3,w:number,h:number,d:number,tint:number,rot?:THREE.Quaternion)=>{
      if(j>=PARTS[kind])return;const idx=i*PARTS[kind]+j++;
      dummy.position.copy(pos);dummy.scale.set(w,h,d);if(rot)dummy.quaternion.copy(rot);else dummy.rotation.set(0,yaw,0);
      dummy.updateMatrix();mesh.setMatrixAt(idx,dummy.matrix);color.setScalar(tint);mesh.setColorAt(idx,color);
     };
     const ell=(lx:number,ly:number,lz:number,w:number,h:number,d:number,tint=1)=>set(at(lx,ly,lz),w,h,d,tint);
     const rod=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,r:number,tint=.77)=>{
      const from=at(ax,ay,az),to=at(bx,by,bz);vec.copy(to).sub(from);const len=vec.length(),rot=new THREE.Quaternion().setFromUnitVectors(axis,vec.normalize());
      set(from.lerp(to,.5),r,len*.56,r,tint,rot);
     };
     if(kind==='rat'){
      ell(0,.125,-.04,.102,.107,.173);ell(0,.112,.13,.075,.072,.10);ell(0,.086,.211,.045,.045,.055,.87);
      for(const s of [-1,1]){ell(s*.061,.179,.104,.041,.045,.022,.84);ell(s*.065,.139,.174,.012,.014,.013,.32);}
      for(const s of [-1,1])for(const f of [-1,1]){const k=Math.sin(t+s*1.57+f*1.57);rod(s*.061,.096,f*.105,s*.082,.026+Math.max(0,k)*.032,f*.105+k*.044,.023,.83);ell(s*.082,.023+Math.max(0,k)*.032,f*.105+k*.044+.020,.027,.02,.042,.92);}
      rod(0,.09,-.18,.05*Math.sin(t*.4),.038,-.27,.022,1);rod(.05*Math.sin(t*.4),.038,-.27,.08*Math.sin(t*.4-.5),.016,-.38,.014,.92);
     }else if(kind==='frog'){
      ell(0,.095,0,.139,.087,.134);ell(0,.127,.10,.118,.074,.087,1.08);ell(-.067,.181,.121,.038,.033,.036);ell(.067,.181,.121,.038,.033,.036);
      for(const s of [-1,1]){const f=hop>0.007?.075:0;ell(s*.13,.066,-.03,.069,.061,.092,.89);rod(s*.125,.059,-.07,s*.186,.026,-.10-f,.028);rod(s*.083,.071,.074,s*.13,.019,.147+f,.022);ell(s*.13,.016,.165+f,.045,.014,.041);}
     }else if(kind==='snake'){
      for(let k=0;k<13;k++){const u=k/12,r=.031*(.45+.55*u),lz=(u-.5)*.62,lx=Math.sin(u*8-t*.42)*.069;ell(lx,r+.015+(k===12?.026:0),lz,r*(k===12?1.55:1),r,r*(k===12?1.75:1.55),k===12?1.18:1);}
     }else if(kind==='spider'||kind==='beetle'){
      const spider=kind==='spider',r=spider?.043:.052,side=spider?.105:.073,n=spider?4:3;
      ell(0,.069,-.041,r*1.24,r,.072);ell(0,.056,.043,r*.77,r*.65,.042, .83);
      if(!spider)ell(0,.10,-.04,.007,.008,.068,.34);
      for(const s of [-1,1])for(let f=0;f<n;f++){const zz=(f-(n-1)/2)*.037,k=Math.sin(t+(f+s)*Math.PI),toe=zz+k*.019;rod(s*.024,.056,zz,s*side*.72,.076,zz+.014,.013);rod(s*side*.72,.076,zz+.014,s*side,.010+Math.max(0,k)*.017,toe,.010,.9);}
     }else if(kind==='centipede'){
      for(let k=0;k<10;k++){const u=k/9,zz=(u-.5)*.34,lx=Math.sin(u*6-t*.38)*.032;ell(lx,.033,zz,.033,.027,.028,k===9?1.14:1);
       for(const s of [-1,1])rod(lx+s*.017,.028,zz,lx+s*.071,.010+Math.max(0,Math.sin(t+k+s))*.013,zz+.018,.008,.82);
      }
      rod(-.016,.046,.16,-.05,.062,.22,.006);rod(.016,.046,.16,.05,.062,.22,.006);
     }
     while(j<PARTS[kind])set(at(0,0,0),0,0,0,1);
    }
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   }
  };
  update(0);for(const {mesh} of batches){mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=1.8;}return {update,dispose:()=>{for(const {mesh} of batches){parent.remove(mesh);mesh.dispose();}}};
 }
 dispose(){for(const r of this.resources.values()){r.geo.dispose();r.mat.dispose();r.tex.dispose();}this.resources.clear();}
}
