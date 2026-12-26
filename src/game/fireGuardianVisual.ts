/** Ignis: purely visual fire simulation, shared with the existing cutout atlas.
 * All coordinates are normalized to the frame, the feet remain on the floor.
 * Each jet has an attached flame, a travelling tongue and an ascending ember.
 */
import * as THREE from 'three';
import {DungeonSpriteAtlas,spriteCell,type DungeonSprite} from './dungeonSprites';
import type {EnemyArtId} from './authoredEnemies';

type Anchor=readonly [number,number,number]; // pixel x,y, relative size
// Hand-painted attachment points on the two registered 156×184 frames.
// Arms follow the hammer when the animation changes pose.
const realistic:readonly (readonly Anchor[])[]=[
 [[64,120,.95],[102,127,.95],[45,169,.8],[96,169,.8],[48,76,.8],[102,79,.7]],
 [[46,48,.85],[58,40,.9],[47,169,.8],[105,169,.8],[54,69,.65],[108,76,.8]],
];
const olda:readonly (readonly Anchor[])[]=[
 [[60,124,.95],[94,125,.95],[54,170,.8],[94,171,.8],[45,79,.75],[112,79,.75]],
 [[54,48,.95],[85,36,.95],[49,170,.8],[107,170,.8],[45,80,.75],[111,78,.75]],
];
const fallback:readonly Anchor[]=[[20,50,1],[49,50,1],[24,70,.8],[46,70,.8],[17,28,.7],[51,28,.7]];
const COUNT=18;
const KINDS:readonly DungeonSprite[]=Array.from({length:COUNT},(_,i)=>i%3===2?'spark_chip':i%3===1?'fire_alt':'fire');

export function guardianFlameMotion(t:number,i:number){
 const phase=i*.137,age=((t*(1.22+.07*(i%3))+phase)%1+1)%1;
 return {age,sway:Math.sin(t*9.5+phase*19),pulse:.92+.13*Math.sin(t*12+phase*26),alt:Math.floor(t*9+i*.7)%2===0};
}
export class FireGuardianFlames {
 readonly mesh:THREE.InstancedMesh;
 private readonly matrix=new THREE.Matrix4();
 private readonly dummy=new THREE.Object3D();
 constructor(atlas:DungeonSpriteAtlas){
  this.mesh=atlas.batch(KINDS,false,true);
  this.mesh.name='Ignis — ascending flames';
  this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  this.mesh.frustumCulled=false;
  this.mesh.castShadow=false;this.mesh.receiveShadow=false;
 }
 update(t:number,art:EnemyArtId,authored:boolean,frame:number,w:number,h:number,footRatio:number,strength=1){
  const anchors=authored?(art==='fire_guardian_olda'?olda:realistic)[frame?1:0]:fallback;
  const fw=authored?156:68,fh=authored?184:80;
  this.mesh.visible=strength>.02;
  const cells=this.mesh.geometry.getAttribute('atlasCell');
  for(let i=0;i<COUNT;i++){
   const j=i%3,anchor=anchors[Math.floor(i/3)],m=guardianFlameMotion(t,i),age=j===0?0:m.age;
   const size=anchor[2]*Math.max(0,strength)*(j===2?.028*(1-age)+.008:j===1?.20*(1-age)+.035:.20*m.pulse);
   // Each particle starts at a limb and rises independently. No camera movement
   // or simulation RNG changes the fire. The parent billboard faces the player.
   const rise=j===2?age*.31:j===1?age*.15:0;
   const d=this.dummy;
   d.position.set((anchor[0]/fw-.5)*w+m.sway*(j?age*.038:.009)*h,
    (footRatio-anchor[1]/fh+rise+size*.50)*h,.012+j*.012);
   d.scale.set(h*size*(j===0?.73:j===1?.68:1),h*size,1);
   d.rotation.set(0,0,m.sway*(j===0?.10:.23));
   d.updateMatrix();this.matrix.copy(d.matrix);this.mesh.setMatrixAt(i,this.matrix);
   const [u,v]=spriteCell(j===2?'spark_chip':m.alt?'fire':'fire_alt');cells.setXY(i,u,v);
  }
  cells.needsUpdate=true;this.mesh.instanceMatrix.needsUpdate=true;
 }
 dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.mesh.geometry.dispose();}
}
