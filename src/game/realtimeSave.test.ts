import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,isPassable,moveParty,resolveRealtimeEnemyFled,resolveRealtimeEnemyStrike,resolveRealtimeMeleeStrike,syncRealtimeEnemyTile,expireRealtimeEnemyCondition,tickRealtimeEnemyBleed,tickRealtimeDeathSave,turnParty} from './engine';
import {createRealtimeCombatRuntime,releaseChargeAttack,startChargeAttack,stepRealtimeCombat} from './realtimeCombat';
import {STORAGE_KEY,getSaveIssue,loadExpeditionState,saveExpeditionState} from './saveState';
import {getTile} from './world/worldStore';
import {hash32} from './world/coords';
import type {GameState} from './types';

const storage=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
test('a foe that chased the party far from its post does not spoil the save, and an old spoilt save is mended',()=>storage(m=>{
 const s=createInitialGameState(1465,true);s.floor=1;s.x=5;s.y=1;
 const foe=s.enemies.find(e=>e.floor===1&&!e.guardian)!;
 foe.roam={homeX:foe.x,homeY:foe.y,awareness:{level:'alerted',facing:0,warning:2,lost:0,last:{x:foe.x+30,y:foe.y}},rangedWound:true};foe.hp-=1;
 const far=syncRealtimeEnemyTile(s,foe.id,foe.x>8?foe.x-7:foe.x+7,foe.y);
 assert.ok(saveExpeditionState(far),getSaveIssue()??'');
 const back=loadExpeditionState()!.enemies.find(e=>e.id===foe.id)!;
 assert.deepEqual([back.x,back.y,back.hp,back.roam],[foe.x,foe.y,foe.hp,{homeX:foe.x,homeY:foe.y,rangedWound:true}]);
 m.set(STORAGE_KEY,JSON.stringify(far));
 const mended=loadExpeditionState();assert.ok(mended,getSaveIssue()??'');assert.equal(mended!.grose,far.grose);
}));
test('random fights in real time: every state on the way can be saved and read again',()=>storage(()=>{
 for(let game=0;game<6;game++){
  let s:GameState=createInitialGameState(1465+game,true),px=0,py=0,n=0;
  const dice=(k:number)=>hash32(game,n++,k)%k;
  s.floor=game%2?1:2;const spot=game%2?{x:5,y:1}:{x:5,y:3};
  Object.assign(s,spot);s.party.havel.maxHp=s.party.havel.hp=s.party.player.maxHp=s.party.player.hp=4000;
  if(!isPassable(getTile(s,s.x,s.y)??null)){const row=s.floors[s.floor].tiles,y=row.findIndex(r=>r.some(t=>t.kind==='floor'));s.y=y;s.x=row[y].findIndex(t=>t.kind==='floor');}
  px=s.x+.5;py=s.y+.5;const rt=createRealtimeCombatRuntime(s);let seen=s;
  for(let f=0;f<2400&&s.mode==='playing';f++){
   if(f%30===0){s=moveParty(dice(4)?s:turnParty(s,1),(['forward','forward','strafe_left','strafe_right'] as const)[dice(4)],undefined,undefined,true).state;s.activeEnemyId=null;s.activeContainerId=null;s.activeInscription=null;px=s.x+.5;py=s.y+.5;}
   if(f%50===0)startChargeAttack(rt,s);if(f%50===35)releaseChargeAttack(rt,s);
   stepRealtimeCombat(rt,s,px,py,s.dir*Math.PI/2,1/30,(x,y)=>isPassable(getTile(s,x,y)??null),{
    onPlayerSwingImpact:(style,ratio,targets)=>{s=resolveRealtimeMeleeStrike(s,style,ratio,targets).state;},
    onEnemyStrikeImpact:(id,d)=>{s=resolveRealtimeEnemyStrike(s,id,d).state;},
    onEnemyBleed:id=>{s=tickRealtimeEnemyBleed(s,id);},onConditionExpire:(id,c)=>{s=expireRealtimeEnemyCondition(s,id,c);},
    onEnemyFled:id=>{s=resolveRealtimeEnemyFled(s,id);},onEnemyTileMoved:(id,x,y)=>{s=syncRealtimeEnemyTile(s,id,x,y);},
    onDeathSaveTick:()=>{s=tickRealtimeDeathSave(s);}});
   if(s!==seen){seen=s;assert.ok(saveExpeditionState(s),`${game}/${f}: ${getSaveIssue()}`);if(f%40===0)assert.ok(loadExpeditionState(),`${game}/${f}: ${getSaveIssue()}`);}
  }
 }
}));
