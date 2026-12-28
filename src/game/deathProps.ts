/** Things a dying figure lets go of. */
import * as THREE from 'three';

export type Held={at:THREE.Vector3;turn:THREE.Quaternion};
const UPRIGHT=new THREE.Vector3(0,1,0);
/** Where a figure that turned by `yaw` and slid back by `slide` keeps a local point,
 * in its parent's space. */
export const fromFigure=(v:THREE.Vector3,yaw:number,slide:number)=>
 v.clone().applyAxisAngle(UPRIGHT,yaw).add(new THREE.Vector3(-Math.sin(yaw)*slide,0,-Math.cos(yaw)*slide));
/** Takes `prop` out of the hand and lays it on the floor: `u` runs 0…1 from the hand
 * to `to`/`turn`. Places are given in the figure's parent space, so the figure may
 * still turn and slide under it. Returns the start, to be passed back in. */
export function layDown(root:THREE.Object3D,prop:THREE.Object3D,held:Held|undefined,u:number,hop:number,to:THREE.Vector3,turn:THREE.Quaternion):Held{
 const rootTurn=root.quaternion.clone();
 if(!held){
  root.updateMatrixWorld(true);root.attach(prop);
  held={at:prop.position.clone().applyQuaternion(rootTurn).add(root.position),turn:rootTurn.clone().multiply(prop.quaternion)};
 }
 const at=held.at.clone().lerp(to,u);at.y=THREE.MathUtils.lerp(held.at.y,to.y,u*u)+.035*hop;
 const back=rootTurn.invert();
 prop.position.copy(at.sub(root.position).applyQuaternion(back));
 prop.quaternion.copy(back.multiply(held.turn.clone().slerp(turn,u)));
 return held;
}
