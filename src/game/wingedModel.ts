import * as THREE from 'three';
import {loadCreatureSkin} from './creatureSkin';
import {makeMatte} from './matteMaterial';
import {WINGED,type WingedSpell} from './winged';
import {wingBeat} from './wingedFlight';
export class WingedModel{
 readonly root=new THREE.Group();
 ready=false;
 private disposed=false;
 private wings:THREE.Mesh[]=[];
 private materials:THREE.Material[]=[];
 private hz:number;
 private glides:boolean;
 /** the skin hangs in here, so that the beat can rock it without moving what stands it in the world */
 private readonly body=new THREE.Group();
 constructor(spell:WingedSpell,friend:boolean){
  const profile=WINGED[spell];this.hz=friend?profile.hz:profile.enemyHz;
  this.glides=friend&&spell==='monedula';
  this.root.name=spell;this.root.scale.setScalar(friend?profile.size:profile.enemySize);this.root.add(this.body);
  void loadCreatureSkin(spell).then(scene=>{
   if(!scene||this.disposed)return;
   const obj=scene.clone(true);
   obj.traverse(o=>{const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const copies=mats.map(m=>{const c=m.clone();if(c instanceof THREE.MeshStandardMaterial)makeMatte(c);this.materials.push(c);return c;});
    mesh.material=Array.isArray(mesh.material)?copies:copies[0];mesh.castShadow=mesh.receiveShadow=true;
    if(mesh.morphTargetDictionary?.WingLift!==undefined&&mesh.morphTargetInfluences)this.wings.push(mesh);
   });
   this.body.add(obj);this.ready=true;
  });
 }
 pose(time:number,airborne=true){
  const beat=wingBeat(time,this.hz,airborne,this.glides);
  this.body.position.y=beat.bob;
  for(const w of this.wings){const d=w.morphTargetDictionary!,v=w.morphTargetInfluences!;
   v[d.WingLift]=beat.lift;v[d.WingDown]=beat.down;if(d.WingFold!==undefined)v[d.WingFold]=beat.fold;
  }
 }
 dispose(){this.disposed=true;this.root.clear();this.materials.forEach(m=>m.dispose());}
}
