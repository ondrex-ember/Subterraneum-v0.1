import assert from 'node:assert/strict';
import test from 'node:test';
import {createInitialGameState,moveParty,performCombatAction,resolveRealtimeMeleeStrike} from './engine';
import {BLEED_TURNS} from './dndRules';
import type {EnemyCondition,GameState} from './types';

function fight():GameState{
  const s=createInitialGameState(1465,true);
  s.x=3;s.y=4;s.dir=0;
  const r=moveParty(s,'forward',()=>10).state;
  assert.equal(r.activeEnemyId,'smuggler_vit');
  return r;
}
const vit=(s:GameState)=>s.enemies.find((e)=>e.id==='smuggler_vit')!;
/** A tough opponent with no steel resistance, so only the attacker's numbers differ. */
function prepare(s:GameState,conditions:EnemyCondition[]):GameState{
  const e=vit(s);e.hp=e.maxHp=500;e.ac=1;e.conditions=[...conditions];e.dnd.resistances=[];e.dnd.vulnerabilities=[];
  s.party.havel.gear.weapon=null;
  return s;
}
/** Every die shows its own middle: d20 = 12, anything smaller = 2. */
const dice=(sides:number)=>sides===20?12:2;
const turnDamage=(c:EnemyCondition[])=>500-vit(performCombatAction(prepare(fight(),c),'havel_strike',dice).state).hp;
const realDamage=(c:EnemyCondition[])=>500-vit(resolveRealtimeMeleeStrike(prepare(fight(),c),'slash',.5,[{enemyId:'smuggler_vit',distance:1}],dice).state).hp;

test('bare hands, a blinded foe and an unbalanced foe hurt the same in turn and 3D fights',()=>{
  const sil=fight().party.havel.stats.sil;
  for(const [conditions,expected] of [[[],2+sil],[['blinded'],(2+sil)*2],[['unbalanced'],2+sil+6]] as const){
    assert.equal(turnDamage([...conditions]),expected,`turn ${conditions}`);
    assert.equal(realDamage([...conditions]),expected,`3D ${conditions}`);
  }
});

test('bare hands roll a k2 in both kinds of fight',()=>{
  const asked:number[]=[];
  const spy=(sides:number)=>{asked.push(sides);return dice(sides);};
  performCombatAction(prepare(fight(),[]),'havel_strike',spy);
  resolveRealtimeMeleeStrike(prepare(fight(),[]),'slash',.5,[{enemyId:'smuggler_vit',distance:1}],spy);
  assert.equal(asked.filter((n)=>n===2).length,2);
  assert.equal(asked.filter((n)=>n===4).length,0);
});

test('bleeding in a turn fight closes after three enemy turns',()=>{
  let s=prepare(fight(),['unbalanced']);
  s=performCombatAction(s,'havel_strike',dice).state;
  assert.ok(vit(s).conditions.includes('bleeding'));
  let ticks=0;
  for(let i=0;i<12&&s.activeEnemyId;i++){
    s.party.player.hp=s.party.player.maxHp;s.party.havel.hp=s.party.havel.maxHp;
    // The Scribe has had his turn, so Havel's guard closes the round and the enemy acts.
    s.actedThisRound={player:true,havel:false};
    const before=s.nextLogId;
    s=performCombatAction(s,'havel_guard',()=>1).state;
    ticks+=s.logs.filter((l)=>l.id>=before&&l.text.includes('krvácí')).length;
  }
  assert.equal(ticks,BLEED_TURNS);
  assert.equal(vit(s).conditions.includes('bleeding'),false);
});

test('retreating closes the wound, nothing carries over to the next clash',()=>{
  const s=prepare(fight(),['bleeding','blinded']);
  const out=performCombatAction(s,'retreat',()=>10).state;
  assert.equal(vit(out).conditions.includes('bleeding'),false);
});
