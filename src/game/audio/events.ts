import {fireInReach,fireRemaining} from '../caveFire';
import {torchCount} from '../torchSystem';
import {getTile,getLocationInfo} from '../world/worldStore';
import type { GameState, DungeonEnemy } from '../types';
import type { CombatActionId } from '../engine';
import {pondDepth} from '../precinctData';
import {onIce,swimming} from '../swim';
import type { HomeAction } from '../monasteryData';
import { bagCount } from '../inventory';
import type { SoundId } from './catalog';
import { onPlanks, stairOf } from '../churchTower';
import type { CatPowerId } from '../catPowers';
import {itemDef} from '../itemCatalog';
import {combatSoundTrace,type EnemyAttackSoundEvent} from './combatTrace';
import {enemySounds,enemySoundId,enemyRetreatSound,enemyWeaponSwing,enemyWeaponImpact} from './enemySounds';
import {acousticObstruction,occlusionProfile,somaticStress} from './acoustics';
import {explorationSignals} from '../enemyRoaming';
import type {VitFootfall} from '../vitLocomotion';
import {modelApproachDelay,modelAudible,type ModelIds,type ActorContact} from '../bestiaryLocomotion';
import {isIced} from '../spells';
import {deathImpact} from '../deathTiming';
export interface SoundPosition {x:number;y:number;z?:number;}
/** Where a drop landed: the square the tap serves and the spot of the basin on its wall. */
export interface DripSplash {tile:{x:number;y:number};at:{x:number;y:number};}
export interface SoundCue {id:SoundId;gain?:number;delay?:number;pan?:number;position?:SoundPosition;near?:boolean;priority?:number;lowpass?:number;}
export type AudioAction=
  | {kind:'move';moved:boolean;bumpReason?:string;leap?:boolean}
  | {kind:'turn'}
  | {kind:'interact';result:'none'|'door'|'secret'|'stairs'|'loot'|'fail'}
  | {kind:'combat';action:CombatActionId;result:'hit'|'crit'|'miss'|'combo'|'heal'|'retreat'}
  | {kind:'torch'}
  | {kind:'cat';sound:'warn'|'swipe'|'end'|'read'|'lever'|'thing'|CatPowerId;enemyId?:string;at?:{x:number;y:number}}
  | {kind:'smoke_oob'}
  | {kind:'chalk'}
  | {kind:'bandage_oob'}
  | {kind:'gear'}
  | {kind:'sling';result:'hit'|'crit'|'miss';target:{id:string;x:number;y:number;distance:number}}
  | {kind:'ranged_wait'}
  | {kind:'stone_noise'}
  | {kind:'camp_rest'}
  | {kind:'container_take';tookLoot:boolean}
  | {kind:'home';action:HomeAction}
  | {
      kind:'realtime_combat';
      sub:'player_swing'|'enemy_strike'|'scribe_action'|'stone_hit';
      enemyId?:string|null;
      result?:string;
      scribeAction?:string;
    };
const cell=(s:GameState)=>getTile(s,s.x,s.y);
const front=(s:GameState)=>{
  const d=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}][s.dir];
  return {x:s.x+d.x,y:s.y+d.y};
};
const onOak=(s:GameState):boolean=>stairOf(s.relief)?.wood==='oak'||onPlanks(s.relief,s.x,s.y);
export function footstep(s:GameState):SoundId {
  if(onOak(s))return 'stepOak';
  const tile=cell(s);
  // the floors and stairs of the church's tower are stone and oak, whatever grows below them
  if(s.relief&&getLocationInfo(s).isOutdoors)return 'stepStone';
  return swimming(s)||((tile?.kind==='water'||pondDepth(s,s.x,s.y)>.15)&&!isIced(s,s.floor,s.x,s.y)&&!onIce(s,s.x,s.y))?'stepWater':tile?.silva?.ground==='slate'?'stepStone':getLocationInfo(s).isOutdoors?'stepSoil':'stepStone';
}
type AddCue=(id:SoundId,opts?:Omit<SoundCue,'id'>)=>void;
const near=(pan=0,priority=3):Omit<SoundCue,'id'>=>({near:true,pan,priority});
function enemyAttackCues(add:AddCue,attack:EnemyAttackSoundEvent,offset:number,alreadyAlerted=false,animated=false,realtime=false){
  const position={x:attack.enemy.x,y:attack.enemy.y,z:.85};
  const voice=enemySounds(attack.enemy);
  if(attack.enemy.sprite==='stone_giant'){
    if(!realtime){add('giantSweep',{position:{...position,z:2},delay:offset,gain:.92,priority:2});
    add('giantStomp',{position:{...position,z:.2},delay:offset+.07,gain:.68,priority:1});}
    if(attack.guarded)add('shieldBlock',{...near(-.12),delay:offset+(realtime?.025:.245),gain:1.04});
    else if(attack.hit)add('giantImpact',{...near(-.04),delay:offset+(realtime?.025:.245),gain:1.04,priority:3});
    else add('nearMissClose',{...near(.06,2),delay:offset+(realtime?.025:.245),gain:.87});
    return;
  }
  const heavy=attack.intent==='heavy';
  const power=heavy?1.12:1;
  const targetPan=attack.target==='havel'?-.13:.04;
  // Growl is sustained on the wolf's growling/howl intent, not a short yelp.
  const windUp=attack.enemy.sprite==='wolf'&&enemySoundId(attack.enemy)==='wolf'&&attack.intent==='howl';
  // At opening initiative the new wolf alert is already growling; avoid two
  // simultaneous long growls from the same mouth.
  if(!(windUp&&alreadyAlerted))add(windUp?'wolfThreat':voice.attack,{delay:offset,position,gain:power,priority:2});
  // Every resolved charge/motion has its own physical origin at the creature.
  if(!windUp){
    if(animated&&enemySoundId(attack.enemy)==='wolf'){
      add('wolfPawContact',{delay:offset+.12,position:{...position,z:.075},gain:.82,priority:1});
      add('wolfPawContact',{delay:offset+.36,position:{...position,z:.075},gain:.91,priority:1});
    }else add(voice.lunge,{delay:offset+.055,position:{...position,z:.17},gain:.88,priority:1});
  }
  const swing=enemyWeaponSwing(attack.enemy,attack.intent);
  if(swing)add(swing,{delay:offset+.075,position,gain:.81,priority:2});
  // Contact belongs to the TARGET's ears/body. No distant panner or quiet
  // room-only impact: direct stereo, forceful dynamics, restrained reflections.
  if(attack.guarded){
    add('shieldBlock',{...near(targetPan),delay:offset+.245,gain:attack.hit?1.04:.90});
    // Guarding halves damage on a hit; do not fabricate body impact on a block.
    if(attack.hit)add(enemyWeaponImpact(attack.enemy,attack.intent),{...near(targetPan,2),delay:offset+.29,gain:.43});
  }else if(attack.hit){
    add(enemyWeaponImpact(attack.enemy,attack.intent),{...near(targetPan),delay:offset+.245,gain:power});
  }else{
    add('nearMissClose',{...near(targetPan*.8,2),delay:offset+.20,gain:1});
  }
}
function roamingEnemies(before:GameState,after:GameState):DungeonEnemy[]{
  if(before.floor!==after.floor)return [];
  const previous=new Map(before.enemies.map(e=>[e.id,e]));
  // All actually moved enemies in hearing range, including the one that has
  // just entered combat, are spatial audio sources. Newly streamed actors
  // and cosmetic breathing/bobbing are not new movements.
  return after.enemies.filter(e=>{
    const old=previous.get(e.id);
    return !!old&&!e.defeated&&e.hp>0&&e.floor===after.floor&&old.floor===e.floor&&
      (old.x!==e.x||old.y!==e.y)&&Math.abs(e.x-after.x)+Math.abs(e.y-after.y)<=9;
  }).sort((a,b)=>Math.abs(a.x-after.x)+Math.abs(a.y-after.y)-Math.abs(b.x-after.x)-Math.abs(b.y-after.y));
}
/** One cue at the actual morale break or an immediate resolution.
 * A later real-time escape callback must not replay it for the same retreat. */
export function deriveEnemyRetreatCues(before:GameState,after:GameState):SoundCue[]{
 if(before===after||before.mode!=='playing'||before.seed!==after.seed||before.floor!==after.floor)return [];
 const previous=new Map(before.enemies.map(e=>[e.id,e])),out:SoundCue[]=[];
 for(const e of after.enemies){
  const old=previous.get(e.id);if(!old||old.defeated||e.floor!==after.floor||old.moraleState==='fleeing')continue;
  const breaking=e.moraleState==='fleeing'&&!e.defeated||!!e.fled&&!old.fled||!!e.roam?.retreatWound&&!old.roam?.retreatWound;
  if(!breaking||Math.hypot(e.x-after.x,e.y-after.y)>9)continue;
  const o=occlusionProfile(acousticObstruction(after,e)),id=enemyRetreatSound(e);
  out.push({id,position:{x:e.x,y:e.y,z:.66},gain:1.10*o.gain,lowpass:o.lowpass,delay:.11,priority:2});
 }
 return out;
}
/** Pure projection of confirmed game actions. No mutation, RNG, XP sound or guessed success. */
export function deriveAudioCues(before:GameState,after:GameState,action:AudioAction,visualActors:ModelIds=false):SoundCue[]{
  if(before===after||before.mode!=='playing'||before.seed!==after.seed)return [];
  const cues:SoundCue[]=[];
  const add:AddCue=(id,opts={})=>{cues.push({id,...opts});};
  const trace=combatSoundTrace(after);
  if(action.kind==='move'){
    if(action.moved){
      // in the air there is no step to hear; the landing sounds by itself
      if(!action.leap){
        const id=footstep(after),pan=after.steps%2?.13:-.13,gait=after.gait??'walk';
        // creeping is all but silent, only water still splashes
        if(gait==='sneak')add(id,{pan,gain:id==='stepWater'?.6:.16});
        else if(gait==='run'){add(id,{pan,gain:1.25});add(id,{pan:-pan,gain:1,delay:.17});}
        else add(id,{pan});
      }
      if(cell(after)?.kind==='gas')add('cough',{delay:.18,gain:.62,pan:-.08});
    }else if(action.bumpReason && action.bumpReason!=='combat_start'&&action.bumpReason!=='chunk_loading'){
      add('bump',{pan:0,gain:.75});
    }
  }else if(action.kind==='turn'){
    if(before.dir!==after.dir)add(cell(after)?.kind==='water'&&!isIced(after,after.floor,after.x,after.y)?'stepWater':onOak(after)?'stepOak':getLocationInfo(after).isOutdoors&&!after.relief?'stepSoil':'pivot',{gain:.42,pan:.08});
  }else if(action.kind==='interact'){
    // The rope, the cut steps and the leap off the overhang: hands and feet on the way, then the water.
    if(before.floor===3&&after.floor===3&&before.relief!==after.relief){
      if(before.relief==='top'&&swimming(after))add('diveSplash',{delay:.86,priority:5});
      else for(let i=0;i<4;i++)add('stepStone',{delay:.12+i*.42,gain:.62,pan:i%2?.2:-.2});
    }
    // and the key that takes one up or down the church's tower
    if((before.relief!==after.relief||before.climb!==after.climb)&&before.floor===after.floor&&(before.relief||after.relief)&&getLocationInfo(after).isOutdoors)
      for(let i=0;i<4;i++)add(onOak(before)||onOak(after)?'stepOak':'stepStone',{delay:.12+i*.36,gain:.62,pan:i%2?.2:-.2});
    const target=front(before),ft=getTile(before,target.x,target.y);
    switch(action.result){
      case 'door': add('gate',{position:target}); break;
      case 'secret':
        add('stoneSlide',{position:target});
        if(ft?.kind==='breachable_wall'&&after.world.breached&&!before.world.breached){
          add('bump',{position:target,delay:.19,gain:.82});
          add('bump',{position:target,delay:.43,gain:.65});
          add('stoneSlide',{position:target,delay:.42,gain:.45});
        }
        break;
      case 'stairs':
        if(before.floor===-1||after.floor===-1)add('gate',{gain:.5});
        else if(before.floor===-2||after.floor===-2)add('hatch',{gain:.82});
        add(footstep(after),{delay:.12,pan:-.1,gain:.72});
        add(footstep(after),{delay:.36,pan:.1,gain:.67});
        break;
      // wood taken from a fallen trunk is chopped, not rummaged for (docs/TOPENI.md)
      case 'loot':if(bagCount(after,'firewood')>bagCount(before,'firewood'))add('axeChop',{position:target});else add('rummage',{gain:.72});break;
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
        add(flail?'flailHeavySwing':'daggerSwing',{...near(-.17,2),gain:1.04});
        if(hit){
          // The local swing and thump are the player's tactile feedback;
          // the creature's reaction remains independently positional.
          add(flail?'flailBodyHit':weapon?'bladeBodyHit':'bodyBluntClose',{...near(-.04),delay:.18,gain:weight});
          // Only the actual armor-breaking combo gets a metallic onset;
          // beasts and spirits must never acquire imaginary armor.
          if(action.result==='combo'&&foe.conditions.includes('unbalanced')&&!foe.conditions.includes('blinded')&&foe.dnd.archetype==='humanoid'&&foe.ac>=12){
            add('metalParryClose',{...near(-.03,2),delay:.14,gain:.45});
          }else if(action.result==='crit'&&foe.dnd.archetype!=='undead'&&after.enemies.some(e=>e.id===foe.id&&!e.defeated)){
            add('bodyBluntClose',{...near(-.04,2),delay:.22,gain:.40});
          }
        }else if(trace.enemyDefended){
          if(foe.dnd.archetype==='humanoid'||foe.sprite==='fire_guardian')add(enemySounds(foe).defense,{...near(.06),delay:.16,gain:1.02});
          else{
            add('nearMissClose',{...near(.07,2),delay:.14,gain:.82});
            add(enemySounds(foe).step,{position,delay:.15,gain:.89,priority:1});
          }
        }else add('nearMissClose',{...near(.07,2),delay:.14,gain:.88});}
        break;
      case 'scribe_trip':
        if(before.actedThisRound.player)break;
        add('staffSweep',{...near(.12,2)});
        add(hit?'staffTripHit':'staffTripMiss',{...near(.04),delay:.17,gain:hit?weight:.94});
        if(!hit&&trace.enemyDefended)add(enemySounds(foe).step,{position,delay:.15,gain:.85,priority:1});
        break;
      case 'havel_guard':
        if(!before.actedThisRound.havel)add('shieldSet',{...near(-.16,2)});
        break;
      case 'player_smoke':
        if(bagCount(after,'smoke_pellet')<bagCount(before,'smoke_pellet'))add('smokeThrow',{...near(.09,2),delay:.04});
        break;
      case 'player_bandage':
        if(bagCount(after,'bandage')<bagCount(before,'bandage'))add('bandageWrap',{...near(-.05,2),gain:1.04});
        break;
      case 'player_torch':
        add('torchIgniteClose',{...near(.34,2)});
        break;
      case 'player_tactic':
        if(!before.actedThisRound.player){
          if(foe.dnd.archetype==='beast'){
            add('torchFlourish',{...near(.21,2)});
            if(action.result==='miss')add(enemySounds(foe).attack,{position,delay:.34,gain:.94,priority:1});
          }else if(foe.dnd.archetype==='undead'){
            add('prayerBreath',{...near(.02,2)});
          }else{
            // A close nonverbal appeal and a distinct actual outcome response,
            // not generic fabric rustling or invented spoken dialogue.
            add('parleyAppeal',{...near(0,2)});
            const response=action.result==='heal'?'parleyYield':action.result==='miss'?'parleyReject':'parleyHesitate';
            add(response,{position,delay:.78,gain:1.10,priority:2});
          }
        }
        break;
      case 'retreat':{
        const delay=trace.enemyAttack?.opportunity ? .38 : 0;
        if(after.x!==before.x||after.y!==before.y){
          add(footstep(after),{...near(-.12,2),gain:1.01,delay});
          add(footstep(after),{...near(.10,2),gain:.87,delay:delay+.20});
        }else add('cloth',{...near(0,2),gain:.85,delay});
        break;
      }
    }
    const foeAfter=after.enemies.find(e=>e.id===foe.id);
    const voices=enemySounds(foe);
    if(foeAfter?.defeated&&!foe.defeated){
      if(foeAfter.fled){
        if(foe.dnd.archetype==='undead')add('ghostFade',{delay:.46,position,gain:.60});
        else{
          add(voices.step,{delay:.38,position,gain:.93});
          add(voices.step,{delay:.68,position,gain:.68});
        }
      }else if(foeAfter.spared){
        add('cloth',{delay:.26,position,gain:.80});
        add(voices.step,{delay:.95,position,gain:.78});
      }else{
        add(voices.death,{delay:.27,position,gain:1.08,priority:2});
        add(voices.fall,{delay:deathImpact(foe),position:{...position,z:.16},gain:1.14,priority:2});
      }
    }else if(foeAfter&&foeAfter.hp<foe.hp&&foeAfter.moraleState!=='fleeing'){
      // A real injury (including a fire/sacred tactic or bleeding tick) not
      // merely a combo notification or successful non-damaging trip.
      add(voices.pain,{delay:.25,position,gain:weight*1.14,priority:2});
    }
    if(foeAfter&&!foeAfter.defeated&&foeAfter.moraleState==='surrendering'&&foe.moraleState!=='surrendering'&&action.action!=='player_tactic')
      add('parleyYield',{position,delay:.66,gain:.95,priority:2});
    if(trace.enemyAttack){
      const answer=action.action==='player_tactic'&&foe.dnd.archetype==='humanoid'?1.05:.39;
      enemyAttackCues(add,trace.enemyAttack,trace.enemyAttack.opportunity ? .04 : answer,false,modelAudible(visualActors,trace.enemyAttack.enemy.id));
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
    else if(a.kind==='stove'&&before.monastery.stove!==after.monastery.stove){
      // wood being moved rustles; lighting is three strikes of steel on flint, then the fire takes
      if(a.op==='light'){add('flintStrike',{position:pos});add('torchIgnition',{delay:.85,gain:.62,position:pos});}
      else add('rummage',{gain:.45,position:pos});
    }
  }else if(action.kind==='bandage_oob'){
    if(bagCount(after,'bandage')<bagCount(before,'bandage'))add('bandageWrap',{...near(-.08,2)});
  }else if(action.kind==='sling'){
    if(bagCount(after,'cave_stone')<bagCount(before,'cave_stone')){
      const foe=before.enemies.find(e=>e.id===action.target.id),now=after.enemies.find(e=>e.id===action.target.id);
      const position={x:action.target.x,y:action.target.y,z:.8},contact=.19+action.target.distance*.035;
      // Existing leather/cloth and swish Foley layered with a positional
      // physical impact. Creature reaction follows actual resolved damage.
      add('cloth',{...near(-.23,1),gain:.35});add('weaponMiss',{...near(-.18,2),delay:.055,gain:.62});
      if(action.result==='miss')add('bump',{position:{...position,z:.2},delay:contact,gain:.57});
      else if(foe){
        const voice=enemySounds(foe);
        add(foe.sprite==='stone_giant'?'giantHit':foe.sprite==='fire_guardian'?'metalParryClose':foe.dnd.archetype==='undead'?'spiritClose':'bodyBluntClose',{position,delay:contact,gain:.87,priority:2});
        if(now?.defeated){add(voice.death,{position,delay:contact+.085,gain:1.04,priority:2});add(voice.fall,{position:{...position,z:.18},delay:Math.max(contact+.29,deathImpact(foe)),gain:1.05,priority:2});}
        else if(now&&now.hp<foe.hp)add(voice.pain,{position,delay:contact+.07,gain:.9,priority:2});
      }
    }
  }else if(action.kind==='camp_rest'){
    add('cloth',{...near(0,1),gain:.45});add('rummage',{...near(.12,1),delay:.18,gain:.42});
  }else if(action.kind==='gear'){
    const a=fireInReach(after),b=fireInReach(before);
    if(a&&(!b||a.stage!==b.stage||a.burnUntil!==b.burnUntil)){
      const position={x:a.x,y:a.y,z:.2};
      if(!b||!fireRemaining(before,b)&&fireRemaining(after,a))add('torchIgniteClose',{position,gain:.85});
      else add('rummage',{position,gain:.65});
    }
    else if(after.torchFuel>0&&(before.torchFuel===0||torchCount(after)<torchCount(before)))add('torchIgniteClose',{...near(.34,2)});
    else if(before.bag!==after.bag)add('cloth',{gain:.6});
  }else if(action.kind==='container_take'){
    add(action.tookLoot?'rummage':'cloth',{gain:.62});
  }else if(action.kind==='smoke_oob'){
    if(bagCount(after,'smoke_pellet')<bagCount(before,'smoke_pellet'))add('smokeThrow',{...near(.09,2)});
  }else if(action.kind==='torch'){
    if(after.torchFuel>0&&(before.torchFuel===0||torchCount(after)<torchCount(before)))add('torchIgniteClose',{...near(.34,2)});
  }else if(action.kind==='chalk'){
    if(cell(before)?.chalkMark!==cell(after)?.chalkMark)add('chalk',{pan:.05});
  }else if(action.kind==='cat'){
    const foe=action.enemyId?after.enemies.find(e=>e.id===action.enemyId)??before.enemies.find(e=>e.id===action.enemyId):undefined;
    const there=foe?{position:{x:foe.x,y:foe.y,z:.4}}:near(.1,2);
    if(action.sound==='lever')add('gate',{position:action.at&&{...action.at,z:.4},gain:1.1});
    else if(action.sound==='thing')add('cloth',{...near(.05,2)});
    else if(action.sound==='warn')add('catHiss',{...near(.12,2),priority:2});
    else if(action.sound==='swipe')add('catSwipe',{...there,delay:.16,priority:1});
    else if(action.sound==='eyes'){add('catHiss',{...near(.1,2),gain:.8});add('catSwipe',{...there,delay:.24,priority:2});if(foe)add(enemySounds(foe).pain,{...there,delay:.36,gain:.9,priority:2});}
    else if(action.sound==='roar')add('catRoar',{...near(.05,3),priority:3});
    else if(action.sound==='giant')add('catGiant',{...near(0,3),priority:3});
    else if(action.sound==='still'||action.sound==='glow'||action.sound==='become')add('catStare',{...near(0,2),priority:2});
    else if(action.sound==='scout'||action.sound==='end'||action.sound==='read')add('catPurr',{...near(.1,1),gain:action.sound==='end'?.6:.9});
  }else if(action.kind==='realtime_combat'){
    const foe=action.enemyId?before.enemies.find(e=>e.id===action.enemyId):undefined;
    const foeAfter=action.enemyId?after.enemies.find(e=>e.id===action.enemyId):undefined;
    const position=foe?{x:foe.x,y:foe.y,z:.85}:undefined;
    if(action.sub==='player_swing'){
      const weapon=before.party.havel.gear.weapon;
      const flail=weapon&&itemDef(weapon).swing==='flail';
      add(flail?'flailHeavySwing':'daggerSwing',{...near(-.16,2),gain:1.0});
      const hit=action.result==='hit'||action.result==='crit'||action.result==='combo';
      const weight=action.result==='crit'||action.result==='combo'?1.1:1;
      if(hit){
        add(flail?'flailBodyHit':weapon?'bladeBodyHit':'bodyBluntClose',{...near(-.04),delay:.06,gain:weight});
        if(action.result==='combo')add('metalParryClose',{...near(-.03,2),delay:.04,gain:.48});
        if(foe&&foeAfter&&position){
          const voices=enemySounds(foe);
          if(foeAfter.defeated&&!foe.defeated&&!foeAfter.fled&&!foeAfter.spared){
            add(voices.death,{delay:.12,position,gain:1.08,priority:2});
            add(voices.fall,{delay:deathImpact(foe),position:{...position,z:.16},gain:1.12,priority:2});
          }else if(foeAfter.hp<foe.hp&&!foeAfter.fled&&foeAfter.moraleState!=='fleeing'){
            add(voices.pain,{delay:.10,position,gain:weight*1.12,priority:2});
          }
        }
      }else if(trace.enemyDefended&&foe&&position){
        add(enemySounds(foe).defense,{...near(.06),delay:.08,gain:.96});
      }else{
        add('nearMissClose',{...near(.06,2),delay:.08,gain:.78});
      }
    }else if(action.sub==='stone_hit'){
      // the knock of the stone is heard from its flight; here only how the struck one takes it
      if(foe&&foeAfter&&position){
        const voices=enemySounds(foe);
        if(foeAfter.defeated&&!foe.defeated){
          add(voices.death,{delay:.12,position,gain:1.05,priority:2});
          add(voices.fall,{delay:deathImpact(foe),position:{...position,z:.16},gain:1.1,priority:2});
        }else if(foeAfter.hp<foe.hp&&foeAfter.moraleState!=='fleeing'){
          add(voices.pain,{delay:.06,position,gain:.95,priority:2});
        }
      }
    }else if(action.sub==='enemy_strike'){
      if(foe&&position&&foe.sprite!=='stone_giant'&&(action.result==='parried'||action.result==='dodged')){
        const voice=enemySounds(foe),intent=foe.intents[foe.intentIndex%foe.intents.length]?.kind??'heavy';
        add(voice.attack,{position,gain:1.02,priority:2});add(voice.lunge,{position:{...position,z:.16},gain:.72,priority:1});
        const swing=enemyWeaponSwing(foe,intent);if(swing)add(swing,{position,delay:.035,gain:.86});
      }
      if(action.result==='parried'){
        add('shieldBlock',{...near(-.14,3),gain:1.12});
        add('metalParryClose',{...near(-.06,3),delay:.03,gain:1.08});
        if(foe&&position)add(enemySounds(foe).pain,{delay:.14,position,gain:.95,priority:2});
      }else if(action.result==='dodged'){
        add('nearMissClose',{...near(.04,2),gain:.96});
      }else if(trace.enemyAttack){
        enemyAttackCues(add,trace.enemyAttack,0,false,modelAudible(visualActors,trace.enemyAttack.enemy.id),true);
      }
    }else if(action.sub==='scribe_action'){
      const sa=action.scribeAction;
      if(sa==='scribe_trip'){
        add('staffSweep',{...near(.12,2)});
        const hit=action.result==='combo'||action.result==='hit';
        add(hit?'staffTripHit':'staffTripMiss',{...near(.04),delay:.12,gain:hit?1.05:.9});
      }else if(sa==='player_smoke'){
        add('smokeThrow',{...near(.09,2)});
      }else if(sa==='player_bandage'){
        add('bandageWrap',{...near(-.05,2),gain:1.04});
      }else if(sa==='player_torch'){
        add('torchIgniteClose',{...near(.34,2)});
      }else if(sa?.startsWith('spell_')){
        add('prayerBreath',{...near(.02,2)});
        if(foe&&foeAfter?.defeated&&!foe.defeated&&position){
          const voices=enemySounds(foe);
          add(voices.death,{delay:.14,position,gain:1.05,priority:2});
          add(voices.fall,{delay:deathImpact(foe),position:{...position,z:.16},gain:1.1,priority:2});
        }
      }else if(sa==='player_tactic'&&foe&&position){
        if(foe.dnd.archetype==='beast')add('torchFlourish',{...near(.21,2)});
        else if(foe.dnd.archetype==='undead')add('prayerBreath',{...near(.02,2)});
        else{
          add('parleyAppeal',{...near(0,2)});
          const response=action.result==='heal'?'parleyYield':action.result==='miss'?'parleyReject':'parleyHesitate';
          add(response,{position,delay:.52,gain:1.06,priority:2});
        }
        if(foeAfter?.defeated&&!foe.defeated){
          const voices=enemySounds(foe);
          if(!foeAfter.fled&&!foeAfter.spared){
            add(voices.death,{delay:.14,position,gain:1.05,priority:2});
            add(voices.fall,{delay:deathImpact(foe),position:{...position,z:.16},gain:1.1,priority:2});
          }
        }
      }
    }
  }
  // Real map walking, including successful gate actions and combat reinforcements.
  // a stone thrown by turns moves the world like a shot of the sling; in real time nothing has moved with it
  const thrown=action.kind==='realtime_combat'&&action.sub==='stone_hit'||action.kind==='stone_noise';
  if(action.kind==='move'&&action.moved||action.kind==='interact'||action.kind==='smoke_oob'||action.kind==='combat'||action.kind==='sling'||action.kind==='camp_rest'||action.kind==='ranged_wait'||thrown){
    for(const [index,moving] of roamingEnemies(before,after).entries()){
      // When the real 3D model is present its individual planted steps own this audio.
      // Retain original single step for the 2D asset fallback.
      if(modelAudible(visualActors,moving.id))continue;
      const watery=getTile(after,moving.x,moving.y)?.kind==='water',walls=acousticObstruction(after,moving);
      if(walls&&Math.hypot(moving.x-after.x,moving.y-after.y)>6)continue;
      const obstruction=occlusionProfile(walls),delay=(action.kind==='combat' ? .74 : action.kind==='interact' ? .20 : .055)+Math.min(.18,index*.035);
      const position={x:moving.x,y:moving.y,z:.20};
      add(enemySounds(moving).step,{delay,position,gain:.96*obstruction.gain,lowpass:obstruction.lowpass,priority:0});
      if(watery&&moving.dnd.archetype!=='undead')add('stepWater',{delay:delay+.025,position,gain:.48*obstruction.gain,lowpass:obstruction.lowpass,priority:0});
    }
  }
  const newcomer=!before.activeEnemyId&&(action.kind==='move'||action.kind==='interact'||action.kind==='smoke_oob'||action.kind==='sling'||action.kind==='camp_rest'||action.kind==='ranged_wait'||thrown)
    ?after.enemies.find(e=>e.id===after.activeEnemyId)??trace.enemyAttack?.enemy:undefined;
  if(newcomer&&newcomer.floor===after.floor){
    const offset=action.kind==='move'&&action.moved ? .09 : action.kind==='interact' ? .16 : 0;
    if(newcomer.sprite!=='stone_giant')add(enemySounds(newcomer).alert,{delay:offset,position:{x:newcomer.x,y:newcomer.y},gain:1.12,priority:2});
    if(trace.enemyAttack)enemyAttackCues(add,trace.enemyAttack,offset+.28+modelApproachDelay(before,after,trace.enemyAttack.enemy.id,visualActors),true,modelAudible(visualActors,trace.enemyAttack.enemy.id));
  }
  if(before.floor===after.floor){
    for(const giant of after.enemies)if(giant.sprite==='stone_giant'&&giant.floor===after.floor&&giant.roam?.giantProvoked&&before.enemies.some(e=>e.id===giant.id&&!e.roam?.giantProvoked)){
      add('giantWake',{position:{x:giant.x,y:giant.y,z:1.8},gain:1,priority:3});
    }
    for(const e of explorationSignals(after)){
      const foe=after.enemies.find(o=>o.id===e.enemyId);
      if(!foe||e.enemyId===newcomer?.id||Math.abs(e.x-after.x)+Math.abs(e.y-after.y)>8)continue;
      if(e.kind==='retreat')continue; // actual retreat steps have already been mapped
      if(e.kind==='aid'&&trace.enemyAttack?.enemy.id===e.enemyId&&trace.enemyAttack.intent==='howl')continue;
      const o=occlusionProfile(acousticObstruction(after,e));
      add(enemySounds(foe).alert,{position:{x:e.x,y:e.y,z:.85},gain:(e.kind==='suspicious' ? .78 : 1.0)*o.gain,lowpass:o.lowpass,delay:action.kind==='combat' ? .8 : .12,priority:2});
    }
  }
  if(before.torchFuel>0&&after.torchFuel===0&&after.floor>0)add('extinguish',{delay:.15,pan:.42});
  const stress=somaticStress(after);
  if(stress>0&&(action.kind==='move'&&action.moved||action.kind==='combat'&&after.nextLogId>before.nextLogId)
    &&(somaticStress(before)===0||(action.kind==='move'?after.steps:after.nextLogId)%4===0)){
    add('breath',{...near(0,0),delay:.95,gain:.24+.24*stress});
  }
  trace.spiderSupport?.forEach((attack,i)=>enemyAttackCues(add,attack,.68+i*.26,false,modelAudible(visualActors,attack.enemy.id)));
  cues.push(...deriveEnemyRetreatCues(before,after));
  return cues;
}

 /** Drops that have just struck the water under a tap. Heard close by, muffled round a corner. */
export function dripCues(state:GameState,splashes:readonly DripSplash[]):SoundCue[]{
 if(state.mode!=='playing')return [];
 const out:SoundCue[]=[];
 for(const d of splashes){
  const dist=Math.hypot(d.at.x-state.x,d.at.y-state.y);if(dist>4)continue;
  const walls=acousticObstruction(state,d.tile);if(walls>1)continue;
  const o=occlusionProfile(walls);
  out.push({id:'dripBasin',position:{x:d.at.x,y:d.at.y,z:.35},gain:(1-dist/5)*o.gain,lowpass:o.lowpass,priority:0});
 }
 return out;
}

/** Confirmed ground contact / spectral movement pulse. Sources follow real
 * fractional world position, while obstruction uses the corresponding map tile. */
export function actorContactCues(state:GameState,contacts:readonly ActorContact[]):SoundCue[]{
 if(state.mode!=='playing')return [];
 const out:SoundCue[]=[],count=new Map<string,number>();
 for(const c of contacts){
  const enemy=state.enemies.find(e=>e.id===c.enemyId&&!e.defeated&&e.hp>0&&e.floor===state.floor);
  if(!enemy)continue;
  const pos={x:c.x/3-.5,y:c.z/3-.5,z:c.kind==='glide'?.33:.075};
  const dist=Math.hypot(pos.x-state.x,pos.y-state.y);if(dist>8)continue;
  const tile={x:Math.floor(c.x/3),y:Math.floor(c.z/3)},walls=acousticObstruction(state,tile);
  if(walls&&dist>6)continue;
  const o=occlusionProfile(walls),approach=.88+.16*Math.max(0,1-dist/3);
  const number=count.get(c.enemyId)??0;count.set(c.enemyId,number+1);
  // A diagonal pair of short paw impacts remains spatially distinct; no
  // overlapping full multi-step recordings on every animated contact.
  const shape=c.kind==='spider'?(enemy.sprite==='spider_mother'?.58:.36):c.kind==='paw'?(c.motion==='turn'?.42:.65):c.kind==='glide'?(c.motion==='turn'?.36:.74):c.motion==='turn'?.57:.94;
  const delay=Math.min(.09,number*(c.kind==='paw'?.018:.045));
  const id=c.kind==='spider'?'spiderTarsus':c.kind==='paw'?(enemySoundId(enemy)==='dog'?'dogPaws':'wolfPawContact'):c.kind==='glide'?'wraithGlide':c.kind==='rat'?'ratSkitter':c.kind==='snake'?'snakeSlide':c.kind==='toad'?'toadHop':'enemyBootStep';
  out.push({id,position:pos,gain:approach*shape*o.gain,lowpass:o.lowpass,delay,priority:1});
  if(c.kind!=='glide'&&getTile(state,tile.x,tile.y)?.kind==='water')out.push({id:'stepWater',position:pos,gain:.39*shape*o.gain,lowpass:o.lowpass,delay:delay+.015,priority:0});
 }
 return out;
}
/** Backward-compatible test helper for Vít's original motion contacts. */
export function vitFootfallCues(state:GameState,falls:readonly VitFootfall[]):SoundCue[]{
 return actorContactCues(state,falls.map(f=>({enemyId:'smuggler_vit',x:f.foot.x,z:f.foot.z,kind:'boot',motion:f.kind})));
}
