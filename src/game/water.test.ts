import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createInitialGameState,descendWell,interactDungeon,moveParty,performCombatAction,combatActionBlocker,resolveRealtimeScribeAction,cloneState,appendLog,isPassable,getContextualInteractLabel} from './engine';
import {performFireAction,fireActionBlocker,BOIL_FUEL} from './caveFireActions';
import {fireInReach,firePlacementBlocker,fireRemaining,effectiveLight,LUX_LIGHT} from './caveFire';
import {applySurvivalEffort,survivalStatus,thirstLabel,wearFloor,STARVATION_INTERVAL,THIRST_STAGES,WEAR_LOG} from './survival';
import {partyHurts,wearCause} from './hurt';
import {BASINS,RAW_CALM,SIP_THIRST,SKIN_SIPS,WELL_EXIT,drink,drinkBlocker,fillSkin,sips,skinOf,waterSource} from './water';
import {castSpell,speak,spellBlocker,waterAhead,isIced,LUX_STEPS,ICE_STEPS,SPELLS} from './spells';
import {GALLERY,GALLERY_BLUEPRINT,GALLERY_PLAN,installGallery} from './galleryData';
import {buildFloorFromBlueprint} from './mapBlueprints';
import {INFILL_PLACEMENTS} from './staticInfill';
import {PRECINCT,onMap} from './precinctData';
import {loadExpeditionState,saveExpeditionState,getSaveIssue} from './saveState';
import {applySaveFile,readSaveFile} from './saveFile';
import {getTile,patchTile} from './world/worldStore';
import {createEnemyPreset} from './enemyCatalog';
import type {Direction,GameState} from './types';

const VEC=[[0,-1],[1,0],[0,1],[-1,0]] as const;
function cellar():GameState{const s=createInitialGameState(1465,true);s.enemies=[];s.calm=80;return s;}
function cave():GameState{
 const s=cellar();s.floor=3;s.world.breached=true;s.x=7;s.y=26;s.dir=0;s.torchFuel=100;
 s.bag={wooden_stick:8,dry_moss:2,cave_stone:8,animal_hide:2,flint_steel:1,kettle:1};
 return s;
}
function hearth(s:GameState):GameState{
 for(let y=-15;y<-1;y++)for(let x=2;x<14;x++)for(let d=0;d<4;d++){
  s.x=x;s.y=y;s.dir=d as Direction;
  if(getTile(s,x,y)?.kind==='floor'&&!firePlacementBlocker(s))return performFireAction(performFireAction(s,'build'),'upgrade');
 }
 throw new Error('no room for a fire');
}
/** The plan of the garden: stand north of the garden well and face it. */
function atGardenWell():GameState{
 const s=cellar(),p=onMap(0,11);s.floor=PRECINCT;s.x=p.x;s.y=p.y;s.dir=2;return s;
}
const storage=(fn:()=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn();}finally{if(old===undefined)delete g.window;else g.window=old;}
};

test('each basin is on open floor, faces a wall and fills the skin with raw water',()=>{
 const s=cellar();installGallery(s);
 assert.equal(new Set(BASINS.map(b=>b.floor)).size,BASINS.length);
 for(const b of BASINS){
  const at={...cloneState(s),floor:b.floor,x:b.x,y:b.y,dir:b.dir},[dx,dy]=VEC[b.dir];
  assert.ok(isPassable(at.floors[b.floor].tiles[b.y][b.x]),`floor ${b.floor}: stand`);
  assert.equal(at.floors[b.floor].tiles[b.y+dy][b.x+dx].kind,'wall',`floor ${b.floor}: wall`);
  assert.equal(waterSource(at),'basin');
  assert.equal(getContextualInteractLabel(at),`Naplnit měch (0/${SKIN_SIPS})`);
  const full=interactDungeon(at).state;
  assert.deepEqual(skinOf(full),{raw:SKIN_SIPS,boiled:0,holy:0});
 }
});

test('thirst grows only in the cave, a sip quenches it and raw water costs calm',()=>{
 const up=cellar();applySurvivalEffort(up,'step');assert.equal(survivalStatus(up).thirst??0,0);
 let s=cave();applySurvivalEffort(s,'step');assert.ok(survivalStatus(s).thirst!>0);
 s.survival!.thirst=60;s=fillSkin(s,'pool');s.water={raw:2,boiled:1,holy:0};
 const raw=drink(s,'raw');
 assert.equal(survivalStatus(raw).thirst,60-SIP_THIRST);assert.equal(raw.calm,s.calm-RAW_CALM);assert.equal(sips(raw),2);
 const boiled=drink(s,'boiled');assert.equal(boiled.calm,s.calm);
 assert.equal(drink(s,'holy'),s);
 s.survival!.thirst=0;assert.equal(drinkBlocker(s,'raw'),'Družina nemá žízeň');
});

test('a parched party loses a point every 24 actions and never falls below half of full health',()=>{
 assert.equal(STARVATION_INTERVAL,24);
 const s=cave();s.survival={hunger:0,fatigue:0,starvationTicks:0,thirst:THIRST_STAGES.parched};
 const {havel}=s.party;havel.hp=havel.maxHp;
 for(let i=0;i<STARVATION_INTERVAL-1;i++)assert.deepEqual(applySurvivalEffort(s,'step').filter(m=>m===WEAR_LOG.thirst),[]);
 assert.equal(havel.hp,havel.maxHp);
 assert.ok(applySurvivalEffort(s,'step').includes(WEAR_LOG.thirst));assert.equal(havel.hp,havel.maxHp-1);
 for(let i=0;i<STARVATION_INTERVAL*100;i++)applySurvivalEffort(s,'step');
 assert.equal(havel.hp,wearFloor(havel));assert.ok(havel.hp*2>=havel.maxHp);
 havel.hp=1;for(let i=0;i<STARVATION_INTERVAL*3;i++)applySurvivalEffort(s,'step');
 assert.equal(havel.hp,1,'one already below half is left alone, neither healed nor hurt');
});
test('thirst is told in six stages and warns before it takes anything',()=>{
 assert.deepEqual([0,24.875,25,45,65,80,95].map(thirstLabel),['Napitá','Napitá','Sucho v ústech','Žízeň','Velká žízeň','Trýznivá žízeň','Vyprahlost']);
 const s=cave(),told:string[]=[];let hp=s.party.player.hp;
 // the party eats on the way, so that only thirst is at work
 while((survivalStatus(s).thirst??0)<THIRST_STAGES.parched){told.push(...applySurvivalEffort(s,'step'));s.survival!.hunger=0;}
 assert.equal(s.party.player.hp,hp);
 assert.equal(told.filter(m=>/trýznivá/i.test(m)).length,1);assert.equal(told.filter(m=>m.startsWith('Družina má žízeň')).length,1);
});
test('the screen names thirst as the cause of a lost point, but not when something else struck too',()=>{
 const s=cave();s.survival={hunger:0,fatigue:0,starvationTicks:0,thirst:100,parched:STARVATION_INTERVAL-1};
 const next=cloneState(s);for(const m of applySurvivalEffort(next,'step'))appendLog(next,'warning',m);
 assert.equal(partyHurts(s,next).length,2);assert.deepEqual(wearCause(s,next),{title:'Žízeň',advice:'napijte se'});
 next.party.player.hp-=3;assert.equal(wearCause(s,next),undefined);
 assert.equal(wearCause(next,cloneState(next)),undefined);
});

test('boiling needs the kettle, raw water and a stone hearth, and keeps the blessed sip',()=>{
 let s=hearth(cave());assert.ok(fireInReach(s));
 assert.equal(fireActionBlocker(s,'boil'),'V měchu není syrová voda');
 s.water={raw:2,boiled:0,holy:1};
 const before=fireRemaining(s,fireInReach(s)!);
 const done=performFireAction(s,'boil');
 assert.deepEqual(skinOf(done),{raw:0,boiled:2,holy:1});
 assert.equal(fireRemaining(done,fireInReach(done)!),before-BOIL_FUEL);
 s.bag.kettle=0;assert.equal(fireActionBlocker(s,'boil'),'Chybí kotlík');
});

test('Lux costs calm, gives light without a torch and goes out after its steps',()=>{
 let s=cellar();s.torchFuel=0;
 assert.equal(effectiveLight(s),0);
 s=castSpell(s,'lux');
 assert.equal(s.calm,80-SPELLS.lux.cost);assert.equal(s.lux,LUX_STEPS);assert.equal(effectiveLight(s),LUX_LIGHT);
 assert.equal(spellBlocker(s,'lux'),'Světlo ještě svítí');
 for(let i=0;i<LUX_STEPS;i++){
  const r=moveParty(s,i%2?'backward':'forward');assert.ok(r.moved,'step '+i);s=r.state;
 }
 assert.equal(s.lux,undefined);assert.equal(effectiveLight(s),0);
 s.calm=1;assert.equal(spellBlocker(s,'lux'),'Na formuli nemáš dost klidu');
 const told=speak(s,'lux');assert.match(told.logs[0].text,/nemáš dost klidu/);assert.equal(speak(told,'lux'),told);
});

test('Aqua benedicta blesses one sip and burns only the dead',()=>{
 let s=cellar();assert.equal(spellBlocker(s,'aqua'),'Měch je prázdný');
 s.water={raw:2,boiled:0,holy:0};
 s=castSpell(s,'aqua');assert.deepEqual(skinOf(s),{raw:1,boiled:0,holy:1});assert.equal(s.calm,80-SPELLS.aqua.cost);
 const wraith=createEnemyPreset('miner_wraith',1,3,7,'t'),rat=createEnemyPreset('giant_rat',1,3,7,'t');
 assert.equal(spellBlocker(s,'aqua',rat),'Na živé je to jen voda');
 s.enemies=[wraith];s.activeEnemyId=wraith.id;
 assert.equal(combatActionBlocker(s,'spell_aqua'),null);
 const after=performCombatAction(s,'spell_aqua',()=>6).state;
 assert.equal(skinOf(after).holy,0,'the blessed sip is used first');
 assert.ok(after.enemies[0].hp<wraith.hp);
});

test('Glacies freezes the water ahead: quiet to walk on, and the ice melts in time',()=>{
 let s=cave();
 const [dx,dy]=VEC[s.dir];
 patchTile(s,s.x+dx,s.y+dy,{kind:'water'});
 assert.equal(getTile(s,s.x+dx,s.y+dy)?.kind,'water');
 assert.ok(waterAhead(s).length);
 s=castSpell(s,'glacies');
 assert.ok(isIced(s,3,s.x+dx,s.y+dy));
 const r=moveParty(s,'forward');assert.ok(r.moved);
 assert.equal(r.state.ice!.left,ICE_STEPS-1);
 const dry=cellar();assert.equal(spellBlocker(dry,'glacies'),'Před tebou není voda');
});

test('a formula spoken in a real-time fight reaches its foe',()=>{
 const s=cellar();s.enemies=[createEnemyPreset('giant_rat',1,3,7,'t')];
 const r=resolveRealtimeScribeAction(s,'spell_glacies',s.enemies[0].id,()=>4);
 assert.ok(r.state.enemies[0].conditions.includes('unbalanced'));
 assert.equal(r.state.calm,80-SPELLS.glacies.cost);
});

test('the galleries lie under the grounds and every square of them can be reached',()=>{
 const f=buildFloorFromBlueprint(GALLERY_BLUEPRINT);
 const added=INFILL_PLACEMENTS.filter(p=>p.floor===GALLERY);
 const addedKeys=new Set(added.map(p=>p.x+','+p.y));
 const open=new Set<string>();
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
  const t=f.tiles[y][x];
  // Retain the old assumption: secret passages and the original bar are operable.
  if(isPassable(t)||t.kind==='secret_wall'||t.barFrom!==undefined)open.add(x+','+y);
 }
 const reach=(allowed:Set<string>)=>{
  const seen=new Set(['8,1']),queue=[[8,1]];
  while(queue.length){const [x,y]=queue.shift()!;for(const [dx,dy] of VEC){const k=(x+dx)+','+(y+dy);if(allowed.has(k)&&!seen.has(k)){seen.add(k);queue.push([x+dx,y+dy]);}}}
  return seen;
 };
 // Before opening the new grilles, the original gallery is still connected
 // and none of the new chambers is reachable.
 assert.deepEqual(reach(open),new Set([...open].filter(k=>!addedKeys.has(k))));
 // Check the physical blueprint (including its projected rooms) after the
 // ordinary new locks have been opened. Do not treat walls or key/bar locks
 // as passable. The runtime lock and crossing behavior is tested separately.
 const unlocked=new Set(open);
 for(const p of added){
  const t=f.tiles[p.y][p.x],k=p.x+','+p.y;
  assert.equal(t.kind,p.kind,k);
  if(p.kind==='door_locked'){
   assert.equal(isPassable(t),false,k);
   assert.ok(!t.barred&&!t.lockKey,k+' must be an ordinary openable lock');
   unlocked.add(k);
  }else assert.ok(open.has(k),k);
 }
 assert.deepEqual(reach(unlocked),unlocked);
 // Ladder under the garden well, the basin's wall under the lavabo
 assert.deepEqual([8+GALLERY_PLAN.dx,1+GALLERY_PLAN.dy],[0,12]);
});

test('down the garden well and back, saved on the way; the yard well only gives water',()=>storage(()=>{
 let s=atGardenWell();
 s=interactDungeon(s).state;
 assert.equal(s.activeInscription?.well,'garden');
 assert.equal(s.floors[GALLERY],undefined);
 const filled=fillSkin({...s,activeInscription:null},'well');assert.equal(sips(filled),SKIN_SIPS);
 let down=descendWell(s);
 assert.equal(down.floor,GALLERY);
 assert.ok(down.enemies.some(e=>e.floor===GALLERY));
 assert.ok(saveExpeditionState(down),getSaveIssue()??'');
 down=loadExpeditionState()!;assert.ok(down,getSaveIssue()??'');assert.equal(down.floor,GALLERY);
 assert.equal(getContextualInteractLabel(down),'Vylézt studnou na zahradu');
 const up=interactDungeon(down).state;
 assert.deepEqual([up.floor,up.x,up.y],[PRECINCT,WELL_EXIT.x,WELL_EXIT.y]);
 const again=descendWell(interactDungeon({...up,dir:2}).state);
 assert.equal(again.enemies.filter(e=>e.floor===GALLERY).length,down.enemies.filter(e=>e.floor===GALLERY).length,'made once');
}));

test('a game saved before the water keeps playing and can go down the well',()=>storage(()=>{
 const dir=new URL('../../qa/ulozene-hry/',import.meta.url);
 for(const name of readdirSync(dir).filter(f=>f.endsWith('.json'))){
  applySaveFile(readSaveFile(readFileSync(new URL(name,dir),'utf8')));
  const s=loadExpeditionState();assert.ok(s,getSaveIssue()??'');
  const p=onMap(0,11);
  const at={...s,floor:PRECINCT,x:p.x,y:p.y,dir:2 as Direction,activeEnemyId:null,activeContainerId:null,activeInscription:null};
  const open=interactDungeon(at).state;
  assert.equal(open.activeInscription?.well,'garden',name);
  const down=descendWell(open);assert.equal(down.floor,GALLERY);
  assert.ok(saveExpeditionState(down),getSaveIssue()??'');assert.ok(loadExpeditionState(),getSaveIssue()??'');
 }
}));

test('a tap serves from its square whichever way one looks, and from one step away',()=>{
 const s=cellar();installGallery(s);
 for(const b of BASINS){
  const at={...cloneState(s),floor:b.floor,x:b.x,y:b.y},[dx,dy]=VEC[b.dir];
  for(const dir of [0,1,2,3] as Direction[])assert.equal(waterSource({...at,dir}),'basin');
  const back={...at,x:b.x-dx,y:b.y-dy,dir:b.dir};
  assert.equal(waterSource(back),'basin');assert.equal(waterSource({...back,dir:((b.dir+2)%4) as Direction}),null);
 }
});
test('at any water the party drinks its fill and tops the skin up; a full skin does not stand in the way',()=>{
 const s=cellar(),b=BASINS[0];Object.assign(s,{floor:b.floor,x:b.x,y:b.y,dir:b.dir});
 s.survival={hunger:0,fatigue:0,starvationTicks:0,thirst:100,parched:4};
 assert.equal(getContextualInteractLabel(s),'Napít se a naplnit měch');
 const a=interactDungeon(s).state;assert.equal(a.survival!.thirst,0);assert.equal(a.survival!.parched,undefined);assert.equal(sips(a),SKIN_SIPS);assert.equal(a.calm,s.calm);
 a.survival!.thirst=30;assert.equal(getContextualInteractLabel(a),'Napít se');assert.equal(interactDungeon(a).state.survival!.thirst,0);
 a.survival!.thirst=0;assert.equal(getContextualInteractLabel(a),'Kohoutek · měch je plný');assert.equal(sips(interactDungeon(a).state),SKIN_SIPS);
 const deep=cave();deep.survival={hunger:0,fatigue:0,starvationTicks:0,thirst:80};
 deep.x=11;deep.y=8;deep.dir=3;assert.equal(waterSource(deep),'pool','the pool by the camp');
 const d=interactDungeon(deep).state;assert.equal(d.survival!.thirst,0);assert.equal(d.calm,deep.calm-RAW_CALM);
});
test('from quenched to parched is a walk of some 800 steps',()=>{
 const s=cave();let n=0;while((survivalStatus(s).thirst??0)<100){applySurvivalEffort(s,'step');n++;}
 assert.equal(n,800);
});
test('eighths of thirst and a parched count survive saving and loading',()=>storage(()=>{
 const s=cave();s.survival={hunger:100,fatigue:10,starvationTicks:23,thirst:95.125,parched:23};
 assert.ok(saveExpeditionState(s),getSaveIssue()??'');assert.deepEqual(loadExpeditionState()!.survival,s.survival);
}));
