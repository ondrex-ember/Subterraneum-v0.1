/** The basics of the game, and what the party has come to know: people, creatures, places and things. */
import {useState} from 'react';
import {itemEffects} from '../PartyBook';
import {ItemIcon} from '../ItemIcon';
import {enemyPortrait} from '../../game/authoredEnemies';
import {ENEMY_SPECIES,speciesOf,speciesStrength,type SpeciesId} from '../../game/enemyCatalog';
import {ITEM_IDS,itemDef,itemName} from '../../game/itemCatalog';
import {handbook} from '../../game/handbook';
import {journalOf} from '../../game/journal';
import {knownPlaces} from '../../game/journalPlaces';
import {FACTION_NAMES,actorsOf} from '../../game/quests/questActors';
import {questsOf} from '../../game/quests/questProgress';
import type {GameState} from '../../game/types';

export type LoreTab='basics'|'people'|'creatures'|'places'|'things';
const CHIPS:{id:LoreTab;label:string}[]=[{id:'basics',label:'Základy'},{id:'people',label:'Lidé'},{id:'creatures',label:'Tvorové'},{id:'places',label:'Místa'},{id:'things',label:'Věci'}];
const KIND={beast:'zvíře',humanoid:'člověk',undead:'neživý'};
const capital=(s:string)=>s.charAt(0).toLocaleUpperCase('cs')+s.slice(1);

/** Species that go by one name are one page of the book. */
const PAGES:SpeciesId[][]=Object.values(ENEMY_SPECIES.reduce<Record<string,SpeciesId[]>>((pages,id)=>{
  (pages[speciesStrength(id).name]??=[]).push(id);return pages;
},{}));

function People({state}:{state:GameState}){
  const journal=journalOf(state),quests=questsOf(state);
  return <>{actorsOf(state.seed).map(actor=>{
    const known=journal.people.includes(actor.id);
    const taken=quests.active.filter(q=>q.actorId===actor.id).map(q=>q.title);
    const finished=journal.done.filter(q=>q.actorId===actor.id).map(q=>q.title);
    const offered=quests.offers.filter(q=>q.actorId===actor.id).map(q=>q.title);
    return <div key={actor.id} className="jr-card jr-person" data-unknown={!known||undefined} data-testid="lore-person">
      <span className="jr-face">{known?actor.name.nom.split(' ').pop()!.charAt(0).toLocaleUpperCase('cs'):'?'}</span>
      <div>
        <strong>{known?capital(actor.name.nom):'Zatím neznáš'}</strong>
        <span className="jr-who">{FACTION_NAMES[actor.faction]}</span>
        {taken.length>0&&<span className="jr-who">Rozdělané: {taken.join(', ')}</span>}
        {offered.length>0&&<span className="jr-who">Nabízí: {offered.join(', ')}</span>}
        {finished.length>0&&<span className="jr-who">Hotovo: {finished.join(', ')}</span>}
      </div>
    </div>;
  })}</>;
}

function Creatures({state}:{state:GameState}){
  const known=new Set(journalOf(state).creatures);
  const [open,setOpen]=useState<SpeciesId|null>(null);
  const met=PAGES.filter(ids=>ids.some(id=>known.has(id))),rest=PAGES.filter(ids=>!ids.some(id=>known.has(id)));
  return <>
    {!met.length&&<p className="jr-muted">Zatím jsi nepotkal žádného tvora.</p>}
    {met.map(ids=>{
      const id=ids.find(i=>known.has(i))!,s=speciesStrength(id),species=speciesOf(id),picture=enemyPortrait(id),expanded=open===id;
      return <button key={id} type="button" className="jr-card jr-creature" data-testid="lore-creature" aria-expanded={expanded} onClick={()=>setOpen(expanded?null:id)}>
        <span className="jr-person">
          <span className="jr-face">{picture?<img src={picture} alt=""/>:species.badge}</span>
          <span><strong>{s.name}</strong><span className="jr-who">{s.subtitle}</span>{expanded&&<span className="jr-who">HP {s.hp} · AC {s.ac} · útok +{s.atkBonus}</span>}</span>
        </span>
        {expanded&&<span className="jr-facts">
          <span>{species.lore}</span>
          <b>Útoky</b><span>{s.intents.map(i=>i.damageRange?`${i.label} ${i.damageRange[0]}–${i.damageRange[1]}`:i.label).join(', ')}</span>
          <b>Povaha</b><span>{KIND[s.dnd.archetype]}{s.dnd.traitLabel?` · ${s.dnd.traitLabel}`:''}</span>
          <b>Kořist</b><span>{s.loot.length?s.loot.map(l=>l.item==='grose'?`${l.amount} gr.`:itemName(l.item)).join(', '):'nic'}</span>
        </span>}
      </button>;
    })}
    {rest.length>0&&<p className="jr-card jr-muted" data-testid="lore-unmet">Zatím nepotkáno: {rest.length}</p>}
  </>;
}

function Places({state}:{state:GameState}){
  const places=knownPlaces(state,journalOf(state).places);
  return <>{(['Jeskyně','Pod zemí','Klášter'] as const).map(group=>{
    const list=places.filter(p=>p.group===group);
    return list.length?<section key={group}>
      <h4>{group} <span>{list.length}</span></h4>
      {list.map(p=><div key={p.id} className="jr-card" data-testid="lore-place">
        <strong>{p.name}</strong>{p.latin&&<span className="jr-who">{p.latin}</span>}
        <p>{p.body}</p>
      </div>)}
    </section>:null;
  })}</>;
}

function Things({state}:{state:GameState}){
  const known=new Set(journalOf(state).items);
  return <>{ITEM_IDS.filter(id=>known.has(id)).map(id=>{
    const def=itemDef(id);
    return <div key={id} className="jr-card jr-person" data-testid="lore-thing">
      <span className="jr-face"><ItemIcon name={def.icon}/></span>
      <div><strong>{itemName(id)}</strong><span className="jr-who">{def.desc.cs}</span>{itemEffects(id)&&<span className="jr-who">{itemEffects(id)}</span>}</div>
    </div>;
  })}</>;
}

function Basics(){
  return <>{handbook().map(page=><div key={page.id} className="jr-card" data-testid="lore-basics">
    <strong>{page.title}</strong>
    {page.lines.map(line=><p key={line}>{line}</p>)}
  </div>)}</>;
}

export function LorePage({state,tab,onTab}:{state:GameState;tab:LoreTab;onTab:(tab:LoreTab)=>void}){
  return <>
    <div className="jr-chips" role="group" aria-label="Oddíl">
      {CHIPS.map(c=><button key={c.id} type="button" data-testid={'lore-'+c.id} aria-pressed={tab===c.id} onClick={()=>onTab(c.id)}>{c.label}</button>)}
    </div>
    {tab==='basics'&&<Basics/>}
    {tab==='people'&&<People state={state}/>}
    {tab==='creatures'&&<Creatures state={state}/>}
    {tab==='places'&&<Places state={state}/>}
    {tab==='things'&&<Things state={state}/>}
  </>;
}
