import './QuestPanel.css';
import {itemName} from '../game/itemCatalog';
import type {Quest} from '../game/quests/questTypes';
import {bearing,currentNode,inCave,questsOf,questTarget,stepsLeft} from '../game/quests/questProgress';
import {LAYOUT_NAMES,worldLayout} from '../game/world/worldLayout';
import {remaining,steps as stepWords} from '../game/quests/questTemplates';
import type {GameState} from '../game/types';

export const reward=(r:{xp:number;grose:number;items:Quest['reward']['items']})=>
 [`${r.xp} XP`,`${r.grose} gr.`,...r.items.map(i=>i.item==='grose'?`${i.amount} gr.`:`${itemName(i.item)} ×${i.amount}`)].join(' · ');

/** The kind of place a step or a hunt points at. */
export function questPlaceName(state:GameState,quest:Quest):string{
 if(quest.status!=='active')return '';
 const objective=currentNode(quest).objective;
 if(objective.kind==='defeat')return LAYOUT_NAMES[worldLayout(state.world.seed,objective.originChunk.cx,objective.originChunk.cy,state.world.generatorVersion)];
 return 'site' in objective&&objective.site?LAYOUT_NAMES[objective.site.layout]:'';
}

/** Which way and how far; empty when the quest points nowhere. */
export function where(state:GameState,quest:Quest){
 const mark=questTarget(state,quest);
 if(!mark||!inCave(state))return '';
 const {arrow,steps}=bearing(state,mark);
 if(mark.ready)return `${arrow} Útočiště · ${stepWords(steps)}`;
 return steps?`${arrow} ${mark.area?'někde tímto směrem, ':''}asi ${stepWords(steps)}`:'• jsi na místě';
}

/** The small strip under the place name: what is in hand and which way it lies. */
export function QuestTracker({state,onOpen}:{state:GameState;onOpen:()=>void}){
 const quests=questsOf(state);
 if(!inCave(state))return null;
 const followed=quests.active.filter(q=>q.id===state.journal?.tracked);
 const carried=quests.modeEnabled?(followed.length?followed:quests.active):[];
 return <div className="quest-tracker" data-testid="quest-tracker">
  {!carried.length&&<button type="button" tabIndex={-1} data-testid="quest-open" title="Zakázky [O]" onClick={e=>{e.currentTarget.blur();onOpen();}}><strong>⚑ Zakázky</strong></button>}
  {carried.map(quest=>{
   const left=quest.status==='active'?stepsLeft(state,currentNode(quest)):null;
   return <button key={quest.id} type="button" tabIndex={-1} data-testid="quest-open" title="Zakázky [O]" onClick={e=>{e.currentTarget.blur();onOpen();}} data-ready={quest.status==='ready'||undefined}>
    <strong>{quest.status==='ready'?'✓ ':''}{quest.title}</strong>
    <span>{where(state,quest)}{left!==null&&<em> · {remaining(left)}</em>}</span>
   </button>;
  })}
 </div>;
}
