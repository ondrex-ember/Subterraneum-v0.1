import {restoreSilvaAccess} from './silvaOccidentalis';
import {restorePalusAccess} from './palus';
import {SLOT} from './edition';
import {installCellaWinged} from './cellaWinged';
import {installCellaFly} from './cellaFly';
import {installCellaSpider} from './cellaSpider';
import {foldPrecinct,installPrecinct,unfoldPrecinct,untouched} from './precinctData';
import {readPonds} from './ponds';
import {readStones,readStonesTaken} from './looseStones';
import {readStove} from './stove';
import {readWoodcut} from './woodcutting';
import {validSilva} from './silvaData';
import {installBestiary,installCatWays,installMuscaBestiary,installMuscaSpawns,installLacus} from './dungeonData';
import {readBeak} from './beakThings';
import {installWingedFoes} from './wingedFoes';
import {validCrate} from './enemyCrates';
import {reconcileFriendlyCat} from './friendlyCat';
import {installWinterGarden} from './monasteryData';
import {installPassage} from './wellPassage';
import {syncConnectors} from './connectors';
import {installStaticInfill} from './staticInfill';
import {installStairLanding,installUndercroftPassage} from './undercroft';
import {installSanctum} from './sanctum';
import {installTonicBrick} from './tonic';
import {validCatBond,validStock} from './catBond';
import {validWinterGarden} from './winterGarden';
import {canPrepareSling,rangedOpponent} from './slingSystem';
import {STARVATION_INTERVAL,THIRST_STAGES} from './survival';
import {FIRE_LIMIT,FIRE_RULES,fireKey,installCaveCamp} from './caveFire';
import {onLevel} from './world/caveLevels';
import {stairOf,upperStairPlace} from './churchTower';
import type { GameState,WorldState } from './types';
import {createWorld,installCavePickaxe,syncWorldEnemies,getTile,generatedEnemyOrigin,reconcileCaveRelief} from './world/worldStore';
import {isTorch} from './torchSystem';
import {ITEM_IDS} from './itemCatalog';
import {isSupportedGeneratorVersion} from './world/generateChunk';
import {buildExpeditionResult,newExpeditionId,type ExpeditionResult} from './expeditionResult';
import {validQuests} from './quests/questSave';
import {validJournal} from './journalStore';
import {KEPT_WORLDS,type KeptWorld} from './worlds';
import {HERO} from './hero';
export const GAME_STATE_VERSION=6;
export const STORAGE_KEY='subterraneum_expedition_v6'+SLOT;
export const PREVIOUS_KEY='subterraneum_expedition_v5'+SLOT;
export const BACKUP_KEY='subterraneum_expedition_v5_backup'+SLOT;
export const PRE_WORLD_BACKUP_KEY='subterraneum_expedition_v6_pre_world_backup'+SLOT;
export const LEGACY_RESULT_KEY='subterraneum_result_v1'+SLOT;
export const RESULTS_KEY='subterraneum_expedition_results_v1'+SLOT;
/** A save the game cannot read is moved here, never deleted, once the player starts another expedition. */
export const SET_ASIDE_KEY='subterraneum_expedition_odlozena'+SLOT;
let issue:string|null=null;
/** Which part of a save did not pass, for the message to the player. */
let fault='';
const bad=(part:string):false=>{fault||=part;return false;};
/** The last string this tab wrote or read and found good: it need not be parsed again with every step. */
let good:{raw:string;id:string|undefined}|null=null;
export const getSaveIssue=()=>issue;
const record=(x:unknown):x is Record<string,any>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const int=(x:unknown):x is number=>Number.isSafeInteger(x);
const coordKey=/^-?\d+,-?\d+$/;
const tileKinds=new Set(['floor','wall','bush_wall','door_locked','door_open','secret_wall','secret_open','hatch_up','hatch_down','stairs_down','stairs_up','alcove','inscription','water','cave_pit','cave_pool','cave_rock','gas','shrine','sealed_deep','breachable_wall','breach','breach_return','fixture','monastery_up','monastery_down','foculus_up']);
const knownItems=new Set<string>([...ITEM_IDS,'grose']);
function validTile(t:unknown,partial=false):boolean{
 if(!record(t)||Object.hasOwn(t,'__proto__')||(!partial||'kind' in t)&&!tileKinds.has(t.kind))return false;
 if(t.silva!==undefined&&!validSilva(t.silva))return false;
 if(t.loot!==undefined){const l=t.loot;if(!record(l)||typeof l.id!=='string'||typeof l.label!=='string'||typeof l.collected!=='boolean'||!Array.isArray(l.items)||!l.items.every((i:unknown)=>record(i)&&knownItems.has(i.item)&&int(i.amount)&&i.amount>0))return false;}
 if(t.note!==undefined&&(!record(t.note)||typeof t.note.title!=='string'||typeof t.note.body!=='string'))return false;
 if(t.portal!==undefined){const p=t.portal;if(!record(p)||!int(p.targetFloor)||!int(p.targetX)||!int(p.targetY)||(p.targetDir!==undefined&&![0,1,2,3].includes(p.targetDir)))return false;}
 if(t.chalkMark!==undefined&&typeof t.chalkMark!=='boolean'||t.gate!==undefined&&t.gate!==true)return false;
 if(t.doorUnlocked!==undefined&&t.doorUnlocked!==true)return false;
 if(t.lockKey!==undefined&&!knownItems.has(t.lockKey)||t.looseBrick!==undefined&&t.looseBrick!==true||t.lamp!==undefined&&t.lamp!==true)return false;
 if(t.catHole!==undefined&&t.catHole!==true||t.barred!==undefined&&t.barred!==true||t.barFrom!==undefined&&![0,1,2,3].includes(t.barFrom)||t.catLever!==undefined&&(typeof t.catLever!=='string'||!coordKey.test(t.catLever)))return false;
 if(t.forageTaken!==undefined&&t.forageTaken!==true)return false;
 if(t.forageReadyAt!==undefined&&(!int(t.forageReadyAt)||t.forageReadyAt<1||t.forageTaken!==true))return false;
 return true;
}
function validInvestigation(v:unknown):boolean{
 return record(v)&&int(v.x)&&int(v.y)&&int(v.remaining)&&v.remaining>=1&&v.remaining<=3;
}
const point=(v:unknown):v is {x:number;y:number}=>record(v)&&int(v.x)&&int(v.y);
const near=(v:unknown,origin:{x:number;y:number},radius:number)=>point(v)&&Math.abs(v.x-origin.x)+Math.abs(v.y-origin.y)<=radius;
function validMemory(v:Record<string,any>,origin:{x:number;y:number}):boolean{
 if(v.investigation!==undefined&&(!validInvestigation(v.investigation)||!near(v.investigation,origin,15)))return false;
 if(v.awareness!==undefined){
  const a=v.awareness;
  if(!record(a)||!['unaware','suspicious','alerted'].includes(a.level)||![0,1,2,3].includes(a.facing)||!int(a.warning)||a.warning<0||a.warning>2||!int(a.lost)||a.lost<0||a.lost>4||a.last!==undefined&&!near(a.last,origin,17))return false;
 }
 if(v.aid!==undefined&&(!near(v.aid,origin,14)||!int(v.aid.remaining)||v.aid.remaining<0||v.aid.remaining>2))return false;
 if(v.calledForAid!==undefined&&v.calledForAid!==true||v.retreatWound!==undefined&&v.retreatWound!==true||v.rangedWound!==undefined&&v.rangedWound!==true||v.spiderAngry!==undefined&&v.spiderAngry!==true||v.giantProvoked!==undefined&&v.giantProvoked!==true||v.wingedProvoked!==undefined&&v.wingedProvoked!==true)return false;
 return v.retreat===undefined||near(v.retreat,origin,6);
}
function validRoam(v:unknown):boolean{
 return record(v)&&int(v.homeX)&&int(v.homeY)&&validMemory(v,{x:v.homeX,y:v.homeY});
}
function validWorld(w:unknown):w is WorldState{
 if(!record(w)||!int(w.seed)||w.seed<0||w.seed>0xffffffff||!isSupportedGeneratorVersion(w.generatorVersion)||typeof w.breached!=='boolean'||!record(w.changes)||!record(w.explored)||!Array.isArray(w.defeated))return false;
 if(w.left!==undefined&&w.left!==true||w.omen!==undefined&&!validOmen(w.omen))return false;
 if(w.forageClock!==undefined&&(!int(w.forageClock)||w.forageClock<0))return false;
 if(w.fires!==undefined&&(!record(w.fires)||w.generatorVersion<2||Object.keys(w.fires).length>FIRE_LIMIT||!Object.entries(w.fires).every(([k,f])=>record(f)&&int(f.x)&&int(f.y)&&k===fireKey(f.x,f.y)&&['fire','hearth','camp'].includes(f.stage)&&int(f.burnUntil)&&f.burnUntil>=0&&f.burnUntil<=(w.forageClock??0)+FIRE_RULES.hearth.capacity)))return false;
 if(!Object.entries(w.explored).every(([k,v])=>coordKey.test(k)&&typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)))return false;
 if(w.roaming!==undefined){
  if(!record(w.roaming)||!Object.entries(w.roaming).every(([id,m])=>{
   const origin=generatedEnemyOrigin(id);
   return !!origin&&record(m)&&int(m.x)&&int(m.y)&&Math.abs(m.x-origin.x)+Math.abs(m.y-origin.y)<=(id.startsWith('m:')?48:6)&&validMemory(m,origin)&&
    (m.hp===undefined||(m.retreatWound===true||m.rangedWound===true||m.giantProvoked===true||m.wingedProvoked===true||(id.startsWith('s:')||id.startsWith('m:')))&&int(m.hp)&&m.hp>0&&m.hp<=10000);
  }))return false;
 }
 if(!w.defeated.every((id:unknown)=>typeof id==='string'&&/^[wafsgm]:-?\d+,-?\d+:\d+$/.test(id)))return false;
 return Object.entries(w.changes).every(([k,v])=>coordKey.test(k)&&record(v)&&Object.entries(v).every(([i,p])=>/^\d+$/.test(i)&&+i<256&&validTile(p,true)));
}
const WEATHERS=new Set(['clear','cloudy','fog','rain','snow','storm']),SEASONS=new Set(['spring','summer','autumn','winter']);
const validOmen=(o:unknown)=>record(o)&&WEATHERS.has(o.weather)&&SEASONS.has(o.season);
const validContainer=(c:unknown)=>record(c)&&typeof c.id==='string'&&int(c.x)&&int(c.y)&&Array.isArray(c.items);
/** Worlds on file. One that cannot be read is left out; the expedition loads without it. */
function keptWorlds(v:unknown):KeptWorld[]{
 if(!Array.isArray(v))return [];
 return v.filter(k=>record(k)&&validWorld(k.world)&&Array.isArray(k.containers)&&k.containers.every(validContainer)&&(k.crates===undefined||Array.isArray(k.crates)&&k.crates.every(validCrate))).slice(0,KEPT_WORLDS).map(k=>{
  const q=k.quests===undefined?undefined:validQuests({...k.quests,version:1});
  return {world:k.world,containers:k.containers,...(k.crates&&{crates:k.crates}),...(k.held===true&&{held:true as const}),
   ...(q&&{quests:{offers:q.offers,active:q.active,visited:q.visited,fieldCooldownChunks:q.fieldCooldownChunks}})};
 });
}
function validBase(s:unknown,version:number,preWorld=false):s is GameState{
 fault='';
 if(!record(s)||s.stateVersion!==version||!['playing','paused','gameover'].includes(s.mode)||!int(s.seed)||!int(s.rngState)||!int(s.x)||!int(s.y)||![0,1,2,3].includes(s.dir)||!int(s.floor)||!record(s.floors)||Object.hasOwn(s.floors,'3'))return bad('základ');
 const isKnownFloor=s.floor===3?version===6:Object.hasOwn(s.floors,String(s.floor));
 if(!isKnownFloor)return bad('patro');
 const requiredIds=[-1,0,1,2];
 for(const id of requiredIds){if(!Object.hasOwn(s.floors,String(id)))return bad('chybějící patro');}
 for(const key of Object.keys(s.floors)){
  const id=Number(key);
  if(!int(id)||id===3)return bad('číslo patra');
  const m=s.floors[id];
  if(!record(m)||!int(m.width)||!int(m.height)||m.width<1||m.height<1||!Array.isArray(m.tiles)||m.tiles.length!==m.height||!Array.isArray(m.explored)||m.explored.length!==m.height)return bad('rozměry patra');
  if(!m.tiles.every((r:unknown)=>untouched(r)||Array.isArray(r)&&r.length===m.width&&r.every(t=>validTile(t)))||!m.explored.every((r:unknown)=>Array.isArray(r)&&r.length===m.width&&r.every(t=>typeof t==='boolean')))return bad('pole mapy');
 }
 if(!Number.isFinite(s.torchFuel)||s.torchFuel<0||s.torchFuel>100)return bad('louč');
 if(s.survival!==undefined){
  const v=s.survival;
  const percent=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100&&Number.isInteger(n*8);
  if(!record(v)||!percent(v.hunger)||!percent(v.fatigue)||!int(v.starvationTicks)||v.starvationTicks<0||v.starvationTicks>=STARVATION_INTERVAL||v.hunger<100&&v.starvationTicks!==0)return bad('hlad a únava');
  if(v.thirst!==undefined&&!percent(v.thirst)||v.parched!==undefined&&(!int(v.parched)||v.parched<0||v.parched>=STARVATION_INTERVAL||!(Number(v.thirst)>=THIRST_STAGES.parched)))return bad('žízeň');
 }
 if(s.water!==undefined){
  const w=s.water;
  if(!record(w)||![w.raw,w.boiled,w.holy].every(n=>int(n)&&n>=0)||w.raw+w.boiled+w.holy>3)return bad('měch');
 }
 if(s.lux!==undefined&&(!int(s.lux)||s.lux<1||s.lux>200))return bad('světlo');
 if(s.ice!==undefined&&(!record(s.ice)||!int(s.ice.floor)||!int(s.ice.left)||s.ice.left<1||!Array.isArray(s.ice.cells)||s.ice.cells.length>12||!s.ice.cells.every((c:unknown)=>typeof c==='string'&&c.length<16)))return bad('led');
 if(s.slingReady!==undefined&&s.slingReady!==true||s.rangedEnemyId!==undefined&&(typeof s.rangedEnemyId!=='string'||s.rangedEnemyId.length>200))return bad('prak');
 if(s.torchKind!==undefined&&!isTorch(s.torchKind))return bad('louč');
 if(s.torchReserve!==undefined&&(!Number.isFinite(s.torchReserve)||s.torchReserve<=0||s.torchReserve>100||s.torchFuel!==0))return bad('louč');
 if(record(s.monastery)&&s.monastery.garden!==undefined&&!validWinterGarden(s.monastery.garden))return bad('zahrada');
 if(s.catBond!==undefined&&!validCatBond(s.catBond))return bad('kočka');
 if(s.borrowed!==undefined&&!validStock(s.borrowed))return bad('půjčené věci');
 if(record(s.monastery)&&s.monastery.chest!==undefined&&(!record(s.monastery.chest)||!int(s.monastery.chest.places)||s.monastery.chest.places<0||!validStock(s.monastery.chest.items)))return bad('truhla');
 if(record(s.monastery)&&s.monastery.stove!==undefined&&!record(s.monastery.stove))return bad('kamna');
 if(!record(s.monastery)||!record(s.party)||!record(s.party.player)||!record(s.party.havel)||!record(s.bag)||!Array.isArray(s.enemies)||!Array.isArray(s.containers)||!Array.isArray(s.logs)||!Array.isArray(s.quick))return bad('družina');
 for(const p of [s.party.player,s.party.havel])if(!record(p.stats)||!record(p.base)||!record(p.gear)||!Number.isFinite(p.hp)||!Number.isFinite(p.maxHp))return bad('družina');
 if(!s.enemies.every((e:unknown)=>record(e)&&typeof e.id==='string'&&int(e.x)&&int(e.y)&&record(e.dnd)&&Array.isArray(e.intents)&&(e.roam===undefined||validRoam(e.roam)&&Math.abs(e.x-e.roam.homeX)+Math.abs(e.y-e.roam.homeY)<=6)))return bad('nepřátelé');
 if(s.explorationSmoke!==undefined){const c=s.explorationSmoke;if(!record(c)||!int(c.x)||!int(c.y)||!int(c.floor)||!int(c.remaining)||c.remaining<1||c.remaining>3)return bad('dým');}
 if(!s.containers.every((c:unknown)=>record(c)&&typeof c.id==='string'&&int(c.x)&&int(c.y)&&Array.isArray(c.items)))return bad('schránky');
 if(s.crates!==undefined&&(!Array.isArray(s.crates)||!s.crates.every(validCrate)))return bad('bedny');
 if(version===6&&!preWorld&&(!validWorld(s.world)||!int(s.breachAttempts)||s.breachAttempts<0||s.breachAttempts>3||typeof s.objectiveReached!=='boolean'||typeof s.expeditionStarted!=='boolean'))return bad('jeskyně');
 if(s.floor!==3){const m=s.floors[s.floor];if(s.x<0||s.y<0||s.x>=m.width||s.y>=m.height)return bad('poloha družiny');}
 else if(preWorld||!s.world?.breached)return bad('průlom');
 return true;
}
/** A chase in real time leads a foe farther from its post than a save may hold. In the saved copy it is back at its post,
 * with its wounds but without the memory of the chase. Older saves, written before this, are mended the same way. */
export function settleRoaming<T>(input:T):T{
 const s=input as Record<string,any>;
 if(!record(s)||!Array.isArray(s.enemies))return input;
 const wounds=(m:Record<string,any>)=>Object.fromEntries(['calledForAid','retreatWound','rangedWound','spiderAngry','giantProvoked','wingedProvoked'].filter(k=>m[k]===true).map(k=>[k,true]));
 const far=(a:{x:number;y:number},x:number,y:number,limit=6)=>Math.abs(a.x-x)+Math.abs(a.y-y)>limit;
 let moved=false;
 const taken=new Set<string>([s.floor+':'+s.x+','+s.y]);
 for(const e of s.enemies)if(record(e)&&!e.defeated)taken.add(e.floor+':'+e.x+','+e.y);
 const enemies=s.enemies.map((e:any)=>{
  const m=record(e)?e.roam:undefined;
  if(!record(m)||!int(m.homeX)||!int(m.homeY)||!int(e.x)||!int(e.y))return e;
  const away=far(e as any,m.homeX,m.homeY,e.sprite==='giant_fly'?48:6);
  if(!away&&validRoam(m))return e;
  moved=true;
  let x=e.x,y=e.y;
  if(away){
   const tiles=s.floors?.[e.floor]?.tiles;
   const free=(tx:number,ty:number)=>!taken.has(e.floor+':'+tx+','+ty)&&(!Array.isArray(tiles)||['floor','water','door_open','secret_open'].includes(tiles[ty]?.[tx]?.kind));
   [x,y]=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1],[2,0],[-2,0],[0,2],[0,-2]].map(([dx,dy])=>[m.homeX+dx,m.homeY+dy]).find(([tx,ty])=>free(tx,ty))??[m.homeX,m.homeY];
   if(!e.defeated)taken.add(e.floor+':'+x+','+y);
  }
  return {...e,x,y,roam:{homeX:m.homeX,homeY:m.homeY,...wounds(m)}};
 });
 let world=s.world;
 if(record(world)&&record(world.roaming)){
  const roaming:Record<string,any>={};let changed=false;
  for(const [id,m] of Object.entries(world.roaming)){
   const origin=generatedEnemyOrigin(id);
   if(!origin||!record(m)||!int(m.x)||!int(m.y)||!far(m as any,origin.x,origin.y,id.startsWith('m:')?48:6)&&validMemory(m,origin)){roaming[id]=m;continue;}
   changed=true;const at=far(m as any,origin.x,origin.y,id.startsWith('m:')?48:6)?origin:{x:m.x,y:m.y};
   roaming[id]={x:at.x,y:at.y,...wounds(m),...(m.hp!==undefined&&{hp:m.hp})};
  }
  if(changed){moved=true;world={...world,roaming};}
 }
 return moved?{...s,enemies,world} as T:input;
}
function upgradeWorld(parsed:unknown,version:5|6):GameState{
 if(!validBase(parsed,version,true))throw new Error('Neplatná uložená výprava před generovaným světem.');
 const s=structuredClone(parsed);
 s.stateVersion=6;s.world=createWorld(s.seed);s.breachAttempts=0;s.objectiveReached=false;
 s.expeditionStarted=s.floor!==-1||s.steps>0;
 // The old only guardian is tagged during migration; future runtime never inspects its ID.
 const guard=s.enemies.find(e=>e.floor===2&&e.id==='wraith_censer')??s.enemies.find(e=>e.floor===2&&e.x===5&&e.y===7&&e.dnd.archetype==='undead');
 if(guard){guard.guardsObjective='carbunculus';guard.guardian=true;}
 for(const e of s.enemies)if(e.guardian)e.guardsObjective='carbunculus';
 s.expeditionId??=newExpeditionId();
 installCavePickaxe(s);installSanctum(s);installCaveCamp(s);installTonicBrick(s);return s;
}
export function migrateV5(parsed:unknown):GameState{return upgradeWorld(parsed,5);}
const isPreWorldV6=(s:unknown)=>record(s)&&s.stateVersion===6&&!Object.hasOwn(s,'world')&&typeof s.expeditionId==='string'&&record(s.startedWith)&&validBase(s,6,true);
export function serializeExpedition(state:GameState):string{
 // Generated tiles never enter the serialized graph. Pristine generated foes are reconstructible;
 // keep active combat or wounded foes in the current window; exploration positions are sparse world.roaming deltas.
 const enemies=state.enemies.filter(e=>e.floor!==3||!e.defeated&&(e.id===state.activeEnemyId||e.hp!==e.maxHp||e.intentIndex!==0||e.conditions.length>0||e.moraleState!=='steady'));
 return JSON.stringify(foldPrecinct(settleRoaming({...state,enemies})));
}
/** Keeps an unreadable save under its own key, up to three of them. */
function setAside(raw:string,storage:Storage):void{
 const keys=[SET_ASIDE_KEY,SET_ASIDE_KEY+'_2',SET_ASIDE_KEY+'_3'];
 if(keys.some(k=>storage.getItem(k)===raw))return;
 storage.setItem(keys.find(k=>!storage.getItem(k))??keys[2],raw);
}
/** A game saved under the scribe's former name takes the one he has now. */
function nameHero(s:GameState):GameState{if(HERO.formerNames.includes(s.party.player.name))s.party.player.name=HERO.name;return s;}
/** An expedition from a file: any version the game itself can still read, mended the same way. Throws with the faulty part. */
export function readExpedition(raw:string):GameState{
 let version:unknown;
 try{version=JSON.parse(raw)?.stateVersion;}catch{throw new Error('Soubor není čitelný.');}
 if(version===5)return restoreInfill(nameHero(migrateV5(JSON.parse(raw))));
 fault='';
 const saved=readSaved(raw);
 if(!saved)throw new Error('Nečitelná část: '+(fault||'neznámá')+'.');
 return restoreInfill(nameHero(saved.preWorld?upgradeWorld(saved.state,6):saved.state));
}
function restoreInfill(s:GameState):GameState{
 if(s.mode!=='gameover'){const infill=installStaticInfill(s),annex=installMuscaBestiary(s);installCellaFly(s);installCellaSpider(s);installCellaWinged(s);installLacus(s);restorePalusAccess(s);restoreSilvaAccess(s);installWingedFoes(s);if(infill||annex)syncConnectors(s.floors);}
 return s;
}
/** null for a save that cannot be read at all. */
function readSaved(raw:string):{state:GameState;preWorld:boolean}|null{
 let parsed:unknown;
 try{parsed=JSON.parse(raw);}catch{bad('soubor');return null;}
 if(isPreWorldV6(parsed))return {state:parsed as GameState,preWorld:true};
 const mended=settleRoaming(unfoldPrecinct(parsed));
 if(!validBase(mended,6))return null;
 // Quests are mended on their own; whatever is wrong with them, the expedition loads.
 const state={...mended,
  ...(mended.quests!==undefined&&{quests:validQuests(mended.quests)}),
  ...(mended.journal!==undefined&&{journal:validJournal(mended.journal)}),
  ...(mended.worlds!==undefined&&{worlds:keptWorlds(mended.worlds)}),
  ...(mended.ponds!==undefined&&{ponds:readPonds(mended.ponds)}),
  ...(mended.frost!==undefined&&{frost:mended.frost===true}),
  ...(mended.sunk!==undefined&&{sunk:Array.isArray(mended.sunk)?mended.sunk.filter(id=>typeof id==='string'):[]}),
  ...(mended.beak!==undefined&&{beak:readBeak(mended.beak)}),
  ...(mended.stones!==undefined&&{stones:readStones(mended.stones)}),
  ...(mended.stonesTaken!==undefined&&{stonesTaken:readStonesTaken(mended.stonesTaken)}),
  ...(mended.woodcut!==undefined&&{woodcut:readWoodcut(mended.woodcut)}),
  ...(mended.stoneHits!==undefined&&{stoneHits:Number.isSafeInteger(mended.stoneHits)&&mended.stoneHits>0?mended.stoneHits:0})};
 // A stove with nonsense in it is mended, not refused
 if(state.monastery.stove!==undefined)state.monastery={...state.monastery,stove:readStove(state.monastery.stove)};
 // A game is always taken up at the surface
 delete state.dive;
 if(state.omen!==undefined&&!validOmen(state.omen))delete state.omen;
 if(state.worldHeld!==undefined&&state.worldHeld!==true)delete state.worldHeld;
 if(state.worldsOpened!==undefined&&!(int(state.worldsOpened)&&state.worldsOpened>=0))delete state.worldsOpened;
 if(state.spoils!==undefined&&!(record(state.spoils)&&typeof state.spoils.day==='string'&&int(state.spoils.loot)&&int(state.spoils.foes)))delete state.spoils;
 // the stair from the loft to the bells has got two landings since a save may have been made
 if(state.relief==='turris_alta'&&Number.isFinite(state.climb))Object.assign(state,upperStairPlace(state.climb!));
 return {state,preWorld:false};
}
function saveResult(state:GameState,storage:Storage){
 const result=buildExpeditionResult(state);if(!result)return;
 const raw=storage.getItem(RESULTS_KEY),pending:ExpeditionResult[]=raw?JSON.parse(raw):[];
 if(!Array.isArray(pending))throw new Error('Poškozený archiv výsledků.');
 if(!pending.some(r=>r.expeditionId===result.expeditionId)){pending.push(result);storage.setItem(RESULTS_KEY,JSON.stringify(pending));}
}
export type ArchivedResult=ExpeditionResult|{v:1;expeditionId:string;seed:number;outcome:string;items:unknown;grose:number;injuryDays:number;steps?:undefined;trust:'unverified-local'};
export function listExpeditionResults():ArchivedResult[]{
 if(typeof window==='undefined')return [];
 try{const storage=window.localStorage,raw=storage.getItem(RESULTS_KEY),p=raw?JSON.parse(raw):[];const out:ArchivedResult[]=Array.isArray(p)?p.filter(r=>r?.schema==='subterra-expedition-result/1'&&typeof r.expeditionId==='string'):[];const prior=JSON.parse(storage.getItem(LEGACY_RESULT_KEY)??'null');if(prior?.v===1&&typeof prior.expeditionId==='string'&&!out.some(r=>r.expeditionId===prior.expeditionId))out.push({...prior,trust:'unverified-local'});return out;}catch{return [];}
}
export function saveExpeditionState(state:GameState):boolean{
 if(typeof window==='undefined'||state.mode==='title')return true;
 try{
  const storage=window.localStorage,raw=storage.getItem(STORAGE_KEY),legacy=storage.getItem(PREVIOUS_KEY);
  // First make sure that what is about to be written can be read again; a good save is never replaced by a broken one
  const next=serializeExpedition(state);
  if(!validBase(settleRoaming(state),6))throw new Error('Tento stav nejde uložit ('+fault+'), poslední dobré uložení zůstává.');
  // Preserve v5 even if the player starts a new expedition before selecting Continue.
  if(legacy&&!storage.getItem(BACKUP_KEY))storage.setItem(BACKUP_KEY,legacy);
  if(raw&&raw!==good?.raw){
   const old=readSaved(raw);
   if(!old)setAside(raw,storage);
   else{
    if(old.preWorld&&!storage.getItem(PRE_WORLD_BACKUP_KEY))storage.setItem(PRE_WORLD_BACKUP_KEY,raw);
    if(old.state.expeditionId!==state.expeditionId)saveResult(old.preWorld?upgradeWorld(old.state,6):old.state,storage);
   }
  }else if(raw&&good&&good.id!==state.expeditionId){const old=readSaved(raw);if(old&&!old.preWorld)saveResult(old.state,storage);}
  saveResult(state,storage);
  if(next!==raw)storage.setItem(STORAGE_KEY,next);
  good={raw:next,id:state.expeditionId};
  issue=null;return true;
 }catch(e){issue='Uložení se nezdařilo. Původní save nebyl smazán. '+(e instanceof Error?e.message:'');return false;}
}
export function loadExpeditionState():GameState|null{
 if(typeof window==='undefined')return null;
 try{
  const storage=window.localStorage,raw=storage.getItem(STORAGE_KEY);
  let s:GameState;
  if(raw){
   const saved=readSaved(raw);
   if(!saved)throw new Error('Nečitelná část: '+(fault||'neznámá')+'.');
   if(saved.preWorld){s=upgradeWorld(saved.state,6);if(!storage.getItem(PRE_WORLD_BACKUP_KEY))storage.setItem(PRE_WORLD_BACKUP_KEY,raw);storage.setItem(STORAGE_KEY,serializeExpedition(s));}
   else s=saved.state;
  }
  else{
   const legacy=storage.getItem(PREVIOUS_KEY);if(!legacy){issue=null;return null;}
   s=migrateV5(JSON.parse(legacy));
   if(!storage.getItem(BACKUP_KEY))storage.setItem(BACKUP_KEY,legacy);
   storage.setItem(STORAGE_KEY,serializeExpedition(s));
  }
  nameHero(s);
  // Existing Victus saves keep the exact lit fuel and acquire the reusable tool once.
  if(s.torchKind===undefined){s.torchKind='torch_resin';s.bag.flint_steel=1;if(s.startedWith)s.startedWith.items.flint_steel=1;}
  if(s.mode!=='gameover'){installBestiary(s);installCatWays(s);installCavePickaxe(s);installWinterGarden(s);installPrecinct(s);installPassage(s);installUndercroftPassage(s);installStairLanding(s);installSanctum(s);installCaveCamp(s);installTonicBrick(s);installStaticInfill(s);installMuscaBestiary(s);installMuscaSpawns(s);installCellaFly(s);installCellaSpider(s);installCellaWinged(s);installLacus(s);restorePalusAccess(s);restoreSilvaAccess(s);installWingedFoes(s);syncConnectors(s.floors);}
  // A level that does not fit where the party stands is forgotten before the ground is checked
  if(s.relief&&!onLevel(s))delete s.relief;
  if(!stairOf(s.relief)||!Number.isFinite(s.climb))delete s.climb;
  reconcileCaveRelief(s);
  if(s.floor===3){if(!getTile(s,s.x,s.y)||getTile(s,s.x,s.y)?.kind==='wall')throw new Error('Neplatná pozice v podzemí.');syncWorldEnemies(s);}
  s.mode=s.mode==='paused'?'playing':s.mode;s.activeContainerId=null;delete s.catBond?.shining;if(!canPrepareSling(s))delete s.slingReady;if(!rangedOpponent(s))delete s.rangedEnemyId;issue=null;return reconcileFriendlyCat(s);
 }catch(e){issue='Uloženou výpravu nelze načíst. Novou můžeš začít hned, stará zůstane odložená v prohlížeči. '+(e instanceof Error?e.message:'');return null;}
}
/** Explicit request to clear valid active save only; archived or corrupt results are not removed. */
export function clearExpeditionState():void{
 if(typeof window==='undefined')return;
 try{const storage=window.localStorage,raw=storage.getItem(STORAGE_KEY);if(!raw)return;
 const s=JSON.parse(raw);if(validBase(s,6)&&s.mode!=='gameover'&&!storage.getItem(PREVIOUS_KEY))storage.removeItem(STORAGE_KEY);
 }catch{/* never destroy an unreadable save */}
}
