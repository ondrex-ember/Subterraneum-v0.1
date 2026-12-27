/** Aranea: gameplay data and deterministic nest placement. Never changes the tile grid. */
import type {DungeonEnemy,DungeonTile,FloorId,SpiderSpriteId,SpiderBrood} from './types';
import {CHUNK,hash32,VECTORS} from './world/coords';
export const SPIDER_NEST_SIZE=8, SPIDER_LEASH=8;
export const isSpider=(sprite:string):sprite is SpiderSpriteId=>sprite==='spider_mother'||sprite==='spiderling';
export type SpiderNestDraft={x:number;y:number;young:number};
export function spiderEnemy(sprite:SpiderSpriteId,id:string,floor:FloorId,x:number,y:number,brood?:SpiderBrood):DungeonEnemy{
 const mother=sprite==='spider_mother';
 return {id,sprite,floor,x,y,name:mother?'Pavoučí matka':'Mladý jeskynní pavouk',
 subtitle:mother?'Strážkyně kokonu':'Černá havěť hnízda',hp:mother?48:9,maxHp:mother?48:9,ac:mother?13:11,atkBonus:mother?4:2,
 xpReward:0,loot:[],conditions:[],conditionDurations:{},intentIndex:0,defeated:false,moraleState:'steady',
 spiderBrood:brood??{id:mother?id:'',homeX:x,homeY:y,x0:x-3,y0:y-3},
 dnd:{archetype:'beast',abilities:{sil:mother?17:6,obr:mother?11:15,odo:mother?16:8,int:2,mou:10,cha:4},
 moraleDc:10,fleeHpRatio:0,resistances:[],vulnerabilities:['fire'],traitLabel:mother?'Brání hnízdo · neodchází od kokonu':'Loví ve skupině'},
 intents:[{kind:'quick',label:mother?'Sevření kusadly':'Kousnutí',damageRange:mother?[4,6]:[1,3],detail:mother?'Těžká kusadla':'Rychlé kousnutí'},
 {kind:'heavy',label:mother?'Výpad z kokonu':'Skok na kořist',damageRange:mother?[6,9]:[2,4],detail:'Výpad — kryj družinu',disruptable:true}]};
}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
type P={x:number;y:number};
const distance=(a:P,b:P)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export type NestPlacement={x0:number;y0:number;mother:P;young:P[]};
/** 8x8 territory in one chunk. Rank a dry wall-side cell, flood-fill accessible
 * dry cells in its territory, leave unused routes and exactly 2–6 distinct young. */
export function planSpiderNest(seed:number,tiles:readonly DungeonTile[],blocked:readonly P[],draft?:SpiderNestDraft):NestPlacement|undefined{
 const free=(x:number,y:number)=>x>=2&&x<=13&&y>=2&&y<=13&&tiles[y*CHUNK+x]?.kind==='floor'&&!tiles[y*CHUNK+x].loot&&!tiles[y*CHUNK+x].note&&!blocked.some(p=>distance(p,{x,y})===0);
 if(draft&&(!Number.isInteger(draft.x)||!Number.isInteger(draft.y)||!Number.isInteger(draft.young)||draft.young<2||draft.young>6))return;
 const desired=draft?clamp(Math.trunc(draft.young),2,6):2+hash32(seed,0x596f756e)%5;
 const cells=Array.from({length:CHUNK*CHUNK},(_,i)=>({x:i%CHUNK,y:i/CHUNK|0})).filter(p=>free(p.x,p.y));
 const wall=(p:P)=>VECTORS.filter(([dx,dy])=>tiles[(p.y+dy)*CHUNK+p.x+dx]?.kind==='wall').length;
 const rank=(p:P)=>wall(p)*12+Math.abs(p.x-7.5)+Math.abs(p.y-7.5)+(hash32(seed,p.x,p.y)%100)/100;
 const mothers=draft?cells.filter(p=>p.x===draft.x&&p.y===draft.y):cells.filter(p=>wall(p)>0).sort((a,b)=>rank(b)-rank(a));
 for(const m of mothers){
  const x0=clamp(m.x<8?m.x-1:m.x-6,1,7),y0=clamp(m.y<8?m.y-1:m.y-6,1,7);
  const seen=new Set([m.x+','+m.y]),queue=[m];
  for(let i=0;i<queue.length;i++)for(const [dx,dy] of VECTORS){const x=queue[i].x+dx,y=queue[i].y+dy,k=x+','+y;
   if(x<x0||x>=x0+8||y<y0||y>=y0+8||!free(x,y)||seen.has(k))continue;seen.add(k);queue.push({x,y});}
  const candidates=queue.slice(1).filter(p=>distance(p,m)<=5).sort((a,b)=>distance(a,m)-distance(b,m)||(hash32(seed,a.x,a.y)-hash32(seed,b.x,b.y)));
  if(candidates.length<desired)continue;
  // Do not fill the only exits. Place the young with a little breathing room.
  const young:P[]=[];
  for(const p of candidates.filter(p=>distance(p,m)>=2))if(young.length<desired&&young.every(q=>distance(p,q)>=2))young.push(p);
  for(const p of candidates)if(young.length<desired&&!young.includes(p))young.push(p);
  return {x0,y0,mother:m,young};
 }
}
export function nestEnemies(seed:number,cx:number,cy:number,tiles:readonly DungeonTile[],blocked:readonly P[],draft?:SpiderNestDraft,floor=3):DungeonEnemy[]{
 const ox=cx*CHUNK,oy=cy*CHUNK,local=blocked.map(p=>({x:p.x-ox,y:p.y-oy}));
 const n=planSpiderNest(seed,tiles,local,draft);if(!n)return [];
 const id=(p:P)=>floor===3?'s:'+cx+','+cy+':'+(p.y*CHUNK+p.x):'spider-nest-'+floor+'-'+p.x+'-'+p.y;
 const brood:SpiderBrood={id:id(n.mother),homeX:ox+n.mother.x,homeY:oy+n.mother.y,x0:ox+n.x0,y0:oy+n.y0};
 return [spiderEnemy('spider_mother',brood.id,floor,brood.homeX,brood.homeY,{...brood}),...n.young.map(p=>spiderEnemy('spiderling',id(p),floor,ox+p.x,oy+p.y,{...brood}))];
}
export const inSpiderNest=(p:P,b:SpiderBrood)=>p.x>=b.x0&&p.x<b.x0+8&&p.y>=b.y0&&p.y<b.y0+8;
export const sameBrood=(a:DungeonEnemy,b:DungeonEnemy)=>!!a.spiderBrood?.id&&a.spiderBrood.id===b.spiderBrood?.id&&a.floor===b.floor;

/** Static Map Builder presets get a real brood when a juvenile is placed near
 * a mother. This does not mutate the saved blueprint or other enemy families. */
export function linkStaticSpiders(enemies:DungeonEnemy[]){
 const mothers=enemies.filter(e=>e.floor!==3&&e.sprite==='spider_mother');
 for(const m of mothers)m.spiderBrood={id:m.id,homeX:m.x,homeY:m.y,x0:m.x-3,y0:m.y-3};
 for(const e of enemies.filter(e=>e.floor!==3&&e.sprite==='spiderling')){
  const m=mothers.filter(m=>m.floor===e.floor&&inSpiderNest(e,m.spiderBrood!)).sort((a,b)=>distance(a,e)-distance(b,e)||a.id.localeCompare(b.id))[0];
  e.spiderBrood=m?{...m.spiderBrood!}:{id:'',homeX:e.x,homeY:e.y,x0:e.x-3,y0:e.y-3};
 }
 return enemies;
}
