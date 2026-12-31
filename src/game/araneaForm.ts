/** The two forms of the possessed spider: how each gets about, and where the mother has room to be. */
import {Vector3} from 'three';
import {spiderEnemy} from './spiderNest';
import {SPIDER_BODY,type SpiderMotion,onFloor} from './araneaMotion';
import type {FlyWorld} from './muscaMotion';
import type {SpiderForm} from './araneaVision';

export const formHp=(form:SpiderForm)=>spiderEnemy(form==='mother'?'spider_mother':'spiderling','',1,0,0).maxHp;

/** Why the mother cannot be taken on here, or null. She needs floor under her and room about her. */
export function morphBlocker(f:SpiderMotion,w:FlyWorld):string|null{
 if(!onFloor(f)||f.thread)return 'Proměna jen na pevné zemi';
 if(!w.geometry)return 'Matka se sem nevejde';
 const at=new Vector3(f.position.x,w.ground(f.position)+SPIDER_BODY.mother.clearance,f.position.z);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,d=new Vector3(Math.cos(a),0,Math.sin(a));
  if(w.probe(at,d,SPIDER_BODY.mother.room)||!w.valid(at,at.clone().addScaledVector(d,SPIDER_BODY.mother.room)))return 'Matka se sem nevejde';
 }
 return w.probe(at,new Vector3(0,1,0),SPIDER_BODY.mother.room)?'Matka se sem nevejde':null;
}
export function setForm(f:SpiderMotion,form:SpiderForm,ground:number):void{
 const body=SPIDER_BODY[form];
 f.clearance=body.clearance;f.pace=body.pace;f.position.y=ground+body.clearance;
}
