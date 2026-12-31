import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDirector,stepDirector,takeOnOffer,openTake,DIRECTOR,type DirectorCue} from './director';
import {createMonasteryVisit} from './engine';
import {CELLA_FLY_ID} from './cellaFly';
import {CELLA_TRAY} from './cellaTray';
import {stepAutopilot} from './flyAutopilot';
import {HOUSE_SEATS} from './seats';

const quiet:DirectorCue={seated:true,allowed:true,stirred:false,returned:false};
const run=(d=createDirector(),cue:Partial<DirectorCue>={},seconds=1)=>{
 for(let t=0;t<seconds-1e-9;t+=.05)stepDirector(d,{...quiet,...cue},.05);return d;
};

test('Director: the take comes after a quiet while, and the view goes over gradually',()=>{
 const d=run(undefined,{},DIRECTOR.after-.5);
 assert.equal(d.on,false);assert.equal(d.k,0);
 run(d,{},.6);assert.equal(d.on,true);assert.ok(d.k>0&&d.k<1);
 run(d,{},DIRECTOR.take);assert.equal(d.k,1);
});
test('Director: looking about or a tap starts the quiet again',()=>{
 for(const cue of [{stirred:true},{returned:true}]){
  const d=run(undefined,{},DIRECTOR.after-1);run(d,cue,.05);run(d,{},DIRECTOR.after-1);assert.equal(d.on,false);
  run(d,{},1.2);assert.equal(d.on,true);
 }
});
test('Director: sent away he stays away until one has stood up and sat down again',()=>{
 const d=run(undefined,{},DIRECTOR.after+2);
 run(d,{returned:true},.05);assert.equal(d.on,false);
 run(d,{},DIRECTOR.leave+DIRECTOR.after*3);assert.equal(d.on,false);assert.equal(d.k,0);
 run(d,{seated:false},.05);run(d,{},DIRECTOR.after+.1);assert.equal(d.on,true);
});
test('Director: standing up or anything that wants the player ends the take',()=>{
 for(const cue of [{seated:false},{allowed:false}]){
  const d=run(undefined,{},DIRECTOR.after+2);
  run(d,cue,DIRECTOR.leave+.1);assert.equal(d.on,false);assert.equal(d.k,0);
 }
});

test('Director: on offer on every seat of the Cella, nowhere else, and only while the fly is there',()=>{
 const state=createMonasteryVisit();
 assert.ok(state.enemies.some(e=>e.id===CELLA_FLY_ID),'the fly is at home');
 const offered=HOUSE_SEATS.filter(s=>takeOnOffer(state,s.x,s.z));
 assert.equal(offered.length,3,'the stool and the two places on the bed');
 const seat=offered[0];
 assert.equal(takeOnOffer({...state,mode:'paused'},seat.x,seat.z),false);
 assert.equal(takeOnOffer({...state,floor:0},seat.x,seat.z),false);
 assert.equal(takeOnOffer({...state,enemies:state.enemies.filter(e=>e.id!==CELLA_FLY_ID)},seat.x,seat.z),false);
 assert.equal(takeOnOffer(state,3.76,13.25),false,'the bench by the Foculus');
});

test('Director: the take opens at the fly and ends up at the tray',()=>{
 const take=openTake({x:97.5,z:7.5},0,3);
 assert.ok(Math.abs(take.position.x-97.5)<1e-9&&Math.abs(take.position.y-1.3)<1e-9);
 let near=Infinity;
 for(let t=0;t<12;t+=1/30){const v=stepAutopilot(take,1/30);near=Math.min(near,Math.hypot(v.position.x-CELLA_TRAY.x,v.position.z-(CELLA_TRAY.z-CELLA_TRAY.out)));}
 assert.ok(near<.6,`${near.toFixed(2)} m from the tray`);
});
