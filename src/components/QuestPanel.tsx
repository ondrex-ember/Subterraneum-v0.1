import {useState} from 'react';
import './QuestPanel.css';
import {itemName} from '../game/itemCatalog';
import {MAX_ACTIVE,REWARDED_QUEST_LIMIT,type Quest} from '../game/quests/questTypes';
import {acceptBlocker,atRefuge,bearing,currentNode,inCave,payment,questsOf,questTarget,stepsLeft} from '../game/quests/questProgress';
import {remaining,steps as stepWords} from '../game/quests/questTemplates';
import {FACTION_NAMES,FACTION_SHORT,actorById} from '../game/quests/questActors';
import type {GameState} from '../game/types';

export interface QuestActions{
 onMode:(on:boolean)=>void;onAccept:(id:string)=>void;onAbandon:(id:string)=>void;onHandIn:(id:string)=>void;onReroll:()=>void;
}

const reward=(r:{xp:number;grose:number;items:Quest['reward']['items']})=>
 [`${r.xp} XP`,`${r.grose} gr.`,...r.items.map(i=>i.item==='grose'?`${i.amount} gr.`:`${itemName(i.item)} ×${i.amount}`)].join(' · ');

/** Which way and how far; empty when the quest points nowhere. */
function where(state:GameState,quest:Quest){
 const mark=questTarget(state,quest);
 if(!mark||!inCave(state))return '';
 const {arrow,steps}=bearing(state,mark);
 if(mark.ready)return `${arrow} Útočiště · ${stepWords(steps)}`;
 return steps?`${arrow} ${mark.area?'někde tímto směrem, ':''}asi ${stepWords(steps)}`:'• jsi na místě';
}

const capital=(s:string)=>s.charAt(0).toLocaleUpperCase('cs')+s.slice(1);
const signed=(n:number)=>n>0?`+${n}`:n<0?`−${-n}`:'0';

/** Who asks, and whether this carries on from something the party did. */
function Client({state,quest}:{state:GameState;quest:Quest}){
 if(quest.source==='field')return <p className="quest-client">Nález v terénu</p>;
 const actor=actorById(state.world.seed,quest.actorId);
 return <p className="quest-client">
  {actor?`${capital(actor.name.nom)} · `:''}{quest.faction?FACTION_NAMES[quest.faction]:''}
  {quest.storyletId&&<em> · navazuje na tvé činy</em>}
 </p>;
}

/** The small strip under the place name: what is in hand and which way it lies. */
export function QuestTracker({state,onOpen}:{state:GameState;onOpen:()=>void}){
 const quests=questsOf(state);
 if(!inCave(state))return null;
 const carried=quests.modeEnabled?quests.active:[];
 return <div className="quest-tracker" data-testid="quest-tracker">
  {!carried.length&&<button type="button" tabIndex={-1} data-testid="quest-open" title="Zakázky [U]" onClick={e=>{e.currentTarget.blur();onOpen();}}><strong>⚑ Zakázky</strong></button>}
  {carried.map(quest=>{
   const left=quest.status==='active'?stepsLeft(state,currentNode(quest)):null;
   return <button key={quest.id} type="button" tabIndex={-1} data-testid="quest-open" title="Zakázky [U]" onClick={e=>{e.currentTarget.blur();onOpen();}} data-ready={quest.status==='ready'||undefined}>
    <strong>{quest.status==='ready'?'✓ ':''}{quest.title}</strong>
    <span>{where(state,quest)}{left!==null&&<em> · {remaining(left)}</em>}</span>
   </button>;
  })}
 </div>;
}

export function QuestPanel({state,onClose,onMode,onAccept,onAbandon,onHandIn,onReroll}:{state:GameState;onClose:()=>void}&QuestActions){
 const [dropping,setDropping]=useState<string|null>(null);
 const quests=questsOf(state),here=atRefuge(state),blocker=acceptBlocker(state);
 return <div className="quest-panel" role="dialog" aria-label="Zakázky" data-testid="quest-panel">
  <header>
   <h3>Zakázky</h3>
   <button type="button" onClick={onClose}>Zavřít</button>
  </header>
  {!quests.modeEnabled?<div className="quest-off">
   <p>V jeskyni se dá vzít práce: zmapovat místo, najít ztracenou věc, něco opravit. Zakázky se berou a odevzdávají u Útočiště, u vchodu dole.</p>
   <button type="button" className="quest-primary" data-testid="quest-mode-on" onClick={()=>onMode(true)}>Začít brát zakázky</button>
  </div>:<>
   <section>
    <h4>Rozdělané <small>{quests.active.length}/{MAX_ACTIVE}</small></h4>
    {!quests.active.length&&<p className="quest-muted">Zatím nic. Vyber si z nabídky.</p>}
    {quests.active.map(quest=>{
     const ready=quest.status==='ready',node=currentNode(quest),left=ready?null:stepsLeft(state,node);
     return <article key={quest.id} data-testid="quest-active" data-ready={ready||undefined}>
      <strong>{quest.title}</strong>
      <Client state={state} quest={quest}/>
      <p>{ready?'Hotovo. Odevzdej u Útočiště.':node.text}</p>
      <p className="quest-muted">{where(state,quest)}{left!==null?` · ${remaining(left)}`:''}</p>
      <p className="quest-reward">{payment(state,quest).paid?reward(payment(state,quest)):'bez odměny, zásoby došly'}</p>
      <div className="quest-row">
       {ready&&here&&<button type="button" className="quest-primary" data-testid="quest-hand-in" onClick={()=>onHandIn(quest.id)}>Odevzdat</button>}
       <button type="button" data-testid="quest-abandon" onClick={()=>{if(dropping===quest.id){setDropping(null);onAbandon(quest.id);}else setDropping(quest.id);}}>{dropping===quest.id?'Opravdu vzdát?':'Vzdát'}</button>
      </div>
     </article>;
    })}
   </section>
   <section>
    <h4>Nabídka</h4>
    {!here?<p className="quest-muted">Nové zakázky najdeš u Útočiště, u vchodu do jeskyní.</p>:<>
     {blocker&&<p className="quest-muted" role="status">{blocker}</p>}
     {!quests.offers.length&&<p className="quest-muted">Teď tu nic není. V okolí nezbylo volné místo.</p>}
     {quests.offers.map(quest=><article key={quest.id} data-testid="quest-offer">
      <strong>{quest.title}</strong>
      <Client state={state} quest={quest}/>
      <p>{quest.intro}</p>
      <p className="quest-reward">{quests.rewarded<REWARDED_QUEST_LIMIT?reward(quest.reward):'bez odměny, zásoby došly'}</p>
      <div className="quest-row"><button type="button" className="quest-primary" data-testid="quest-accept" disabled={!!blocker} onClick={()=>onAccept(quest.id)}>Přijmout</button></div>
     </article>)}
     {quests.offers.length>0&&<div className="quest-row"><button type="button" data-testid="quest-reroll" onClick={onReroll}>Jiné zakázky</button></div>}
    </>}
   </section>
   <footer>
    <span>Odměny za tuhle výpravu: {Math.min(quests.rewarded,REWARDED_QUEST_LIMIT)}/{REWARDED_QUEST_LIMIT}</span>
    {Object.values(quests.reputation).some(Boolean)&&<span data-testid="quest-reputation">Pověst: {Object.entries(quests.reputation).map(([id,n])=>`${FACTION_SHORT[id as keyof typeof FACTION_SHORT]} ${signed(n)}`).join(' · ')}</span>}
    <button type="button" data-testid="quest-mode-off" onClick={()=>onMode(false)}>Vypnout zakázky</button>
   </footer>
  </>}
 </div>;
}
