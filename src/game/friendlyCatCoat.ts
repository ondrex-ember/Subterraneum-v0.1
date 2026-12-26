import * as THREE from 'three';
import type {CatCoat} from './catBond';

/** How a coat tints the grey fur of FriendlyCatModel. Kept apart from the model, which stays the one black cat. */
const TINT:Record<CatCoat,readonly [number,number,number]>={black:[1,1,1],brownTabby:[4.6,2.7,1.05],greyTabby:[5.2,5.3,4.3],gingerTabby:[11.5,4.3,1.0]};
/** Fur is every bluish grey vertex; amber eyes, pupils, nose, ears inside and whiskers keep their colour. */
const isFur=(r:number,b:number)=>b>=r&&r>.0062&&r<.14;
const wearing=new WeakMap<THREE.Object3D,CatCoat>(),black=new WeakMap<THREE.BufferAttribute,Float32Array>();
export function dressCat(root:THREE.Object3D,coat:CatCoat):void{
 if((wearing.get(root)??'black')===coat)return;
 wearing.set(root,coat);const tint=TINT[coat];
 root.traverse(o=>{
  const c=o instanceof THREE.Mesh?o.geometry.getAttribute('color') as THREE.BufferAttribute|undefined:undefined;
  if(!c)return;
  let own=black.get(c);if(!own)black.set(c,own=Float32Array.from(c.array));
  for(let i=0;i<own.length;i+=3){const fur=isFur(own[i],own[i+2]);for(let k=0;k<3;k++)c.array[i+k]=own[i+k]*(fur?tint[k]:1);}
  c.needsUpdate=true;
 });
}
