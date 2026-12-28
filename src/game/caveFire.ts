import {swimming} from './swim';
import {onLevel} from './world/caveLevels';
import {CAVE_CAMP} from './world/caveRelief';
import {survivalNeeded,survivalStatus,SHORT_REST_FUEL} from './survival';
import type {CaveFire,GameState} from './types';
import {bagCount} from './inventory';
import {CHUNK,chunkOf,VECTORS,caveChunk} from './world/coords';
import {tileAt} from './world/worldStore';
import {chunkForage} from './world/caveForage';
import {worldLayout,isRoom,roomAnchor} from './world/worldLayout';

export const FIRE_INTERACT_LABEL='Oheň a ohniště';
export const FIRE_RULES={fire:{initial:60,refuel:30,capacity:90,radius:2},hearth:{initial:100,refuel:45,capacity:140,radius:3},camp:{initial:100,refuel:45,capacity:140,radius:3}} as const;
export const FIRE_LIMIT=128;
export const caveFireEnabled=(s:GameState)=>s.floor===3&&s.world.generatorVersion>=2;
export const fireKey=(x:number,y:number)=>x+','+y;
export const fireRemaining=(s:GameState,f:CaveFire)=>Math.max(0,f.burnUntil-(s.world.forageClock??0));
export const firesInChunk=(s:GameState,cx:number,cy:number)=>Object.values(s.world.fires??{}).filter(f=>chunkOf(f.x)===cx&&chunkOf(f.y)===cy);
export const frontFirePosition=(s:GameState)=>({x:s.x+VECTORS[s.dir][0],y:s.y+VECTORS[s.dir][1]});
export function fireInReach(s:GameState):CaveFire|undefined{
 // from the bottom of the pit or the top of the rock no fire is within an arm's length
 if(!caveFireEnabled(s)||onLevel(s)||swimming(s))return;
 const p=frontFirePosition(s);
 return s.world.fires?.[fireKey(p.x,p.y)]??s.world.fires?.[fireKey(s.x,s.y)]??
  VECTORS.map(([dx,dy])=>s.world.fires?.[fireKey(s.x+dx,s.y+dy)]).find(Boolean);
}
export function firePlacementBlocker(s:GameState):string|null{
 if(!caveFireEnabled(s))return 'Pouze v dynamickém podzemí';
 const {x,y}=frontFirePosition(s),t=tileAt(s,3,x,y),cx=chunkOf(x),cy=chunkOf(y);
 // Keep fixed authored rooms and their props unchanged.
 if(caveChunk(cx,cy))return 'Oheň lze založit až v nově objevené části jeskyně';
 if(t?.kind!=='floor'||t.loot||t.note)return 'Před družinou musí být volné suché pole';
 if(fireInReach(s))return 'V dosahu už máš ohniště';
 if(s.enemies.some(e=>e.floor===3&&!e.defeated&&e.x===x&&e.y===y)||s.containers.some(c=>c.floor===3&&c.x===x&&c.y===y))return 'Pole je obsazené';
 if(chunkForage(s,cx,cy).some(a=>a.tx===x&&a.ty===y))return 'Nezakládej oheň na místě sběru surovin';
 const layout=worldLayout(s.world.seed,cx,cy,s.world.generatorVersion);
 if(isRoom(layout)){const [lx,ly]=roomAnchor(layout);if(x===cx*CHUNK+lx&&y===cy*CHUNK+ly)return 'Na tomto místě už je vybavení jeskyně';}
 if(Object.keys(s.world.fires??{}).length>=FIRE_LIMIT)return 'Dosažen limit ohňů v této výpravě';
 if(firesInChunk(s,cx,cy).length>=2)return 'V této části už jsou dva ohně';
 return null;
}
function transparent(s:GameState,x:number,y:number){
 const kind=tileAt(s,3,x,y)?.kind;
 return kind!==undefined&&!['wall','fixture','door_locked','secret_wall','breachable_wall','sealed_deep','cave_rock'].includes(kind);
}
/** Nearby fire lights the party only along an unobstructed line. No corner leaks. */
function seesFire(s:GameState,f:CaveFire){
 let x=s.x,y=s.y;
 const dx=Math.abs(f.x-x),dy=Math.abs(f.y-y),sx=Math.sign(f.x-x),sy=Math.sign(f.y-y);
 let err=dx-dy;
 while(x!==f.x||y!==f.y){
  const e=2*err,oldX=x,oldY=y;
  if(e>-dy){err-=dy;x+=sx;}if(e<dx){err+=dx;y+=sy;}
  if(x!==oldX&&y!==oldY&&(!transparent(s,x,oldY)||!transparent(s,oldX,y)))return false;
  if(!transparent(s,x,y))return false;
 }
 return true;
}
export function nearbyLitFire(s:GameState):CaveFire|undefined{
 if(!caveFireEnabled(s))return;
 return Object.values(s.world.fires??{}).filter(f=>Math.abs(f.x-s.x)+Math.abs(f.y-s.y)<=FIRE_RULES[f.stage].radius&&fireRemaining(s,f)>0&&seesFire(s,f))
  .sort((a,b)=>Math.abs(a.x-s.x)+Math.abs(a.y-s.y)-Math.abs(b.x-s.x)-Math.abs(b.y-s.y))[0];
}
/** The light of the formula Lux: enough to see by and to be seen by, a little more than the cat's eyes. */
export const LUX_LIGHT=55;
/** While her eyes glow, the party sees as by half a torch. */
export const CAT_EYES_LIGHT=50;
export function effectiveLight(s:GameState):number{
 const f=nearbyLitFire(s),own=Math.max(s.torchFuel,s.catBond?.shining?CAT_EYES_LIGHT:0,s.lux?LUX_LIGHT:0);
 if(!f)return own;
 const d=Math.abs(f.x-s.x)+Math.abs(f.y-s.y);
 return Math.max(own,(f.stage==='fire'?67:85)-d*16);
}
export function nearBuiltFlame(s:GameState):boolean{
 if(!caveFireEnabled(s))return false;
 return Object.values(s.world.fires??{}).some(f=>Math.abs(f.x-s.x)+Math.abs(f.y-s.y)<=1&&fireRemaining(s,f)>0&&seesFire(s,f));
}

export const CAMP_REST_FUEL=20;
export const CAMP_REST_CALM=35;
export const campMeal=(s:GameState)=>bagCount(s,'cooked_meat')>0?'cooked_meat' as const:bagCount(s,'bread')>0?'bread' as const:bagCount(s,'cooked_mushrooms')>0?'cooked_mushrooms' as const:undefined;
/** Rest is quiet, requires a live camp, a ration, fuel and a living wounded
 * party or low Calm. The roll itself happens only in the engine. */
export function campRestBlocker(s:GameState):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Teď nelze odpočívat';
 const f=fireInReach(s);if(!f||f.stage!=='camp')return 'Nejdřív vybuduj tábořiště';
 if(fireRemaining(s,f)<CAMP_REST_FUEL)return 'Přilož dřevo – odpočinek stojí 20 kroků paliva';
 if(!campMeal(s))return 'Chybí porce pečeného masa, chleba nebo hub';
 if(s.party.player.hp<=0||s.party.havel.hp<=0)return 'Nejdřív pomoz padlému na nohy';
 if(s.party.player.hp>=s.party.player.maxHp&&s.party.havel.hp>=s.party.havel.maxHp&&s.calm>=100&&!survivalNeeded(s))return 'Družina je odpočatá';
 return null;
}

/** A short pause at a lit stone hearth/camp. Pays fuel, not a meal; same real threat model. */
export function shortCaveRestBlocker(s:GameState):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Teď nelze odpočívat';
 const f=fireInReach(s);if(!f||f.stage==='fire')return 'Nejdřív vybuduj kamenné ohniště';
 if(fireRemaining(s,f)<SHORT_REST_FUEL)return 'Přilož dřevo – krátký odpočinek stojí 8 kroků paliva';
 if(s.party.player.hp<=0||s.party.havel.hp<=0)return 'Nejdřív pomoz padlému na nohy';
 if(survivalStatus(s).fatigue<20)return 'Družina zatím není unavená';
 return null;
}

/** The camp by the pool under the overhang is found with its fire laid and burning. After that it is a fire like any
 * other: it burns down with the steps taken below and takes wood again. */
export function installCaveCamp(s:GameState):void{
 if(s.world.generatorVersion<2)return;
 const key=fireKey(CAVE_CAMP.x,CAVE_CAMP.y),fires=s.world.fires??{};
 if(fires[key]||Object.keys(fires).length>=FIRE_LIMIT)return;
 s.world.fires={...fires,[key]:{...CAVE_CAMP,stage:'camp',burnUntil:(s.world.forageClock??0)+FIRE_RULES.hearth.capacity}};
}
