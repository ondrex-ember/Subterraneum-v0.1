/** The wooden peg with a pale rag that stands where an accepted quest points. No lights of
 * its own, so placing one never changes how the cave materials are compiled. */
import * as THREE from 'three';
import {CELL_SIZE} from './gothicVaultGeo';

export interface QuestPeg{root:THREE.Group;update(time:number):void;dispose():void;}

export function createQuestPeg():QuestPeg{
 const root=new THREE.Group(),owned:{dispose():void}[]=[];
 const own=<T extends {dispose():void}>(x:T)=>{owned.push(x);return x;};
 const wood=own(new THREE.MeshStandardMaterial({color:0x6b4a2c,roughness:.95,emissive:0x1c120a}));
 const cloth=own(new THREE.MeshStandardMaterial({color:0xe9dcb8,roughness:1,emissive:0x8a6a32,emissiveIntensity:.55,side:THREE.DoubleSide}));
 const stone=own(new THREE.MeshStandardMaterial({color:0x6f6a60,roughness:1,flatShading:true}));
 const add=(geo:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number)=>{
  const mesh=new THREE.Mesh(own(geo),material);mesh.position.set(x,y,z);root.add(mesh);return mesh;
 };
 const stake=add(new THREE.CylinderGeometry(.022,.032,.78,6),wood,0,.39,0);stake.rotation.z=.07;
 for(let i=0;i<4;i++){const a=i*1.7,rock=add(new THREE.DodecahedronGeometry(.07-i*.008),stone,Math.cos(a)*.085,.035,Math.sin(a)*.085);rock.rotation.set(a,a*2,0);}
 // A rag tied under the top, stirring in the draught.
 const flag=new THREE.PlaneGeometry(.24,.15,6,1);flag.translate(.12,0,0);
 const rag=add(flag,cloth,-.04,.68,0);
 const rest=Float32Array.from(flag.attributes.position.array);
 add(new THREE.TorusGeometry(.028,.011,5,10),cloth,-.045,.72,0).rotation.x=Math.PI/2;
 const canvas=typeof document==='undefined'?null:document.createElement('canvas');
 if(canvas){
  canvas.width=canvas.height=64;
  const g=canvas.getContext('2d')!,fade=g.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(255,214,140,.55)');fade.addColorStop(1,'rgba(255,214,140,0)');
  g.fillStyle=fade;g.fillRect(0,0,64,64);
  const map=own(new THREE.CanvasTexture(canvas)),glow=new THREE.Sprite(own(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})));
  glow.position.set(0,.6,0);glow.scale.set(.75,.75,1);root.add(glow);
 }
 return {
  root,
  update(time){
   const p=flag.attributes.position;
   for(let i=0;i<p.count;i++){const x=rest[i*3];p.setZ(i,Math.sin(time*2.6+x*19)*x*.16);}
   p.needsUpdate=true;rag.rotation.y=.35+Math.sin(time*.7)*.15;
  },
  dispose(){for(const x of owned)x.dispose();},
 };
}

/** Off the middle of the square, so a party standing on it does not stand inside it. */
export const pegPosition=(x:number,y:number)=>new THREE.Vector3((x+.79)*CELL_SIZE,0,(y+.79)*CELL_SIZE);
