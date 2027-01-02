import {isWingedSpell} from './winged';
import {TILE_METERS} from './world/coords';
import {tileAt} from './world/worldStore';
import {terrainHeight} from './ground';
import {isCellaFly} from './cellaFly';
import {isCellaSpider} from './cellaSpider';
import {appendLog,cloneState} from './engine';
import {SPELLS} from './spells';
import {awarenessOf} from './enemyRoaming';
import {isCaged} from './enemyCrates';
import {hasTileLineOfSight,type RealtimeCombatRuntime} from './realtimeCombat';
import {wallBetween} from './undercroft';
import {cellaHas} from './cellaFeatures';
import {MONASTERY_FLOOR} from './monasteryData';
import {onLevel} from './world/caveLevels';
import {swimming} from './swim';
import type {GameState} from './types';
export const MUSCA_RANGE=3, MUSCA_SECONDS=30, MUSCA_CONE=Math.PI/5;
/** Squares from the body within which a roused foe calls the mind back, out of the fly, the spider or the cat. */
export const BODY_ALARM=1.5;
export type MuscaOffer={id:string;x:number;y:number}|{why:string};
/** Who may be slipped into, and how the chronicle names them. */
export const HOSTS={
 musca:{sprite:'giant_fly',calm:'Na Muscu nemáš dost klidu',only:'Musca pouze mimo boj a na pevné zemi',none:'Žádná živá moucha do 3 polí',face:'Otoč se čelem k mouše',look:'Podívej se přímo na mouchu',hidden:'Moucha není vidět',noticed:'Moucha už si tě všimla'},
 aranea:{sprite:'spiderling',calm:'Na Araneu nemáš dost klidu',only:'Aranea pouze mimo boj a na pevné zemi',none:'Žádný pavouček do 3 polí',face:'Otoč se čelem k pavoučkovi',look:'Podívej se přímo na pavoučka',hidden:'Pavouček není vidět',noticed:'Pavouček už si tě všiml'},
 vespertilio:{sprite:'bat',calm:'Na Vespertilio nemáš dost klidu',only:'Pouze mimo boj a na pevné zemi',none:'Žádný přátelský netopýr do 3 polí',face:'Otoč se k netopýrovi',look:'Podívej se na netopýra',hidden:'Netopýr není vidět',noticed:'Netopýr už si tě všiml'},
 monedula:{sprite:'jackdaw',calm:'Na Monedula nemáš dost klidu',only:'Pouze mimo boj a na pevné zemi',none:'Žádná přátelská kavka do 3 polí',face:'Otoč se ke kavce',look:'Podívej se na kavku',hidden:'Kavka není vidět',noticed:'Kavka už si tě všimla'},
} as const;
export type HostSpell=keyof typeof HOSTS;
/** Actual continuous positions, not tile centres: no targeting through a wall or from behind. */
export function muscaTarget(s:GameState,rt:RealtimeCombatRuntime,p:{x:number;y:number;yaw:number;pitch?:number},walk:(x:number,y:number)=>boolean,spell:HostSpell='musca'):MuscaOffer{
 const host=HOSTS[spell];
 // A formula the list of the Cella hides is not known at all (cellaFeatures.ts)
 if(!cellaHas(s.floors[MONASTERY_FLOOR],spell))return {why:'Tuhle formuli ještě neznáš.'};
 if(s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription||s.party.player.hp<=0||rt.combatActive||[...rt.enemies.values()].some(a=>!['idle','fleeing','surrendering'].includes(a.aiState))||rt.possessedEnemyId||onLevel(s)||swimming(s))return {why:host.only};
 if(s.calm<SPELLS[spell].cost)return {why:host.calm};
 const candidates=s.enemies.filter(e=>e.floor===s.floor&&e.sprite===host.sprite&&!e.defeated&&e.hp>0&&!isCaged(s,e));
 let reason:string=host.none;
 const offers:({id:string;x:number;y:number;d:number})[]=[];
 for(const e of candidates){
  const a=rt.enemies.get(e.id);if(!a)continue;
  const dx=a.wx-p.x,dy=a.wz-p.y,d=Math.hypot(dx,dy);
  if(d>MUSCA_RANGE||d<.01)continue;
  if((dx*Math.cos(p.yaw)+dy*Math.sin(p.yaw))/d<Math.cos(MUSCA_CONE)){reason=host.face;continue;}
  if(isWingedSpell(spell)){
   const eye=terrainHeight(s,p.x*TILE_METERS,p.y*TILE_METERS)+1.46,dy=(a.wy??eye)-eye;
   if(Math.abs(Math.atan2(dy,d*TILE_METERS)-(p.pitch??0))>Math.PI/5){reason=host.look;continue;}
  }else if(Math.abs(p.pitch??0)>Math.PI/4){reason=host.look;continue;}
  // a bat or a jackdaw is seen over a herb bed or a table: only what stands to the roof hides it
  const clear=isWingedSpell(spell)?(x:number,y:number)=>walk(x,y)||tileAt(s,s.floor,x,y)?.kind==='fixture':walk;
  if(!clear(Math.floor(a.wx),Math.floor(a.wz))||!muscaSight(s.floor,p.x,p.y,a.wx,a.wz,clear)){reason=host.hidden;continue;}
  if(a.aiState!=='idle'||a.lure||awarenessOf(e,s).level!=='unaware'||e.roam?.investigation){reason=host.noticed;continue;}
  offers.push({id:e.id,x:a.wx,y:a.wz,d});
 }
 return offers.sort((a,b)=>a.d-b.d)[0]??{why:reason};
}
export function enterHost(s:GameState,id:string,spell:HostSpell):GameState{
 const cost=SPELLS[spell].cost;
 if(!cellaHas(s.floors[MONASTERY_FLOOR],spell)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription||s.party.player.hp<=0||s.calm<cost)return s;
 const e=s.enemies.find(e=>e.id===id&&e.sprite===HOSTS[spell].sprite&&e.floor===s.floor&&!e.defeated&&e.hp>0);
 if(!e||isCaged(s,e)||awarenessOf(e,s).level!=='unaware')return s;
 const next=cloneState(s);next.calm-=cost;
 const line=spell==='musca'
  ?isCellaFly(e)?'„Musca.“ Přátelská moucha ti propůjčila svůj zrak':'„Musca.“ Díváš se očima jeskynní mouchy. Tvé tělo zůstává na místě'
  :spell==='vespertilio'?'„Vespertilio.“ Slyšíš ozvěny kolem sebe':spell==='monedula'?'„Monedula.“ Rozhlížíš se očima kavky':isCellaSpider(e)?'„Aranea.“ Přátelský pavouček tě pustil k sobě. Podlaha se najednou chvěje každým krokem':'„Aranea.“ Osm nohou cítí každý dotek kamene. Tvé tělo zůstává na místě';
 appendLog(next,'narrative',`${line} (−${cost} Klidu).`);
 return next;
}
export const enterMusca=(s:GameState,id:string):GameState=>enterHost(s,id,'musca');
export function endMusca(s:GameState,alarm:boolean,spell:HostSpell='musca'):GameState{
 if(s.mode!=='playing')return s;
 const next=cloneState(s),name=SPELLS[spell].latin;
 appendLog(next,alarm?'warning':'narrative',alarm?`Nebezpečí u tvého těla přerušilo ${name}.`:`„${name}.“ Vědomí se vrátilo do těla.`);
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
