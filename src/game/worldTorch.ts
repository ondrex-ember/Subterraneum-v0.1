import * as THREE from 'three';
import {emberVoxels,FLAME_H,FLAME_W,flamePace,paintFlame,torchVoxels} from './handTorch';
import {FINE} from './voxelHands';

/** The scribe's torch as a thing in the world: the same iron basket, embers and painted flame he holds before his own
 * eyes, here for a figure's hand or a bracket. The ember bed lies at the origin; a hand takes it `TORCH_GRIP` below. */
export const TORCH_GRIP=-27*FINE;

export interface WorldTorch{
 readonly root:THREE.Group;
 /** Draws the flame for this moment; an unlit torch has neither flame nor glow. */
 update(time:number,lit:boolean):void;
 dispose():void;
}

export function createWorldTorch(iron:THREE.Material):WorldTorch{
 const root=new THREE.Group();root.name='world-torch';
 const coalMaterial=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const pixels=new Uint8Array(FLAME_W*FLAME_H*4),picture=new THREE.DataTexture(pixels,FLAME_W,FLAME_H,THREE.RGBAFormat);
 picture.magFilter=picture.minFilter=THREE.NearestFilter;picture.colorSpace=THREE.SRGBColorSpace;
 const flameMaterial=new THREE.MeshBasicMaterial({map:picture,alphaTest:.5,toneMapped:false,fog:false,side:THREE.DoubleSide});
 const plane=new THREE.PlaneGeometry(FLAME_W*FINE,FLAME_H*FINE);plane.translate(0,FLAME_H*FINE/2,0);
 const body=new THREE.Mesh(torchVoxels().geometry(FINE),iron),coal=new THREE.Mesh(emberVoxels().geometry(FINE),coalMaterial),flame=new THREE.Mesh(plane,flameMaterial);
 flame.name='body_flame';
 // The flame stands upright however the torch leans, and shows its face to whoever looks
 const at=new THREE.Vector3(),eye=new THREE.Vector3(),turn=new THREE.Quaternion(),held=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
 flame.onBeforeRender=(_renderer,_scene,camera)=>{
  flame.getWorldPosition(at);camera.getWorldPosition(eye);
  turn.setFromAxisAngle(up,Math.atan2(eye.x-at.x,eye.z-at.z));
  flame.quaternion.copy(root.getWorldQuaternion(held).invert().multiply(turn));
  flame.updateMatrixWorld(true);
 };
 root.add(body,coal,flame);
 let painted=-1;
 return {
  root,
  update(time,lit){
   flame.visible=coal.visible=lit;
   // Fourteen pictures a second, as in the hand
   const picture_=Math.floor(time*14);
   if(!lit||picture_===painted)return;
   painted=picture_;
   const clock=time*flamePace();
   paintFlame(pixels,clock,24+2*Math.sin(clock*3.1),52+5*Math.sin(clock*2.2),.12*Math.sin(clock*1.7),false);
   picture.needsUpdate=true;
  },
  dispose(){
   root.removeFromParent();
   for(const mesh of [body,coal,flame])mesh.geometry.dispose();
   coalMaterial.dispose();flameMaterial.dispose();picture.dispose();
  },
 };
}
