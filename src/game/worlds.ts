/** Which world lies behind the Průlom: a new one opens when the party goes down from the monastery again,
 * the last few stay on file and can be entered from the menu. The two halls behind the portal belong to all
 * of them, so what happened there stays. */
import {appendLog,arrivalDirection,cloneState,revealAround} from './engine';
import {DESK_OUT} from './monasteryData';
import {emptyQuests} from './quests/questProgress';
import type {QuestState} from './quests/questTypes';
import type {EnemyRoamDelta,GameState,WorldContainer,WorldState} from './types';
import {caveChunk,chunkOf,rng32} from './world/coords';
import {RECIPE_VERSION,drawRecipe,omenWords,recipeName,recipeOf,seedOf} from './world/recipe';
import {countSpoils,createWorld,generatedEnemyOrigin,syncWorldEnemies} from './world/worldStore';

/** A world the party is not in: what changed there, what lies there and its own quests. Never written into,
 * only replaced, because copies of a state share it. */
export interface KeptWorld{
 world:WorldState;
 containers:WorldContainer[];
 crates?:NonNullable<GameState['crates']>;
 quests?:Pick<QuestState,'offers'|'active'|'visited'|'fieldCooldownChunks'>;
 /** Held by the player: never pushed out by newer ones. */
 held?:true;
}
export const KEPT_WORLDS=5;
export const worldId=(w:Pick<WorldState,'seed'|'generatorVersion'>):string=>w.generatorVersion+':'+w.seed;
export const worldName=(w:Pick<WorldState,'seed'|'generatorVersion'>):string=>w.generatorVersion===RECIPE_VERSION?recipeName(recipeOf(w.seed,w.generatorVersion)):'Stará jeskyně';
/** What a world is remembered by, under its name. */
export const worldOrigin=(w:WorldState):string=>w.omen?omenWords(w.omen):'První svět za Průlomem.';

const inHalls=(p:{x:number;y:number})=>caveChunk(chunkOf(p.x),chunkOf(p.y));
const hallKey=(key:string)=>{const [cx,cy]=key.split(',').map(Number);return caveChunk(cx,cy);};
const pick=<T>(from:Record<string,T>|undefined,keep:(key:string,value:T)=>boolean):Record<string,T>=>Object.fromEntries(Object.entries(from??{}).filter(([k,v])=>keep(k,v)));
/** Has anybody set foot beyond the halls, or in them? */
export const visited=(w:WorldState):boolean=>Object.keys(w.explored).length>0;
const beyond=(w:WorldState):boolean=>Object.keys(w.explored).some(k=>!hallKey(k));

/** The way up is over: the next descent leads elsewhere. Writes into the given state. */
export function leaveWorld(state:GameState):void{if(visited(state.world)&&!state.world.left)state.world.left=true;}

/** A foe led far from its post goes back there; the chase is forgotten, the wounds are not. */
function settled(roaming:WorldState['roaming']):Record<string,EnemyRoamDelta>{
 const out:Record<string,EnemyRoamDelta>={};
 for(const [id,m] of Object.entries(roaming??{})){
  const home=generatedEnemyOrigin(id);if(!home)continue;
  const at=Math.abs(m.x-home.x)+Math.abs(m.y-home.y)<=6?{x:m.x,y:m.y}:home;
  out[id]={...at,...(m.calledForAid&&{calledForAid:true}),...(m.retreatWound&&{retreatWound:true}),...(m.rangedWound&&{rangedWound:true}),...(m.spiderAngry&&{spiderAngry:true}),...(m.giantProvoked&&{giantProvoked:true}),...(m.hp!==undefined&&{hp:m.hp})} as EnemyRoamDelta;
 }
 return out;
}
/** Files the present world, without the halls. */
function fold(state:GameState):KeptWorld{
 const {left:_left,...w}=state.world,out=(k:string)=>!hallKey(k);
 const world:WorldState={...w,changes:pick(w.changes,out),explored:pick(w.explored,out),defeated:[...w.defeated],
  fires:pick(w.fires,(_,f)=>!inHalls(f)),roaming:settled(w.roaming),remains:(w.remains??[]).filter(r=>!inHalls(r))};
 const q=state.quests;
 return structuredClone({world,containers:state.containers.filter(c=>c.floor===3&&!inHalls(c)),
  crates:(state.crates??[]).filter(c=>c.floor===3&&!inHalls(c)),
  ...(q&&{quests:{offers:q.offers,visited:q.visited,fieldCooldownChunks:q.fieldCooldownChunks,
   // A countdown stands still while the party is elsewhere
   active:q.active.map(quest=>{
    const node=quest.nodes[quest.currentNodeId];
    if(!node.stepLimit||node.startedAtStep===undefined)return quest;
    const {startedAtStep,...rest}=node;
    return {...quest,nodes:{...quest.nodes,[quest.currentNodeId]:{...rest,stepsUsed:Math.max(0,state.steps-startedAtStep)}}};
   })}})});
}
/** Puts a world in the place of the present one; the halls stay as they are. Writes into the given state. */
function unfold(state:GameState,kept:KeptWorld):void{
 countSpoils(state);
 const old=state.world,k=structuredClone(kept);
 state.world={...k.world,
  breached:old.breached,...(old.devoted&&{devoted:true}),
  changes:{...k.world.changes,...pick(old.changes,hallKey)},
  explored:{...k.world.explored,...pick(old.explored,hallKey)},
  fires:{...k.world.fires,...pick(old.fires,(_,f)=>inHalls(f))},
  remains:[...(k.world.remains??[]),...(old.remains??[]).filter(inHalls)],
  // One clock for all of them: fires burn down and moss grows back everywhere at once
  forageClock:Math.max(old.forageClock??0,k.world.forageClock??0)};
 state.enemies=state.enemies.filter(e=>e.floor!==3);
 state.containers=[...state.containers.filter(c=>c.floor!==3||inHalls(c)),...k.containers];
 state.crates=[...(state.crates??[]).filter(c=>c.floor!==3||inHalls(c)),...(k.crates??[])];
 if(state.quests){
  const fresh=emptyQuests(),q=k.quests??fresh;
  Object.assign(state.quests,{offers:q.offers,visited:q.visited,fieldCooldownChunks:q.fieldCooldownChunks,active:q.active});
  if(state.quests.modeEnabled)for(const quest of state.quests.active){
   const node=quest.nodes[quest.currentNodeId];
   if(node.stepLimit&&node.stepsUsed!==undefined){node.startedAtStep=state.steps-node.stepsUsed;delete node.stepsUsed;}
  }
 }
}
/** Newest first. The present world joins the others if anyone has walked beyond the halls; the oldest one not held makes room. */
function filed(state:GameState,without?:string):KeptWorld[]{
 const others=(state.worlds??[]).filter(k=>worldId(k.world)!==without&&worldId(k.world)!==worldId(state.world));
 const list=beyond(state.world)||state.quests?.active.length?[{...fold(state),...(state.worldHeld&&{held:true as const})},...others]:others;
 while(list.length>KEPT_WORLDS){
  let i=list.length-1;while(i>0&&list[i].held)i--;
  list.splice(i,1);
 }
 return list;
}
/** Opens a world nobody has seen. Writes into the given state. */
function openNew(state:GameState):void{
 const n=(state.worldsOpened??0)+1,last=recipeOf(state.world.seed,state.world.generatorVersion);
 // A stream of its own: the dice of the game are not touched
 const random=rng32((Math.imul(state.seed,0x9e3779b1)^Math.imul(n,0x85ebca6b)^state.steps)>>>0);
 const known=new Set([worldId(state.world),...(state.worlds??[]).map(k=>worldId(k.world))]);
 let seed=0;
 do{seed=seedOf(drawRecipe(last,state.omen,random),Math.floor(random()*0x2000));}while(known.has(RECIPE_VERSION+':'+seed));
 state.worlds=filed(state);delete state.worldHeld;
 unfold(state,{world:{...createWorld(seed),generatorVersion:RECIPE_VERSION,...(state.omen&&{omen:{...state.omen}})},containers:[]});
 state.worldsOpened=n;
}
/** On the way down through the portal: after a stay above it opens into another world, unless a job is still
 * waiting in the last one. Writes into the given state, says what happened. */
export function descend(state:GameState):void{
 if(!state.world.left)return;
 if(state.quests?.active.length){delete state.world.left;appendLog(state,'narrative',`Rozdělaná zakázka tě vede zpátky: ${worldName(state.world)}.`);return;}
 openNew(state);
 appendLog(state,'narrative',`Průlom se otevřel jinam. Za síněmi leží ${lower(worldName(state.world))}.`);
}
const lower=(s:string)=>s[0].toLowerCase()+s.slice(1);

export const travelBlocker=(state:GameState):string|null=>
 state.mode!=='playing'?'Výprava skončila':state.launch?'Výprava ze Scriptoria má jeden svět':!state.world.breached?'Průlom je ještě zavřený':
 state.activeEnemyId?'Nejdřív dobojuj':state.party.player.hp<=0?'Písař leží':state.dive?'Nejdřív se vynoř':null;
/** From the menu straight to the refuge of a kept world, or of a new one. The save and the party stay the same. */
export function travel(state:GameState,to:string|'new'):GameState{
 if(travelBlocker(state))return state;
 const next=cloneState(state);
 if(to==='new')openNew(next);
 else if(to!==worldId(state.world)){
  const kept=(state.worlds??[]).find(k=>worldId(k.world)===to);if(!kept)return state;
  next.worlds=filed(next,to);delete next.worldHeld;
  unfold(next,kept);if(kept.held)next.worldHeld=true;
 }else delete next.world.left;
 for(const k of ['explorationSmoke','slingReady','rangedEnemyId','ice','relief','yard'] as const)delete next[k];
 next.activeInscription=null;next.activeContainerId=null;next.visionCloudedTurns=0;next.expeditionStarted=true;
 next.floor=DESK_OUT.floor;next.x=DESK_OUT.x;next.y=DESK_OUT.y;next.dir=arrivalDirection(next,DESK_OUT.dir);
 syncWorldEnemies(next);revealAround(next,3,next.x,next.y);
 appendLog(next,'narrative',`Stojíš u Útočiště. Za síněmi leží ${lower(worldName(next.world))}.`);
 return next;
}
/** Holds a world on file, or lets it go. */
export function holdWorld(state:GameState,id:string,on:boolean):GameState{
 const mark=<T extends object>(o:T):T=>{const {held:_h,...rest}=o as T&{held?:true};return (on?{...rest,held:true}:rest) as T;};
 if(id===worldId(state.world)){const {worldHeld:_w,...rest}=state;return on?{...rest,worldHeld:true}:rest;}
 return {...state,worlds:(state.worlds??[]).map(k=>worldId(k.world)===id?mark(k):k)};
}
/** For a new game: the very first descent draws a world too. */
export const awaitWorld=(state:GameState):GameState=>({...state,world:{...state.world,left:true}});
