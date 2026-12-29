import test from 'node:test';
import assert from 'node:assert/strict';
import {canRelight,setFrost,createMonasteryVisit,extinguishTorch,canExtinguishTorch,getContextualInteractLabel,interactDungeon,moveParty,relightTorch,tickDive,tickPonds,toggleDive} from './engine';
import {PLAN,PRECINCT,onMap} from './precinctData';
import {PONDS,WADE,depthAt,fullPonds,pondAt,wadeable,type PondState} from './ponds';
import {DIVE_DRAIN,ICE_HOLES,SUNKEN,deepAt,frozenPond,maxBreath,onIce,pondsFreeze,sunkenAt,swimming} from './swim';
import {STORAGE_KEY,loadExpeditionState,saveExpeditionState} from './saveState';
import {castSpell,spellBlocker} from './spells';
import {footstep} from './audio/events';
import {isFreeTileWalkable,isPartyTileWalkable} from './freeLook';
import {createRealtimeCombatRuntime,setShieldBlock,startChargeAttack,stepRealtimeCombat} from './realtimeCombat';
import {torchBlocker} from './torchSystem';
import {bagCount,changeBag} from './inventory';
import type {GameState} from './types';

const storage=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const at=(x:number,y:number,dir:0|1|2|3):GameState=>({...createMonasteryVisit(),floor:PRECINCT,...onMap(x,y),dir});
const drained=(...pond:number[]):PondState=>{const s=fullPonds();return {open:s.open,level:s.level.map((l,i)=>pond.includes(i)?PONDS[i].bed:l)};};
const deepSq=(s:GameState,px:number,py:number)=>{const p=onMap(px,py);return deepAt(s,p.x,p.y);};
/** A square of the carp pond with shallow water west of it. */
function shore():{px:number;py:number}{
 const s=at(-28,-8,1);
 for(let px=PONDS[2].x;px<PONDS[2].x+PONDS[2].w;px++)if(deepSq(s,px,-8))return {px:px-1,py:-8};
 throw new Error('no deep water in the row');
}
const logHas=(s:GameState,text:string)=>s.logs.some(l=>l.text.includes(text));

test('Every deep square of a pond lies under its ice, except the two holes cut in it',()=>{
 let deep=0;
 for(let px=-40;px<=0;px++)for(let py=-20;py<=0;py++)if(!wadeable(undefined,px,py)){
  deep++;const p=onMap(px,py);
  assert.ok(pondAt(px+.5,py+.5),'square '+px+','+py);
  assert.equal(onIce({floor:PRECINCT,frost:true},p.x,p.y),!ICE_HOLES.some(h=>h.px===px&&h.py===py));
  assert.equal(onIce({floor:PRECINCT},p.x,p.y),false,'no frost, no ice');
 }
 assert.ok(deep>10);
 assert.equal(frozenPond(undefined,2),true);assert.equal(frozenPond(drained(2),2),false,'a let-out pond has no sheet to walk on');
});

test('Deep water is swum: the party goes in from the shallows, and comes out again',()=>{
 const {px,py}=shore();let s=at(px,py,1);
 assert.equal(swimming(s),false);
 const into=moveParty(s,'forward');
 assert.equal(into.moved,true,into.bumpReason);assert.equal(into.steppedWater,true);s=into.state;
 assert.equal(swimming(s),true);assert.ok(logHas(s,'Plaveš'));assert.equal(footstep(s),'stepWater');
 assert.equal(isPartyTileWalkable(s,s.x,s.y),true);
 assert.equal(isFreeTileWalkable(s,s.x,s.y),false,'enemies and the cat stay out');
 const back=moveParty(s,'backward').state;assert.equal(swimming(back),false);assert.ok(logHas(back,'dno pod nohama'));
});

test('In winter the full pond is walked over; when it is let out the ice gives way and one swims',()=>{
 const {px,py}=shore();let s:GameState={...at(px,py,1),frost:true,ponds:fullPonds()};
 s=moveParty(s,'forward').state;
 assert.equal(swimming(s),false);assert.equal(footstep(s)==='stepWater',false);
 assert.equal(toggleDive(s),s,'nothing to dive into');
 // the gate to the river opens: the water sinks under the ice
 s={...s,ponds:{open:[false,false,false,true],level:[...s.ponds!.level]}};
 for(let i=0;i<20&&!swimming(s);i++)s=tickPonds(s,.5);
 assert.equal(swimming(s),true);assert.ok(logHas(s,'Led pod tebou praskl'));
});

test('Diving: the torch goes out, the breath runs down and throws you up, and it never kills',()=>{
 const {px,py}=shore();let s=moveParty(at(px,py,1),'forward').state;
 s={...s,torchFuel:60,mode:'playing'};
 const hp=s.party.player.hp;
 s=toggleDive(s);
 assert.ok(s.dive);assert.equal(s.dive!.air,maxBreath(s));assert.equal(s.torchFuel,0);assert.equal(s.torchReserve,60,'the fuel is kept');
 assert.ok(torchBlocker(s),'nothing is lit in the water');
 let t=tickDive(s,.5);assert.equal(t.dive!.air,s.dive!.air-.5);assert.equal(t.party,s.party,'the countdown copies nothing');
 for(let i=0;i<200&&t.dive;i++)t=tickDive(t,.5);
 assert.equal(t.dive,undefined);assert.equal(t.party.player.hp,Math.max(1,hp-3));assert.ok(logHas(t,'Došel ti dech'));
 const weak=toggleDive({...s,dive:undefined,party:{...s.party,player:{...s.party.player,hp:1}}});
 let w=weak;for(let i=0;i<200&&w.dive;i++)w=tickDive(w,.5);assert.equal(w.party.player.hp,1);
 assert.equal(toggleDive(s).dive,undefined,'the same key brings one up');
 // walking out ends the dive by itself
 assert.equal(moveParty(s,'backward').state.dive,undefined);
});

test('Lux shines in the water, Glacies is not cast by a swimmer',()=>{
 const {px,py}=shore();let s=moveParty(at(px,py,1),'forward').state;
 s={...s,calm:100};
 assert.equal(spellBlocker(s,'lux'),null);
 assert.ok(spellBlocker(s,'glacies'));
 const lit=castSpell(toggleDive(s),'lux');
 assert.ok(lit.lux!>0);
});

test('On the bottom lie three finds: under water or on a drained bed, each only once',()=>{
 for(const f of SUNKEN){
  const i=pondAt(f.px+.5,f.py+.5)?.index;
  assert.ok(i!==undefined,f.id);assert.ok(depthAt(undefined,f.px+.5,f.py+.5)>WADE,f.id+' must need a dive when the pond is full');
  const p=onMap(f.px,f.py),full:GameState={...at(f.px,f.py,0),ponds:fullPonds()};
  assert.equal(sunkenAt(full,p.x,p.y)?.id,f.id);assert.equal(swimming(full),true);
  assert.equal(getContextualInteractLabel(full),'Na dně se něco leskne');
  assert.equal(interactDungeon(full).state.sunk,undefined,'not from the surface');
  const under=toggleDive(full);
  assert.equal(getContextualInteractLabel(under),`Vytáhnout ${f.label}`);
  const got=interactDungeon(under).state;
  assert.deepEqual(got.sunk,[f.id]);
  const item=f.items[0];
  if(item.item==='grose')assert.equal(got.grose,under.grose+item.amount);else assert.equal(bagCount(got,item.item),bagCount(under,item.item)+item.amount);
  assert.equal(sunkenAt(got,p.x,p.y),undefined);
  const dry:GameState={...at(f.px,f.py,0),ponds:drained(i!,...(i!<2?[2]:[]),...(i!<1?[1]:[]))};
  assert.equal(swimming(dry),false);assert.equal(getContextualInteractLabel(dry),`Vytáhnout ${f.label}`);
  // under the ice of a full pond nothing can be had
  assert.equal(interactDungeon({...full,frost:true}).state.sunk,undefined);
 }
});

test('A swimmer neither strikes nor raises a shield, and the water takes his strength',()=>{
 const {px,py}=shore();const s=moveParty(at(px,py,1),'forward').state;
 const rt=createRealtimeCombatRuntime(s);
 assert.equal(startChargeAttack(rt,s),false);
 setShieldBlock(rt,s,true);assert.equal(rt.player.blocking,false);
 const before=rt.player.stamina,idle={onPlayerSwingImpact(){},onEnemyStrikeImpact(){},onEnemyBleed(){},onConditionExpire(){},onEnemyFled(){},onEnemyTileMoved(){},onDeathSaveTick(){}};
 stepRealtimeCombat(rt,toggleDive(s),s.x+.5,s.y+.5,0,.05,()=>true,idle);
 assert.ok(Math.abs(before-rt.player.stamina-DIVE_DRAIN*.05)<1e-9);
});

test('The torch is put out and lit anywhere: in the house, on the grounds and in the dungeon',()=>{
 for(const floor of [-1,PRECINCT,2] as const){
  let s:GameState={...at(-5,-5,0),floor,mode:'playing',torchFuel:50,...(floor===2?{x:createMonasteryVisit().x,y:createMonasteryVisit().y}:{})};
  assert.equal(canExtinguishTorch(s),true,'floor '+floor);
  s=extinguishTorch(s);assert.equal(s.torchFuel,0);assert.equal(s.torchReserve,50);
  changeBag(s,'flint_steel',bagCount(s,'flint_steel')?0:1);
  assert.equal(canRelight(s),true,'floor '+floor+': '+torchBlocker(s));
  assert.equal(relightTorch(s).torchFuel,50);
 }
});

test('A save made under water comes back at the surface, where it was; finds stay taken',()=>storage(m=>{
 const {px,py}=shore();let s=moveParty(at(px,py,1),'forward').state;
 s={...toggleDive(s),expeditionId:'swim',sunk:['mesec'],frost:false};
 assert.equal(saveExpeditionState(s),true);assert.ok(m.get(STORAGE_KEY));
 const back=loadExpeditionState()!;
 assert.equal(back.dive,undefined);assert.deepEqual(back.sunk,['mesec']);
 assert.deepEqual([back.x,back.y],[s.x,s.y],'a swimmer is not thrown on the bank');
}));

test('The ponds freeze only in a winter frost; a thaw lets the party into the full pond',()=>{
 assert.equal(pondsFreeze(true,-3),true);assert.equal(pondsFreeze(true,0),true);
 assert.equal(pondsFreeze(true,1),false,'a winter thaw');assert.equal(pondsFreeze(false,-5),false);
 assert.equal(pondsFreeze(true,null),true,'no temperature, the calendar decides');
 assert.equal(pondsFreeze(true,null,false),false,'no temperature, a thawed pond stays thawed');
 const {px,py}=shore();let s:GameState={...at(px,py,1),mode:'playing',frost:true,ponds:fullPonds()};
 s=moveParty(s,'forward').state;assert.equal(swimming(s),false,'on the ice');
 const thaw=setFrost(s,false);
 assert.equal(swimming(thaw),true);assert.ok(logHas(thaw,'Led pod tebou povolil'));
 const again=setFrost(toggleDive(thaw),true);
 assert.equal(swimming(again),false);assert.equal(again.dive,undefined);assert.ok(logHas(again,'Hladina zamrzla'));
 assert.equal(setFrost(again,true),again,'nothing changes, nothing is copied');
});
