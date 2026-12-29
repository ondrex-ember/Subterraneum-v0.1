/** Draws the stones: those lying about (looseStones.ts) and the one in the air. */
import type {Verdict} from './stoneHand';
import * as THREE from 'three';
import type {GameState} from './types';
import {stonesNear,type LyingStone} from './looseStones';
import {flightAt,type Flight,type V3} from './stoneThrow';
import {supportAt,terrainHeight} from './ground';
import {yardSolids,practising} from './physicsYard';
import {gardenSolids} from './cloisterData';
import {monasterySolids} from './monasterySolids';
import {TILE_METERS as S,hash32} from './world/coords';

/** A throw under way; `practice` marks one on the movement yard, whose stone is only for the eye. */
/** `live`: thrown in real time, so the foes are tried frame by frame and the flight may still change. */
/** `say` is what the dice have to tell about a throw by turns, when the stone gets there. */
/** `lures`: a stone that is more than a picture, so its landing may be heard. */
export interface StoneInAir{floor:number;flight:Flight;t:number;practice:boolean;live?:boolean;say?:Verdict|null;lures?:boolean}

/** Squares around the party within which lying stones are drawn. */
const REACH=9,ROOM=240,LITTER=12;

function pebble():THREE.BufferGeometry{
 const g=new THREE.DodecahedronGeometry(.1,0),at=g.getAttribute('position');
 // the same jitter for every copy of a corner, so that no face comes apart
 for(let i=0;i<at.count;i++){
  const x=at.getX(i),y=at.getY(i),z=at.getZ(i),k=.78+(hash32(7,Math.round(x*1000),Math.round(y*1000),Math.round(z*1000))%100)/230;
  at.setXYZ(i,x*k,y*k*.62,z*k);
 }
 g.computeVertexNormals();
 return g;
}

export class StoneView{
 readonly group=new THREE.Group();
 private readonly geometry=pebble();
 private readonly material=new THREE.MeshStandardMaterial({color:0xa49c8c,roughness:.95,flatShading:true,emissive:0x1d1a15});
 private readonly lying=new THREE.InstancedMesh(this.geometry,this.material,ROOM);
 private readonly flying=new THREE.Mesh(this.geometry,this.material);
 private readonly dummy=new THREE.Object3D();
 private litter:V3[]=[];
 private flown:StoneInAir|null=null;
 private seen='';
 private stones:unknown;private taken:unknown;
 constructor(){
  this.group.name='Loose stones';
  this.lying.frustumCulled=false;this.lying.count=0;this.flying.visible=false;
  this.group.add(this.lying,this.flying);
 }
 update(state:GameState,air:StoneInAir|null):void{
  const up=air&&air.floor===state.floor&&air.t<air.flight.duration?air:null;
  this.flying.visible=!!up;
  if(up){
   const p=flightAt(up.flight,up.t);
   this.flying.position.set(p.x,p.y,p.z);this.flying.rotation.set(up.t*13,up.t*7,up.t*5);this.flying.scale.setScalar(.9);
  }
  // A stone thrown on the yard stays to be seen where it fell, for the length of the visit
  if(this.flown&&(!up||up!==this.flown)){
   const rest=this.flown.flight.rest;
   if(this.flown.practice&&rest)this.litter=[...this.litter,rest].slice(-LITTER);
  }
  this.flown=up;
  if(!practising(state)&&state.yard!==true&&this.litter.length&&!up)this.litter=[];
  const hidden=up&&!up.practice?up.flight.rest:null;
  const seen=[state.floor,state.x,state.y,state.steps,state.world.seed,this.litter.length,this.litter.at(-1)?.x,hidden?.x,hidden?.z,!!state.yard].join();
  if(seen===this.seen&&state.stones===this.stones&&state.stonesTaken===this.taken)return;
  this.seen=seen;this.stones=state.stones;this.taken=state.stonesTaken;
  this.lay(state,hidden);
 }
 private lay(state:GameState,hidden:V3|null):void{
  const solids=[...yardSolids(state),...gardenSolids(state),...monasterySolids(state)];
  let n=0;
  const put=(x:number,z:number,scale:number,turn:number)=>{
   if(n>=ROOM)return;
   const ground=terrainHeight(state,x,z),y=supportAt(solids,ground,x,z,ground+1.3,.02).y;
   this.dummy.position.set(x,y+.055*scale,z);this.dummy.rotation.set(0,turn,0);this.dummy.scale.setScalar(scale);this.dummy.updateMatrix();
   this.lying.setMatrixAt(n++,this.dummy.matrix);
  };
  const near=(s:LyingStone)=>!!hidden&&Math.abs(s.x*S-hidden.x)<.01&&Math.abs(s.y*S-hidden.z)<.01;
  for(const s of stonesNear(state,REACH)){
   if(!s.key&&near(s))continue;
   const x=s.x*S,z=s.y*S,turn=(x*13+z*7)%6.28;
   put(x,z,1,turn);
   // a natural one lies with a little grit about it, which catches the eye from a few steps off
   if(s.key){put(x+Math.cos(turn)*.21,z+Math.sin(turn)*.21,.5,turn*2);put(x+Math.cos(turn+2.3)*.17,z+Math.sin(turn+2.3)*.17,.38,turn*3);}
  }
  for(const p of this.litter)put(p.x,p.z,.9,(p.x*11)%6.28);
  this.lying.count=n;this.lying.instanceMatrix.needsUpdate=true;
 }
 dispose():void{this.lying.dispose();this.geometry.dispose();this.material.dispose();}
}
