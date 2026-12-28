/** The main place for quests. Taking and handing in still happens at the Refuge. */
import {useEffect,useState} from 'react';
import {itemName} from '../../game/itemCatalog';
import {journalOf} from '../../game/journal';
import {MAX_ACTIVE,REWARDED_QUEST_LIMIT,type Quest,type QuestNode} from '../../game/quests/questTypes';
import {acceptBlocker,atRefuge,currentNode,inCave,payment,questPath,questsOf,questTarget,stepsLeft} from '../../game/quests/questProgress';
import {questsAvailable} from '../../game/quests/generateQuest';
import {remaining} from '../../game/quests/questTemplates';
import {FACTION_NAMES,FACTION_SHORT,actorById} from '../../game/quests/questActors';
import {questPlaceName,reward,where} from '../QuestPanel';
import type {GameState} from '../../game/types';

export interface JournalQuestActions{
  onMode:(on:boolean)=>void;onAccept:(id:string)=>void;onAbandon:(id:string)=>void;onHandIn:(id:string)=>void;onReroll:()=>void;
  onTrack:(id:string)=>void;
  /** Draws offers for an empty board when the party stands at it. */
  onRefresh:()=>void;
}

const capital=(s:string)=>s.charAt(0).toLocaleUpperCase('cs')+s.slice(1);
const signed=(n:number)=>n>0?`+${n}`:n<0?`−${-n}`:'0';

/** Who asks, and whether this carries on from something the party did. */
function Client({state,quest}:{state:GameState;quest:Quest}){
  if(quest.source==='field')return <span className="jr-who">Nález v terénu</span>;
  const actor=actorById(state.world.seed,quest.actorId);
  return <span className="jr-who">
    {actor?`${capital(actor.name.nom)} · `:''}{quest.faction?FACTION_NAMES[quest.faction]:''}
    {quest.storyletId&&<em> · navazuje na tvé činy</em>}
  </span>;
}

/** Done, at hand and still to come. A twist keeps what follows to itself. */
function Steps({quest}:{quest:Quest}){
  const {done,ahead}=questPath(quest),ready=quest.status==='ready';
  const later=(node:QuestNode)=>node.objective.kind==='choose'?'Rozhodnutí':node.text;
  return <ol className="jr-steps">
    {done.map(node=><li key={node.id} data-step="done">{node.text}</li>)}
    <li data-step={ready?'done':'now'}>{currentNode(quest).text}</li>
    {ready?<li data-step="now">Odevzdej u Útočiště.</li>
      :quest.twist&&ahead.length?<li data-step="later">Co bude dál, se teprve ukáže.</li>
      :ahead.map(node=><li key={node.id} data-step="later">{later(node)}</li>)}
  </ol>;
}

export function QuestsPage({state,locked,actions,onMap}:{state:GameState;locked:boolean;actions:JournalQuestActions;onMap:(questId:string)=>void}){
  const quests=questsOf(state),journal=journalOf(state),here=atRefuge(state),blocker=acceptBlocker(state);
  const [open,setOpen]=useState<string|null>(()=>(quests.active.find(q=>q.status==='ready')??quests.active[0])?.id??null);
  const [dropping,setDropping]=useState<string|null>(null);
  const [showDone,setShowDone]=useState(false);
  useEffect(()=>{actions.onRefresh();},[]);// eslint-disable-line react-hooks/exhaustive-deps

  if(!quests.modeEnabled)return <div className="jr-card" data-testid="quest-off">
    <p>V jeskyni se dá vzít práce: zmapovat místo, najít ztracenou věc, něco opravit. Zakázky se berou a odevzdávají u Útočiště, u vchodu dole.</p>
    {questsAvailable(state)
      ?<div className="jr-row"><button type="button" className="jr-main" data-testid="quest-mode-on" disabled={locked} onClick={()=>{actions.onMode(true);actions.onRefresh();}}>Začít brát zakázky</button></div>
      :<p className="jr-muted">V této výpravě zakázky nejsou.</p>}
  </div>;

  return <div data-testid="quest-panel">
    <h4>Rozdělané <span>{quests.active.length}/{MAX_ACTIVE}</span></h4>
    {!quests.active.length&&<p className="jr-muted">Zatím nic. {here?'Vyber si z nabídky níže.':'Novou zakázku vezmeš u Útočiště.'}</p>}
    {quests.active.map(quest=>{
      const ready=quest.status==='ready',expanded=open===quest.id,left=ready?null:stepsLeft(state,currentNode(quest));
      const pay=payment(state,quest),way=where(state,quest),place=questPlaceName(state,quest);
      return <article key={quest.id} className="jr-card" data-testid="quest-active" data-ready={ready||undefined} data-open={expanded||undefined}>
        <button type="button" className="jr-head" aria-expanded={expanded} onClick={()=>{setOpen(expanded?null:quest.id);setDropping(null);}}>
          <span><strong>{ready?'✓ ':''}{quest.title}</strong><Client state={state} quest={quest}/></span>
          <small>{expanded?'▾':ready?'hotovo ▸':'▸'}</small>
        </button>
        {expanded&&<>
          <p>{quest.intro}</p>
          <Steps quest={quest}/>
          {(way||place)&&<p className="jr-where">{[way,!ready&&place].filter(Boolean).join(' · ')}{left!==null&&<em> · {remaining(left)}</em>}</p>}
          <p className="jr-reward">{pay.paid?reward(pay):'bez odměny, zásoby došly'}</p>
          <div className="jr-row">
            {ready&&here&&<button type="button" className="jr-main" data-testid="quest-hand-in" disabled={locked} onClick={()=>actions.onHandIn(quest.id)}>Odevzdat</button>}
            {quests.active.length>1&&<button type="button" data-testid="quest-track" aria-pressed={journal.tracked===quest.id} onClick={()=>actions.onTrack(quest.id)}>{journal.tracked===quest.id?'✓ Jen tato na obrazovce':'Jen tuto na obrazovce'}</button>}
            {inCave(state)&&questTarget(state,quest)&&<button type="button" data-testid="quest-on-map" onClick={()=>onMap(quest.id)}>Ukázat v mapě</button>}
            <button type="button" data-testid="quest-abandon" disabled={locked} onClick={()=>{if(dropping===quest.id){setDropping(null);actions.onAbandon(quest.id);}else setDropping(quest.id);}}>{dropping===quest.id?'Opravdu vzdát?':'Vzdát'}</button>
          </div>
        </>}
      </article>;
    })}

    <h4>U Útočiště <span>{quests.offers.length?`nabídka ${quests.offers.length}`:''}</span></h4>
    {!here?<p className="jr-card jr-muted">Nové zakázky se berou a hotové odevzdávají u Útočiště. Tam se tady ukážou tlačítka Přijmout a Odevzdat.</p>:<>
      {blocker&&<p className="jr-muted" role="status">{blocker}</p>}
      {!quests.offers.length&&<p className="jr-muted">Teď tu nic není. V okolí nezbylo volné místo.</p>}
      {quests.offers.map(quest=><article key={quest.id} className="jr-card" data-testid="quest-offer">
        <strong>{quest.title}</strong>
        <Client state={state} quest={quest}/>
        <p>{quest.intro}</p>
        <p className="jr-reward">{quests.rewarded<REWARDED_QUEST_LIMIT?reward(quest.reward):'bez odměny, zásoby došly'}</p>
        <div className="jr-row"><button type="button" className="jr-main" data-testid="quest-accept" disabled={locked||!!blocker} onClick={()=>{actions.onAccept(quest.id);setOpen(quest.id);}}>Přijmout</button></div>
      </article>)}
      {quests.offers.length>0&&<div className="jr-row"><button type="button" data-testid="quest-reroll" disabled={locked} onClick={actions.onReroll}>Jiné zakázky</button></div>}
    </>}

    {journal.done.length>0&&<>
      <button type="button" className="jr-fold" data-testid="quest-done-toggle" aria-expanded={showDone} onClick={()=>setShowDone(v=>!v)}>Hotové <span>{journal.done.length} {showDone?'▾':'▸'}</span></button>
      {showDone&&journal.done.map(q=>{
        const actor=actorById(state.world.seed,q.actorId);
        return <article key={q.id} className="jr-card" data-testid="quest-done">
          <strong>{q.title}</strong>
          <span className="jr-who">{[actor&&capital(actor.name.nom),q.faction&&FACTION_NAMES[q.faction]].filter(Boolean).join(' · ')||'Nález v terénu'}</span>
          <p>{q.outro}</p>
          {q.reward&&<p className="jr-reward">{q.reward}</p>}
        </article>;
      })}
    </>}

    <h4>Pověst</h4>
    <div data-testid="quest-reputation">
      {Object.entries(quests.reputation).map(([id,n])=>{
        const faction=id as keyof typeof FACTION_SHORT,width=Math.min(3,Math.abs(n))/6*100;
        return <div key={id} className="jr-rep"><span>{FACTION_NAMES[faction]}</span>
          <div className="jr-bar" aria-hidden="true">{!!n&&<i data-good={n>0} style={n>0?{left:'50%',width:width+'%'}:{right:'50%',width:width+'%'}}/>}</div>
          <b>{signed(n)}</b></div>;
      })}
    </div>
    <p className="jr-muted jr-foot">Odměny za tuhle výpravu: {Math.min(quests.rewarded,REWARDED_QUEST_LIMIT)}/{REWARDED_QUEST_LIMIT}
      <button type="button" data-testid="quest-mode-off" disabled={locked} onClick={()=>actions.onMode(false)}>Vypnout zakázky</button></p>
  </div>;
}
