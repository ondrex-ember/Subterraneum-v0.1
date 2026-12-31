import {isCellaFly} from './cellaFly';
import {appendLog,cloneState} from './engine';
import {SPELLS} from './spells';
import {awarenessOf} from './enemyRoaming';
import {isCaged} from './enemyCrates';
import {hasTileLineOfSight,type RealtimeCombatRuntime} from './realtimeCombat';
import {wallBetween} from './undercroft';
import {onLevel} from './world/caveLevels';
import {swimming} from './swim';
import type {GameState} from './types';
export const MUSCA_RANGE=3, MUSCA_SECONDS=30, MUSCA_CONE=Math.PI/5;
export const MUSCA_MIN_HEIGHT=.20, MUSCA_MAX_HEIGHT=1.65;
export type MuscaOffer={id:string;x:number;y:number}|{why:string};
/** Actual continuous positions, not tile centres: no targeting through a wall or from behind. */
export function muscaTarget(s:GameState,rt:RealtimeCombatRuntime,p:{x:number;y:number;yaw:number;pitch?:number},walk:(x:number,y:number)=>boolean):MuscaOffer{
 if(s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription||s.party.player.hp<=0||rt.combatActive||[...rt.enemies.values()].some(a=>!['idle','fleeing','surrendering'].includes(a.aiState))||rt.possessedEnemyId||onLevel(s)||swimming(s))return {why:'Musca pouze mimo boj a na pevné zemi'};
 if(s.calm<SPELLS.musca.cost)return {why:'Na Muscu nemáš dost klidu'};
 const candidates=s.enemies.filter(e=>e.floor===s.floor&&e.sprite==='giant_fly'&&!e.defeated&&e.hp>0&&!isCaged(s,e));
 let reason='Žádná živá moucha do 3 polí';
 const offers:({id:string;x:number;y:number;d:number})[]=[];
 for(const e of candidates){
  const a=rt.enemies.get(e.id);if(!a)continue;
  const dx=a.wx-p.x,dy=a.wz-p.y,d=Math.hypot(dx,dy);
  if(d>MUSCA_RANGE||d<.01)continue;
  if((dx*Math.cos(p.yaw)+dy*Math.sin(p.yaw))/d<Math.cos(MUSCA_CONE)){reason='Otoč se čelem k mouše';continue;}
  if(Math.abs(p.pitch??0)>Math.PI/4){reason='Podívej se přímo na mouchu';continue;}
  if(!walk(Math.floor(a.wx),Math.floor(a.wz))||!muscaSight(s.floor,p.x,p.y,a.wx,a.wz,walk)){reason='Moucha není vidět';continue;}
  if(a.aiState!=='idle'||a.lure||awarenessOf(e,s).level!=='unaware'||e.roam?.investigation){reason='Moucha už si tě všimla';continue;}
  offers.push({id:e.id,x:a.wx,y:a.wz,d});
 }
 return offers.sort((a,b)=>a.d-b.d)[0]??{why:reason};
}
export function enterMusca(s:GameState,id:string):GameState{
 if(s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription||s.party.player.hp<=0||s.calm<SPELLS.musca.cost)return s;
 const e=s.enemies.find(e=>e.id===id&&e.sprite==='giant_fly'&&e.floor===s.floor&&!e.defeated&&e.hp>0);
 if(!e||isCaged(s,e)||awarenessOf(e,s).level!=='unaware')return s;
 const next=cloneState(s);next.calm-=SPELLS.musca.cost;
 appendLog(next,'narrative',isCellaFly(e)?'„Musca.“ Přátelská moucha z Celly ti propůjčila svůj zrak (−12 Klidu).':'„Musca.“ Díváš se očima jeskynní mouchy. Tvé tělo zůstává na místě (−12 Klidu).');
 return next;
}
export function endMusca(s:GameState,alarm:boolean):GameState{
 if(s.mode!=='playing')return s;
 const next=cloneState(s);
 appendLog(next,alarm?'warning':'narrative',alarm?'Nebezpečí u tvého těla přerušilo Muscu.':'„Musca.“ Vědomí se vrátilo do těla.');
 return next;
}

/** LOS also handles thin authored walls and a sealed diagonal corner. */
export function muscaSight(floor:number,x0:number,y0:number,x1:number,y1:number,walk:(x:number,y:number)=>boolean):boolean{
 if(!hasTileLineOfSight(x0,y0,x1,y1,walk))return false;
 let x=Math.floor(x0),y=Math.floor(y0);
 const steps=Math.max(2,Math.ceil(Math.hypot(x1-x0,y1-y0)/.06));
 for(let i=1;i<=steps;i++){
  const nx=Math.floor(x0+(x1-x0)*i/steps),ny=Math.floor(y0+(y1-y0)*i/steps);
  if(nx===x&&ny===y)continue;
  if(!walk(nx,ny)||wallBetween(floor,x,y,nx,ny))return false;
  if(nx!==x&&ny!==y){
   const a=walk(nx,y)&&!wallBetween(floor,x,y,nx,y)&&!wallBetween(floor,nx,y,nx,ny);
   const b=walk(x,ny)&&!wallBetween(floor,x,y,x,ny)&&!wallBetween(floor,x,ny,nx,ny);
   if(!a&&!b)return false;
  }
  x=nx;y=ny;
 }
 return true;
}
