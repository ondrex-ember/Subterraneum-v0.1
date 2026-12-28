import test from 'node:test';
import assert from 'node:assert/strict';
import {BEAM_ROW,CHAIN_ROW,LEDGES,LEDGE_ROW,STAIRS,STAIR_X,STEPS,YARD,YARD_ENTRY,yardAsked,yardSolids} from './physicsYard';
import {settle,standing,stops,type Body} from './body';
import {stepLeap,takeOff} from './leap';
import {JUMP_REACH} from './cracks';
import {canReturnToDesk,createInitialGameState,performHomeAction,returnToDesk,revealAround} from './engine';
import {CELLA_DESK,MONASTERY_FLOOR} from './monasteryData';
import {readExpedition,serializeExpedition} from './saveState';
import {PRECINCT} from './precinctData';
import {TILE_METERS as S} from './world/coords';

const row=(ty:number)=>(ty+.5)*S;
function walk(body:Body,x:number,to:number,z:number){
  const dir=Math.sign(to-x);
  for(let i=0;i<900&&(to-x)*dir>0;i++){
    const s=5.1/60;
    if(!stops(body,YARD,x,z,x+dir*s,z))x+=dir*s;
    settle(body,YARD,x,z,1/60);
  }
  return x;
}
function jumpEast(body:Body,x:number,z:number){
  const pos={x:x/S,y:z/S},leap=takeOff(body,pos.x,pos.y,1,0,JUMP_REACH,YARD)!;
  assert.ok(leap);
  for(let i=0;i<300;i++)if(stepLeap(leap,body,pos,YARD,1/60,(fx,fy,tx,ty)=>stops(body,YARD,fx*S,fy*S,tx*S,ty*S,leap.reach)).done)return pos.x*S;
  throw new Error('never landed');
}

test('the yard is only there for a visit or when the address asks for it',()=>{
  assert.ok(yardAsked('?fyzika=1')&&yardAsked('?playtest=-2,53,46,1&fyzika=1'));
  assert.ok(!yardAsked('')&&!yardAsked('?fyzika=0'));
  assert.equal(yardSolids({floor:PRECINCT}).length,0);
  assert.equal(yardSolids({floor:PRECINCT,yard:true}),YARD);
  assert.equal(yardSolids({floor:3,yard:true}).length,0);
});

test('the yard stands on open floor of the garth',()=>{
  const map=createInitialGameState(1465,true).floors[PRECINCT];
  for(const o of YARD)for(let tx=Math.floor(o.x0/S);tx<=Math.floor((o.x1-1e-6)/S);tx++)for(let ty=Math.floor(o.z0/S);ty<=Math.floor((o.z1-1e-6)/S);ty++)
    assert.equal(map.tiles[ty][tx].kind,'floor',`${tx},${ty}`);
});

test('each flight of the yard is walked up to its landing and off the far end',()=>{
  for(const s of STAIRS){
    const body=standing(),top=s.rise*STEPS,x=walk(body,STAIR_X-3,STAIR_X+STEPS*s.tread+.6,row(s.ty));
    assert.ok(Math.abs(body.y-top)<1e-9,`${s.rise}: ${body.y} at ${x}`);
    const past=walk(body,x,STAIR_X+STEPS*s.tread+4,row(s.ty));
    // the drop off the landing takes its time
    for(let i=0;i<60;i++)settle(body,YARD,past,row(s.ty),1/60);
    assert.equal(body.y,0);
    assert.ok(body.grounded);
  }
});

test('each single ledge stops a walker and is taken with a jump',()=>{
  for(const l of LEDGES){
    const body=standing(),x=walk(body,l.x-3,l.x+1,row(LEDGE_ROW));
    assert.ok(x<l.x&&body.y===0,`${l.top}: walked to ${x}`);
    jumpEast(body,x,row(LEDGE_ROW));
    assert.ok(Math.abs(body.y-l.top)<1e-9,`${l.top}: ${body.y}`);
  }
});

test('the chain of ledges is climbed to the top, and the beam is walked under',()=>{
  const body=standing();let x=166;
  for(const top of [.73,1.46,2.19]){
    x=jumpEast(body,x,row(CHAIN_ROW));
    assert.ok(Math.abs(body.y-top)<1e-9,`${top}: ${body.y} at ${x}`);
  }
  const under=standing();
  assert.ok(walk(under,165,171,row(BEAM_ROW))>=171);
});

test('the desk in the Cella leads to the yard and back, and a saved visit is still a visit',()=>{
  const s=createInitialGameState(1465,true);s.mode='playing';s.floor=MONASTERY_FLOOR;s.x=CELLA_DESK.x;s.y=CELLA_DESK.y;s.dir=CELLA_DESK.dir;
  revealAround(s,MONASTERY_FLOOR,s.x,s.y);s.activeInscription={facility:'desk'} as typeof s.activeInscription;
  const out=performHomeAction(s,{kind:'toYard'});
  assert.deepEqual([out.floor,out.x,out.y,out.yard,out.fromDesk],[PRECINCT,YARD_ENTRY.x,YARD_ENTRY.y,true,true]);
  assert.equal(yardSolids(out),YARD);
  assert.equal(out.expeditionStarted,s.expeditionStarted,'a visit is no expedition');
  assert.equal(out.floors[PRECINCT].tiles[out.y][out.x].kind,'floor');
  const kept=readExpedition(serializeExpedition(out));
  assert.ok(kept.yard&&canReturnToDesk(kept));
  const back=returnToDesk(kept);
  assert.deepEqual([back.floor,back.x,back.y],[MONASTERY_FLOOR,CELLA_DESK.x,CELLA_DESK.y]);
  assert.ok(!back.yard&&!back.fromDesk);
  assert.equal(yardSolids(back).length,0);
});
