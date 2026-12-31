/** The Journal of the expedition: one book for everything the party carries, knows and has to do. */
import {useEffect,useState} from 'react';
import {Map as MapIcon,NotebookPen,X} from 'lucide-react';
import './Journal.css';
import {Bag,FILTERS,Gear,Sheet,portraits,type BookTab,type PartyBookActions} from './PartyBook';
import {ItemIcon} from './ItemIcon';
import {ConditionPage} from './ConditionPage';
import {CatBook} from './FriendlyCatPanel';
import {CaveFirePanel} from './CaveFirePanel';
import {ChroniclePage} from './journal/ChroniclePage';
import {LorePage,type LoreTab} from './journal/LorePage';
import {MapPage} from './journal/MapPage';
import {NotesPage} from './journal/NotesPage';
import {QuestsPage,type JournalQuestActions} from './journal/QuestsPage';
import {SpellsPage} from './journal/SpellsPage';
import {localFriendlyCat} from '../game/friendlyCat';
import type {SpellId} from '../game/spells';
import type {MemberId} from '../game/itemCatalog';
import type {GameState} from '../game/types';

export type JournalSection='quests'|'party'|'bag'|'map'|'chronicle'|'lore'|'notes';
const SECTION:Record<BookTab,JournalSection>={quests:'quests',condition:'party',sheet:'party',gear:'party',spells:'party',cat:'party',bag:'bag',fire:'bag',map:'map',chronicle:'chronicle',lore:'lore',notes:'notes'};
const FIRST:Record<JournalSection,BookTab>={quests:'quests',party:'condition',bag:'bag',map:'map',chronicle:'chronicle',lore:'lore',notes:'notes'};
const SECTIONS:{id:JournalSection;label:string}[]=[
  {id:'quests',label:'Zakázky'},{id:'party',label:'Družina'},{id:'bag',label:'Batoh'},{id:'map',label:'Mapa'},{id:'chronicle',label:'Kronika'},{id:'lore',label:'Popisy'},{id:'notes',label:'Poznámky'},
];
const PARTY:{id:BookTab;label:string}[]=[{id:'condition',label:'Stav'},{id:'sheet',label:'List'},{id:'gear',label:'Výbava'},{id:'spells',label:'Formule'},{id:'cat',label:'Kočka'}];

function SectionIcon({id}:{id:JournalSection}){
  if(id==='quests')return <span className="jr-flag" aria-hidden="true">⚑</span>;
  if(id==='party')return <img src={portraits.player} alt="" draggable={false}/>;
  if(id==='map')return <MapIcon size={22} strokeWidth={1.6}/>;
  if(id==='notes')return <NotebookPen size={22} strokeWidth={1.6}/>;
  return <ItemIcon name={id==='bag'?'bag':id==='chronicle'?'chronicle':'folio'}/>;
}

interface JournalProps extends PartyBookActions {
  state:GameState;
  member:MemberId;
  tab:BookTab;
  onMember:(member:MemberId)=>void;
  onTab:(tab:BookTab)=>void;
  onClose:()=>void;
  quests:JournalQuestActions;
  onSpell:(id:SpellId)=>void;
  /** Present only away from home, for a party that set out from the desk. */
  onReturnToDesk?:()=>void;
}

export function Journal({state,member,tab,onMember,onTab,onClose,quests,onSpell,onReturnToDesk,...actions}:JournalProps){
  const [filter,setFilter]=useState('all');
  const [lore,setLore]=useState<LoreTab>('people');
  const [focus,setFocus]=useState<string|null>(null);
  const section=SECTION[tab],locked=Boolean(state.activeEnemyId),m=state.party[member];
  useEffect(()=>{document.querySelector<HTMLElement>('.pb09-body')?.scrollTo(0,0);},[tab,member,lore]);
  return (
    <div className="pb09-scrim" onClick={onClose}>
      <div className="pb09-book jr-book" role="dialog" aria-modal="true" aria-label="Deník výpravy" data-testid="party-book" onClick={e=>e.stopPropagation()}>
        <header>
          <h2>Deník výpravy</h2>
          <button type="button" className="pb09-close" aria-label="Zavřít deník" onClick={onClose}><X size={18}/></button>
        </header>
        <div className="pb09-body" data-section={section}>
          {locked&&<p className="pb09-locked">V boji se jen díváš. Po ruce máš, co je na opasku.</p>}
          {onReturnToDesk&&<div className="jr-row"><button type="button" className="jr-main" data-testid="journal-return-desk" onClick={onReturnToDesk}>Zpět do cely</button></div>}
          {section==='party'&&<>
            <div className="jr-chips" role="group" aria-label="Družina">
              {PARTY.filter(t=>t.id!=='cat'||localFriendlyCat(state)).map(t=><button key={t.id} type="button" data-testid={'journal-'+t.id} aria-pressed={tab===t.id} onClick={()=>onTab(t.id)}>{t.label}</button>)}
            </div>
            {(tab==='sheet'||tab==='gear')&&<div className="pb09-members">
              {(['player','havel'] as MemberId[]).map(id=><button key={id} type="button" aria-pressed={member===id} onClick={()=>onMember(id)}>
                <img src={portraits[id]} alt="" draggable={false}/>
                <span><strong>{state.party[id].name}</strong><small>{state.party[id].role}</small></span>
              </button>)}
            </div>}
          </>}
          {section==='bag'&&<div className="jr-chips" role="group" aria-label="Filtr">
            {FILTERS.map(f=><button key={f.id} type="button" data-testid={'bag-filter-'+f.id} aria-pressed={tab==='bag'&&filter===f.id} onClick={()=>{setFilter(f.id);onTab('bag');}}>{f.label}</button>)}
            <button type="button" data-testid="bag-filter-fire" aria-pressed={tab==='fire'} onClick={()=>onTab('fire')}>Oheň</button>
          </div>}

          {tab==='quests'&&<QuestsPage state={state} locked={locked} actions={quests} onMap={id=>{setFocus(id);onTab('map');}}/>}
          {tab==='condition'&&<ConditionPage state={state} onOpen={onTab}/>}
          {tab==='sheet'&&<Sheet state={state} m={m}/>}
          {tab==='gear'&&<Gear state={state} m={m} locked={locked} actions={actions}/>}
          {tab==='spells'&&<SpellsPage state={state} locked={locked} onSpell={onSpell}/>}
          {tab==='cat'&&<CatBook state={state} actions={actions.cat}/>}
          {tab==='bag'&&<Bag state={state} locked={locked} actions={actions} filter={filter}/>}
          {tab==='fire'&&<CaveFirePanel state={state} onAction={actions.onFire}/>}
          {tab==='map'&&<MapPage state={state} focus={focus} onFocus={setFocus} onPlaces={()=>{setLore('places');onTab('lore');}}/>}
          {tab==='chronicle'&&<ChroniclePage state={state}/>}
          {tab==='lore'&&<LorePage state={state} tab={lore} onTab={setLore}/>}
          {tab==='notes'&&<NotesPage state={state}/>}
        </div>
        <nav className="jr-nav" role="tablist" aria-label="Oddíly deníku">
          {SECTIONS.map(s=><button key={s.id} type="button" role="tab" data-testid={'journal-section-'+s.id} aria-selected={section===s.id} onClick={()=>onTab(FIRST[s.id])}>
            <SectionIcon id={s.id}/><span>{s.label}</span>
          </button>)}
        </nav>
      </div>
    </div>
  );
}
