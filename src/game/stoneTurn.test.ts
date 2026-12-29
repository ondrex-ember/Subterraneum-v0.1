import test from 'node:test';
import assert from 'node:assert/strict';
import {combatActionBlocker,createInitialGameState,performCombatAction,revealAround,stoneOdds,throwStoneAt} from './engine';
import {stoneTarget} from './slingSystem';
import {STONE_CHANCE,buildOf,canAimAtHead,stoneChance,stoneZone} from './stoneOdds';
import {handThrow,shownThrow,type Eye} from './stoneHand';
import {BUILDS,flightAt,type Build,type ThrowWorld} from './stoneThrow';
import {chunkEnemies} from './world/populate';
import {getChunk,getTile} from './world/worldStore';
import {TILE_METERS as S,VECTORS,caveChunk} from './world/coords';
import type {Direction,DungeonEnemy,GameState} from './types';

const open:ThrowWorld={floorAt:()=>({y:0}),wallAt:()=>0,ceiling:Infinity,solids:[],bodies:[]};
const seeded=(seed:number)=>()=>(seed=(seed*48271)%2147483647)/2147483647;
/** The d100 answers come in this order, every other die shows its highest face. */
const dice=(...hundred:number[])=>(sides:number)=>sides===100?hundred.shift()??100:sides;
const HIT=1,MISS=100,HEAD=1,BODY=50,LEGS=99;

/** An animal of the cave so many squares straight ahead of a party that carries stones and a light. */
function ahead(distance=2):{s:GameState;id:string}{
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=3;s.world.breached=true;s.expeditionStarted=true;
 s.enemies=s.enemies.filter(e=>e.floor!==3);s.bag={cave_stone:5};s.torchFuel=100;
 for(let cy=-3;cy<=3;cy++)for(let cx=-3;cx<=3;cx++){
  if(caveChunk(cx,cy))continue;
  for(const enemy of chunkEnemies(s.world.seed,2,cx,cy,getChunk(s.world,cx,cy).tiles)){
   if(enemy.sprite!=='giant_rat')continue;
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];s.x=enemy.x-dx*distance;s.y=enemy.y-dy*distance;s.dir=d as Direction;
    if(getTile(s,s.x,s.y)?.kind!=='floor')continue;
    s.enemies=[...s.enemies.filter(e=>e.floor!==3),structuredClone(enemy)];
    const e=s.enemies.find(a=>a.id===enemy.id)!;e.hp=e.maxHp=40;e.dnd={...e.dnd,resistances:[],fleeHpRatio:0};
    if(stoneTarget(s)?.enemy.id===enemy.id&&stoneTarget(s)!.distance===distance){revealAround(s,3,s.x,s.y);return {s,id:e.id};}
   }
  }
 }
 throw Error('failed to find a straight target');
}
const foeIn=(s:GameState,id:string)=>s.enemies.find(e=>e.id===id)!;

/** The flight measured: how often a full swing at a man's head or anybody's trunk hits, and what it finds. */
function flown(build:Build,aim:'body'|'head',level:number,distance:number,n:number){
 const trunk:Record<Build,number>={man:1.19,hound:.55,beast:.45,small:.22,giant:1.45};
 const d=distance*S,rand=seeded(1234567+d*31+level);
 // the eye rests on the middle of a man's head, or else on the trunk
 const head=aim==='head'?BUILDS[build].find(p=>p.zone==='head')!:undefined;
 const height=head?(head.from+head.to)/2:trunk[build],r=head?head.r:BUILDS[build].at(-1)!.r;
 const world={...open,bodies:[{id:'a',x:d,z:0,base:0,build,front:{x:-1,z:0}}]};
 const eye:Eye={x:0,y:1.46,z:0,yaw:0,pitch:Math.atan2(height-1.46,d-r)};
 const zones={head:0,body:0,legs:0};let hits=0;
 for(let i=0;i<n;i++){const hit=handThrow(world,eye,1,level,rand).hit;if(hit){hits++;zones[hit.zone]++;}}
 return {chance:hits/n*100,head:zones.head/hits*100,body:zones.body/hits*100,legs:zones.legs/hits*100};
}
/** What the dice give: every face of the zone die once. */
const rolled=(build:Build,aim:'body'|'head',level:number,distance:number)=>{
 const z={head:0,body:0,legs:0};for(let r=1;r<=100;r++)z[stoneZone(build,aim,level,distance,r)]++;return z;
};

test('the dice of the throw by turns keep the chances and the zones the flight itself gives',()=>{
 for(const build of Object.keys(STONE_CHANCE) as Build[])
  for(const aim of (canAimAtHead(build)?['body','head']:['body']) as ('body'|'head')[])
   for(const level of [1,2,3])for(const distance of [1,2,3]){
    const f=flown(build,aim,level,distance,4000),where=`${build} ${aim} L${level} ${distance}`;
    const chance=stoneChance(build,distance,level,aim);
    assert.ok(Math.abs(f.chance-chance)<=5.5,`${where}: flight ${f.chance.toFixed(1)} %, dice ${chance} %`);
    const z=rolled(build,aim,level,distance);
    for(const zone of ['head','body','legs'] as const)
     assert.ok(Math.abs(f[zone]-z[zone])<=6,`${where} ${zone}: flight ${f[zone].toFixed(1)} %, dice ${z[zone]} %`);
   }
});

test('the zones of a hit, and the head as a harder mark of an upright foe only',()=>{
 assert.equal(stoneChance('man',2,1,'head'),30);assert.equal(stoneChance('man',2,1,'body'),50);
 assert.equal(stoneChance('man',3,3,'head'),40,'a practised hand finds the head from afar more often');
 assert.equal(stoneChance('beast',2,1,'head'),60,'no separate mark on a low animal');
 assert.deepEqual(rolled('man','body',1,1),{head:1,body:96,legs:3});
 assert.deepEqual(rolled('man','head',3,1),{head:91,body:9,legs:0});
 assert.deepEqual(rolled('hound','body',1,2),{head:38,body:43,legs:19});
 assert.deepEqual(rolled('giant','body',1,2),{head:0,body:100,legs:0});
});

test('a throw at the foe ahead spends a stone, hurts it by the dice and lays the stone by it',()=>{
 const {s,id}=ahead(2),e=foeIn(s,id);
 assert.equal(stoneOdds(s)!.chance,60);assert.equal(stoneOdds(s,'head'),undefined);
 const shot=throwStoneAt(s,'body',dice(HIT,BODY))!;
 assert.equal(shot.hit,true);assert.equal(shot.zone,'body');assert.equal(shot.damage,3);
 assert.equal(foeIn(shot.state,id).hp,37);assert.equal(shot.state.bag.cave_stone,4);
 assert.equal(foeIn(s,id).hp,40,'the state handed in is left alone');
 assert.deepEqual(shot.spot,{x:(e.x+.5)*S,z:(e.y+.5)*S});
 assert.ok(shot.state.stones!.some(t=>Math.floor(t.x)===e.x&&Math.floor(t.y)===e.y));
 assert.ok(shot.state.logs.some(l=>l.text.includes('kámen · tělo')&&l.rollBadge?.includes('d100: 1 na 60 %')));
});

test('a miss still spends the stone and provokes, and hurts nobody',()=>{
 const {s,id}=ahead(3),shot=throwStoneAt(s,'body',dice(MISS))!;
 assert.equal(shot.hit,false);assert.equal(shot.zone,undefined);
 assert.equal(foeIn(shot.state,id).hp,40);assert.equal(shot.state.bag.cave_stone,4);
 assert.equal(foeIn(shot.state,id).roam?.awareness?.level,'alerted');
});

test('a foe hit in the legs stays a step behind, one hit elsewhere comes on',()=>{
 const {s,id}=ahead(3),was=foeIn(s,id);
 const limps=foeIn(throwStoneAt(s,'body',dice(HIT,LEGS))!.state,id);
 assert.deepEqual([limps.x,limps.y],[was.x,was.y]);assert.equal(limps.hp,39);
 const comes=foeIn(throwStoneAt(s,'body',dice(HIT,BODY))!.state,id);
 assert.ok(Math.abs(comes.x-s.x)+Math.abs(comes.y-s.y)<3,'it has moved closer');
});

test('nobody to throw at: no stone, no target ahead, or too dark under the roof',()=>{
 const {s}=ahead(2);
 assert.equal(throwStoneAt({...s,bag:{}},'body'),null);
 assert.equal(throwStoneAt({...s,dir:((s.dir+2)%4) as Direction},'body'),null);
 assert.equal(stoneTarget({...s,torchFuel:0}),undefined);
 const rat=ahead(2),atRat=throwStoneAt(rat.s,'head',dice(HIT,BODY))!;
 assert.equal(atRat.zone,'body','Shift at a rat is an ordinary throw, not a stone wasted through it');
 assert.ok(atRat.state.logs.some(l=>l.rollBadge==='d100: 1 na 60 %'));
});

test('poor light makes the throw from afar take the worse of two dice',()=>{
 const {s}=ahead(2);s.torchFuel=20;
 assert.equal(stoneOdds(s)!.disadvantage,true);
 const shot=throwStoneAt(s,'body',dice(HIT,MISS,BODY))!;
 assert.equal(shot.hit,false);
});

/** A man with a heavy blow ready, in contact; Havel has had his turn, so the enemy answers at once. */
function duel():{s:GameState;id:string}{
 const s=createInitialGameState(1465,true);s.mode='playing';s.torchFuel=100;s.bag={cave_stone:2};
 const e=s.enemies.find(e=>e.floor===s.floor&&!e.defeated&&!e.caged&&buildOf(e)==='man'&&e.intents.some(i=>i.disruptable))!;
 e.hp=e.maxHp=40;e.dnd={...e.dnd,resistances:[],fleeHpRatio:0};e.intentIndex=e.intents.findIndex(i=>i.disruptable);
 s.x=e.x;s.y=e.y+1;s.activeEnemyId=e.id;s.actedThisRound={player:false,havel:true};
 s.party.player.hp=s.party.player.maxHp=60;s.party.havel.hp=s.party.havel.maxHp=60;
 return {s,id:e.id};
}
const lost=(a:GameState,b:GameState)=>a.party.player.hp+a.party.havel.hp-b.party.player.hp-b.party.havel.hp;

test('in contact a stone is the Scribe\'s deed, and one to the head halves the heavy blow of that turn',()=>{
 const {s,id}=duel();
 assert.equal(combatActionBlocker(s,'player_stone'),null);assert.equal(combatActionBlocker(s,'player_stone_head'),null);
 const head=performCombatAction(s,'player_stone',dice(HIT,HEAD)),body=performCombatAction(s,'player_stone',dice(HIT,BODY));
 assert.equal(head.stone?.zone,'head');assert.equal(body.stone?.zone,'body');
 assert.equal(foeIn(head.state,id).hp,34);assert.equal(foeIn(body.state,id).hp,37);
 assert.equal(head.state.bag.cave_stone,1);
 assert.ok(lost(s,body.state)>0);
 assert.equal(lost(s,head.state),Math.floor(lost(s,body.state)/2));
 assert.equal(foeIn(head.state,id).stoneDazed,undefined,'the knock counts for that turn alone');
 assert.ok(!foeIn(head.state,id).conditions.includes('unbalanced'));
});

test('before Havel has acted the knock waits for the enemy, and a second stone does not',()=>{
 const {s,id}=duel();s.actedThisRound={player:false,havel:false};
 const res=performCombatAction(s,'player_stone_head',dice(HIT,HEAD));
 assert.equal(res.stone?.zone,'head');assert.equal(foeIn(res.state,id).stoneDazed,true);
 assert.equal(res.state.actedThisRound.player,true);
 assert.equal(combatActionBlocker(res.state,'player_stone'),'Písař už v tomto kole jednal');
});

test('no stone, too far, and no head to aim at on a beast',()=>{
 const {s,id}=duel();
 assert.equal(combatActionBlocker({...s,bag:{}},'player_stone'),'Chybí kámen');
 assert.equal(combatActionBlocker({...s,y:s.y+4},'player_stone'),'Mimo dosah kamene');
 const beast=structuredClone(s);const e=foeIn(beast,id);e.sprite='giant_rat';e.dnd={...e.dnd,archetype:'beast'};
 assert.equal(combatActionBlocker(beast,'player_stone_head'),'Na hlavu se mířit nedá');
 assert.equal(performCombatAction(beast,'player_stone_head').state,beast);
});

test('the picture of a decided throw strikes the part it names, or flies close by',()=>{
 const {s,id}=ahead(2),foe=foeIn(s,id);
 const yaw=[-Math.PI/2,0,Math.PI/2,Math.PI][s.dir],eye:Eye={x:(s.x+.5)*S,y:1.46,z:(s.y+.5)*S,yaw,pitch:-.1};
 for(const zone of ['head','body','legs'] as const){
  const f=shownThrow(s,eye,id,zone,seeded(5))!;
  assert.equal(f.hit?.id,id,zone);
 }
 const past=shownThrow(s,eye,id,undefined,seeded(5))!;
 assert.equal(past.hit,null);
 let near=Infinity;
 for(let t=0;t<=past.duration;t+=.01){const p=flightAt(past,t);near=Math.min(near,Math.hypot(p.x-(foe.x+.5)*S,p.z-(foe.y+.5)*S));}
 assert.ok(near>.4&&near<1.6,`${near}`);
 assert.equal(shownThrow(s,eye,'nobody','body',seeded(5)),null);
});
