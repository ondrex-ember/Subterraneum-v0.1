/** The churchyard of the village, set down from the pieces of the author's model (Coemeterium_3D, see
 * tools/export_cemetery.py). Ground, paths and birches are the game's own; stone, oak, iron and tiles its materials. */
import * as THREE from 'three';
import kit from '../assets/subterraneum/cemetery/kit.json';
import {CEMETERY_GATE,CEMETERY_SIZE,CHAPEL,GRAVE_COLS,GRAVE_ROWS,HIGH_CROSS} from './cemeteryData';
import {unpack,type CloisterMaterial} from './cloisterView';
import {TILE_METERS as S} from './world/coords';
import type {PrecinctLight} from './precinctView';

export type CemeteryMaterial=CloisterMaterial|'roof';
export type CemeteryPiece=keyof typeof kit;
type Packed={p:string;s:string;i:string};
type Kit=Record<string,Partial<Record<CemeteryMaterial,Packed>>>;
/** Where a piece stands, in metres from the north-west corner; `long` stretches it along itself. */
export interface Placed {x:number;z:number;yaw:number;long?:number;high?:number}
export interface WallLine {x0:number;z0:number;x1:number;z1:number}

const roll=(a:number,b:number,c=0)=>{let n=Math.imul(a+97,374761393)^Math.imul(b+31,668265263)^Math.imul(c+7,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
const mid=(square:number)=>(square+.5)*S,WEST=mid(0),EAST=mid(CEMETERY_SIZE.w-1),NORTH=mid(0),SOUTH=mid(CEMETERY_SIZE.h-1);
/** The wall runs along the middle of the outer squares and stops at both sides of the gate. */
export const WALL_LINES:readonly WallLine[]=[
 {x0:WEST,z0:NORTH,x1:CEMETERY_GATE[0]*S,z1:NORTH},{x0:(CEMETERY_GATE[1]+1)*S,z0:NORTH,x1:EAST,z1:NORTH},{x0:WEST,z0:SOUTH,x1:EAST,z1:SOUTH},
 {x0:WEST,z0:NORTH,x1:WEST,z1:SOUTH},{x0:EAST,z0:NORTH,x1:EAST,z1:SOUTH},
];

export function placements():Record<CemeteryPiece,Placed[]>{
 const at=Object.fromEntries(Object.keys(kit).map(k=>[k,[]])) as unknown as Record<CemeteryPiece,Placed[]>;
 WALL_LINES.forEach((l,n)=>{
  const len=Math.hypot(l.x1-l.x0,l.z1-l.z0),count=Math.round(len),long=len/count,along=(d:number)=>({x:l.x0+(l.x1-l.x0)*d/len,z:l.z0+(l.z1-l.z0)*d/len});
  const yaw=l.z0===l.z1?0:Math.PI/2;
  for(let i=0;i<count;i++)at[roll(i,n)<.5?'wall':'wall2'].push({...along((i+.5)*long),yaw:yaw+(roll(i,n,1)<.5?Math.PI:0),long,high:.94+roll(i,n,2)*.14});
  // Posts at the ends and every few metres between
  const spans=Math.max(1,Math.round(len/7.5));for(let i=0;i<=spans;i++)at.post.push({...along(len*i/spans),yaw,high:i===0||i===spans?1.15:1});
 });
 GRAVE_ROWS.forEach(row=>GRAVE_COLS.forEach(col=>{
  // Mostly two to a square, now and then one in its middle
  const two=roll(col,row)<.72;
  for(const k of two?[-1,1]:[0]){
   const piece=('grave'+Math.floor(roll(col,row,k+3)*8)) as CemeteryPiece;
   at[piece].push({x:mid(col)+k*.74+(roll(col,row,k+9)-.5)*.1,z:mid(row)+(roll(col,row,k+13)-.5)*.45,yaw:(roll(col,row,k+17)-.5)*.11});
  }
 }));
 at.chapel.push({x:(CHAPEL.col+CHAPEL.w/2)*S,z:(CHAPEL.row+CHAPEL.h/2)*S,yaw:0});
 at.cross.push({x:HIGH_CROSS[0]*S,z:HIGH_CROSS[1]*S,yaw:0});
 return at;
}

export function buildCemetery(root:THREE.Group,origin:{x:number;z:number},materials:Record<CemeteryMaterial,THREE.Material>):{lights:PrecinctLight[];update:(x:number,z:number)=>void;dispose:()=>void}{
 const group=new THREE.Group(),owned:{dispose:()=>void}[]=[],shaded=new Map<CemeteryMaterial,THREE.Material>();
 group.name='cemetery';group.position.set(origin.x,0,origin.z);root.add(group);
 const paint=(key:CemeteryMaterial)=>{
  let m=shaded.get(key);
  if(!m){m=materials[key].clone();(m as THREE.MeshStandardMaterial).vertexColors=true;m.userData={...materials[key].userData};shaded.set(key,m);owned.push(m);}
  return m;
 };
 const at=placements(),move=new THREE.Matrix4(),turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),where=new THREE.Vector3(),size=new THREE.Vector3();
 for(const [name,parts] of Object.entries(kit as Kit))for(const [key,part] of Object.entries(parts) as [CemeteryMaterial,Packed][]){
  const list=at[name as CemeteryPiece];if(!list.length)continue;
  const g=unpack(part),mesh=new THREE.InstancedMesh(g,paint(key),list.length);
  list.forEach((p,i)=>mesh.setMatrixAt(i,move.compose(where.set(p.x,0,p.z),turn.setFromAxisAngle(up,p.yaw),size.set(p.long??1,p.high??1,1))));
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='cemetery '+name+' '+key;
  group.add(mesh);owned.push(g,mesh);
 }
 // The two lanterns by the door of the chapel
 const door=at.chapel[0],lights:PrecinctLight[]=[-1.5,1.5].map(dx=>({x:origin.x+door.x+dx,y:2.0,z:origin.z+door.z-3.35,color:0xffbd78,baseIntensity:5,distance:8,phase:dx+door.x,kind:'sconce' as const}));
 const centre={x:origin.x+CEMETERY_SIZE.w*S/2,z:origin.z+CEMETERY_SIZE.h*S/2};
 return {lights,update:(x,z)=>{group.visible=Math.hypot(x-centre.x,z-centre.z)<130;},dispose:()=>{group.removeFromParent();owned.forEach(o=>o.dispose());}};
}
