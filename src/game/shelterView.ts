/** The shelters of the farmyard in 3D: the pieces of the author's model set down by shelterData.ts, the thatch over
 * them and the snow on both. Wood, iron and straw are the game's own materials. */
import * as THREE from 'three';
import kit from '../assets/subterraneum/shelters/kit.json';
import {unpack} from './cloisterView';
import {FENCE_EDGES,PENS,SHELTER_CANOPIES,shelterPlacements,type ShelterPiece} from './shelterData';
import {thatchGeometry,thatchSnowGeometry} from './thatch';
import {PLAN} from './precinctData';
import {TILE_METERS as S} from './world/coords';

export type ShelterMaterial='wood'|'iron'|'soil';
type Packed={p:string;s:string;i:string};
type Kit=Record<string,Partial<Record<ShelterMaterial,Packed>>>;
export interface ShelterArt {wood:THREE.Material;iron:THREE.Material;straw:THREE.Material;white:THREE.Material}

/** The middle of the parcels, for leaving them out from far off. */
const xs=PENS.flatMap(p=>[p.x,p.x+p.w]),ys=PENS.flatMap(p=>[p.y,p.y+p.h]);
const CENTRE={x:((Math.min(...xs)+Math.max(...xs))/2-PLAN.x0)*S,z:((Math.min(...ys)+Math.max(...ys))/2-PLAN.y0)*S};

export function buildShelters(root:THREE.Group,art:ShelterArt,snow:boolean):{update:(x:number,z:number)=>void;dispose:()=>void}{
 const group=new THREE.Group(),owned:{dispose:()=>void}[]=[],shaded=new Map<THREE.Material,THREE.Material>();
 group.name='shelters';root.add(group);
 const paint=(of:THREE.Material)=>{
  let m=shaded.get(of);
  if(!m){m=of.clone();(m as THREE.MeshStandardMaterial).vertexColors=true;m.userData={...of.userData};shaded.set(of,m);owned.push(m);}
  return m;
 };
 // The author's "soil" is used by the bedding of straw and by nothing else
 const materials:Record<ShelterMaterial,THREE.Material>={wood:art.wood,iron:art.iron,soil:art.straw};
 const at=shelterPlacements(),move=new THREE.Matrix4(),turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),where=new THREE.Vector3(),size=new THREE.Vector3();
 for(const [name,parts] of Object.entries(kit as Kit))for(const [key,part] of Object.entries(parts) as [ShelterMaterial,Packed][]){
  const list=at[name as ShelterPiece];if(!list?.length)continue;
  const g=unpack(part),mesh=new THREE.InstancedMesh(g,paint(materials[key]),list.length);
  list.forEach((p,i)=>mesh.setMatrixAt(i,move.compose(where.set(p.x,p.y??0,p.z),turn.setFromAxisAngle(up,p.yaw),size.set(1,p.high??1,1))));
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='shelter '+name+' '+key;
  group.add(mesh);owned.push(g,mesh);
 }
 const roofs=thatchGeometry(SHELTER_CANOPIES);group.add(new THREE.Mesh(roofs,paint(art.straw)));owned.push(roofs);
 if(snow){
  const cover=thatchSnowGeometry(SHELTER_CANOPIES);group.add(new THREE.Mesh(cover,paint(art.white)));owned.push(cover);
  // A ridge of snow along the top rail of every fence
  const rail=new THREE.BoxGeometry(S-.04,.05,.11),rails=new THREE.InstancedMesh(rail,art.white,FENCE_EDGES.length);
  at.ohradka.forEach((p,i)=>rails.setMatrixAt(i,move.compose(where.set(p.x,1.12,p.z),turn.setFromAxisAngle(up,p.yaw),size.set(1,1,1))));
  rails.instanceMatrix.needsUpdate=true;rails.computeBoundingSphere();group.add(rails);owned.push(rail,rails);
 }
 // Far off the fog has it anyway; no need to draw it
 return {update:(x,z)=>{group.visible=Math.hypot(x-CENTRE.x,z-CENTRE.z)<120;},dispose:()=>{group.removeFromParent();owned.forEach(o=>o.dispose());}};
}
