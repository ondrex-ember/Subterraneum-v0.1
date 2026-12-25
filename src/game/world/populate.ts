import type { DungeonTile,DungeonEnemy } from '../types';
import {CHUNK,caveChunk,hash32,rng32,tileIndex,VECTORS} from './coords';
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
