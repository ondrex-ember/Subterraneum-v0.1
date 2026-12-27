import test from 'node:test';
import assert from 'node:assert/strict';
import {VitLocomotion,VIT_FEET,vitStanding,vitApproachDelay} from './vitLocomotion';
import {createInitialGameState,moveParty} from './engine';
import {recordEnemyAttackSound} from './audio/combatTrace';
import {deriveAudioCues,vitFootfallCues} from './audio/events';
const eps=1e-6;
test('3 metre tile: 8 alternating contacts, one boot stays planted every frame, final stance closes',()=>{
 const m=new VitLocomotion();m.update(0,0,0,0);
 const contacts: number[]=[];let last=m.update(0,0,3,0),lastSwing=last.swing;
 for(let i=1;i<=180;i++){
  const p=m.update(i/100,0,3,0);
  assert.ok(p.x===0&&p.z>=0&&p.z<=3+eps);
  if(p.motion==='walk'){
   const k=1-p.swing;
   assert.equal(p.feet[k].lift,0);
   if(last.motion==='walk'&&lastSwing===p.swing){
    assert.ok(Math.abs(last.feet[k].x-p.feet[k].x)<eps&&Math.abs(last.feet[k].z-p.feet[k].z)<eps);
   }
  }
  const falls=m.drainFootfalls();
  for(const f of falls)contacts.push(f.foot.z);
  last=p;lastSwing=p.swing;
 }
 assert.equal(contacts.length,8);
 assert.equal(last.motion,'idle');
 assert.ok(Math.abs(last.z-3)<eps);
 assert.ok(Math.abs(last.feet[0].z-3-VIT_FEET[0].z)<eps);
 assert.ok(Math.abs(last.feet[1].z-3-VIT_FEET[1].z)<eps);
});
test('180-degree turn: walk-in-place support feet stay planted, no rigid spin, both finish aligned',()=>{
 const m=new VitLocomotion();m.update(0,5,5,0);
 let lifted=0,landed=0,last=m.update(0,5,5,Math.PI);
 for(let i=1;i<=200;i++){
  const p=m.update(i/100,5,5,Math.PI);
  assert.equal(p.x,5);assert.equal(p.z,5);
  if(p.motion==='turn'){
   const k=1-p.swing;assert.equal(p.feet[k].lift,0);
   if(last.motion==='turn'&&last.swing===p.swing)assert.deepEqual(p.feet[k],last.feet[k]);
   if(p.feet[p.swing].lift>.035)lifted++;
  }
  landed+=m.drainFootfalls().length;last=p;
 }
 assert.ok(lifted>30);assert.equal(landed,5);
 assert.equal(last.motion,'idle');
 assert.ok(Math.abs(Math.cos(last.yaw)+1)<eps);
 assert.ok(Math.abs(Math.cos(last.feet[0].yaw)+1)<eps);
});
test('consecutive map steps preserve the corridor corner and settle at the newest tile',()=>{
 const m=new VitLocomotion();m.update(0,0,0,0);m.update(.01,0,3,0);
 let last=m.update(.2,3,3,Math.PI/2);
 for(let i=21;i<=450;i++){
  last=m.update(i/100,3,3,Math.PI/2);
  assert.ok(Math.abs(last.x)<eps||Math.abs(last.z-3)<eps);
 }
 assert.equal(last.motion,'idle');assert.ok(Math.abs(last.x-3)<eps&&Math.abs(last.z-3)<eps);
});
test('Vít footfall cues use individual world boots; no duplicate legacy step when 3D is active',()=>{
 const a=createInitialGameState(1465,true);a.floor=1;a.x=3;a.y=4;
 const b=structuredClone(a);const vit=b.enemies.find(e=>e.id==='smuggler_vit')!;
 vit.y=2;
 assert.ok(deriveAudioCues(a,b,{kind:'move',moved:true}).some(c=>c.id==='enemyBootStep'));
 assert.ok(!deriveAudioCues(a,b,{kind:'move',moved:true},true).some(c=>c.id==='enemyBootStep'));
 const f=vitStanding((vit.x+.5)*3,(vit.y+.5)*3,0).feet[0];
 const cues=vitFootfallCues(b,[{foot:f,kind:'turn'},{foot:f,kind:'walk'}]);
 assert.equal(cues.length,2);assert.equal(cues[0].id,'enemyBootStep');
 assert.ok(cues[0].position&&Math.abs(cues[0].position.x-(f.x/3-.5))<eps);
 assert.ok(cues[1].gain!>cues[0].gain!);assert.ok(cues[1].delay!>0);
 assert.equal(vitFootfallCues({...b,mode:'paused'},[{foot:f,kind:'walk'}]).length,0);
});

test('opening strike after real approach: delay attack foley until the planted gait finishes',()=>{
 const a=createInitialGameState(1465,true);Object.assign(a,{floor:1,x:3,y:6,dir:0,steps:1,torchFuel:100});
 const foe=a.enemies.find(e=>e.id==='smuggler_vit')!;
 foe.roam={homeX:3,homeY:3,awareness:{level:'alerted',facing:2,warning:0,lost:0,last:{x:3,y:6}}};
 const result=moveParty(a,'forward',()=>10),b=result.state,e=b.enemies.find(e=>e.id===foe.id)!;
 assert.equal(b.activeEnemyId,foe.id);assert.equal(e.y,4);
 recordEnemyAttackSound(b,{enemy:e,intent:'heavy',target:'havel',hit:true,guarded:false,opportunity:false});
 const delay=vitApproachDelay(a,b,true);
 assert.ok(delay>=1.2&&delay<2.1);
 const act={kind:'move',moved:true} as const;
 const cue=(visual:boolean)=>deriveAudioCues(a,b,act,visual).find(c=>c.id==='vitStrike')!;
 assert.ok(cue(true).delay!>cue(false).delay!+1.1);
 assert.equal(vitApproachDelay(a,b,false),0);
});
