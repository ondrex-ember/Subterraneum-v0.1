import {torchCount,torchReserve} from './torchSystem';
import {getLocationInfo,getTile} from './world/worldStore';
/** Visual-only event projection. Never changes state, rolls dice, adds rewards or consumes turns. */
import type { GameState } from './types';
import type { ItemIconName } from '../components/ItemIcon';
import { bagCount } from './inventory';
import { ITEM_IDS, itemDef, itemName } from './itemCatalog';
import { gendered } from './grammar';
export type PresentationTone = 'travel'|'discovery'|'warning'|'combat'|'tool';
export interface PresentationEvent {
  id:string;
  tone:PresentationTone;
  title:string;
  detail?:string;
  icon:ItemIconName;
  duration:number;
}

function deltas(before:GameState,after:GameState):{title:string;icon:ItemIconName}[] {
  const changes:{title:string;icon:ItemIconName}[]=[];
  const add=(n:number,label:string,icon:ItemIconName)=>{ if(n>0) changes.push({title:'+'+n+' '+label,icon}); };
  add(after.grose-before.grose,'grošů','coin');
  for(const id of ITEM_IDS){
    const n=bagCount(after,id)-bagCount(before,id);
    if(n>0) changes.push({title:itemName(id)+(n>1?' ×'+n:''),icon:itemDef(id).icon});
  }
  return changes;
}
export function derivePresentationEvent(before:GameState,after:GameState):PresentationEvent|null {
  // A new run can reuse the same seed. Log ids reset; don't display old inventory deltas.
  if(before.mode!=='playing'||after.mode!=='playing'||before.seed!==after.seed||after.nextLogId<=before.nextLogId) return null;
  const logs=after.logs.filter(l=>l.id>=before.nextLogId);
  const event=(tone:PresentationTone,title:string,icon:ItemIconName,detail?:string,duration=2100):PresentationEvent=>({id:after.seed+':'+after.nextLogId,tone,title,icon,detail,duration});
  if(before.floor!==after.floor) return event('travel',getLocationInfo(after).name,'chronicle',getLocationInfo(after).era,1900);
  // Changing clothes moves things between the bag and the body; that is no loot
  const gearOf=(s:GameState)=>JSON.stringify([s.party.player.gear,s.party.havel.gear]);
  const loot=gearOf(before)===gearOf(after)?deltas(before,after):[];
  const defeated=after.enemies.find(e=>e.defeated&&!before.enemies.find(b=>b.id===e.id)?.defeated);
  const level=after.party.player.level>before.party.player.level||after.party.havel.level>before.party.havel.level;
  const levelText=level?'Postup na další úroveň!':'';
  if(defeated){
    const suffix=defeated.spared?gendered(defeated,' se vzdal',' se vzdala'):defeated.fled?gendered(defeated,' uprchl',' uprchla'):gendered(defeated,' poražen',' poražena');
    const spawned=after.containers.find(c=>c.sourceEnemyId===defeated.id&&!before.containers.some(b=>b.id===c.id));
    const boxHint=spawned?(spawned.kind==='ash_pile'?'Prohledej popel [F]':spawned.kind==='dropped_pack'?'Prohledej vak [F]':spawned.kind==='cocoon'?'Prohledej kokon [F]':spawned.kind==='web'?'Seber pavučinu [F]':'Prohledej tělo [F]'):'';
    return event('discovery',defeated.name+suffix,loot[0]?.icon??(defeated.spared||defeated.fled?'chronicle':'flail'),[...loot.map(i=>i.title),boxHint,levelText].filter(Boolean).join(' · ')||'Zkušenosti získány',3000);
  }
  if(after.secretsFound>before.secretsFound) return event('discovery','Tajná chodba odhalena','chronicle',['Kamenná západka povolila',levelText].filter(Boolean).join(' · '),2900);
  // What comes out of a cabinet in the Cella is lent, not won
  const lent=(s:GameState)=>Object.values(s.borrowed??{}).reduce((n,x)=>n+x,0);
  if(loot.length) return event('discovery',lent(after)>lent(before)?'Ze skříně':'Kořist získána',loot[0].icon,[...loot.map(i=>i.title),levelText].filter(Boolean).join(' · '),2900);
  if(after.world.breached&&!before.world.breached&&!after.fromDesk)return event('discovery','Zeď prolomena','chronicle','Za ní svítí modré světlo.');
  const beforeMap=before.floor===3?null:before.floors[before.floor],afterMap=after.floor===3?null:after.floors[after.floor];
  if(afterMap&&beforeMap&&afterMap.tiles.some((row,y)=>row.some((tile,x)=>tile.kind==='door_open'&&beforeMap.tiles[y]?.[x]?.kind==='door_locked'))) return event('discovery','Mříž odemčena','key',levelText||'Průchod je volný');
  if(level) return event('discovery','Postup na další úroveň','chronicle',undefined,2700);
  // Current tile hazards only when a step occurred (not repeatedly on turns or attacks).
  if(after.steps>before.steps) {
    const kind=getTile(after,after.x,after.y)?.kind;
    if(kind==='gas') return event('warning','Důlní zátuch','smoke',after.party.player.hp<before.party.player.hp?'Vzduch tě dusí':'Zadržel jsi dech');
    if(kind==='water') return event('travel','Ledová spodní voda','chronicle',undefined,1450);
  }
  if(after.torchFuel===0&&before.torchFuel>0) return torchReserve(after)>0?event('tool','Louč zhasnuta','torch',`Uchováno ${Math.round(torchReserve(after))} % paliva · [T]`,1800):event('warning','Pochodeň dohořela','torch','Rozsviť novou louč [T]',3600);
  if(after.torchFuel>0&&(before.torchFuel===0||torchCount(after)<torchCount(before))) return event('tool','Louč rozžehnuta','torch',undefined,1700);
  if(!before.activeEnemyId&&after.activeEnemyId) return event('combat','Nepřítel v chodbě','dagger',after.enemies.find(e=>e.id===after.activeEnemyId)?.name,1800);
  if(before.x===after.x&&before.y===after.y&&getTile(before,before.x,before.y)?.chalkMark!==getTile(after,after.x,after.y)?.chalkMark) return event('tool',getTile(after,after.x,after.y)?.chalkMark?'Značka křídou':'Značka setřena','chalk',undefined,1600);
  // Use only the actual result log, without inventing success for failed interactions.
  const failed=logs.find(l=>l.kind==='warning'&&(l.text.includes('Paklíč')||l.text.includes('Mříž jen')));
  if(failed) return event('warning','Mříž zůstává uzamčena','key',failed.rollBadge,2400);
  return null;
}
