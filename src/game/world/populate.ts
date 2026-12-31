import {nestEnemies} from '../spiderNest';
import type { DungeonTile,DungeonEnemy,AnimalEnemySpriteId } from '../types';
import {CHUNK,caveChunk,hash32,rng32,tileIndex,VECTORS} from './coords';
import {worldLayout,isRoom,roomSpiderNest} from './worldLayout';
import {speciesStrength} from '../enemyCatalog';
import {makeRoofSampler} from './caveAppearance';
import {NORM,recipeOf,type Recipe} from './recipe';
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
 if(caveChunk(cx,cy))return version>=2?chunkMusca(seed,cx,cy,tiles,[],version):[];
 if(version>=2){
  const {life}=recipeOf(seed,version);
  const existing=chunkEnemiesV2(seed,cx,cy,tiles,version,life);
  const all=[...existing,...chunkAnimals(seed,cx,cy,tiles,existing,version,life),...chunkFireGuardian(seed,cx,cy,tiles,existing,version)];
  const layout=worldLayout(seed,cx,cy,version),draft=isRoom(layout)?roomSpiderNest(layout):undefined;
  const nestSeed=hash32(seed,2,cx,cy,0x6172616e);
  const first=version===2&&cx===0&&cy===-1;
  if(draft){
   // An explicitly authored nest has priority over generic random guards on
   // these exact cells, never over the room's inscription or water.
   const nest=nestEnemies(nestSeed,cx,cy,tiles,[],draft);
   return [...all.filter(e=>!nest.some(n=>n.x===e.x&&n.y===e.y)),...nest];
  }
  if(first||!isRoom(layout)&&nestSeed%(life==='spiders'?2:7)===0)all.push(...nestEnemies(nestSeed,cx,cy,tiles,all));
  all.push(...chunkStoneGiant(seed,cx,cy,tiles,all,version));
  all.push(...chunkMusca(seed,cx,cy,tiles,all,version));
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
function chunkEnemiesV2(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],version=2,life:Recipe['life']=NORM.life):DungeonEnemy[]{
 const layout=worldLayout(seed,cx,cy,version),lean=GUARDS[life],depth=distance(cx,cy),rng=rng32(hash32(seed,2,cx,cy,0x656e656d));
 if(layout==='chapel')return []; // a quiet room, not every landmark is an encounter
 const chance=layout==='camp'||layout==='ossuary'?1:layout==='cistern'?.5:layout==='mine'||layout==='forge'?.72:lean?.chance??.62;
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
  const beast=lean?layout!=='camp'&&layout!=='forge'&&layout!=='ossuary'&&rng()<lean.beast:layout==='fissure'||layout==='cistern'||(layout==='labyrinth'&&rng()<.32);
  const undead=!beast&&(layout==='ossuary'||depth>=(lean?2:3)&&layout!=='camp'&&layout!=='forge'&&rng()<(lean?.undead??.49));
  const p=speciesStrength(beast?'cave_dog':undead?'miner_wraith':'miner',depth);
  const name=beast?'Zdivočelý podzemní pes':undead?(layout==='ossuary'?'Strážce kostnice':'Přízrak horníka'):(layout==='camp'?'Strážce tábora':layout==='forge'?'Zbloudilý tovaryš':'Zbloudilý kopáč');
  results.push({
   id:`w:${cx},${cy}:${i}`,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),name,
   subtitle:p.subtitle,
   sprite:beast?'wolf':undead?'wraith':'smuggler',hp:p.hp,maxHp:p.hp,ac:p.ac,atkBonus:p.atkBonus,
   xpReward:p.xpReward,loot:p.loot,moraleState:'steady',dnd:p.dnd,
   conditions:[],intentIndex:0,intents:p.intents,defeated:false,
  });
 }
 return results;
}

/** Who keeps watch where a kind of life prevails: how often a plain chunk is guarded, and by whom. */
const GUARDS:Readonly<Partial<Record<Recipe['life'],{chance:number;beast:number;undead:number}>>>={
 spiders:{chance:.40,beast:.25,undead:.2},cold:{chance:.38,beast:.3,undead:.2},pack:{chance:.82,beast:.86,undead:.1},
 smugglers:{chance:.84,beast:.06,undead:.05},wraiths:{chance:.74,beast:.05,undead:.85},green:{chance:.45,beast:.6,undead:.05},
};
/** The same for the small beasts: how often, and how they split between rat, snake and toad. */
const BEASTS:Readonly<Partial<Record<Recipe['life'],{chance:number;rat:number;snake:number}>>>={
 spiders:{chance:.2,rat:.8,snake:.1},cold:{chance:.92,rat:0,snake:.5},pack:{chance:.7,rat:1,snake:0},
 smugglers:{chance:.25,rat:.9,snake:.1},wraiths:{chance:.12,rat:1,snake:0},green:{chance:.7,rat:.2,snake:.45},
};

/** Independent spawn stream: previous v2 guards, tiles and their identities remain unchanged. */
function chunkAnimals(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[],version=2,life:Recipe['life']=NORM.life):DungeonEnemy[]{
 const layout=worldLayout(seed,cx,cy,version),lean=BEASTS[life];
 if(caveChunk(cx,cy)||layout==='chapel'||layout==='camp'||layout==='forge')return [];
 const rng=rng32(hash32(seed,2,cx,cy,0x616e696d));
 const chance=lean?lean.chance:layout==='cistern'||layout==='fissure'?.7:layout==='mine'||layout==='ossuary'?.46:.34;
 if(rng()>=chance)return [];
 const kin=lean?rng():0;
 const type:AnimalEnemySpriteId=lean?(kin<lean.rat?'giant_rat':kin<lean.rat+lean.snake?'giant_snake':'giant_toad'):layout==='cistern'?'giant_toad':layout==='fissure'?(rng()<.58?'giant_snake':'giant_toad'):layout==='mine'||layout==='ossuary'?'giant_rat':rng()<.55?'giant_rat':'giant_snake';
 const p=speciesStrength(type,distance(cx,cy));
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
 const i=candidates[0].i;
 return [{id:'a:'+cx+','+cy+':'+i,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),name:p.name,subtitle:p.subtitle,sprite:type,
  hp:p.hp,maxHp:p.hp,ac:p.ac,atkBonus:p.atkBonus,xpReward:p.xpReward,loot:p.loot,moraleState:'steady',dnd:p.dnd,
  conditions:[],intentIndex:0,intents:p.intents,defeated:false}];
}

/** Ignis: independently seeded guardian in the abandoned forges. Existing spawns,
 * tile topology, animal populations and legacy generator v1 are untouched. */
function chunkFireGuardian(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[],version=2):DungeonEnemy[]{
 if(worldLayout(seed,cx,cy,version)!=='forge')return [];
 const rng=rng32(hash32(seed,2,cx,cy,0x69676e69));
 const candidates=tiles.flatMap((t,i)=>{
  const x=i%CHUNK,y=i/CHUNK|0;
  if(t.kind!=='floor'||t.loot||t.note||x<3||x>12||y<3||y>12)return [];
  if(!VECTORS.every(([dx,dy])=>tiles[tileIndex(x+dx,y+dy)].kind==='floor'))return [];
  if(existing.some(e=>Math.abs(e.x-cx*CHUNK-x)+Math.abs(e.y-cy*CHUNK-y)<3))return [];
  return [i];
 });
 if(!candidates.length)return [];
 const i=candidates[Math.floor(rng()*candidates.length)],p=speciesStrength('fire_guardian',distance(cx,cy));
 return [{id:`f:${cx},${cy}:${i}`,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),
  name:p.name,subtitle:p.subtitle,sprite:'fire_guardian',hp:p.hp,maxHp:p.hp,ac:p.ac,atkBonus:p.atkBonus,
  xpReward:p.xpReward,loot:p.loot,moraleState:'steady',dnd:p.dnd,
  // Olda works in the forge closest to the halls; older worlds know him by the place
  ...(version>2&&distance(cx,cy)<=2?{look:'fire_guardian_olda' as const}:{}),
  conditions:[],intentIndex:0,intents:p.intents,defeated:false}];
}

/** A separate, deterministic population stream. Never change existing tile or enemy IDs.
 * A 6.60 m actor only fits in a tall dome with a clear 5x5 floor.
 */
export function chunkStoneGiant(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[],version=2):DungeonEnemy[]{
 if(worldLayout(seed,cx,cy,version)!=='dome'||(!(version===2&&cx===0&&cy===-1)&&hash32(seed,2,cx,cy,0x6769616e)%5!==0))return [];
 const ox=cx*CHUNK,oy=cy*CHUNK;
 const roof=makeRoofSampler(seed,(x,y)=>{const a=x-ox,b=y-oy;return a>=0&&a<CHUNK&&b>=0&&b<CHUNK&&!['wall','fixture'].includes(tiles[tileIndex(a,b)]?.kind??'wall');},version);
 const candidates:number[]=[];
 for(let y=4;y<=11;y++)for(let x=4;x<=11;x++){
  let clear=true;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const t=tiles[tileIndex(x+dx,y+dy)];
   if(t.kind!=='floor'||t.loot||t.note)clear=false;
  }
  if(!clear||existing.some(e=>Math.hypot(e.x-ox-x,e.y-oy-y)<3))continue;
  const mx=(ox+x+.5)*3,mz=(oy+y+.5)*3;
  if([-2.8,0,2.8].some(dx=>[-2.8,0,2.8].some(dz=>roof(mx+dx,mz+dz)<7.8)))continue;
  candidates.push(tileIndex(x,y));
 }
 if(!candidates.length)return [];
 candidates.sort((a,b)=>Math.hypot(a%CHUNK-7.5,(a/CHUNK|0)-7.5)-Math.hypot(b%CHUNK-7.5,(b/CHUNK|0)-7.5)||a-b);
 const i=candidates[0],p=speciesStrength('stone_giant');
 return [{id:'g:'+cx+','+cy+':'+i,floor:3,x:ox+i%CHUNK,y:oy+(i/CHUNK|0),sprite:'stone_giant',...p,maxHp:p.hp,moraleState:'steady',conditions:[],intentIndex:0,defeated:false}];
}

/** Independent fly habitat stream. One accessible specimen in the first authored cave;
 * rare wild flies elsewhere in cisterns and ossuaries. Never replace previous spawn identities. */
export function chunkMusca(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],existing:readonly DungeonEnemy[],version=2):DungeonEnemy[]{
 if(version<2)return [];
 const authored=caveChunk(cx,cy);
 if(authored&&(cx!==0||cy!==1))return [];
 if(!authored&&(!['cistern','ossuary'].includes(worldLayout(seed,cx,cy,version))||hash32(seed,version,cx,cy,0x6d757363)%4!==0))return [];
 const candidates=tiles.flatMap((t,i)=>{
  const lx=i%CHUNK,ly=i/CHUNK|0,x=cx*CHUNK+lx,y=cy*CHUNK+ly;
  if(t.kind!=='floor'||t.loot||t.note||t.facility||lx<3||lx>12||ly<3||ly>12)return [];
  if(!VECTORS.every(([dx,dy])=>tiles[tileIndex(lx+dx,ly+dy)]?.kind==='floor'))return [];
  if(existing.some(e=>Math.hypot(e.x-x,e.y-y)<3))return [];
  return [i];
 });
 if(!candidates.length)return [];
 // In the entrance hall aim for 9,23, not at the return threshold.
 const i=authored?candidates.sort((a,b)=>Math.hypot(a%CHUNK-9,(a/CHUNK|0)-7)-Math.hypot(b%CHUNK-9,(b/CHUNK|0)-7))[0]:candidates[hash32(seed,cx,cy,0x666c79)%candidates.length];
 const p=speciesStrength('giant_fly');
 return [{id:'m:'+cx+','+cy+':'+i,floor:3,x:cx*CHUNK+i%CHUNK,y:cy*CHUNK+(i/CHUNK|0),sprite:'giant_fly',...p,maxHp:p.hp,conditions:[],conditionDurations:{},intentIndex:0,defeated:false,moraleState:'steady'}];
}
