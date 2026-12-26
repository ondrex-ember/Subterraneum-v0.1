import {getTile,getLocationInfo} from '../world/worldStore';
import type { GameState, DungeonEnemy } from '../types';
import type { CombatActionId } from '../engine';
import type { HomeAction } from '../monasteryData';
import { bagCount } from '../inventory';
import type { SoundId } from './catalog';
import {itemDef} from '../itemCatalog';
import {combatSoundTrace,type EnemyAttackSoundEvent} from './combatTrace';
import {enemySounds,enemyWeaponSwing,enemyWeaponImpact} from './enemySounds';
export interface SoundPosition {x:number;y:number;z?:number;}
export interface SoundCue {id:SoundId;gain?:number;delay?:number;pan?:number;position?:SoundPosition;}
export type AudioAction=
  | {kind:'move';moved:boolean;bumpReason?:string}
  | {kind:'turn'}
  | {kind:'interact';result:'none'|'door'|'secret'|'stairs'|'loot'|'fail'}
  | {kind:'combat';action:CombatActionId;result:'hit'|'crit'|'miss'|'combo'|'heal'|'retreat'}
  | {kind:'torch'}
  | {kind:'chalk'}
  | {kind:'bandage_oob'}
  | {kind:'gear'}
  | {kind:'container_take';tookLoot:boolean}
  | {kind:'home';action:HomeAction};
const cell=(s:GameState)=>getTile(s,s.x,s.y);
const front=(s:GameState)=>{
  const d=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}][s.dir];
  return {x:s.x+d.x,y:s.y+d.y};
};
export function footstep(s:GameState):SoundId {
  return cell(s)?.kind==='water'?'stepWater':getLocationInfo(s).isOutdoors?'stepSoil':'stepStone';
}
type AddCue=(id:SoundId,opts?:Omit<SoundCue,'id'>)=>void;
function enemyAttackCues(add:AddCue,attack:EnemyAttackSoundEvent,offset:number){
  const position={x:attack.enemy.x,y:attack.enemy.y};
  const voice=enemySounds(attack.enemy);
  const heavy=attack.intent==='heavy';
  const power=heavy?1.08:.90;
  add(voice.attack,{delay:offset,position,gain:power});
  // A missed swing is audible, but never invent a contact/impact on a miss.
  const swing=enemyWeaponSwing(attack.enemy,attack.intent);
  if(swing)add(swing,{delay:offset+.07,position,gain:power*.83});
  if(attack.guarded){
    add('shieldImpact',{delay:offset+.24,pan:attack.target==='havel'?-.17:.12,gain:attack.hit ? .96 : .81});
  }else if(attack.hit){
    add(enemyWeaponImpact(attack.enemy,attack.intent),{delay:offset+.24,pan:attack.target==='havel'?-.17:.12,gain:power});
  }else{
    // At the player's position, the final near-miss swish passes the ear.
    add('weaponMiss',{delay:offset+.20,pan:attack.target==='havel'?-.24:.20,gain:swing ? .65 : .82});
  }
}
function nearestRoamingEnemy(before:GameState,after:GameState):DungeonEnemy|undefined{
  if(before.floor!==after.floor||before.activeEnemyId||after.activeEnemyId)return;
  // At most one quiet positional step per player action. No sound from streamed-in
  // enemies, a turn-in-place, or a distant shuffle.
  return after.enemies.filter(e=>{
    const old=before.enemies.find(b=>b.id===e.id);
    return !!old&&!e.defeated&&e.hp>0&&e.floor===after.floor&&old.floor===e.floor&&
      (old.x!==e.x||old.y!==e.y)&&Math.abs(e.x-after.x)+Math.abs(e.y-after.y)<=4;
  }).sort((a,b)=>Math.abs(a.x-after.x)+Math.abs(a.y-after.y)-Math.abs(b.x-after.x)-Math.abs(b.y-after.y))[0];
}
/** Pure projection of confirmed game actions. No mutation, RNG, XP sound or guessed success. */
export function deriveAudioCues(before:GameState,after:GameState,action:AudioAction):SoundCue[]{
  if(before===after||before.mode!=='playing'||before.seed!==after.seed)return [];
  const cues:SoundCue[]=[];
  const add:AddCue=(id,opts={})=>{cues.push({id,...opts});};
  const trace=combatSoundTrace(after);
  if(action.kind==='move'){
    if(action.moved){
      add(footstep(after),{pan:after.steps%2?.13:-.13});
      if(cell(after)?.kind==='gas')add('cough',{delay:.18,gain:.62,pan:-.08});
    }else if(action.bumpReason && action.bumpReason!=='combat_start'&&action.bumpReason!=='chunk_loading'){
      add('bump',{pan:0,gain:.75});
    }
  }else if(action.kind==='turn'){
    if(before.dir!==after.dir)add(cell(after)?.kind==='water'?'stepWater':after.floor===0?'stepSoil':'pivot',{gain:.42,pan:.08});
  }else if(action.kind==='interact'){
    const target=front(before),ft=getTile(before,target.x,target.y);
    switch(action.result){
      case 'door': add('gate',{position:target}); break;
      case 'secret': add('stoneSlide',{position:target}); break;
      case 'stairs':
        if(before.floor===-1||after.floor===-1)add('gate',{gain:.5});
        else if(before.floor===0||after.floor===0)add('hatch',{gain:.82});
        add(footstep(after),{delay:.12,pan:-.1,gain:.72});
        add(footstep(after),{delay:.36,pan:.1,gain:.67});
        break;
      case 'loot':add('rummage',{gain:.72});break;
      case 'fail': if(ft?.kind==='door_locked')add('locked',{position:target});else if(ft?.kind==='breachable_wall')add('bump',{position:target,gain:.8});else if(ft?.kind==='secret_wall')add('cloth',{gain:.55,position:target});break;
      default:break;
    }
  }else if(action.kind==='combat'){
    // Invalid/repeated commands can return a new clone with no new log/action.
    if(after.nextLogId<=before.nextLogId)return [];
    const foe=before.enemies.find(e=>e.id===before.activeEnemyId);
    if(!foe)return [];
    const position={x:foe.x,y:foe.y};
    const hit=action.result==='hit'||action.result==='crit'||action.result==='combo';
    const weight=action.result==='crit'||action.result==='combo'?1.09:1;
    switch(action.action){
      case 'havel_strike':
        if(before.actedThisRound.havel)break;
        {const weapon=before.party.havel.gear.weapon;
        const flail=weapon&&itemDef(weapon).swing==='flail';
        add(flail?'flailSwing':'daggerSwing',{pan:-.20});
        if(hit)add(flail?'flailImpact':'daggerImpact',{delay:.16,position,gain:weight});
        else if(trace.enemyDefended)add(enemySounds(foe).defense,{delay:.14,position,gain:.81});}
        break;
      case 'scribe_trip':
        if(before.actedThisRound.player)break;
        add('daggerSwing',{pan:.13});
        if(hit)add('shieldImpact',{delay:.12,position,gain:weight*.7}); // wood on a shin, no blade
        else if(trace.enemyDefended)add('cloth',{delay:.12,position,gain:.7});
        break;
      case 'havel_guard':
        if(!before.actedThisRound.havel)add('shieldRaise',{pan:-.20});
        break;
      case 'player_smoke':
        if(bagCount(after,'smoke_pellet')<bagCount(before,'smoke_pellet'))add('smoke',{position,delay:.1});
        break;
      case 'player_bandage':
        if(bagCount(after,'bandage')<bagCount(before,'bandage'))add('bandage',{pan:-.1});
        break;
      case 'player_torch':
        add('torchIgnition',{pan:.42});
        break;
      case 'player_tactic':
        if(!before.actedThisRound.player){
          if(foe.dnd.archetype==='beast')add('torchIgnition',{pan:.25,gain:.8});
          else if(foe.dnd.archetype==='undead')add('breath',{pan:.1,gain:.72});
          else add('cloth',{pan:.05,gain:.65});
        }
        break;
      case 'retreat':
        if(after.x!==before.x||after.y!==before.y)add(footstep(after),{pan:-.10,gain:.78,delay:trace.enemyAttack?.opportunity ? .43 : 0});
        else add('cloth',{gain:.60,delay:trace.enemyAttack?.opportunity ? .43 : 0});
        break;
    }
    const foeAfter=after.enemies.find(e=>e.id===foe.id);
    const voices=enemySounds(foe);
    if(foeAfter?.defeated&&!foe.defeated){
      if(foeAfter.fled){
        add(voices.pain,{delay:.18,position,gain:.64});
        if(foe.dnd.archetype==='undead')add('ghostFade',{delay:.46,position,gain:.60});
        else{
          add(voices.step,{delay:.38,position,gain:.58});
          add(voices.step,{delay:.65,position,gain:.37});
        }
      }else if(foeAfter.spared){
        add('cloth',{delay:.22,position,gain:.68});
        add(voices.step,{delay:.50,position,gain:.54});
      }else{
        add(voices.death,{delay:.26,position});
        add(voices.fall,{delay:.61,position:{...position,z:.16}});
      }
    }else if(foeAfter&&foeAfter.hp<foe.hp){
      // A real injury (including a fire/sacred tactic or bleeding tick) not
      // merely a combo notification or successful non-damaging trip.
      add(voices.pain,{delay:.22,position,gain:weight});
    }
    if(trace.enemyAttack)enemyAttackCues(add,trace.enemyAttack,trace.enemyAttack.opportunity ? .04 : .64);
    // No cue for XP, levels, coins, combo confirmation or magical reward.
  }else if(action.kind==='home'){
    const a=action.action,pos=front(before);
    if(a.kind==='fuel'&&after.monastery.stock[a.fuel]<before.monastery.stock[a.fuel]){
      add('rummage',{gain:.45,position:pos});
      if(before.monastery.fuel===0)add('torchIgnition',{delay:.18,position:pos});
    }else if(a.kind==='window'&&(before.monastery.windowOpen!==after.monastery.windowOpen||before.monastery.gardenWindowOpen!==after.monastery.gardenWindowOpen))add('gate',{gain:.35,position:pos});
    else if(a.kind==='sweep'&&after.monastery.stock.ash>before.monastery.stock.ash)add('cloth',{gain:.7,position:pos});
    else if(a.kind==='incense'&&after.monastery.stock.incense<before.monastery.stock.incense)add('torchIgnition',{gain:.44,position:pos});
    else if(a.kind==='start'||a.kind==='collect')add('rummage',{gain:.38,position:pos});
    else if(a.kind==='candle')add(after.monastery.candleLit?'torchIgnition':'extinguish',{gain:.45,position:pos});
    else if(a.kind==='rest')add('cloth',{gain:.42,position:pos});
  }else if(action.kind==='bandage_oob'){
    if(bagCount(after,'bandage')<bagCount(before,'bandage'))add('bandage',{pan:-.08});
  }else if(action.kind==='gear'){
    if(before.bag!==after.bag)add('cloth',{gain:.6});
  }else if(action.kind==='container_take'){
    add(action.tookLoot?'rummage':'cloth',{gain:.62});
  }else if(action.kind==='torch'){
    if(bagCount(after,'torch_resin')<bagCount(before,'torch_resin'))add('torchIgnition',{pan:.42});
  }else if(action.kind==='chalk'){
    if(cell(before)?.chalkMark!==cell(after)?.chalkMark)add('chalk',{pan:.05});
  }
  if((action.kind==='move'||action.kind==='interact')&&!before.activeEnemyId){
    const newcomer=after.enemies.find(e=>e.id===after.activeEnemyId)??trace.enemyAttack?.enemy;
    if(newcomer&&newcomer.floor===after.floor){
      const offset=action.kind==='move'&&action.moved ? .12 : action.kind==='interact' ? .20 : 0;
      add(enemySounds(newcomer).alert,{delay:offset,position:{x:newcomer.x,y:newcomer.y},gain:1.04});
      // Opening initiative hits and guards must be audible too, not only
      // attacks after the user presses a combat button.
      if(trace.enemyAttack)enemyAttackCues(add,trace.enemyAttack,offset+.68);
    }else if((action.kind==='move'&&action.moved)||(action.kind==='interact'&&action.result==='fail')){
      const moving=nearestRoamingEnemy(before,after);
      if(moving&&moving.dnd.archetype!=='undead'){
        const step=getTile(after,moving.x,moving.y)?.kind==='water'?'stepWater':enemySounds(moving).step;
        add(step,{delay:action.kind==='interact' ? .32 : .23,position:{x:moving.x,y:moving.y,z:.15},gain:.37});
      }
    }
  }
  if(before.torchFuel>0&&after.torchFuel===0&&after.floor!==0&&after.floor!==-1)add('extinguish',{delay:.15,pan:.42});
  return cues;
}
