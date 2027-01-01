import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CELLA_FLY_ID,FLY_HOMES} from './cellaFly';
import {CELLA_BOX} from './cellaTray';
import {createInitialGameState} from './engine';
import {flyField} from './audio/flyField';
import {createFlyPet,flyHome,flyPetEyes,inFlyRoom,isFriendlyFly,roomBox,stepFlyPet,FLY_PET,type FlyHome} from './flyPet';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,CELLA} from './monasteryData';
import {FLY_CLEARANCE,type FlyProbe} from './muscaMotion';
import {MuscaRayIndex} from './muscaRayIndex';
import {createRealtimeCombatRuntime,stepRealtimeCombat} from './realtimeCombat';

const cella=()=>{const s=createInitialGameState(1465,true);s.floor=-1;s.x=34;s.y=2;s.dir=3;return s;};
const friend=(s:ReturnType<typeof cella>)=>s.enemies.find(e=>e.id===CELLA_FLY_ID)!;
const up=(q:THREE.Quaternion)=>new THREE.Vector3(0,1,0).applyQuaternion(q);

test('Friendly fly: the Cella one is a friend, at home in the Cella and half the size; a cave fly is neither',()=>{
 const s=cella(),e=friend(s);
 assert.ok(isFriendlyFly(e));assert.equal(FLY_PET.scale,.5);
 assert.ok(!isFriendlyFly({...e,id:'m:1,1:1',floor:3}));
 const home=flyHome(s,e);
 assert.deepEqual([home.min,home.max],[CELLA_BOX.min,CELLA_BOX.max]);assert.ok(home.perches.length>0);
});

test('Room of another friend: what the walls round the tile it appeared in shut in',()=>{
 const s=cella();
 const {min,max}=roomBox(s,32,2);
 // the walls of the Cella on three sides, and the open way to the stair on the east
 assert.deepEqual([min[0],min[2],max[2]],[CELLA_BOX.min[0],CELLA_BOX.min[2],CELLA_BOX.max[2]]);
 assert.ok(max[0]>=CELLA_BOX.max[0]&&max[0]<=(CELLA.x1+1)*3);
});

test('Only the Cella friend knows the tray; the other friends keep to the rooms they wait in',()=>{
 const s=createInitialGameState(1465,true);
 const others=FLY_HOMES.filter(h=>h.id!==CELLA_FLY_ID);
 assert.ok(others.length>0);
 for(const h of others){
  s.floor=h.floor;
  const home=flyHome(s,s.enemies.find(e=>e.id===h.id)!);
  assert.equal(home.perches.length,0,h.id);
  assert.ok(inFlyRoom(home,(h.x+.5)*3,(h.y+.5)*3),h.id);
 }
});

/** A bare room, nine metres by nine and four high. */
const box:FlyHome={perches:[],min:[0,0,0],max:[9,4,9]};
const boxProbe:FlyProbe=(origin,dir,distance)=>{
 let best=Infinity,axis=0;
 for(let i=0;i<3;i++){
  const d=dir.getComponent(i);if(Math.abs(d)<1e-9)continue;
  const t=((d>0?box.max[i]:box.min[i])-origin.getComponent(i))/d;
  if(t>=0&&t<best){best=t;axis=i;}
 }
 if(best>distance)return;
 return {point:origin.clone().addScaledVector(dir,best),normal:new THREE.Vector3().setComponent(axis,-Math.sign(dir.getComponent(axis))),distance:best};
};

test('A room with no places of its own: it finds walls and vault, stays inside and beats its wings only in the air',()=>{
 const seen=new Set<string>();
 for(let seed=1;seed<=4;seed++){
  const pet=createFlyPet({x:4.5,y:1.3,z:4.5},seed,box,boxProbe);
  for(let t=0;t<90;t+=1/30){
   const view=stepFlyPet(pet,1/30);
   for(let i=0;i<3;i++)assert.ok(view.position.getComponent(i)>box.min[i]-.01&&view.position.getComponent(i)<box.max[i]+.01,'out of the room');
   assert.equal(pet.airborne,!view.attached);
   if(view.perch)seen.add(view.perch);
  }
 }
 assert.ok(seen.has('stena')&&seen.has('strop'),[...seen].join());
 assert.ok(!seen.has('vzduch'));
});

test('In the Cella the model stands on what the fly sits on, and hangs head down from the vault',()=>{
 const root=new THREE.Group(),visual=buildMonasteryLevel(root,createMonasteryFloor(),null,()=>null);
 root.updateMatrixWorld(true);
 const meshes:THREE.Mesh[]=[];
 const around=new THREE.Box3(new THREE.Vector3(CELLA.x0*3-1,-1,-1),new THREE.Vector3((CELLA.x1+1)*3+1,5,19));
 root.getObjectByName('monastery-static')!.traverse(o=>{const m=o as THREE.Mesh;
  if(m.isMesh&&!(Array.isArray(m.material)?m.material[0]:m.material).transparent&&new THREE.Box3().setFromObject(m).intersectsBox(around))meshes.push(m);});
 const index=new MuscaRayIndex(meshes),ray=new THREE.Raycaster();
 const probe:FlyProbe=(origin,dir,distance)=>{
  ray.set(origin,dir);ray.near=.001;ray.far=distance;
  const h=index.intersect(ray).find(v=>!!v.face);if(!h?.face)return;
  const normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
  if(normal.dot(dir)>0)normal.negate();return {point:h.point.clone(),normal,distance:h.distance};
 };
 const s=cella(),home=flyHome(s,friend(s));
 let settled=0,stood=0,overhead=0,clear=0,least=9;
 for(let seed=1;seed<=4;seed++){
  const pet=createFlyPet({x:97.5,y:1.3,z:7.5},seed,home,probe);
  let since=0;
  for(let t=0;t<90;t+=1/30){
   const view=stepFlyPet(pet,1/30);
   assert.ok(inFlyRoom(home,pet.position.x,pet.position.z,.2),'the model leaves the Cella');
   assert.ok(pet.position.distanceTo(view.position)<.25,'the model parts from its eyes');
   since=view.attached?since+1/30:0;
   if(since<.6)continue;
   const n=up(pet.quaternion),hit=probe(pet.position.clone().addScaledVector(n,.1),n.clone().negate(),.3);
   settled+=1;if(hit&&Math.abs(hit.distance-.1)<.04)stood+=1;if(n.y<-.5)overhead+=1;
   // whoever goes into it starts a flying fly's distance off the surface; round a corner the model lags a little
   const gap=flyPetEyes(pet).distanceTo(pet.position);least=Math.min(least,gap);if(gap>FLY_CLEARANCE-.02)clear+=1;
  }
 }
 assert.ok(settled>500&&stood/settled>.95,`${stood} of ${settled} settled frames on the surface`);
 assert.ok(overhead>0,'never head down');
 console.log(`# on the surface ${(stood/settled*100).toFixed(1)} %, clear of it ${(clear/settled*100).toFixed(1)} %, least gap ${least.toFixed(3)} m`);
 assert.ok(clear/settled>.97,`${clear} of ${settled}`);
 visual.dispose();
});

test('Friendly fly: where the picture has taken it, the fight leaves it and the ear follows it',()=>{
 const s=cella(),rt=createRealtimeCombatRuntime(s),a=rt.enemies.get(CELLA_FLY_ID)!;
 Object.assign(a,{roams:true,wx:31.2,wz:4.4,wy:3});
 const noop=()=>{},cb={onPlayerSwingImpact:noop,onEnemyStrikeImpact:noop,onEnemyBleed:noop,onConditionExpire:noop,onEnemyFled:noop,onEnemyTileMoved:noop,onDeathSaveTick:noop};
 for(let i=0;i<30;i++)stepRealtimeCombat(rt,s,34.5,2.5,Math.PI,1/60,()=>true,cb);
 assert.deepEqual([a.wx,a.wz,a.wy],[31.2,4.4,3]);
 const ear={x:31.2*3,y:3,z:4.4*3-1,yaw:0},loud=(wy:number)=>flyField(s,ear,1,new Map([[CELLA_FLY_ID,{...a,wy}]])).sources[0].gain;
 assert.ok(loud(3)>loud(7));
});
