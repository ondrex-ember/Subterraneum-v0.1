import {nestEnemies} from '../spiderNest';
import type { DungeonTile,DungeonEnemy,AnimalEnemySpriteId } from '../types';
import {CHUNK,caveChunk,hash32,rng32,tileIndex,VECTORS} from './coords';
import {worldLayout,isRoom,roomSpiderNest} from './worldLayout';
import {generatedAnimalLoot} from '../survivalRecipes';
const distance=(cx:number,cy:number)=>Math.max(0,-cx,cx-1,-cy,cy-1);
/** Fixed reward pool: generated rooms cannot contain antimony or unique equipment. */
export const WORLD_LOOT_CAP=8;
export function populateChunk(seed:number,version:number,cx:number,cy:number,tiles:DungeonTile[],protectedTiles:Uint8Array):void{
 const rng=rng32(hash32(seed,version,cx,cy,0x6c6f6f74));
 const candidates=tiles.flatMap((t,i)=>t.kind==='floor'&&!protectedTiles[i]&&i%CHUNK>1&&i%CHUNK<14&&(i/CHUNK|0)>1&&(i/CHUNK|0)<14?[i]:[]);
 if(candidates.length&&rng()<.66){
  const i=candidates[Math.floor(rng()*candidates.length)];
  const supplies=['torch_resin','bandage','bread'] as const;
  const item=supplies[Math.floor(rng()*supplies.length)];
  tiles[i]={...tiles[i],kind:'alcove',loot:{id:`w:${cx},${cy}:${i}:loot`,label:item==='torch_resin'?'Suchá louč':item==='bandage'?'Plátěný obvaz':'Suchý chléb',items:[{item,amount:1}],collected:false}};
 }
}
export function chunkEnemies(seed:number,version:number,cx:number,cy:number,tiles:readonly DungeonTile[]):DungeonEnemy[]{
 if(caveChunk(cx,cy))return [];
 if(version===2){
  const existing=chunkEnemiesV2(seed,cx,cy,tiles);
  const all=[...existing,...chunkAnimals(seed,cx,cy,tiles,existing),...chunkFireGuardian(seed,cx,cy,tiles,existing)];
  const layout=worldLayout(seed,cx,cy),draft=isRoom(layout)?roomSpiderNest(layout):undefined;
  const nestSeed=hash32(seed,2,cx,cy,0x6172616e);
  const first=cx===0&&cy===-1;
  if(draft){
   // An explicitly authored nest has priority over generic random guards on
   // these exact cells, never over the room's inscription or water.
   const nest=nestEnemies(nestSeed,cx,cy,tiles,[],draft);
   return [...all.filter(e=>!nest.some(n=>n.x===e.x&&n.y===e.y)),...nest];
  }
  if(first||!isRoom(layout)&&nestSeed%7===0)all.push(...nestEnemies(nestSeed,cx,cy,tiles,all));
  return all;
 }
 const rng=rng32(hash32(seed,version,cx,cy,0x656e656d));
 if(rng()<.24)return [];
 const depth=distance(cx,cy);
 const candidates=tiles.flatMap((t,i)=>{
  const x=i%CHUNK,y=i/CHUNK|0;
  if(t.kind!=='floor'||x<3||x>12||y<3||y>12)return [];
  // Off corridor, a broad chamber has alternative routes around the guard.
  return VECTORS.every(([dx,dy])=>tiles[tileIndex(x+dx,y+dy)].kind==='floor')?[i]:[];
 });
 const results:DungeonEnemy[]=[];
 const count=Math.min(candidates.length,depth>=4&&rng()<.45?2:1);
 for(let j=0;j<count;j++){
  const i=candidates.splice(Math.floor(rng()*candidates.length),1)[0];
  const wraith=depth>=2&&rng()<.55, sprite=wraith?'wraith':'smuggler';
  const hp=12+Math.min(18,depth*2);
  results.push({id:`w:${cx},${cy}:${i}`,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),name:wraith?'Přízrak horníka':'Zbloudilý kopáč',subtitle:'Hlubinný protivník',sprite,hp,maxHp:hp,ac:10+Math.min(4,depth),atkBonus:1+Math.min(3,depth),xpReward:10,loot:[],moraleState:'steady',dnd:{archetype:wraith?'undead':'humanoid',abilities:{sil:12,obr:12,odo:12,int:9,mou:10,cha:8},moraleDc:11,fleeHpRatio:.25,resistances:wraith?['steel']:[],vulnerabilities:wraith?['sacred']:[]},conditions:[],intentIndex:0,intents:[{kind:'quick',label:'Výpad',damageRange:[2,4],detail:'Rychlý útok'},{kind:wraith?'drain_light':'heavy',label:wraith?'Pohlcení světla':'Těžký úder',damageRange:[3,5],detail:'Kryj družinu'}],defeated:false});
 }
 return results;
}

/** Version 2 uses the existing combat archetypes and art, with habitat-based placement.
 * The version-1 routine above is deliberately unchanged, including IDs and RNG order.
 */
function chunkEnemiesV2(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[]):DungeonEnemy[]{
 const layout=worldLayout(seed,cx,cy),depth=distance(cx,cy),rng=rng32(hash32(seed,2,cx,cy,0x656e656d));
 if(layout==='chapel')return []; // a quiet room, not every landmark is an encounter
 const chance=layout==='camp'||layout==='ossuary'?1:layout==='cistern'?.5:layout==='mine'||layout==='forge'?.72:.62;
 if(rng()>=chance)return [];
 // Wide pockets only; never occupy a portal, an inscription or the only exit from a room.
 const candidates=tiles.flatMap((t,i)=>{
  const x=i%CHUNK,y=i/CHUNK|0;
  if(t.kind!=='floor'||x<3||x>12||y<3||y>12)return [];
  return VECTORS.every(([dx,dy])=>tiles[tileIndex(x+dx,y+dy)].kind==='floor')?[i]:[];
 });
 const results:DungeonEnemy[]=[];
 const count=Math.min(candidates.length,(layout==='camp'&&depth>=3||depth>=5&&rng()<.34)?2:1);
 for(let j=0;j<count;j++){
  const i=candidates.splice(Math.floor(rng()*candidates.length),1)[0];
  const beast=layout==='fissure'||layout==='cistern'||(layout==='labyrinth'&&rng()<.32);
  const undead=!beast&&(layout==='ossuary'||depth>=3&&layout!=='camp'&&layout!=='forge'&&rng()<.49);
  const archetype=beast?'beast':undead?'undead':'humanoid',hp=12+Math.min(18,depth*2);
  const name=beast?'Zdivočelý podzemní pes':undead?(layout==='ossuary'?'Strážce kostnice':'Přízrak horníka'):(layout==='camp'?'Strážce tábora':layout==='forge'?'Zbloudilý tovaryš':'Zbloudilý kopáč');
  results.push({
   id:`w:${cx},${cy}:${i}`,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),name,
   subtitle:beast?'Šelma z temných puklin':undead?'Neklidný obyvatel hlubin':'Obyvatel podzemí',
   sprite:beast?'wolf':undead?'wraith':'smuggler',hp,maxHp:hp,ac:10+Math.min(4,depth),atkBonus:1+Math.min(3,depth),
   xpReward:10,loot:generatedAnimalLoot(beast?'wolf':undead?'wraith':'smuggler'),moraleState:'steady',dnd:{archetype,abilities:{sil:12,obr:12,odo:12,int:beast?3:9,mou:10,cha:8},moraleDc:11,fleeHpRatio:.25,resistances:undead?['steel']:[],vulnerabilities:undead?['sacred']:[]},
   conditions:[],intentIndex:0,intents:[
    {kind:'quick',label:beast?'Kousnutí':'Výpad',damageRange:[2,4],detail:'Rychlý útok'},
    {kind:undead?'drain_light':'heavy',label:undead?'Pohlcení světla':beast?'Skok šelmy':'Těžký úder',damageRange:[3,5],detail:'Kryj družinu'}
   ],defeated:false,
  });
 }
 return results;
}

/** Independent spawn stream: previous v2 guards, tiles and their identities remain unchanged. */
const ANIMAL_PROFILES:Record<AnimalEnemySpriteId,{name:string;subtitle:string;hp:number;ac:number;atk:number;sil:number;obr:number;odo:number;morale:number;quick:string;heavy:string}> = {
 giant_rat:{name:'Velká krysa',subtitle:'Obrovský podzemní hlodavec',hp:11,ac:12,atk:3,sil:10,obr:15,odo:10,morale:10,quick:'Kousnutí',heavy:'Prudký výpad'},
 giant_snake:{name:'Velký had',subtitle:'Had z temných puklin',hp:16,ac:13,atk:3,sil:13,obr:15,odo:12,morale:11,quick:'Bleskové kousnutí',heavy:'Útok ze svinutí'},
 giant_toad:{name:'Velká ropucha',subtitle:'Obyvatel mokrých dutin',hp:21,ac:10,atk:2,sil:15,obr:8,odo:15,morale:12,quick:'Výpad tlamou',heavy:'Mohutný skok'},
};
function chunkAnimals(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[]):DungeonEnemy[]{
 const layout=worldLayout(seed,cx,cy);
 if(caveChunk(cx,cy)||layout==='chapel'||layout==='camp'||layout==='forge')return [];
 const rng=rng32(hash32(seed,2,cx,cy,0x616e696d));
 const chance=layout==='cistern'||layout==='fissure'?.7:layout==='mine'||layout==='ossuary'?.46:.34;
 if(rng()>=chance)return [];
 const type:AnimalEnemySpriteId=layout==='cistern'?'giant_toad':layout==='fissure'?(rng()<.58?'giant_snake':'giant_toad'):layout==='mine'||layout==='ossuary'?'giant_rat':rng()<.55?'giant_rat':'giant_snake';
 const p=ANIMAL_PROFILES[type],depth=distance(cx,cy);
 const candidates=tiles.flatMap((t,i)=>{
  const x=i%CHUNK,y=i/CHUNK|0;
  if(t.kind!=='floor'||t.loot||t.note||x<3||x>12||y<3||y>12)return [];
  if(!VECTORS.every(([dx,dy])=>tiles[tileIndex(x+dx,y+dy)].kind==='floor'))return [];
  // Leave guards and their immediate attack approaches clear.
  if(existing.some(e=>Math.abs(e.x-cx*CHUNK-x)+Math.abs(e.y-cy*CHUNK-y)<3))return [];
  const nearWater=VECTORS.some(([dx,dy])=>tiles[tileIndex(x+dx*2,y+dy*2)]?.kind==='water');
  return [{i,rank:rng()+(type==='giant_toad'&&nearWater?1:0)}];
 }).sort((a,b)=>b.rank-a.rank);
 if(!candidates.length)return [];
 const i=candidates[0].i,hp=p.hp+Math.min(8,depth);
 return [{id:'a:'+cx+','+cy+':'+i,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),name:p.name,subtitle:p.subtitle,sprite:type,
  hp,maxHp:hp,ac:p.ac,atkBonus:p.atk,xpReward:0,loot:generatedAnimalLoot(type),moraleState:'steady',
  dnd:{archetype:'beast',abilities:{sil:p.sil,obr:p.obr,odo:p.odo,int:2,mou:10,cha:5},moraleDc:p.morale,fleeHpRatio:.25,resistances:[],vulnerabilities:[]},
  conditions:[],intentIndex:0,intents:[
   {kind:'quick',label:p.quick,damageRange:[2,4],detail:'Rychlý útok zblízka'},
   {kind:'heavy',label:p.heavy,damageRange:[3,5],detail:'Kryj družinu'},
  ],defeated:false}];
}

/** Ignis: independently seeded guardian in the abandoned forges. Existing spawns,
 * tile topology, animal populations and legacy generator v1 are untouched. */
function chunkFireGuardian(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[]):DungeonEnemy[]{
 if(worldLayout(seed,cx,cy)!=='forge')return [];
 const rng=rng32(hash32(seed,2,cx,cy,0x69676e69));
 const candidates=tiles.flatMap((t,i)=>{
  const x=i%CHUNK,y=i/CHUNK|0;
  if(t.kind!=='floor'||t.loot||t.note||x<3||x>12||y<3||y>12)return [];
  if(!VECTORS.every(([dx,dy])=>tiles[tileIndex(x+dx,y+dy)].kind==='floor'))return [];
  if(existing.some(e=>Math.abs(e.x-cx*CHUNK-x)+Math.abs(e.y-cy*CHUNK-y)<3))return [];
  return [i];
 });
 if(!candidates.length)return [];
 const i=candidates[Math.floor(rng()*candidates.length)],hp=24+Math.min(8,distance(cx,cy));
 return [{id:`f:${cx},${cy}:${i}`,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),
  name:'Ohnivý strážce',subtitle:'Prokleté brnění opuštěné kovárny',sprite:'fire_guardian',hp,maxHp:hp,ac:13,atkBonus:3,
  xpReward:10,loot:[{item:'ember_coal',amount:1},{item:'charred_wood',amount:1}],moraleState:'steady',
  dnd:{archetype:'undead',abilities:{sil:15,obr:10,odo:14,int:13,mou:12,cha:8},moraleDc:11,fleeHpRatio:0,resistances:['fire'],vulnerabilities:[]},
  conditions:[],intentIndex:0,intents:[
   {kind:'quick',label:'Úder rozpáleným kladivem',damageRange:[3,5],detail:'Krátký výpad těžkým kladivem'},
   {kind:'heavy',label:'Žhavý úder',damageRange:[4,7],detail:'Nápřah nad hlavou — kryj družinu nebo ho přeruš',disruptable:true},
  ],defeated:false}];
}
