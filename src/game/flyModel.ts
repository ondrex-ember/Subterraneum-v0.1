/** Original Meshy sculpt with two local wing morphs; game-scale hover and lunges are driven by the renderer. */
import * as THREE from 'three';
import {loadCreatureSkin} from './creatureSkin';
import {makeMatte} from './matteMaterial';
export class FlyModel {
 readonly root=new THREE.Group();
 ready=false;
 private disposed=false;
 private wings:THREE.Mesh[]=[];
 private materials:THREE.Material[]=[];
 constructor(){
  this.root.name='Musca cavernalis | 1 m wingspan';
  void loadCreatureSkin('giant_fly').then(scene=>{
   if(!scene||this.disposed)return;
   const obj=scene.clone(true);
   obj.traverse(o=>{
    const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const copies=mats.map(m=>{const c=m.clone();if(c instanceof THREE.MeshStandardMaterial)makeMatte(c);this.materials.push(c);return c;});
    mesh.material=Array.isArray(mesh.material)?copies:copies[0];mesh.castShadow=true;mesh.receiveShadow=true;
    if(mesh.morphTargetDictionary?.WingLift!==undefined&&mesh.morphTargetInfluences)this.wings.push(mesh);
   });
   this.root.add(obj);this.ready=true;
  });
 }
 pose(time:number,alive=true){
  const beat=alive?Math.sin(time*Math.PI*2*13.4):0;
  for(const w of this.wings){const d=w.morphTargetDictionary!,v=w.morphTargetInfluences!;v[d.WingLift]=Math.max(0,beat);v[d.WingDown]=Math.max(0,-beat);}
 }
 dispose(){this.disposed=true;this.root.clear();this.materials.forEach(m=>m.dispose());}
}
