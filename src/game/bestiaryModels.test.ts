import {isCellaSpider} from './cellaSpider';
import {isWingedFriend,isWingedEnemy} from './winged';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WolfLocomotion,WraithLocomotion,WOLF_PAWS,wolfStanding,wraithStanding,namedModel,modelApproachDelay} from './bestiaryLocomotion';
import {WolfModel} from './wolfModel';
import {WraithModel} from './wraithModel';
import {enemyArtId} from './authoredEnemies';
import {enemySoundId} from './audio/enemySounds';
import {actorContactCues,deriveAudioCues} from './audio/events';
import {createInitialGameState} from './engine';
import {recordEnemyAttackSound} from './audio/combatTrace';
import {chunkEnemies} from './world/populate';
import {getChunk} from './world/worldStore';
const EPS=1e-6;
test('wolf alternates diagonal pairs of fixed world paws, gathers all four at destination',()=>{
 const m=new WolfLocomotion();m.update(0,0,0,0);
 let prev=m.update(0,0,3,0),n=0,lift=0;
 for(let i=1;i<=200;i++){
  const p=m.update(i/100,0,3,0);assert.ok(p.z>=0&&p.z<=3+EPS);assert.equal(p.x,0);
  if(p.motion==='walk'){
   const support=p.pair===0?[1,2]:[0,3];
   for(const j of support){assert.equal(p.paws[j].lift,0);if(prev.motion==='walk'&&prev.pair===p.pair)assert.deepEqual(p.paws[j],prev.paws[j]);}
   if(p.paws.some(f=>f.lift>.03))lift++;
  }
  n+=m.drainContacts().length;prev=p;
 }
 assert.equal(n,18);assert.ok(lift>50);assert.equal(prev.motion,'idle');assert.equal(prev.z,3);
 WOLF_PAWS.forEach((f,i)=>{assert.ok(Math.abs(prev.paws[i].x-f.x)<EPS);assert.ok(Math.abs(prev.paws[i].z-3-f.z)<EPS);});
});
test('wolf pivots and preserves successive committed orthogonal tile paths',()=>{
 const m=new WolfLocomotion();m.update(0,4,4,0);let n=0,p=m.update(0,4,4,Math.PI);
 for(let i=1;i<=180;i++){p=m.update(i/100,4,4,Math.PI);n+=m.drainContacts().length;assert.equal(p.x,4);assert.equal(p.z,4);}
 assert.equal(n,12);assert.equal(p.motion,'idle');assert.ok(Math.abs(Math.cos(p.yaw)+1)<EPS);
 m.resetVisual();m.update(0,0,0,0);m.update(.01,0,3,0);m.update(.16,3,3,Math.PI/2);
 for(let i=17;i<500;i++){p=m.update(i/100,3,3,Math.PI/2);assert.ok(Math.abs(p.x)<EPS||Math.abs(p.z-3)<EPS);}
 assert.equal(p.motion,'idle');assert.ok(Math.abs(p.x-3)<EPS);
});
test('wraith glides and pivots, exactly three movement pulses and no false boot steps at rest',()=>{
 const m=new WraithLocomotion();m.update(0,0,0,0);let p=m.update(0,0,3,0),n=0;
 for(let i=1;i<=170;i++){p=m.update(i/100,0,3,0);for(const e of m.drainContacts()){assert.equal(e.kind,'glide');assert.equal(e.motion,'walk');n++;}}
 assert.equal(n,3);assert.equal(p.motion,'idle');assert.equal(p.z,3);
 let nTurn=0;
 for(let i=171;i<=300;i++){p=m.update(i/100,0,3,Math.PI);nTurn+=m.drainContacts().length;assert.equal(p.z,3);}
 assert.equal(nTurn,1);assert.equal(p.motion,'idle');
});
test('named actors, including real Vít in depth 3, keep identity; procedural enemies are unchanged',()=>{
 const s=createInitialGameState(1465,true);
 for(const e of s.enemies.filter(e=>!e.caged&&e.sprite!=='giant_fly'&&!isCellaSpider(e)&&!isWingedFriend(e)&&!isWingedEnemy(e))){
  const k=namedModel(e);assert.ok(k);
  assert.equal(namedModel(e,false),undefined);
  assert.equal(enemyArtId({...e,floor:3}),e.sprite);assert.equal(enemySoundId({...e,floor:3}),enemySoundId(e));
 }
 for(const e of s.enemies.filter(e=>isWingedFriend(e)||isWingedEnemy(e)))assert.equal(namedModel(e),undefined,'winged actor uses its own model');
 assert.equal(namedModel({id:'w:1,3:22',sprite:'smuggler'}),undefined);
 assert.equal(enemyArtId({id:'w:1,3:22',floor:3,sprite:'smuggler'}),'miner');
 assert.equal(enemySoundId({id:'w:1,3:22',floor:3,sprite:'smuggler'}),'miner');
 const generated=chunkEnemies(s.world.seed,s.world.generatorVersion,2,2,getChunk(s.world,2,2).tiles);
 assert.ok(generated.every(e=>namedModel(e)===undefined));
});
test('visual contacts replace original step only for the corresponding model, with correct fractional acoustics',()=>{
 const s=createInitialGameState(1465,true);s.floor=-2;s.x=48;s.y=14;
 const next=structuredClone(s),wolf=next.enemies.find(e=>e.id==='wolf_morava')!;wolf.y=13;
 const action={kind:'move',moved:true} as const;
 assert.ok(deriveAudioCues(s,next,action).some(c=>c.id==='wolfPaws'));
 assert.ok(!deriveAudioCues(s,next,action,new Set([wolf.id])).some(c=>c.id==='wolfPaws'));
 assert.ok(deriveAudioCues(s,next,action,new Set(['smuggler_vit'])).some(c=>c.id==='wolfPaws'));
 const x=(wolf.x+.5)*3+.14,z=(wolf.y+.5)*3;
 const cues=actorContactCues(next,[{enemyId:wolf.id,x,z,kind:'paw',motion:'walk'},{enemyId:wolf.id,x:x-.25,z,kind:'paw',motion:'walk'}]);
 assert.equal(cues.length,2);assert.equal(cues[0].id,'wolfPawContact');assert.ok(cues[1].delay!>0);assert.ok(Math.abs(cues[0].position!.x-(x/3-.5))<EPS);
 const ghost=next.enemies.find(e=>e.id==='wraith_censer')!;next.floor=2;next.x=ghost.x;next.y=ghost.y+1;
 const g=actorContactCues(next,[{enemyId:ghost.id,x:(ghost.x+.5)*3,z:(ghost.y+.5)*3,kind:'glide',motion:'walk'}]);
 assert.deepEqual(g.map(c=>c.id),['wraithGlide']);
 assert.equal(actorContactCues({...next,mode:'paused'},[{enemyId:ghost.id,x,z,kind:'glide',motion:'walk'}]).length,0);
});
test('named opening attacks schedule after committed approach and preserve direct target impact',()=>{
 for(const id of ['wolf_morava','wraith_censer']){
  const a=createInitialGameState(1465,true),old=a.enemies.find(e=>e.id===id)!;
  a.floor=old.floor;a.x=old.x;a.y=old.y+3;old.roam={homeX:old.x,homeY:old.y,awareness:{level:'alerted',facing:2,warning:0,lost:0}};
  const b=structuredClone(a),e=b.enemies.find(e=>e.id===id)!;e.y++;b.y--;b.activeEnemyId=id;
  recordEnemyAttackSound(b,{enemy:e,intent:'heavy',target:'havel',hit:true,guarded:false,opportunity:false});
  const delay=modelApproachDelay(a,b,id,new Set([id]));assert.ok(delay>.8&&delay<2);
  const oldCues=deriveAudioCues(a,b,{kind:'move',moved:true}),newCues=deriveAudioCues(a,b,{kind:'move',moved:true},new Set([id]));
  const hit=id==='wolf_morava'?'biteClose':'bodyBluntClose',p=oldCues.find(x=>x.id===hit)!,q=newCues.find(x=>x.id===hit)!;
  assert.ok(q.delay!>p.delay!+.8);assert.ok(q.near);
 }
});
const tex=(w:number,h:number)=>{const a=new Uint8Array(w*h*4);for(let i=0;i<a.length;i+=4){a[i]=83;a[i+1]=68;a[i+2]=56;a[i+3]=255;}return new THREE.DataTexture(a,w,h);};
const rest={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
test('wolf is volumetric with hinged four paws and bite pose, uses bounded geometry',()=>{
 const m=new WolfModel(tex(378,264));let tris=0;let meshes=0;m.root.traverse(o=>{if((o as THREE.Mesh).isMesh){const g=(o as THREE.Mesh).geometry;assert.ok(g.getAttribute('position').count>=3);tris+=(g.index?.count??g.getAttribute('position').count)/3;meshes++;}});
 assert.ok(meshes>=20&&tris<6500);
 const box=new THREE.Box3().setFromObject(m.root);assert.ok(box.max.z-box.min.z>1.8);
 const jaw=m.root.getObjectByName('hinged mandible')!,idle=jaw.rotation.x;
 m.pose({...rest,attackElapsed:.19,attackKind:'heavy',ground:wolfStanding()});assert.ok(jaw.rotation.x>idle+.30);
 const paw=m.root.getObjectByName('planted paw 0')!;assert.ok(paw.position.z>WOLF_PAWS[0].z+.1);assert.ok(paw.position.y>.1);
 m.pose({...rest,attackElapsed:.245,attackKind:'heavy',blocked:true});const blocked=paw.position.z;
 m.pose({...rest,attackElapsed:.245,attackKind:'heavy'});assert.ok(paw.position.z>blocked+.1);
 m.pose(rest);assert.ok(Math.abs(paw.position.z-WOLF_PAWS[0].z)<EPS);m.dispose();m.dispose();
});
test('wraith is volumetric and its actual censer travels toward the player at contact',()=>{
 const m=new WraithModel(tex(336,390)),b=m.root.getObjectByName('thurible bowl')!,box=new THREE.Box3().setFromObject(m.root);assert.ok(box.max.z-box.min.z>.35);
 const idle=b.getWorldPosition(new THREE.Vector3()).z;
 m.pose({...rest,attackElapsed:.245,attackKind:'heavy',ground:wraithStanding()});const heavy=b.getWorldPosition(new THREE.Vector3()).z;assert.ok(heavy>idle+.35);
 m.pose({...rest,attackElapsed:.245,attackKind:'drain_light'});assert.ok(m.root.getObjectByName('incense mote 9')?.visible);
 m.pose(rest);assert.ok(!m.root.getObjectByName('incense mote 9')?.visible);m.dispose();
});
