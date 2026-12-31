import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,inCella,CELLA} from './monasteryData';
import {CELL_SIZE} from './gothicVaultGeo';
import {MuscaRayIndex} from './muscaRayIndex';
import {createAutopilot,stepAutopilot,PERCH_EYE,type FlyRoom} from './flyAutopilot';
import {CELLA_BOX,CELLA_PERCHES} from './cellaTray';
import {CELLA_FLY_HOME} from './cellaFly';
import {createBreadBasket,createCheeseWheels,BREAD_RADIUS,BREAD_HEIGHT,CHEESE_RADIUS,CHEESE_HEIGHT} from './foodModels';

const house=()=>{
 const root=new THREE.Group(),visual=buildMonasteryLevel(root,createMonasteryFloor(),null,()=>null);
 root.updateMatrixWorld(true);
 const meshes:THREE.Mesh[]=[];
 // only what stands in or around the Cella: the rest of the house is out of any flight's reach
 const cella=new THREE.Box3(new THREE.Vector3(CELLA.x0*CELL_SIZE-1,-1,-1),new THREE.Vector3((CELLA.x1+1)*CELL_SIZE+1,5,19));
 root.getObjectByName('monastery-static')!.traverse(o=>{
  const m=o as THREE.Mesh;
  if(m.isMesh&&!(Array.isArray(m.material)?m.material[0]:m.material).transparent&&new THREE.Box3().setFromObject(m).intersectsBox(cella))meshes.push(m);});
 assert.ok(meshes.length>50,'the Cella is drawn');
 return {index:new MuscaRayIndex(meshes),visual};
};
const vec=(a:readonly number[])=>new THREE.Vector3(a[0],a[1],a[2]);

test('Food: both pieces stand on their foot and keep within their stated size',()=>{
 for(const [make,radius,height] of [[createBreadBasket,BREAD_RADIUS+.03,BREAD_HEIGHT],[createCheeseWheels,CHEESE_RADIUS,CHEESE_HEIGHT]] as const){
  const materials:THREE.Material[]=[],piece=make(materials),box=new THREE.Box3().setFromObject(piece);
  assert.ok(box.min.y>-.01&&box.max.y<=height+.012,`${piece.name}: ${box.min.y} to ${box.max.y}`);
  assert.ok(Math.max(box.max.x,-box.min.x,box.max.z,-box.min.z)<=radius+.01,piece.name);
  piece.traverse(o=>{if(o instanceof THREE.Mesh){
   for(const m of Array.isArray(o.material)?o.material:[o.material])assert.ok(materials.includes(m),'the caller disposes of every material');
   const p=o.geometry.getAttribute('position');for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
  }});
 }
});

test('Perches: each lies in the Cella, on a surface that is really drawn',()=>{
 const {index,visual}=house(),ray=new THREE.Raycaster();
 assert.equal(new Set(CELLA_PERCHES.map(p=>p.id)).size,CELLA_PERCHES.length);
 for(const p of CELLA_PERCHES){
  const n=vec(p.n).normalize(),at=vec(p.at);
  assert.ok(inCella(Math.floor(at.x/CELL_SIZE))&&at.z>0&&at.z<=18,p.id);
  // looking at it from well outside, the perch is the first thing met: nothing stands on it or over it
  for(const [du,dv] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
   const side=(Math.abs(n.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0));side.addScaledVector(n,-side.dot(n)).normalize();
   const from=at.clone().addScaledVector(side,du*p.r*.9).addScaledVector(n.clone().cross(side),dv*p.r*.9).addScaledVector(n,.30);
   ray.set(from,n.clone().negate());ray.far=.5;
   const hit=index.intersect(ray)[0],off=hit?hit.distance-.30:9;
   // the eyes may float a little over a round thing, but never sink into it
   assert.ok(off>-.015&&off<(du||dv?.05:.012),`${p.id} (${du},${dv}): ${off.toFixed(3)}`);
  }
 }
 visual.dispose();
});

test('Autopilot in the Cella: from where the fly hangs it never goes through anything, and stays by the food',()=>{
 const {index,visual}=house(),ray=new THREE.Raycaster();
 const home=new THREE.Vector3((CELLA_FLY_HOME.x+.5)*CELL_SIZE,1.3,(CELLA_FLY_HOME.y+.5)*CELL_SIZE);
 const seen=new Set<string>();let food=0,perched=0;
 for(let seed=1;seed<=12;seed++){
  const a=createAutopilot(CELLA_PERCHES,home,new THREE.Quaternion(),seed),last=home.clone(),step=new THREE.Vector3();
  for(let t=0;t<120;t+=1/30){
   const view=stepAutopilot(a,1/30),far=step.copy(view.position).sub(last).length();
   
   assert.ok(far<.40,`a jump of ${far.toFixed(2)} m`);
   if(far>1e-5){
    ray.set(last,step.normalize());ray.far=far;
    const hit=index.intersect(ray)[0];
    assert.ok(!hit,`seed ${seed} at ${t.toFixed(1)} s goes through something at ${view.position.toArray().map(v=>v.toFixed(2))}, bound for ${a.spot.id}`);
   }
   last.copy(view.position);
   if(view.perch){
    const p=CELLA_PERCHES.find(q=>q.id===view.perch)!;
    seen.add(p.id);perched+=1;if(p.food)food+=1;
    assert.ok(view.position.distanceTo(vec(p.at).addScaledVector(vec(p.n).normalize(),PERCH_EYE))<=p.r+.006,`${p.id}: strayed`);
   }
  }
 }
 assert.equal(seen.size,CELLA_PERCHES.length,`visited ${[...seen].join(', ')}`);
 assert.ok(food/perched>.75,`on food ${(food/perched*100).toFixed(0)} % of the time`);
 visual.dispose();
});

test('Autopilot: the same seed flies the same way, another seed another way',()=>{
 const run=(seed:number)=>{
  const a=createAutopilot(CELLA_PERCHES,new THREE.Vector3(98,1.3,8),new THREE.Quaternion(),seed),out:string[]=[];
  for(let t=0;t<40;t+=1/30){const v=stepAutopilot(a,1/30);if(Math.round(t*30)%60===0)out.push(v.position.toArray().map(n=>n.toFixed(3)).join()+String(v.perch));}
  return out.join('|');
 };
 assert.equal(run(7),run(7));assert.notEqual(run(7),run(8));
});

test('Autopilot with the room to feel: it leaves the food for walls and vault, and still goes through nothing',()=>{
 const {index,visual}=house(),ray=new THREE.Raycaster(),feel=new THREE.Raycaster();
 // as the renderer answers the game (muscaProbe)
 const room:FlyRoom={...CELLA_BOX,probe:(origin,dir,distance)=>{
  feel.set(origin,dir);feel.near=.001;feel.far=distance;
  const h=index.intersect(feel).find(v=>!!v.face);
  if(!h?.face)return;
  const normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
  if(normal.dot(dir)>0)normal.negate();
  return {point:h.point.clone(),normal,distance:h.distance};
 }};
 const home=new THREE.Vector3((CELLA_FLY_HOME.x+.5)*CELL_SIZE,1.3,(CELLA_FLY_HOME.y+.5)*CELL_SIZE);
 const time:Record<string,number>={};let all=0,longest=0;const ends:THREE.Vector3[]=[];
 for(let seed=1;seed<=6;seed++){
  const a=createAutopilot(CELLA_PERCHES,home,new THREE.Quaternion(),seed,room),last=home.clone(),step=new THREE.Vector3(),mark=home.clone();
  let since=0;
  for(let t=0;t<150;t+=1/30){
   const view=stepAutopilot(a,1/30),far=step.copy(view.position).sub(last).length();
   assert.ok(far<.40,`a jump of ${far.toFixed(2)} m, seed ${seed} at ${t.toFixed(1)} s, ${view.perch??'flying to '+a.spot.id}`);
   if(far>1e-5){
    ray.set(last,step.normalize());ray.far=far;
    assert.ok(!index.intersect(ray)[0],`seed ${seed} at ${t.toFixed(1)} s goes through something at ${view.position.toArray().map(v=>v.toFixed(2))} (${view.perch??'flying to '+a.spot.id})`);
   }
   last.copy(view.position);
   for(let i=0;i<3;i++)assert.ok(view.position.getComponent(i)>CELLA_BOX.min[i]-.05&&view.position.getComponent(i)<CELLA_BOX.max[i]+.05,`seed ${seed}: out of the Cella at ${view.position.toArray().map(v=>v.toFixed(2))}`);
   const food=view.perch&&CELLA_PERCHES.find(p=>p.id===view.perch)?.food;
   const kind=!view.perch?'air':food?'food':view.perch;
   time[kind]=(time[kind]??0)+1;all+=1;
   if(view.position.distanceTo(mark)>.35){mark.copy(view.position);since=0;}else longest=Math.max(longest,since+=1/30);
  }
  ends.push(last.clone());
 }
 const share=(k:string)=>(time[k]??0)/all;
 const told=Object.entries(time).map(([k,v])=>`${k} ${(v/all*100).toFixed(0)} %`).join(', ');
 assert.ok(share('stena')+share('strop')>.4,told);
 assert.ok(share('stena')>.1&&share('strop')>.08,told);
 assert.ok(share('food')>.05&&share('food')<.4,told);
 assert.ok(longest<30,`${longest.toFixed(0)} s about one spot`);
 assert.ok(ends.every((p,i)=>ends.every((q,j)=>i===j||p.distanceTo(q)>.05)),'every take ends somewhere else');
 console.log(`# wandering: ${told}; longest at one spot ${longest.toFixed(1)} s`);
 visual.dispose();
});
