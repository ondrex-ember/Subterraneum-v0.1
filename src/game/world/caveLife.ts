/** Visual-only animated rats, bat wings, drops and flames on original anchors. */
import * as THREE from 'three';
import {CaveFaunaModels,type FaunaAnchor} from './caveFaunaModels';
import {DungeonSpriteAtlas,spriteCell,type DungeonSprite} from '../dungeonSprites';
export type LifeKind='bat'|'rat'|'drip'|'fire'|'focus_fire';
export interface LifeAnchor {kind:LifeKind;x:number;y:number;z:number;phase:number;}
export interface LifeNode{readonly count:number;update(time:number,camX?:number,camZ?:number):void;dispose():void;}
export class CaveLifeRenderer{
 private readonly atlas=new DungeonSpriteAtlas();private readonly fauna=new CaveFaunaModels();private disposed=false;
 create(group:THREE.Group,anchors:readonly LifeAnchor[]):LifeNode|null{
  if(!anchors.length||this.disposed)return null;
  const dummy=new THREE.Object3D();type Batch={mesh:THREE.InstancedMesh;items:LifeAnchor[];kind:LifeKind};const batches:Batch[]=[];
  const add=(kind:LifeKind,sprite:DungeonSprite,name:string,cross=true,glow=false)=>{
   const items=anchors.filter(a=>a.kind===kind);if(!items.length)return;
   const mesh=this.atlas.batch(items.map(()=>sprite),cross,glow);mesh.name=name;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);batches.push({mesh,items,kind});
  };
  add('bat','bat','flying bat wings',false);
  const fauna=this.fauna.create(group,anchors.filter(a=>a.kind==='rat') as FaunaAnchor[]);
  add('drip','drop','falling water',true);
  add('fire','fire','live campfire',true,true);
  add('focus_fire','focus_fire','player fire',true,true);
  const update=(time:number,camX?:number,camZ?:number,init=false)=>{
   fauna.update(time);
   const hasCam=camX!==undefined&&camZ!==undefined;
   const localCamX=hasCam?camX-group.position.x:0;
   const localCamZ=hasCam?camZ-group.position.z:0;
   for(const {mesh,items,kind} of batches){
    const tiles=mesh.geometry.getAttribute('atlasCell') as THREE.InstancedBufferAttribute;
    for(let i=0;i<items.length;i++){
     const a=items[i],t=time*.82+a.phase;let x=a.x,y=a.y,z=a.z,w=.6,h=.4,yaw=a.phase,rz=0;
     if(kind==='bat'){
      x+=Math.sin(t)*.62;z+=Math.cos(t)*.52;y+=Math.sin(t*2.1)*.18;
      yaw=hasCam?Math.atan2(localCamX-x,localCamZ-z):t;
      rz=Math.cos(t)*.15;
      w=.86;h=.48;
      tiles.setXY(i,...spriteCell(Math.sin(time*16+a.phase)>0?'bat':'bat_fold'));
     }else if(kind==='drip'){
      const u=((time*.49+a.phase/(Math.PI*2))%1+1)%1;y=a.y*(1-u*u)+.07;w=.075;h=.14+u*.14;
     }else{
      const flick=.94+.09*Math.sin(time*11+a.phase);
      w=(kind==='focus_fire'?.74:.64)*flick;h=(kind==='focus_fire'?.81:.69)*flick;y=a.y+h*.43;
      const alt=Math.sin(time*7+a.phase)>0;
      tiles.setXY(i,...spriteCell(kind==='focus_fire'?(alt?'focus_fire':'focus_fire_alt'):(alt?'fire':'fire_alt')));
     }
     dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,rz);dummy.scale.set(w,h,Math.abs(w));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;tiles.needsUpdate=true;
    if(init){mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=2;}
   }
  };
  update(0,undefined,undefined,true);
  return {count:anchors.length,update:(time:number,camX?:number,camZ?:number)=>update(time,camX,camZ,false),dispose:()=>{fauna.dispose();for(const {mesh} of batches){group.remove(mesh);mesh.geometry.dispose();mesh.dispose();}}};
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.atlas.dispose();this.fauna.dispose();}
}
