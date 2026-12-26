import {getTile,getLocationInfo} from '../world/worldStore';
import type { GameState, EnemySpriteId } from '../types';
import type { CombatActionId } from '../engine';
import type { HomeAction } from '../monasteryData';
import { bagCount } from '../inventory';
import type { SoundId } from './catalog';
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
function creature(kind:EnemySpriteId):SoundId{
  // Revenant: cloth and breath, not a mystical chord. Smuggler: clothing / breath.
  return kind==='wolf'?'wolf':kind==='wraith'||kind==='giant_snake'?'breath':'cloth';
}
/** Pure projection of confirmed game actions. No mutation, RNG, XP sound or guessed success. */
export function deriveAudioCues(before:GameState,after:GameState,action:AudioAction):SoundCue[]{
  if(before===after||before.mode!=='playing'||before.seed!==after.seed)return [];
  const cues:SoundCue[]=[];
  const add=(id:SoundId,opts:Omit<SoundCue,'id'>={})=>cues.push({id,...opts});
  if(action.kind==='move'){
    if(action.moved){
      add(footstep(after),{pan:after.steps%2?.13:-.13});
      if(cell(after)?.kind==='gas')add('cough',{delay:.18,gain:.62,pan:-.08});
    }else if(action.bumpReason && action.bumpReason!=='combat_start'&&action.bumpReason!=='chunk_loading'){
      add('bump',{pan:0,gain:.75});
    }
    const foe=after.enemies.find(e=>e.id===after.activeEnemyId);
    if(!before.activeEnemyId&&foe)add(creature(foe.sprite),{delay:action.moved?.16:0,position:{x:foe.x,y:foe.y},gain:.88});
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
        add('flailSwing',{pan:-.20});
        if(hit)add('flailImpact',{delay:.16,position,gain:weight});
        break;
      case 'scribe_trip':
        if(before.actedThisRound.player)break;
        add('daggerSwing',{pan:.13});
        if(hit)add('shieldImpact',{delay:.12,position,gain:weight*.7}); // wood on a shin, no blade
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
          if(foe.sprite==='wolf')add('torchIgnition',{pan:.25,gain:.8});
          else if(foe.sprite==='wraith')add('breath',{pan:.1,gain:.72});
          else add('cloth',{pan:.05,gain:.65});
        }
        break;
      case 'retreat':
        if(after.x!==before.x||after.y!==before.y)add(footstep(after),{pan:-.10,gain:.78});
        else add('cloth',{gain:.60});
        break;
    }
    const foeAfter=after.enemies.find(e=>e.id===foe.id);
    const enemyAttacked=Boolean(
      foeAfter&&!foeAfter.defeated&&foeAfter.lastActionWasAttack!==false&&
      (foeAfter.intentIndex!==foe.intentIndex||(foeAfter.aiTurns??0)!==(foe.aiTurns??0))
    );
    // Enemy intent/turn advancement identifies actual counterattack, including blocked strikes.
    if(enemyAttacked){
      const offset=.44;
      const enemyKind=foe.sprite;
      add(enemyKind==='wolf'?'wolf':enemyKind==='wraith'||enemyKind==='giant_snake'?'breath':enemyKind==='giant_rat'||enemyKind==='giant_toad'?'cloth':'flailSwing',{delay:offset,position,gain:.78});
      const damaged=after.party.player.hp<before.party.player.hp||after.party.havel.hp<before.party.havel.hp||
        !!(after.lastFx?.id!==before.lastFx?.id&&after.lastFx?.target!=='enemy'&&after.lastFx?.hitFlash);
      const shield=before.party.havel.guarding||action.action==='havel_guard';
      if(damaged||shield)add(shield?'shieldImpact':'flailImpact',{delay:offset+.24,pan:-.10,gain:shield?.78:.62});
    }
    if(foeAfter?.defeated&&!foe.defeated){
      if(foeAfter.fled)add(footstep(after),{delay:.22,position,gain:.76});
      else if(foeAfter.spared)add('cloth',{delay:.22,position,gain:.68});
      else add('fall',{delay:.35,position,gain:.70});
    }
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
  if(before.torchFuel>0&&after.torchFuel===0&&after.floor!==0&&after.floor!==-1)add('extinguish',{delay:.15,pan:.42});
  return cues;
}
