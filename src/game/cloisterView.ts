/** The ambit round the paradise garth, built from the author's model (Rajsky_Dvur_3D). The model repeats itself bay
 * by bay, so it is kept as a few pieces (tools/export_cloister.py) and the north side is turned round the garth.
 * Stone, wood and iron are the game's own materials; the shading in the corners comes with the pieces. */
import * as THREE from 'three';
import kit from '../assets/subterraneum/cloister/kit.json';
import {BAYS,CLOISTER,LANTERN_BAYS,SIDE_TURN,bayAt,bayPiece,turned} from './cloisterData';
import type {PrecinctLight} from './precinctView';

export type CloisterMaterial='trim'|'wall'|'base'|'wood'|'iron'|'soil'|'dark'|'glass'|'flame'|'water';
type Packed={p:string;s:string;i:string};
type Kit=Record<string,Partial<Record<CloisterMaterial,Packed>>>;
export type Piece=keyof typeof kit;

const bytes=(text:string)=>{const raw=atob(text),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;};
/** Positions come in halves of a millimetre of fixed point, the shade as one byte; texture follows the face. */
export function unpack(part:Packed):THREE.BufferGeometry{
 const p=new Int16Array(bytes(part.p).buffer),s=bytes(part.s),g=new THREE.BufferGeometry(),n=s.length;
 const position=new Float32Array(n*3),color=new Float32Array(n*3),uv=new Float32Array(n*2);
 for(let i=0;i<n*3;i++)position[i]=p[i]/500;
 for(let i=0;i<n;i++)color.fill(s[i]/255,i*3,i*3+3);
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(part.i).buffer),1));
 g.setAttribute('position',new THREE.BufferAttribute(position,3));
 g.computeVertexNormals();
 const normal=g.getAttribute('normal');
 for(let i=0;i<n;i++){
  const x=position[i*3],y=position[i*3+1],z=position[i*3+2],flat=Math.abs(normal.getY(i))>.7,east=Math.abs(normal.getX(i))>Math.abs(normal.getZ(i));
  uv[i*2]=(flat?x:east?z:x)/2.7;uv[i*2+1]=(flat?z:y)/2.7;
 }
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 g.setAttribute('color',new THREE.BufferAttribute(color,3));
 return g;
}

/** Where every piece is set down, from the middle of the garth: how far along the north side, and which side. */
export function placements():Record<Piece,{x:number;side:number}[]>{
 const at:Record<Piece,{x:number;side:number}[]>={first:[],bay:[],gate:[],last:[],lantern:[],upper:[{x:0,side:0}],ground:[{x:0,side:0}]};
 for(let side=0;side<4;side++)for(let j=0;j<BAYS;j++){
  at[bayPiece(side,j)].push({x:bayAt(j),side});
  if((LANTERN_BAYS as readonly number[]).includes(j))at.lantern.push({x:bayAt(j),side});
 }
 return at;
}

export function buildCloister(root:THREE.Group,materials:Record<CloisterMaterial,THREE.Material>):{lights:PrecinctLight[];update:(x:number,z:number)=>void;dispose:()=>void}{
 const group=new THREE.Group(),owned:{dispose:()=>void}[]=[],lights:PrecinctLight[]=[];
 group.name='cloister';group.position.set(CLOISTER.x,0,CLOISTER.z);root.add(group);
 const shaded=new Map<CloisterMaterial,THREE.Material>();
 const paint=(key:CloisterMaterial)=>{
  let m=shaded.get(key);
  if(!m){
   m=materials[key].clone();(m as THREE.MeshStandardMaterial).vertexColors=true;
   // the time of day and of year goes by these marks (outdoorSky.ts)
   m.userData={...materials[key].userData};
   shaded.set(key,m);owned.push(m);
  }
  return m;
 };
 const at=placements(),move=new THREE.Matrix4(),turn=new THREE.Matrix4();
 for(const [name,parts] of Object.entries(kit as Kit))for(const [key,part] of Object.entries(parts) as [CloisterMaterial,Packed][]){
  const list=at[name as Piece],g=unpack(part),mesh=new THREE.InstancedMesh(g,paint(key),list.length);
  list.forEach(({x,side},i)=>mesh.setMatrixAt(i,turn.makeRotationY(SIDE_TURN[side]).multiply(move.makeTranslation(x,0,0))));
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='cloister '+name+' '+key;
  group.add(mesh);owned.push(g,mesh);
 }
 for(const {x,side} of at.lantern){
  const [dx,dz]=turned(side,x-1.5,-15.76),px=CLOISTER.x+dx,pz=CLOISTER.z+dz;
  lights.push({x:px,y:2.35,z:pz,color:0xffbd78,baseIntensity:4,distance:8,phase:px+pz,kind:'sconce'});
 }
 // Far off the fog has it anyway; no need to draw it
 return {lights,update:(x,z)=>{group.visible=Math.hypot(x-CLOISTER.x,z-CLOISTER.z)<125;},dispose:()=>{group.removeFromParent();owned.forEach(o=>o.dispose());}};
}
