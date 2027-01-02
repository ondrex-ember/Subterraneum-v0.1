/** GOLDEN: how a thing in a jackdaw's reach looks (docs/VTELENI.md). Small, plain models drawn at true size, with a
 * small spark over each so that it is found on top of a cupboard or in the grass. A new item gets its own shape here;
 * one without a shape is a tied cloth pouch. */
import * as THREE from 'three';
import type {ItemId} from './itemCatalog';

const iron=()=>new THREE.MeshStandardMaterial({color:0x8c8880,metalness:.35,roughness:.5,emissive:0x100e0a});
const cloth=()=>new THREE.MeshStandardMaterial({color:0x9a7a4e,roughness:.95,emissive:0x1c150b});

function lockpick():THREE.Object3D[]{
 const m=iron();
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.15,6),m);shaft.rotation.z=Math.PI/2;
 const tip=new THREE.Mesh(new THREE.CylinderGeometry(.005,.005,.032,6),m);tip.position.set(.075,.012,0);tip.rotation.z=-.5;
 const bow=new THREE.Mesh(new THREE.TorusGeometry(.022,.006,6,14),m);bow.position.x=-.095;bow.rotation.x=Math.PI/2;
 return [shaft,tip,bow];
}
function pouch():THREE.Object3D[]{
 const m=cloth();
 const body=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),m);body.scale.y=.8;
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.018,.03,.03,8),m);neck.position.y=.045;
 return [body,neck];
}
const SHAPES:Partial<Record<ItemId,()=>THREE.Object3D[]>>={lockpick};

/** The group carries the thing and, as `beak_spark`, the glint over it. */
export function createBeakModel(item:ItemId):THREE.Group{
 const group=new THREE.Group();group.name='beak_thing';
 group.add(...(SHAPES[item]??pouch)());
 const spark=new THREE.Mesh(new THREE.OctahedronGeometry(.018),new THREE.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:.9}));
 spark.name='beak_spark';spark.position.y=.09;group.add(spark);
 return group;
}
export function disposeBeakModel(group:THREE.Object3D):void{
 group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});
}
