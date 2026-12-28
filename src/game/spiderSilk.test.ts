import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,grantEnemyResolutionRewards,interactDungeon,takeAllContainerItems} from './engine';
import {craftSurvival,survivalRecipeBlocker} from './partyActions';
import {bagCount} from './inventory';
import {spiderEnemy} from './spiderNest';
import {syncWorldEnemies} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {buildExpeditionResult} from './expeditionResult';
import type {DungeonEnemy,GameState} from './types';

const brood={id:'s:4,4:40',homeX:71,homeY:70,x0:68,y0:67};
const mother=()=>spiderEnemy('spider_mother','s:4,4:40',3,70,70,{...brood});
const young=()=>spiderEnemy('spiderling','s:4,4:41',3,70,71,{...brood});
function kill(e:DungeonEnemy,i:number,resolution:'killed'|'fled'='killed',training=false):GameState{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.rngState=i*7919+1;
 if(training)e.training=true;
 s.enemies.push(e);grantEnemyResolutionRewards(s,e,resolution);return s;
}
const webs=(s:GameState,id:string)=>s.containers.filter(c=>c.sourceEnemyId===id).flatMap(c=>c.items).filter(i=>i.item==='spider_web').map(i=>i.amount);

test('a young spider leaves one web about 35 times in a hundred',()=>{
 let n=0;
 for(let i=0;i<1000;i++){const w=webs(kill(young(),i),'s:4,4:41');assert.ok(w.length===0||w.length===1&&w[0]===1);n+=w.length;}
 assert.ok(n>300&&n<400,'share '+n/1000);
});

test('the mother always leaves 1–3 and her nest 1–4 more, every number turning up',()=>{
 const own=new Set<number>(),nest=new Set<number>();
 for(let i=0;i<300;i++){const w=webs(kill(mother(),i),'s:4,4:40');assert.equal(w.length,2);own.add(w[0]);nest.add(w[1]);}
 assert.deepEqual([...own].sort(),[1,2,3]);assert.deepEqual([...nest].sort(),[1,2,3,4]);
});

test('nothing from a spider that got away or from a trial in the Bestiary',()=>{
 assert.deepEqual(webs(kill(mother(),1,'fled'),'s:4,4:40'),[]);
 assert.deepEqual(webs(kill(mother(),1,'killed',true),'s:4,4:40'),[]);
});

test('taken from the cocoon; the small web disappears once taken; both survive a save',()=>{
 let s=kill(mother(),3);const total=webs(s,'s:4,4:40').reduce((a,b)=>a+b,0);
 s.x=71;s.y=70;syncWorldEnemies(s);
 const opened=interactDungeon(s).state,box=opened.activeContainerId!;
 assert.equal(bagCount(takeAllContainerItems(opened,box).state,'spider_web'),total);
 let t!:GameState;for(let i=0;;i++){t=kill(young(),i);if(t.containers.some(c=>c.kind==='web'))break;}
 const store=new Map<string,string>();
 (globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}}};
 try{assert.ok(saveExpeditionState(t));assert.ok(loadExpeditionState()!.containers.some(c=>c.kind==='web'));}finally{delete (globalThis as any).window;}
 const took=takeAllContainerItems(t,t.containers.find(c=>c.kind==='web')!.id).state;
 assert.equal(bagCount(took,'spider_web'),1);assert.ok(!took.containers.some(c=>c.kind==='web'));
});

test('a web makes a thread, three threads a bandage; neither material goes up to Scriptorium',()=>{
 let s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.bag={spider_web:3};
 for(let i=0;i<3;i++){assert.ok(survivalRecipeBlocker(s,'thread_bandage'));s=craftSurvival(s,'spider_thread');}
 assert.deepEqual(s.bag,{spider_thread:3});
 s=craftSurvival(s,'thread_bandage');assert.deepEqual(s.bag,{bandage:1});
 const up=createInitialGameState(1465,true);up.bag={spider_web:2,spider_thread:2,bandage:1};
 up.launch={ticketId:'q',companionId:'h',metallurgiaRara:false};up.mode='gameover';up.outcome='returned' as any;up.expeditionId='q';
 const items=buildExpeditionResult(up)!.items??{};
 assert.ok(!('spider_web' in items)&&!('spider_thread' in items));
});
