import {canPrepareSling,isSlingReady} from '../game/slingSystem';
import {thirstLabel,FOOD_PROFILES,isFood,survivalStatus,hungerLabel,fatigueLabel,fatiguePenalty,type FoodId} from '../game/survival';
import {CaveFirePanel} from './CaveFirePanel';
import {caveFireEnabled,effectiveLight} from '../game/caveFire';
import type {FireAction} from '../game/caveFireActions';
import {isTorch,TORCH_PROFILES} from '../game/torchSystem';
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getCalmModifiers } from '../game/dndRules';
import { craftTorchBlocker, survivalRecipeBlocker, useBlocker } from '../game/partyActions';
import { BAG_PLACES, bagCount, bagPlacesUsed, canWear, previewGear } from '../game/inventory';
import { GEAR_SLOTS, GearSlot, isGear, ITEM_IDS, ItemCategory, itemDef, ItemId, itemName, MemberId } from '../game/itemCatalog';
import { GameState, PartyMember } from '../game/types';
import { ItemIcon } from './ItemIcon';
import {CatBook,type CatActions} from './FriendlyCatPanel';
import {localFriendlyCat} from '../game/friendlyCat';
import {SURVIVAL_RECIPES,SURVIVAL_RECIPE_IDS,type SurvivalRecipeId} from '../game/survivalRecipes';
import {WaterSkin} from './WaterSkin';
import {SPELLS,SPELL_DEGREE,SPELL_IDS} from '../game/spells';
import type {WaterKind} from '../game/water';

export type BookTab = 'sheet' | 'gear' | 'bag' | 'cat' | 'fire';

export interface PartyBookActions {
  onEquip: (member: MemberId, id: ItemId) => void;
  onUnequip: (member: MemberId, slot: GearSlot) => void;
  onUse: (id: ItemId) => void;
  onDrink: (kind: WaterKind) => void;
  onCraftTorch: () => void;
  onFire: (action:FireAction)=>void;
  onCraftSurvival: (id:SurvivalRecipeId) => void;
  onDrop: (id: ItemId) => void;
  onSlingReady: (ready:boolean)=>void;
  onQuick: (index: number, id: ItemId) => void;
  cat: CatActions;
}

interface PartyBookProps extends PartyBookActions {
  state: GameState;
  member: MemberId;
  tab: BookTab;
  onMember: (member: MemberId) => void;
  onTab: (tab: BookTab) => void;
  onClose: () => void;
}

const portraits: Record<MemberId, string> = {
  player: new URL('../assets/subterraneum/characters/portrait-scribe.png', import.meta.url).href,
  havel: new URL('../assets/subterraneum/characters/portrait-havel.png', import.meta.url).href,
};
const TABS: { id: BookTab; label: string }[] = [
  { id: 'bag', label: 'Batoh' },
  { id: 'cat', label: 'Kočka' },
  { id: 'gear', label: 'Výbava' },
  { id: 'sheet', label: 'Postava' },
  { id: 'fire', label: 'Oheň' },
];
const SLOT_LABEL: Record<GearSlot, string> = { weapon: 'Zbraň', offhand: 'Druhá ruka', armor: 'Zbroj', relic: 'Relikvie' };
const DAMAGE_LABEL = { steel: 'ocel', silver: 'stříbro', fire: 'oheň', sacred: 'svaté' };
const FILTERS: { id: string; label: string; test: (c: ItemCategory) => boolean }[] = [
  { id: 'all', label: 'Vše', test: () => true },
  { id: 'gear', label: 'Výbava', test: (c) => c === 'weapon' || c === 'offhand' || c === 'armor' || c === 'relic' },
  { id: 'use', label: 'Spotřební', test: (c) => c === 'consumable' },
];
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);

/** Short list of what the item does, built from its numbers. */
export function itemEffects(id: ItemId): string {
  const d = itemDef(id);
  const parts: string[] = [];
  if (d.damage) parts.push(`zranění 1k${d.damage.die}${signed(d.damage.bonus)} (${DAMAGE_LABEL[d.damage.type]})`);
  if (d.hit) parts.push(`zásah ${signed(d.hit)}`);
  if (d.ac) parts.push(`AC ${signed(d.ac)}`);
  if (d.vul) parts.push(`MOU ${signed(d.vul)}`);
  if (d.guard) parts.push('Štítová hradba');
  return parts.join(' · ');
}

/** "AC 14 → 16" when the item changes a number the player can see. */
function comparison(m: PartyMember, slot: GearSlot, id: ItemId | null): string {
  const after = previewGear(m, slot, id);
  const parts: string[] = [];
  if (after.ac !== m.ac) parts.push(`AC ${m.ac} → ${after.ac}`);
  if (after.stats.vul !== m.stats.vul) parts.push(`MOU ${signed(m.stats.vul)} → ${signed(after.stats.vul)}`);
  return parts.join(' · ');
}

function Sheet({ state, m }: { state: GameState; m: PartyMember }) {
  const s = m.stats;
  const calm = getCalmModifiers(state.calm);
  const abilities: [string, string, number][] = [
    ['SIL', 'Síla', s.sil],
    ['OBR', 'Obratnost', s.obr],
    ['ODO', 'Odolnost', s.odo],
    ['INT', 'Důvtip', s.duv],
    ['MOU', 'Vůle', s.vul],
    ['CHA', 'Charisma', s.cha],
  ];
  const needs=survivalStatus(state),tired=fatiguePenalty(state);
  const effects = [
    caveFireEnabled(state)&&`Hlad ${Math.floor(needs.hunger)} % · ${hungerLabel(needs.hunger)}`,
    caveFireEnabled(state)&&`Žízeň ${Math.floor(needs.thirst??0)} % · ${thirstLabel(needs.thirst??0)}`,
    state.lux&&`Lux: světlo ještě ${state.lux} kroků`,
    caveFireEnabled(state)&&`Únava ${Math.floor(needs.fatigue)} % · ${fatigueLabel(needs.fatigue)}${tired?' · '+tired+' k fyzickým hodům':''}`,
    calm.label && `Klid ${state.calm} %: ${calm.label}`,
    m.guarding && 'Štítová hradba (+3 AC)',
    m.id === 'havel' && state.deathSaves && 'Leží na zemi, hází záchrany proti smrti',
    state.floor > 0 && effectiveLight(state) <= 0 && 'Tma: nevýhoda k útoku',
  ].filter(Boolean) as string[];
  return (
    <>
      <div className="pb09-vitals">
        <span>HP <b>{m.hp}/{m.maxHp}</b></span>
        <span>AC <b>{m.ac}</b></span>
        <span>Úroveň <b>{m.level}/3</b></span>
        <span>XP <b>{m.level >= 3 ? m.xp : `${m.xp}/${m.nextLevelXp}`}</b></span>
      </div>
      <div className="pb09-abilities">
        {abilities.map(([short, name, mod]) => (
          <div key={short} title={name}>
            <small>{short}</small>
            <b>{signed(mod)}</b>
            <span>{10 + 2 * mod}</span>
          </div>
        ))}
      </div>
      <h4>Stav</h4>
      {effects.length ? <ul className="pb09-effects">{effects.map((e) => <li key={e}>{e}</li>)}</ul> : <p className="pb09-muted">Nic zvláštního.</p>}
      {m.id === 'player' && <>
        <h4>Formule · {SPELL_DEGREE} <small>(první stupeň)</small></h4>
        <ul className="pb09-effects" data-testid="book-spells">
          {SPELL_IDS.map((id) => <li key={id}><i>{SPELLS[id].latin}</i> [{SPELLS[id].key.toUpperCase()}] · {SPELLS[id].hint} · −{SPELLS[id].cost} Klid</li>)}
        </ul>
      </>}
      <p className="pb09-muted">
        {m.id === 'player'
          ? `Písař krev neprolévá: podráží, kouří, ošetřuje, vyjednává a modlí se. Ránu vede ${state.party.havel.name}.`
          : `${m.name} vede ránu. Rozhozenému nepříteli přidá +6 a krvácení, oslepenému dvojnásobek.`}
      </p>
    </>
  );
}

function Gear({ state, m, locked, actions }: { state: GameState; m: PartyMember; locked: boolean; actions: PartyBookActions }) {
  const quickItems = ITEM_IDS.filter((id) => itemDef(id).quick);
  return (
    <>
      {GEAR_SLOTS.map((slot) => {
        const worn = m.gear[slot];
        const options = ITEM_IDS.filter((id) => itemDef(id).category === slot && bagCount(state, id) > 0 && canWear(m, id));
        return (
          <section key={slot} className="pb09-slot" data-testid={`slot-${slot}`}>
            <div className="pb09-row">
              <span className="pb09-frame" data-empty={worn ? undefined : 'true'}>{worn && <ItemIcon name={itemDef(worn).icon} />}</span>
              <div>
                <small>{SLOT_LABEL[slot]}</small>
                <strong>{worn ? itemName(worn) : 'Prázdné'}</strong>
                {worn && <span>{itemEffects(worn) || itemDef(worn).desc.cs}</span>}
              </div>
              {worn && <button type="button" disabled={locked} onClick={() => actions.onUnequip(m.id, slot)}>Sundat</button>}
            </div>
            {options.map((id) => (
              <div key={id} className="pb09-row pb09-option">
                <span className="pb09-frame"><ItemIcon name={itemDef(id).icon} /></span>
                <div>
                  <strong>{itemName(id)}</strong>
                  <span>{[itemEffects(id), comparison(m, slot, id)].filter(Boolean).join(' · ') || itemDef(id).desc.cs}</span>
                </div>
                <button type="button" data-primary="true" disabled={locked} onClick={() => actions.onEquip(m.id, id)}>Nasadit</button>
              </div>
            ))}
          </section>
        );
      })}
      {m.id === 'player' && (
        <section className="pb09-slot">
          <h4>Opasek · po ruce v boji</h4>
          {state.quick.map((current, index) => (
            <div key={index} className="pb09-quick" role="group" aria-label={`Opasek ${index + 1}`}>
              <kbd>{index + 4}</kbd>
              {quickItems.map((id) => (
                <button key={id} type="button" aria-pressed={current === id} disabled={locked} onClick={() => actions.onQuick(index, id)}>
                  <ItemIcon name={itemDef(id).icon} />
                  {itemName(id)} ({bagCount(state, id)})
                </button>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function SurvivalCraft({state,actions}:{state:GameState;actions:PartyBookActions}){
  const hasMaterials=SURVIVAL_RECIPE_IDS.some(id=>SURVIVAL_RECIPES[id].ingredients.some(i=>bagCount(state,i.item)>0));
  const [expanded,setExpanded]=useState(hasMaterials);
  return <section className="pb09-detail victus-craft" data-testid="survival-crafting">
    <button className="victus-craft-toggle" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
      Výroba v jeskyni <span>{expanded?'−':'+'}</span>
    </button>
    {expanded&&<>
      <p className="pb09-muted">Suroviny z jeskyně. Každé palivo má jinou dobu hoření a dosah světla.</p>
      {SURVIVAL_RECIPE_IDS.map(id=>{
        const recipe=SURVIVAL_RECIPES[id],blocker=survivalRecipeBlocker(state,id);
        return <div key={id} className="victus-recipe" data-testid={'recipe-'+id}>
          <div className="victus-recipe-parts">
            {recipe.ingredients.map(i=><span key={i.item} data-ready={bagCount(state,i.item)>=i.amount} title={itemName(i.item)}>
              <ItemIcon name={itemDef(i.item).icon}/><small>{itemName(i.item)}</small><b>{bagCount(state,i.item)}/{i.amount}</b>
            </span>)}
            <i aria-hidden="true">→</i><span data-ready="true"><ItemIcon name={itemDef(recipe.result.item).icon}/><small>{itemName(recipe.result.item)}{isTorch(recipe.result.item)&&` · ${TORCH_PROFILES[recipe.result.item].steps} kroků`}</small><b>×{recipe.result.amount}</b></span>
          </div>
          <div className="pb09-actions"><button type="button" data-primary="true" disabled={Boolean(blocker)} onClick={()=>actions.onCraftSurvival(id)}>{recipe.label}</button></div>
          {blocker&&<small className="victus-blocker">{blocker}</small>}
        </div>;
      })}
    </>}
  </section>;
}

function SurvivalFood({state,actions}:{state:GameState;actions:PartyBookActions}){
 const needs=survivalStatus(state);
 const items=(['cooked_meat','bread','cooked_mushrooms'] as FoodId[]).filter(id=>bagCount(state,id)>0);
 return <section className="pb09-detail superstes-food" data-testid="survival-food">
   <div className="superstes-food-head"><strong>Jídlo družiny</strong><span>Hlad <b>{Math.floor(needs.hunger)} %</b></span></div>
   {items.length?items.map(id=>{
    const f=FOOD_PROFILES[id],why=useBlocker(state,id);
    return <div key={id} className="superstes-food-row">
     <ItemIcon name={itemDef(id).icon}/><div><strong>{itemName(id)} <small>×{bagCount(state,id)}</small></strong><span>−{f.satiety} Hlad · +{f.heal} HP do 80 %</span></div>
     <button type="button" data-testid={'eat-'+id} disabled={!!why} title={why??'Sníst jednu porci'} onClick={()=>actions.onUse(id)}>Sníst</button>
    </div>;
   }):<p className="pb09-muted">Žádné hotové jídlo. Opeč maso nebo jedlé jeskynní houby u ohniště.</p>}
   {items.length>0&&items.every(id=>!!useBlocker(state,id))&&<small>{useBlocker(state,items[0])}</small>}
 </section>;
}
function Bag({ state, locked, actions }: { state: GameState; locked: boolean; actions: PartyBookActions }) {
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<ItemId | null>(null);
  const owned = ITEM_IDS.filter((id) => bagCount(state, id) > 0);
  const rare = owned.filter((id) => itemDef(id).stack === 0);
  const carried = owned.filter((id) => itemDef(id).stack > 0);
  const shown = carried.filter((id) => FILTERS.find((f) => f.id === filter)!.test(itemDef(id).category));
  const used = bagPlacesUsed(state);
  const coal=bagCount(state,'ember_coal'),wood=bagCount(state,'charred_wood');
  const craftBlock=craftTorchBlocker(state);
  const current = selected && bagCount(state, selected) > 0 ? selected : null;
  const def = current ? itemDef(current) : null;
  const blocker = current && def?.usable ? useBlocker(state, current) : null;
  const wearers = current && isGear(current) ? [state.party.player, state.party.havel].filter((m) => canWear(m, current)) : [];
  return (
    <>
      <div className="pb09-baghead">
        <div className="pb09-filters" role="group" aria-label="Filtr">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        <span data-full={used >= BAG_PLACES ? 'true' : undefined}>Místa <b>{used}/{BAG_PLACES}</b></span>
      </div>
      {caveFireEnabled(state)&&<SurvivalFood state={state} actions={actions}/>}
      <WaterSkin state={state} onDrink={actions.onDrink}/>
      {(coal>0||wood>0)&&<section className="pb09-detail" data-testid="craft-torch">
        <strong>Výroba louče</strong>
        <div className="ignis-recipe">
          <span><ItemIcon name="ember_coal"/><small>Uhlík {coal}/1</small></span>
          <b>+</b>
          <span><ItemIcon name="charred_wood"/><small>Dřevo {wood}/1</small></span>
          <b>→</b>
          <span><ItemIcon name="torch_ember"/><small>Louč strážce · 180 kroků</small></span>
        </div>
        <div className="pb09-actions"><button type="button" data-primary="true" disabled={Boolean(craftBlock)} onClick={actions.onCraftTorch}>Složit louč{craftBlock&&<small>{craftBlock}</small>}</button></div>
      </section>}
      <div className="pb09-grid" data-testid="bag-grid">
        {shown.map((id) => (
          <button key={id} type="button" aria-pressed={current === id} aria-label={`${itemName(id)}, ${bagCount(state, id)} ks`} onClick={() => setSelected(id)}>
            <ItemIcon name={itemDef(id).icon} />
            <span>{itemName(id)}</span>
            <b>{bagCount(state, id)}</b>
          </button>
        ))}
        {filter === 'all' && Array.from({ length: Math.max(0, BAG_PLACES - shown.length - (used - shown.length)) }, (_, i) => <i key={i} aria-hidden="true" />)}
      </div>
      {!current && <p className="pb09-muted">{shown.length ? 'Vyber předmět.' : 'Nic takového neneseš.'}</p>}
      {current && def && (
        <div className="pb09-detail">
          <strong>{itemName(current)}</strong>
          <p>{[def.desc.cs, itemEffects(current)].filter(Boolean).join(' ')}</p>
          <div className="pb09-actions">
            {current==='sling'&&<button type="button" data-primary="true" disabled={!canPrepareSling(state)} onClick={()=>actions.onSlingReady(!isSlingReady(state))}>{isSlingReady(state)?'Schovat prak':'Připravit prak'}<small>Havel · střelba na dálku [R]</small></button>}
            {wearers.map((m) => (
              <button key={m.id} type="button" data-primary="true" disabled={locked} onClick={() => actions.onEquip(m.id, current)}>
                Nasadit: {m.name}
                {comparison(m, def.category as GearSlot, current) && <small>{comparison(m, def.category as GearSlot, current)}</small>}
              </button>
            ))}
            {def.usable && (
              <button type="button" data-primary="true" disabled={Boolean(blocker)} onClick={() => actions.onUse(current)}>
                {isFood(current)?'Sníst':'Použít'}{blocker && <small>{blocker}</small>}
              </button>
            )}
            <button type="button" disabled={locked} onClick={() => actions.onDrop(current)}>Odložit 1 na zem</button>
          </div>
        </div>
      )}
      {state.floor===3&&state.world.generatorVersion===2&&<SurvivalCraft state={state} actions={actions}/>}
      <h4>Groše a klíčová výbava <small>(nezabírají místo)</small></h4>
      <div className="pb09-rare">
        <span><ItemIcon name="coin" />Groše <b>{state.grose}</b></span>
        {rare.map((id) => <span key={id} title={itemDef(id).desc.cs}><ItemIcon name={itemDef(id).icon} />{itemName(id)} <b>{bagCount(state, id)}</b></span>)}
      </div>
    </>
  );
}

export const PartyBook: React.FC<PartyBookProps> = ({ state, member, tab, onMember, onTab, onClose, ...actions }) => {
  const m = state.party[member];
  const locked = Boolean(state.activeEnemyId);
  useEffect(() => {
    document.querySelector<HTMLElement>('.pb09-body')?.scrollTo(0, 0);
  }, [tab, member]);
  return (
    <div className="pb09-scrim" onClick={onClose}>
      <div className="pb09-book" role="dialog" aria-modal="true" aria-label="Kniha družiny" data-testid="party-book" onClick={(e) => e.stopPropagation()}>
        <header>
          <div className="pb09-tabs" role="tablist">
            {TABS.filter(t=>(t.id!=='fire'||caveFireEnabled(state))&&(t.id!=='cat'||localFriendlyCat(state))).map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => onTab(t.id)}>{t.label}</button>
            ))}
          </div>
          <button type="button" className="pb09-close" aria-label="Zavřít knihu" onClick={onClose}><X size={18} /></button>
        </header>
        {tab !== 'bag' && tab!=='fire' && tab!=='cat' && (
          <div className="pb09-members">
            {(['player', 'havel'] as MemberId[]).map((id) => (
              <button key={id} type="button" aria-pressed={member === id} onClick={() => onMember(id)}>
                <img src={portraits[id]} alt="" draggable={false} />
                <span><strong>{state.party[id].name}</strong><small>{state.party[id].role}</small></span>
              </button>
            ))}
          </div>
        )}
        <div className="pb09-body">
          {locked && <p className="pb09-locked">V boji se jen díváš. Po ruce máš, co je na opasku.</p>}
          {tab === 'sheet' && <Sheet state={state} m={m} />}
          {tab === 'gear' && <Gear state={state} m={m} locked={locked} actions={actions} />}
          {tab==='fire'&&<CaveFirePanel state={state} onAction={actions.onFire}/>}
          {tab === 'cat' && <CatBook state={state} actions={actions.cat} />}
          {tab === 'bag' && <Bag state={state} locked={locked} actions={actions} />}
        </div>
      </div>
    </div>
  );
};
