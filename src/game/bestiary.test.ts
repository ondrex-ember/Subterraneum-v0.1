import {withoutInfill} from './staticInfill';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty,performCombatAction,throwExplorationSmoke} from './engine';
import {createInitialEnemies,installBestiary,installMuscaBestiary,withoutMuscaAnnex} from './dungeonData';
import {createEnemyPreset,ENEMY_SPECIES,speciesOf,speciesOfEnemy,speciesStrength} from './enemyCatalog';
import {burstCrate,cagedBehind,isCaged,validCrate,type EnemyCrate} from './enemyCrates';
import {advanceEnemyExploration} from './enemyRoaming';
import {muscaTarget} from './musca';
import {enemyArtId} from './authoredEnemies';
import {isFreeTileWalkable} from './freeLook';
import {createRealtimeCombatRuntime,stepRealtimeCombat,findMeleeTargets,type RealtimeCombatStepCallbacks} from './realtimeCombat';
import {loadExpeditionState,saveExpeditionState,STORAGE_KEY} from './saveState';
import {buildExpeditionResult} from './expeditionResult';
import {torchHold} from './torchAppearance';
import {buildFloorFromBlueprint,serializeFloorToBlueprint,validateStaticFloor,type StaticFloorsPack} from './mapBlueprints';
import {DEFAULT_CREATURE_BRUSH,placeCreature} from '../editor/creatureBrush';
import staticFloorsData from '../maps/static-floors.json';
import type {Direction,GameState} from './types';

const at=(s:GameState,x:number,y:number,dir:Direction)=>{s.floor=1;s.x=x;s.y=y;s.dir=dir;return s;};
const fresh=()=>createInitialGameState(1465,true);
const calm=()=>{const s=fresh();s.enemies=s.enemies.filter(e=>e.caged);s.containers=[];return s;};
const withStore=(run:(data:Map<string,string>)=>void)=>{
 const data=new Map<string,string>(),had=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}}});
 try{run(data);}finally{if(had)Object.defineProperty(globalThis,'window',had);else Reflect.deleteProperty(globalThis,'window');}
};
const quiet=():RealtimeCombatStepCallbacks&{strikes:number}=>({strikes:0,onPlayerSwingImpact(){},onEnemyStrikeImpact(){this.strikes++;},onEnemyBleed(){},onConditionExpire(){},onEnemyFled(){},onEnemyTileMoved(){},onDeathSaveTick(){}});

test('Catalog: every species has one strength, wherever it is placed, and is drawn as itself',()=>{
 for(const id of ENEMY_SPECIES){
  const e=createEnemyPreset(id,1,2,5,'t'),s=speciesStrength(id);
  assert.equal(e.hp,s.hp);assert.equal(e.maxHp,s.hp);assert.equal(e.sprite,speciesOf(id).sprite);
  assert.equal(enemyArtId(e),id);assert.equal(speciesOfEnemy(e).id,id);
  assert.ok(e.intents.length>0&&e.intents.every(i=>i.damageRange[0]<=i.damageRange[1]));
 }
 assert.notEqual(speciesStrength('giant_rat').intents,speciesStrength('giant_rat').intents,'copies, never the catalog itself');
});

test('Bestiary: existing cage roster remains unchanged; winged forms are editor species and Cella friends',()=>{
 const caged=createInitialEnemies().filter(e=>e.caged);
 assert.deepEqual(caged.map(e=>speciesOfEnemy(e).id).sort(),ENEMY_SPECIES.filter(id=>!['stone_giant','bat','giant_bat','jackdaw','giant_jackdaw'].includes(id)).sort());
 const s=fresh();
 for(const e of caged){assert.ok(isCaged(s,e),e.id);assert.equal(e.xpReward,0);assert.deepEqual(e.loot,[]);}
});

test('Bestiary: the key lies behind a loose brick that only its look gives away',()=>{
 const s=at(fresh(),1,5,3);s.containers=[];
 assert.equal(getContextualInteractLabel(s),null);
 const r=interactDungeon(s,'default',()=>1);
 assert.equal(r.sound,'loot');assert.equal(r.state.bag.bestiary_key,1);
 assert.equal(interactDungeon(r.state,'default',()=>1).state.bag.bestiary_key,1,'only once');
});

test('Bestiary: its gate yields neither to the cellar key nor to force or a picklock',()=>{
 const s=at(calm(),7,7,2);s.bag.cellar_key=1;s.bag.lockpick=2;
 for(const mode of ['default','force'] as const){
  const r=interactDungeon(s,mode,()=>20);
  assert.equal(r.state.floors[1].tiles[8][7].kind,'door_locked');assert.equal(r.state.bag.lockpick,2);assert.equal(r.state.torchFuel,s.torchFuel);
 }
 s.bag.bestiary_key=1;const xp=s.party.player.xp;
 const open=interactDungeon(s,'default',()=>1).state;
 assert.equal(open.floors[1].tiles[8][7].kind,'door_open');assert.equal(open.party.player.xp,xp);assert.equal(open.bag.bestiary_key,1);
});

test('Cage: neither turns nor real time let it out; an open grate does and a closed one holds again',()=>{
 let s=at(calm(),6,13,3);s.bag.bestiary_key=1;
 const wolf=()=>s.enemies.find(e=>e.id==='bestiary_wolf')!;
 assert.match(getContextualInteractLabel(s)!,/Otevřít klec: Vlk/);
 for(let i=0;i<8;i++){s.steps++;advanceEnemyExploration(s,'step');}
 assert.deepEqual([wolf().x,wolf().y],[4,13]);assert.equal(s.activeEnemyId,null);
 const walk=(x:number,y:number)=>isFreeTileWalkable(s,x,y),rt=createRealtimeCombatRuntime(s),cb=quiet();
 for(let i=0;i<600;i++)stepRealtimeCombat(rt,s,6.4,13.5,Math.PI,1/60,walk,cb);
 assert.equal(cb.strikes,0);assert.equal(rt.combatActive,false);assert.equal(rt.enemies.get('bestiary_wolf')!.aiState,'idle');
 assert.equal(findMeleeTargets(s,rt,6.4,13.5,Math.PI,'thrust',1,walk).length,0);
 const open=interactDungeon(s,'default',()=>10).state;
 assert.equal(isCaged(open,open.enemies.find(e=>e.id==='bestiary_wolf')!),false);
 s=open;const walk2=(x:number,y:number)=>isFreeTileWalkable(s,x,y);let struck=false;
 for(let i=0;i<900&&!struck;i++){stepRealtimeCombat(rt,s,6.6,13.5,Math.PI,1/60,walk2,cb);struck=cb.strikes>0;}
 assert.ok(struck,'the freed wolf attacks');
 const shut=structuredClone(open);shut.activeEnemyId=null;shut.floors[1].tiles[13][5].kind='door_locked';
 const w=shut.enemies.find(e=>e.id==='bestiary_wolf')!;w.x=4;w.y=13;
 assert.ok(isCaged(shut,w));assert.equal(cagedBehind(shut,5,13)?.id,'bestiary_wolf');
});

test('Real time: a gate, a crate, smoke and noise never start a fight by turns',()=>{
 for(const realtime of [false,true]){
  const s=at(calm(),6,13,3);s.bag.bestiary_key=1;
  const wolf=(q:GameState)=>q.enemies.find(e=>e.id==='bestiary_wolf')!;
  let next=interactDungeon(s,'default',()=>10,undefined,realtime).state;
  if(!realtime){assert.ok(next.activeEnemyId===wolf(next).id||wolf(next).x===4);continue;}
  wolf(next).x=5;next=throwExplorationSmoke(next,()=>10,true);
  assert.equal(next.activeEnemyId,null);assert.equal(next.initiative,null);
  const c=at(calm(),7,11,2);c.crates=[crate()];
  const burst=interactDungeon(c,'default',()=>10,undefined,true).state;assert.ok(burst.crates![0].opened);assert.equal(burst.activeEnemyId,null);
 }
});

test('Cage: a beaten creature leaves no body and no experience',()=>{
 let s=at(calm(),6,9,3);s.bag.bestiary_key=1;s=interactDungeon(s,'default',()=>10).state;
 const rat=s.enemies.find(e=>e.id==='bestiary_giant_rat')!;
 if(!s.activeEnemyId){rat.x=5;s=moveParty(s,'forward',()=>15).state;}
 assert.equal(s.activeEnemyId,rat.id);s.enemies.find(e=>e.id===rat.id)!.hp=1;s.actedThisRound.player=false;
 const xp=s.party.havel.xp;
 for(let i=0;i<6&&s.activeEnemyId;i++)s=performCombatAction(s,'havel_strike',()=>19).state;
 assert.ok(s.enemies.find(e=>e.id===rat.id)!.defeated);
 assert.equal(s.party.havel.xp,xp);assert.equal(s.containers.length,0);
});

const crate=(over:Partial<EnemyCrate>={}):EnemyCrate=>({id:'c1',floor:1,x:7,y:12,species:'giant_rat',count:3,trigger:'use',opened:false,...over});
test('Crate: blocks the way, opens by hand and lets out what was asked for',()=>{
 const s=at(calm(),7,10,2);s.crates=[crate()];
 assert.equal(isFreeTileWalkable(s,7,12),false);
 s.y=11;assert.equal(getContextualInteractLabel(s),'Otevřít bednu · něco se v ní hýbe');
 assert.equal(moveParty(s,'forward',()=>10).moved,false);
 const r=interactDungeon(s,'default',()=>10).state,rats=r.enemies.filter(e=>e.sprite==='giant_rat'&&!e.caged);
 assert.equal(rats.length,3);assert.equal(new Set(rats.map(e=>e.x+','+e.y)).size,3);
 assert.ok(rats.every(e=>e.y>=9&&e.y<=17&&!(e.x===7&&e.y===11)));
 assert.equal(r.crates![0].opened,true);assert.ok(isFreeTileWalkable({...r,enemies:[]},7,12));
});
test('Crate: opens by nearness only when told to, in both ways of fighting',()=>{
 for(const realtime of [false,true])for(const [trigger,opens] of [['use',false],['near',true],['both',true]] as const){
  const s=at(calm(),7,10,2);s.crates=[crate({trigger,count:1,training:true})];
  const r=moveParty(s,'forward',()=>10,undefined,realtime).state;
  assert.equal(r.crates![0].opened,opens,trigger);
  const out=r.enemies.find(e=>e.id.includes('c1'));assert.equal(!!out,opens);
  if(out){assert.ok(out.training);assert.equal(out.xpReward,0);assert.equal(r.activeEnemyId,realtime?null:out.id);}
 }
});
test('Crate: too many for the place come out as far as there is room; broken data is refused',()=>{
 const s=at(calm(),1,7,1);for(const x of [2,3])s.floors[1].tiles[7][x]={kind:'wall'};s.floors[1].tiles[7][2]={kind:'floor'};
 s.floors[1].tiles[7][1]={kind:'floor'};
 const c=crate({x:2,y:7,count:4});s.crates=[c];assert.equal(burstCrate(s,c).length,1);
 assert.ok(validCrate(crate()));assert.ok(!validCrate(crate({count:9})));assert.ok(!validCrate({...crate(),species:'dragon'}));
});

test('Save: crates survive, an expedition from before gets the hall and keeps everything it has done',()=>withStore(data=>{
 const s=at(fresh(),7,7,1);s.crates=[crate({opened:true})];
 assert.ok(saveExpeditionState(s));assert.deepEqual(loadExpeditionState()!.crates,s.crates);
 const old=at(fresh(),7,7,1);delete old.crates;old.enemies=old.enemies.filter(e=>!e.caged);
 const f=old.floors[1]=withoutInfill(old.floors[1]);f.width=11;f.height=10;f.rooms=undefined;
 f.tiles=f.tiles.slice(0,10).map(r=>r.slice(0,11));f.explored=f.explored.slice(0,10).map(r=>r.slice(0,11));
 f.tiles[8][7]={kind:'wall'};f.tiles[9]=f.tiles[9].map(()=>({kind:'wall'}));f.tiles[5][0]={kind:'wall'};
 f.tiles[5][10]={kind:'wall'};f.tiles[8][2]={kind:'wall'};
 f.tiles[3][4]={...f.tiles[3][4],kind:'door_open',doorUnlocked:true};f.tiles[7][4]={kind:'secret_open'};f.tiles[7][3].chalkMark=true;f.explored[7][3]=true;
 old.enemies.find(e=>e.id==='smuggler_vit')!.defeated=true;
 data.set(STORAGE_KEY,JSON.stringify(old));
 const got=loadExpeditionState()!,g=got.floors[1],now=fresh().floors[1];
 assert.equal(g.width,now.width);assert.equal(g.height,now.height);
 assert.equal(g.tiles[3][4].kind,'door_open');assert.equal(g.tiles[7][4].kind,'secret_open');assert.ok(g.tiles[7][3].chalkMark&&g.explored[7][3]);
 assert.equal(g.tiles[8][7].lockKey,'bestiary_key');assert.ok(g.tiles[5][0].looseBrick);
 assert.equal(got.enemies.filter(e=>e.caged).length,ENEMY_SPECIES.filter(id=>!['stone_giant','bat','giant_bat','jackdaw','giant_jackdaw'].includes(id)).length);assert.ok(got.enemies.find(e=>e.id==='smuggler_vit')!.defeated);
 assert.equal(installBestiary(got),false,'only once');
 const own=fresh();own.floors[1]={...f,tiles:f.tiles.map(r=>r.map(t=>({...t})))};own.floors[1].tiles[6][6]={kind:'floor'};
 assert.equal(installBestiary(own),false,'a cellar somebody rebuilt stays as it is');
}));

test('Bestiary: the southern annex is reachable without opening Olda or any other cage',()=>{
 let s=at(calm(),8,17,2);s.calm=100;s.bag.bestiary_key=1;
 const fly=()=>s.enemies.find(e=>e.id==='bestiary_giant_fly')!;
 const olda=()=>s.enemies.find(e=>e.id==='bestiary_fire_guardian_olda')!;
 assert.equal(s.floors[1].height,25);assert.ok(isCaged(s,fly())&&isCaged(s,olda()));
 s=interactDungeon(s,'default',()=>20,undefined,true).state;
 for(let i=0;i<5;i++){
  const r=moveParty(s,'forward',()=>20,undefined,true);assert.ok(r.moved);s=r.state;
 }
 assert.deepEqual([s.x,s.y],[8,22]);s.dir=1;
 assert.match(getContextualInteractLabel(s)!,/Otevřít klec: Jeskynní moucha/);
 const p={x:8.5,y:22.5,yaw:0};
 assert.ok('why' in muscaTarget(s,createRealtimeCombatRuntime(s),p,(x,y)=>isFreeTileWalkable(s,x,y)));
 s=interactDungeon(s,'default',()=>20,undefined,true).state;
 assert.equal(isCaged(s,fly()),false);assert.ok(isCaged(s,olda()));
 const target=muscaTarget(s,createRealtimeCombatRuntime(s),p,(x,y)=>isFreeTileWalkable(s,x,y));
 assert.ok('id' in target&&target.id===fly().id,JSON.stringify(target));
});
test('Bestiary: an old save gets exactly one wing and fly, and keeps released or defeated Olda',()=>withStore(data=>{
 const legacy=()=>{
  const s=at(fresh(),7,17,0);s.floors[1]=withoutMuscaAnnex(s.floors[1]);
  s.enemies=s.enemies.filter(e=>e.id!=='bestiary_giant_fly');
  const olda=s.enemies.find(e=>e.id==='bestiary_fire_guardian_olda')!;olda.x=8;olda.y=19;olda.hp=11;
  s.floors[1].tiles[18][8]={kind:'door_locked',lockKey:'bestiary_key'};
  s.floors[1].tiles[17][7].chalkMark=true;s.floors[1].explored[17][7]=true;
  return {s,olda};
 };
 for(const released of [false,true]){
  const {s,olda}=legacy();
  if(released){olda.x=8;olda.y=17;olda.defeated=true;s.floors[1].tiles[18][8].kind='door_open';}
  data.set(STORAGE_KEY,JSON.stringify(s));const got=loadExpeditionState()!;
  assert.ok(got);const floor=got.floors[1],e=got.enemies.find(e=>e.id===olda.id)!;
  assert.equal(floor.height,25);assert.ok(floor.tiles[17][7].chalkMark&&floor.explored[17][7]);
  assert.deepEqual([got.x,got.y],[7,17]);assert.deepEqual([e.x,e.y,e.hp,e.defeated],released?[8,17,11,true]:[6,22,11,false]);
  assert.equal(floor.tiles[18][8].kind,released?'door_open':'door_locked');
  assert.equal(got.enemies.filter(e=>e.id==='bestiary_giant_fly').length,1);
  const fly=got.enemies.find(e=>e.id==='bestiary_giant_fly')!;fly.defeated=true;
  assert.equal(installMuscaBestiary(got),false);assert.ok(fly.defeated);
 }
 const {s}=legacy();s.floors[1].tiles[20][8]={kind:'floor'};
 const snapshot=JSON.stringify(s);assert.equal(installMuscaBestiary(s),false);assert.equal(JSON.stringify(s),snapshot);
}));

test('Scriptorium never hears of the key',()=>{
 const s=fresh();s.launch={ticketId:'t',companionId:'hanus',metallurgiaRara:false};s.bag.bestiary_key=1;s.mode='gameover';s.outcome='returned';
 const r=buildExpeditionResult(s)!;assert.equal(r.items!.bestiary_key,undefined);assert.equal(r.carried.bag.bestiary_key,undefined);
});

test('Editor: one click puts down a crate, a caged or a free creature; an occupied or wrong tile stays as it is',()=>{
 const pack=structuredClone(staticFloorsData) as unknown as StaticFloorsPack,brush={...DEFAULT_CREATURE_BRUSH,species:'miner_wraith' as const,count:2,training:true};
 const one=placeCreature(pack,1,brush,2,3);assert.ok(one.pack);
 assert.deepEqual(one.pack.crates!.map(c=>[c.species,c.count,c.training]),[['miner_wraith',2,true]]);assert.equal(pack.crates,undefined);
 assert.equal(placeCreature(one.pack,1,brush,2,3).pack,null);assert.equal(placeCreature(pack,1,brush,0,0).pack,null);
 const caged=placeCreature(one.pack,1,{...brush,as:'cage'},2,7).pack!.enemies.at(-1)!;
 assert.ok(caged.caged&&caged.training&&caged.look==='miner_wraith');
 const f1=one.pack.floors.find(f=>f.id===1)!,check=(p:StaticFloorsPack)=>validateStaticFloor(f1,p.enemies,p.containers,p.floors,p.crates).issues;
 assert.deepEqual(check(one.pack),[]);
 assert.ok(check({...one.pack,crates:[{...one.pack.crates![0],x:0,y:0}]}).some(i=>i.severity==='error'));
 const keyless=structuredClone(one.pack);delete keyless.floors.find(f=>f.id===1)!.tileProps!['0,5'];
 assert.ok(validateStaticFloor(keyless.floors.find(f=>f.id===1)!,keyless.enemies,keyless.containers,keyless.floors).issues.some(i=>i.message.includes('Klíč od Bestiáře')));
 const again=buildFloorFromBlueprint(serializeFloorToBlueprint(buildFloorFromBlueprint(f1),f1.wallKind));
 assert.equal(again.tiles[8][7].lockKey,'bestiary_key');assert.ok(again.tiles[5][0].looseBrick);assert.equal(again.tiles[18][7].note!.book,'bestiary');
});
test('Torch: at the edge it leaves the middle, put away it leaves the view, on a narrow and a wide screen',()=>{
 for(const aspect of [.6,1.2,1.8]){
  const h=.6,w=h*aspect,full=Math.min(2*h*.76,2*w*.66);
  const seen=(p:{x:number;y:number;size:number},flame:number)=>({left:p.x-p.size*.115-.15*p.size,top:p.y+p.size*(.245+flame),bottom:-h});
  const held=torchHold(w,h,full,0,0),edge=torchHold(w,h,full,1,0),gone=torchHold(w,h,full,0,1);
  assert.ok(Math.abs(held.x-(w-full*.415))<1e-9&&Math.abs(held.y-(-h+full*.405))<1e-9,'full view is the original one');
  assert.ok(seen(edge,.6).left>w*.5,'edge keeps to the side');assert.ok(seen(edge,.6).top>-h&&seen(edge,.6).top<0,'only its tip shows');
  assert.ok(seen(gone,.8).top<-h,'nothing of it shows');
  assert.ok(torchHold(w,h,full,1,0,.25).y>edge.y,'above a panel over the bottom');
 }
});
