import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,resolveRealtimeEnemyStrike} from './engine';
import {heartbeatSamples,hurtLevel,markHurtLogs,partyHurts} from './hurt';

test('Hurt: under half is wounded, under a quarter critical',()=>{
 const at=(hp:number)=>hurtLevel({hp,maxHp:24});
 assert.deepEqual([24,12,11,6,5,0].map(at),['ok','ok','wounded','wounded','critical','critical']);
});
test('Hurt: a landed strike is counted, named in the chronicle and changes no rule',()=>{
 const before=createInitialGameState(1465,true),foe=before.enemies.find(e=>e.floor===1&&!e.defeated)!;
 const after=resolveRealtimeEnemyStrike(before,foe.id,{blocking:false,perfectParry:false,dodged:false},()=>18).state;
 const [blow,...rest]=partyHurts(before,after);
 assert.equal(rest.length,0);assert.equal(blow.amount,before.party[blow.member].hp-after.party[blow.member].hp);assert.ok(blow.amount>0);
 const hp=after.party[blow.member].hp;markHurtLogs(before,after);
 assert.equal(after.logs[0].hurt,blow.amount);assert.equal(after.party[blow.member].hp,hp);
 assert.ok(after.logs.slice(1).every(l=>l.hurt===undefined));
});
test('Hurt: a dodge, healing, another run and a loaded game are not blows',()=>{
 const s=createInitialGameState(1465,true),foe=s.enemies.find(e=>e.floor===1&&!e.defeated)!;
 const dodged=resolveRealtimeEnemyStrike(s,foe.id,{blocking:false,perfectParry:false,dodged:true},()=>18).state;
 assert.deepEqual(partyHurts(s,dodged),[]);
 const low=structuredClone(s);low.party.player.hp=3;
 assert.deepEqual(partyHurts(low,s),[],'healing');
 assert.deepEqual(partyHurts(s,{...low,seed:s.seed+1}),[],'another run');
 assert.deepEqual(partyHurts({...s,nextLogId:s.nextLogId+9},low),[],'an earlier save loaded');
});
test('Hurt: the heartbeat is audible, short and never clips',()=>{
 const bar=heartbeatSamples(48000),peak=bar.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
 assert.ok(peak>.4&&peak<=1,String(peak));assert.ok(bar.length<48000*1.2);assert.equal(bar[bar.length-1],0);
});
