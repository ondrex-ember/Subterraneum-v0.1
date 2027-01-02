import {SKIN_SIPS,sips} from '../game/water';
import {survivalEnabled,survivalStatus,hungerLabel,fatigueLabel,thirstLabel,fatiguePenalty,THIRST_STAGES} from '../game/survival';
import {spellBlocker,SPELLS,SPELL_DEGREE,knownSpells,type SpellId} from '../game/spells';
import {canPrepareSling,slingBlocker,slingTarget} from '../game/slingSystem';
import type {stoneOdds} from '../game/engine';
import type {StoneAim} from '../game/stoneOdds';
import {caveFireEnabled,fireRemaining} from '../game/caveFire';
import {torchKind,torchRemaining,torchReserve,torchCount,estimatedTorchSteps,torchBlocker,TORCH_PROFILES} from '../game/torchSystem';
import {getMapView} from '../game/world/worldStore';
import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CornerUpLeft,
  CornerUpRight,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PanelRightClose,
  X,
} from 'lucide-react';
import { Automap } from './Automap';
import {questMarks} from '../game/quests/questProgress';
import { ItemIcon, ItemIconName } from './ItemIcon';
import { getCalmModifiers } from '../game/dndRules';
import { canRelight,canExtinguishTorch,canThrowExplorationSmoke } from '../game/engine';
import {visibleEnemyIds,partyNoiseRadius} from '../game/enemyRoaming';
import {GAITS,GAIT_LABELS,type Gait} from '../game/gait';
import {
  DEFAULT_HUD_SECTIONS,
  isSanctuarySkin,
  sanctuaryMaterialOf,
  TORCH_VIEW_LABELS,
  type HudLayoutMode,
  type HudSectionId,
  type HudSectionsState,
  type TorchView,
  type UiSkin,
} from '../game/freeLook';
import { computeUiMood } from '../game/uiMood';
import { SanctuaryInstruments } from './SanctuaryInstruments';
import { getLocationInfo, getTile } from '../game/world/worldStore';
import { BAG_PLACES, bagCount, bagPlacesUsed } from '../game/inventory';
import { GEAR_SLOTS, itemName, MemberId } from '../game/itemCatalog';
import type { BookTab } from './PartyBook';
import { hurtLevel } from '../game/hurt';
import { houseGlow } from '../game/monasteryData';
import { GameState, PartyMember } from '../game/types';
import { swimming } from '../game/swim';

const portraits = {
  player: new URL('../assets/subterraneum/characters/portrait-scribe.png', import.meta.url).href,
  havel: new URL('../assets/subterraneum/characters/portrait-havel.png', import.meta.url).href,
};

type Panel = 'map' | 'chronicle';
interface HudProps {
  game: GameState;
  combat: boolean;
  uiSkin?: UiSkin;
  hudLayout?: HudLayoutMode;
  onToggleHudLayout?: () => void;
  hudSections?: HudSectionsState;
  onToggleHudSection?: (section: HudSectionId) => void;
  onCollapseDock?: () => void;
  torchView?: TorchView;
  onTorchView?: () => void;
  onTurn: (delta: -1 | 1) => void;
  onMove: (move: 'forward' | 'backward' | 'strafe_left' | 'strafe_right') => void;
  onTorch: () => void;
  onExtinguish:()=>void;
  onSmoke:()=>void;
  onSling:()=>void;
  /** The sling is being loaded, and whether a key fires it in this view. */
  slingLoading?:boolean;
  slingKey?:boolean;
  onSpell:(id:SpellId)=>void;
  /** In real time the formulae hang on the combat panel over the view. */
  realtime?:boolean;
  onChalk: () => void;
  onBandage: () => void;
  onBook: (tab: BookTab, member?: MemberId) => void;
  /** Opens the Journal where it was left. */
  onJournal: () => void;
  /** The pace picked; a held Shift runs without changing it. */
  pace: Gait;
  onPace: (pace: Gait) => void;
  onJump: () => void;
  jumpOff?: boolean;
  /** Stones at hand for a throw (Infinity on the yard); the button is there only when there is one. */
  stones: number;
  throwOff?: boolean;
  onThrowPress: (aim?: StoneAim) => void;
  /** By turns, the foe a stone would go at and the chance; undefined with none ahead or in real time. */
  bodyOdds?: ReturnType<typeof stoneOdds>;
  headOdds?: ReturnType<typeof stoneOdds>;
  onThrowRelease: () => void;
  onThrowCancel: () => void;
}

const GAIT_HINTS:Record<Gait,string>={sneak:'Přikrčeně, pomalu a tiše [2× Shift]',walk:'Běžná chůze',run:'Rychle a hlučně [držet Shift]'};

/** The view counts in real distance, the turns in squares of a walked path. */
function noiseText(game:GameState,pace:Gait,realtime:boolean):string{
  if(realtime)return pace==='sneak'?'Krok: téměř neslyšný':`Krok slyšet na ${pace==='run'?'5 polí':'2 pole'}`;
  const r=partyNoiseRadius({...game,gait:pace});
  return r?`Hluk kroku: ${r} ${r<5?'pole':'polí'}`:'Krok: neslyšný';
}

function Portrait({ member }: { member: PartyMember }) {
  return (
    <div className="ap03-portrait">
      <img src={portraits[member.id]} alt="" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      <span className="ap03-portrait-level" title={`Úroveň ${member.level} ze 3`}>{member.level}</span>
    </div>
  );
}

function MemberCard({ member: m, compact = false, impact, onOpen }: { member: PartyMember; compact?: boolean; impact?:number; onOpen:()=>void }) {
  const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
  return (
    <button type="button" onClick={onOpen} title={`Kniha družiny: ${m.name} [I]`} className={`ap03-member ${compact ? 'ap03-member-short' : ''} ${m.hp <= 0 ? 'ap03-member-down' : ''} ${hurtLevel(m)==='critical'?'ap03-member-critical':''}`}>
      <Portrait member={m} />
      {impact!==undefined&&<span key={impact} className="ap05-member-hit" aria-hidden="true"/>}
      <div className="ap03-member-info">
        <div className="ap03-member-top">
          <span className="ap03-member-name">{m.name}</span>
          <span className="ap03-member-ac">AC {m.ac}</span>
        </div>
        <div className="ap03-hp-line">
          <div className="ap03-hp-track" role="progressbar" aria-label={`Zdraví: ${m.name}`} aria-valuenow={m.hp} aria-valuemax={m.maxHp} aria-valuemin={0}>
            {/* trails behind the real bar, so the piece just lost stays lit for a moment */}
            <i className="ap03-hp-lost" aria-hidden="true" style={{ width: `${ratio * 100}%` }} />
            <div className={ratio < 0.35 ? 'ap03-hp-low' : ''} style={{ width: `${ratio * 100}%` }} />
          </div>
          <span className="ap03-hp-number">HP {m.hp}/{m.maxHp}</span>
        </div>
        {!compact && (
          <>
            <div className="ap03-member-detail">{GEAR_SLOTS.map((slot) => m.gear[slot]).filter((id) => id !== null).map(itemName).join(' · ')}</div>
            <div className="ap03-member-detail">Lvl {m.level}/3 · XP {m.xp}/{m.nextLevelXp}{m.guarding ? ' · Kryje se' : ''}</div>
          </>
        )}
      </div>
    </button>
  );
}

function Vital({
  label,
  value,
  variant,
  subLabel,
  subTier,
  banked,
  flame,
  onClick,
  hint,
}: {
  label: string;
  value: number;
  variant: 'torch' | 'calm';
  subLabel?: string;
  subTier?: string;
  banked?:boolean;
  /** The torch reports its own state, so it can be read also when the hand is out of the view. */
  flame?:'lit'|'gas'|'out';
  onClick?:()=>void;
  hint?:string;
}) {
  const Box=onClick?'button':'div';
  return (
    <Box {...(onClick&&{type:'button' as const,onClick,title:hint,'aria-label':`${label} ${Math.round(value)} %. ${hint}`,'data-testid':'torch-view'})} className={`ap03-vital ap03-vital-${variant}`} data-low={value<=20 ? "true":undefined} data-banked={banked?'true':undefined} data-flame={flame}>
      <div><span className="font-display">{flame&&<ItemIcon name="torch" className="ap03-flame"/>}{label}</span><b>{Math.round(value)}%</b></div>
      <div className="ap03-vital-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><i style={{width:`${Math.max(0,Math.min(100,value))}%`}} /></div>
      {subLabel && <div className="ap03-vital-sub" data-tier={subTier}>{subLabel}</div>}
    </Box>
  );
}

function NeedGauge({label,value,tier,onOpen,kind,hint,skin}:{skin?:string;label:string;value:number;tier:string;onOpen:()=>void;kind:'hunger'|'fatigue'|'thirst';hint:string}){
 const [medium,high,critical]=kind==='thirst'?[THIRST_STAGES.thirsty,THIRST_STAGES.great,THIRST_STAGES.parched]:kind==='hunger'?[40,70,100]:[25,55,85];
 const severity=value>=critical?'critical':value>=high?'high':value>=medium?'medium':'normal';
 return <button type="button" className={'superstes-need superstes-'+kind} data-severity={severity}
   data-testid={'need-'+kind} aria-label={`${label}: ${Math.floor(value)} %. ${tier}. ${hint}`} title={`${tier} · ${hint}`} onClick={onOpen}>
   <span className="superstes-need-label"><span>{label}{skin&&<small className="vak-mini"><i aria-hidden="true"/>{skin}</small>}</span><b>{Math.floor(value)}%</b></span>
   <span className="superstes-need-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(value)}><i style={{width:value+'%'}}/></span>
 </button>;
}
export function DungeonHud({
  game,
  combat,
  uiSkin = 'classic',
  hudLayout = 'classic',
  onToggleHudLayout,
  hudSections = DEFAULT_HUD_SECTIONS,
  onToggleHudSection,
  onCollapseDock,
  torchView = 'full',
  onTorchView,
  onTurn,
  onMove,
  onTorch,
  onExtinguish,
  onSmoke,
  onSling,
  slingLoading,
  slingKey,
  onSpell,
  realtime,
  onChalk,
  onBandage,
  onBook,
  onJournal,
  pace,
  onPace,
  onJump,
  jumpOff,
  stones,
  throwOff,
  onThrowPress,
  bodyOdds,
  headOdds,
  onThrowRelease,
  onThrowCancel,
}: HudProps) {
  const [panel,setPanel] = useState<Panel|null>(null);
  useEffect(()=>{ setPanel(null); },[combat,game.floor]);
  const members = [game.party.player,game.party.havel];
  const needs=survivalStatus(game),tired=fatiguePenalty(game);
  const floor = getMapView(game);
  const inGas = getTile(game,game.x,game.y)?.kind==='gas';
  const hasHand = game.floor!==-1&&!getLocationInfo(game).isOutdoors;
  const calmMod = getCalmModifiers(game.calm);
  const canBandageOob =
    !combat &&
    bagCount(game, 'bandage') > 0 &&
    (game.party.player.hp < game.party.player.maxHp ||
      game.party.havel.hp < game.party.havel.maxHp ||
      game.calm < 100);
  const impactFor=(m:PartyMember)=>game.lastFx?.target===m.id&&game.lastFx.hitFlash?game.lastFx.id:undefined;
  const loot: {name:ItemIconName; label:string; amount:number|string}[]=[{name:'coin',label:'Groše',amount:game.grose},{name:'key',label:'Klíč',amount:bagCount(game,'cellar_key')>0?'Ano':'Ne'},{name:'antimony',label:'Antimonit',amount:bagCount(game,'antimony')},{name:'folio',label:'Folia',amount:bagCount(game,'forbidden_folio')}];
  const toggle = (id:Panel) => setPanel(p=>p===id?null:id);
  const detail = (id:Panel) => `ap03-detail ap03-detail-${id} ${panel===id?'ap03-detail-open':''}`;
  const close = (label:string) => <button className="ap03-panel-close" type="button" onClick={()=>setPanel(null)} aria-label={`Zavřít: ${label}`}><X size={18}/></button>;
  const secOpen = (id: HudSectionId) => hudSections[id] !== false;
  const renderSectionToggle = (id: HudSectionId, title: string, collapsedHint?: string) => {
    const open = secOpen(id);
    if (!onToggleHudSection) return <h2>{title}</h2>;
    return (
      <button
        type="button"
        className="ap03-sec-toggle"
        data-testid={`hud-sec-toggle-${id}`}
        aria-expanded={open}
        title={open ? `Sbalit sekci: ${title}` : `Rozbalit sekci: ${title}`}
        onClick={() => onToggleHudSection(id)}
      >
        <span className="ap03-sec-toggle-left">
          {open ? <ChevronDown size={13} strokeWidth={2} /> : <ChevronRight size={13} strokeWidth={2} />}
          <span>{title}</span>
        </span>
        {!open && collapsedHint && <small className="ap03-sec-hint">{collapsedHint}</small>}
      </button>
    );
  };
  const moveButtons = [
    {label:'Otočit vlevo',key:'Q',Icon:CornerUpLeft,action:()=>onTurn(-1)},
    {label:'Krok vpřed',key:'W',Icon:ArrowUp,action:()=>onMove('forward')},
    {label:'Otočit vpravo',key:'E',Icon:CornerUpRight,action:()=>onTurn(1)},
    {label:'Úkrok vlevo',key:'',Icon:ArrowLeft,action:()=>onMove('strafe_left')},
    {label:'Krok vzad',key:'S',Icon:ArrowDown,action:()=>onMove('backward')},
    {label:'Úkrok vpravo',key:'',Icon:ArrowRight,action:()=>onMove('strafe_right')},
  ];
  const latestLog = game.logs[0]?.text;
  return (
    <aside className="ap03-dock" data-combat={combat?'true':'false'} data-testid="dungeon-hud">
      <div className="ap03-dock-inner">
        {isSanctuarySkin(uiSkin) ? (
          <SanctuaryInstruments
            game={game}
            mood={computeUiMood(game, { realtimeCombat: combat })}
            material={sanctuaryMaterialOf(uiSkin)}
            torchView={torchView}
            onTorchView={() => onTorchView?.()}
            onOpenBook={onBook}
            onCompassClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 1024) toggle('map');
              else onToggleHudSection?.('map');
            }}
            onCollapseDock={onCollapseDock}
          />
        ) : (
          <>
            {onCollapseDock && (
              <div className="ap03-dock-bar">
                <span className="ap03-dock-bar-title">Deník výpravy</span>
                <button
                  type="button"
                  className="ap03-dock-collapse-btn"
                  data-testid="collapse-desktop-hud"
                  title="Zasunout pravý panel (zůstanou jen portréty v 3D okně) [H]"
                  aria-label="Zasunout pravý HUD panel"
                  onClick={onCollapseDock}
                >
                  <span>Zasunout</span>
                  <kbd>H</kbd>
                  <PanelRightClose size={14} strokeWidth={1.8} />
                </button>
              </div>
            )}
            <div className="ap03-vitals">
              <Vital
                label={game.floor === -1 ? houseGlow(game).label : 'Pochodeň'}
                value={game.floor === -1 ? houseGlow(game).pct : torchRemaining(game)}
                subLabel={game.floor===-1?undefined:inGas&&game.torchFuel>0?'Plamen zmodral · zátuch':torchRemaining(game)>0?`${TORCH_PROFILES[torchKind(game)].label} · ${torchReserve(game)>0?'zhasnutá · ':''}~${estimatedTorchSteps(game)} kroků`:'Vyhořelá'}
                banked={game.floor!==-1&&torchReserve(game)>0}
                variant="torch"
                flame={game.floor===-1?undefined:game.torchFuel<=0?'out':inGas?'gas':'lit'}
                onClick={hasHand?onTorchView:undefined}
                hint={`Louč v ruce: ${TORCH_VIEW_LABELS[torchView]}. Přepnout [L]`}
              />
              <Vital
                label="Klid / Bázeň"
                value={game.calm}
                variant="calm"
                subLabel={calmMod.label || undefined}
                subTier={calmMod.tier}
              />
            </div>
          </>
        )}
        {survivalEnabled(game)&&<div className="superstes-needs" aria-label="Stav družiny">
          <NeedGauge label="Hlad" value={needs.hunger} tier={hungerLabel(needs.hunger)} kind="hunger" hint="Otevřít zásoby jídla" onOpen={()=>onBook('bag')}/>
          <NeedGauge label="Žízeň" skin={`${sips(game)}/${SKIN_SIPS}`} value={needs.thirst??0} tier={thirstLabel(needs.thirst??0)} kind="thirst" hint={`Měch ${sips(game)}/${SKIN_SIPS} · otevřít batoh`} onOpen={()=>onBook('bag')}/>
          <NeedGauge label={tired?'Únava '+tired:'Únava'} value={needs.fatigue} tier={fatigueLabel(needs.fatigue)} kind="fatigue" hint="Otevřít oheň a odpočinek" onOpen={()=>onBook('fire')}/>
        </div>}
        <div className="ap03-party-compact">{members.map(m=><MemberCard key={m.id} member={m} compact impact={impactFor(m)} onOpen={()=>onBook('gear',m.id)}/>)}</div>
        <section
          className="ap03-detail ap03-detail-party"
          data-sec-collapsed={!secOpen('party') ? 'true' : undefined}
          aria-label="Družina a výbava"
        >
          <div className="ap03-panel-heading">
            {renderSectionToggle('party', 'Družina', `${bagPlacesUsed(game)}/${BAG_PLACES} [I]`)}
          </div>
          {!secOpen('party') && (
            <div className="ap03-sec-mini-party">
              {members.map(m=><MemberCard key={m.id} member={m} compact impact={impactFor(m)} onOpen={()=>onBook('gear',m.id)}/>)}
            </div>
          )}
          <div className="ap03-sec-body">
            <div className="ap03-party-full">{members.map(m=><MemberCard key={m.id} member={m} impact={impactFor(m)} onOpen={()=>onBook('gear',m.id)}/>)}</div>
            <div className="ap03-inventory" aria-label="Kořist">
              {loot.map(item=><span className="ap05-loot-slot" key={item.name} data-empty={item.amount===0||item.amount==='Ne'?'true':undefined}><ItemIcon name={item.name}/><span>{item.label}</span><b>{item.amount}</b></span>)}
            </div>
            <div className="ap05-belt" aria-label="Zásoby">
              <span title="Louče"><ItemIcon name="torch"/><b>{torchCount(game)}</b><span>Louče</span></span>
              <span title="Dýmové šišky"><ItemIcon name="smoke"/><b>{bagCount(game,'smoke_pellet')}</b><span>Dým</span></span>
              <span title="Obvazy"><ItemIcon name="bandage"/><b>{bagCount(game,'bandage')}</b><span>Obvazy</span></span>
              <span title="Paklíče"><ItemIcon name="lockpick"/><b>{bagCount(game,'lockpick')}</b><span>Paklíče</span></span>
            </div>
            <button type="button" className="pb09-open" data-testid="open-bag" onClick={()=>onBook('bag')}><ItemIcon name="bag"/>Deník · batoh <small>{bagPlacesUsed(game)}/{BAG_PLACES} [I]</small></button>
          </div>
        </section>
        <div
          className="ap03-nav-section"
          data-sec-collapsed={!secOpen('controls') ? 'true' : undefined}
        >
          <div className="ap03-panel-heading ap03-desktop-only">
            {renderSectionToggle('controls', 'Pohyb a nástroje', `Louč ${torchCount(game)} · Dým ${bagCount(game,'smoke_pellet')}`)}
          </div>
          <div className="ap03-navigation ap03-sec-body">
            <div className="ap03-moves" role="group" aria-label="Pohyb v podzemí">
              {moveButtons.map(({label,key,Icon,action})=><button key={label} type="button" title={`${label}${key?' ['+key+']':''}`} aria-label={label} disabled={combat} onClick={action} data-primary={key==='W'?'true':undefined}><Icon strokeWidth={1.7} size={19}/>{key&&<small>{key}</small>}</button>)}
            </div>
            <div className="ap03-tools">
              {game.torchFuel>0
                ?<div className="subterra-torch-row">
                  <button type="button" data-testid="torch-out" disabled={!canExtinguishTorch(game)} onClick={onExtinguish} title="Uhasit louč; palivo se uchová [Z]"><ItemIcon name="torch"/> Zhasnout</button>
                  {game.torchFuel<40&&!combat&&canRelight(game)&&<button type="button" data-testid="torch-new" onClick={onTorch} title="Louč dohořívá: zapálit další [T]">Nová</button>}
                </div>
                :<button type="button" data-testid="torch-light" disabled={combat||!canRelight(game)} onClick={onTorch} title={combat?'V boji jen z opasku':torchBlocker(game)??'Rozsvítit louč [T]'}><ItemIcon name="torch"/> {torchReserve(game)>0?'Rozžehnout':`Louč (${torchCount(game)})`}</button>}
              <button type="button" onClick={onChalk} title="Označit křídou [C]"><ItemIcon name="chalk"/> Křída</button>
              <button type="button" disabled={!canBandageOob} onClick={onBandage} title="Ošetřit družinu mimo boj [B]"><ItemIcon name="bandage"/> Obvaz ({bagCount(game,'bandage')})</button>
            </div>
            {!combat&&<div className="subterra-gait" role="group" aria-label="Tempo chůze a skok">
              {GAITS.map(g=><button key={g} type="button" data-testid={'gait-'+g} aria-pressed={pace===g} title={GAIT_HINTS[g]} onClick={()=>onPace(g)}>{GAIT_LABELS[g]}</button>)}
              <button type="button" data-testid="jump" disabled={jumpOff&&!swimming(game)} onClick={onJump} title={swimming(game)?'Potopit se a vynořit [Space]':'Skok; v boji úskok [Space]'}>{!swimming(game)?'Skok':game.dive?'Vynořit':'Potopit'}</button>
              {/* held down it draws the arm back, let go it throws; a click from the keyboard is a flick */}
              {stones>0&&<button type="button" data-testid="throw-stone" disabled={throwOff} title={bodyOdds?`Hodit kámen: ${bodyOdds.enemy.name} · ${bodyOdds.distance} pole · ${bodyOdds.chance} %${bodyOdds.disadvantage?' (nevýhoda)':''} [Y]`:'Hodit kámen: drž a pusť; delší nápřah letí rychleji [Y]'} aria-label={`Hodit kámen, ${stones===Infinity?'cvičiště':stones}`}
                onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);onThrowPress();}}
                onPointerUp={onThrowRelease} onPointerCancel={onThrowCancel} onContextMenu={e=>e.preventDefault()}
                onClick={e=>{if(e.detail===0){onThrowPress();onThrowRelease();}}}>
                <ItemIcon name="cave_stone"/> Hodit kámen ({stones===Infinity?'∞':stones}) <small>[Y]</small>
              </button>}
              {/* by turns an upright foe ahead may be aimed at the head */}
              {headOdds&&<button type="button" data-testid="throw-stone-head" title={`Na hlavu: ${headOdds.enemy.name} · ${headOdds.distance} pole · ${headOdds.chance} %${headOdds.disadvantage?' (nevýhoda)':''}. Přeruší těžký úder [Shift+Y]`}
                onClick={()=>{onThrowPress('head');onThrowRelease();}}>
                <ItemIcon name="cave_stone"/> Na hlavu {headOdds.chance} %
              </button>}
            </div>}
            {!combat&&game.floor>0&&<div className="subterra-stealth-controls" aria-label="Nenápadný pohyb">
              <button type="button" disabled={!canThrowExplorationSmoke(game)} onClick={onSmoke} title="Vrhnout dýmovou šišku; kryt na dva kroky [X]"><ItemIcon name="smoke"/> Dým ({bagCount(game,'smoke_pellet')}) <small>[X]</small></button>
              {caveFireEnabled(game)&&<button type="button" data-testid="open-fire" onClick={()=>onBook('fire')}><ItemIcon name="torch"/> Oheň</button>}
              {caveFireEnabled(game)&&bagCount(game,'sling')>0&&<button type="button" data-testid="shoot-sling" disabled={!canPrepareSling(game)||slingLoading} title={slingLoading?'Prak se nabíjí':slingBlocker(game)??`Prak: ${slingTarget(game)?.enemy.name} · ${slingTarget(game)?.distance} pole${slingKey?' [R]':''}`} aria-label={`${slingBlocker(game)?'Připravit prak':'Střelit prakem'}, ${bagCount(game,'cave_stone')} kamenů`} onClick={onSling}><ItemIcon name="sling"/> {slingLoading?'Nabíjí…':`Prak (${bagCount(game,'cave_stone')})`} {slingKey&&<small>[R]</small>}</button>}
              <span className="subterra-noise-label" title="Jak daleko je slyšet krok zvoleným tempem">{game.explorationSmoke?.floor===game.floor?`Dým: ${game.explorationSmoke.remaining} ${game.explorationSmoke.remaining===1?'krok':'kroky'} · `:''}{noiseText(game,pace,Boolean(realtime))}</span>
            </div>}
            {!combat&&!realtime&&<div className="formule-row" role="group" aria-label={`Formule · ${SPELL_DEGREE}`} data-n={knownSpells(game).length}>
              {knownSpells(game).map(id=><button key={id} type="button" data-testid={'spell-'+id} data-blocked={spellBlocker(game,id)?'true':undefined} title={spellBlocker(game,id)??SPELLS[id].hint} onClick={()=>onSpell(id)}>
                <span>{SPELLS[id].latin}</span><small>−{SPELLS[id].cost}</small><kbd>{SPELLS[id].key.toUpperCase()}</kbd>
              </button>)}
            </div>}
          </div>
        </div>
        <section
          className={detail('map')}
          id="ap03-map-panel"
          data-sec-collapsed={!secOpen('map') ? 'true' : undefined}
          aria-label="Mapa podzemí"
        >
          <div className="ap03-panel-heading ap03-mobile-only"><h2>Mapa podzemí</h2>{close('Mapa')}</div>
          <div className="ap03-panel-heading ap03-desktop-only">
            {renderSectionToggle('map', 'Mapa podzemí', game.floor === 4 ? 'Pod studnou' : game.floor === 5 ? 'Pod kostelem' : `Patro ${game.floor === -1 ? '0' : game.floor}`)}
          </div>
          <div className="ap03-sec-body">
            <Automap quests={questMarks(game)} floor={floor} playerX={game.x} playerY={game.y} dir={game.dir} enemies={game.enemies} visibleEnemies={visibleEnemyIds(game)} containers={game.containers} crates={game.crates} fires={caveFireEnabled(game)?Object.values(game.world.fires??{}).map(f=>({...f,lit:fireRemaining(game,f)>0})):[]} seed={game.floor===3?game.world.seed:game.seed}/>
          </div>
        </section>
        <section
          className={detail('chronicle')}
          id="ap03-chronicle-panel"
          data-sec-collapsed={!secOpen('chronicle') ? 'true' : undefined}
          aria-label="Kronika výpravy"
        >
          <div className="ap03-panel-heading">
            <span className="ap03-desktop-only ap03-sec-toggle-wrap">
              {renderSectionToggle('chronicle', 'Kronika výpravy')}
            </span>
            <h2 className="ap03-mobile-only">Kronika výpravy</h2>
            {close('Kronika')}
          </div>
          {!secOpen('chronicle') && latestLog && (
            <div className="ap03-sec-chronicle-preview" data-hurt={game.logs[0].hurt!==undefined||undefined} title={latestLog}>{latestLog}</div>
          )}
          <div className="ap03-chronicle ap03-sec-body">
            {game.logs.slice(0,6).map(entry => <div key={entry.id} data-kind={entry.kind} data-hurt={entry.hurt!==undefined||undefined}><div>{!!entry.hurt&&<b className="ap03-hurt-tag">−{entry.hurt} HP</b>}{entry.text}</div>{entry.rollBadge&&<small>{entry.rollBadge}</small>}</div>)}
          </div>
        </section>
        <nav className="ap03-mobile-tabs" data-has-layout={onToggleHudLayout ? 'true' : undefined} aria-label="Informace o výpravě">
          {([{id:'map',label:'Mapa',Icon:MapIcon},{id:'chronicle',label:'Kronika',Icon:null}] as const).map(({id,label,Icon})=>(
            <button key={id} type="button" onClick={()=>toggle(id)} aria-controls={`ap03-${id}-panel`} aria-expanded={panel===id} data-selected={panel===id?'true':'false'}>{Icon?<Icon size={16} strokeWidth={1.6}/>:<ItemIcon name="chronicle"/>}{label}</button>
          ))}
          <button type="button" data-testid="open-bag-mobile" onClick={onJournal}><ItemIcon name="folio"/>Deník</button>
          {onToggleHudLayout && (
            <button
              type="button"
              className="ap03-layout-toggle"
              data-testid="mobile-hud-layout-toggle"
              data-selected={hudLayout === 'compact' ? 'true' : 'false'}
              aria-pressed={hudLayout === 'compact'}
              aria-label={hudLayout === 'compact' ? 'Přepnout na klasické zobrazení HUD' : 'Přepnout na kompaktní 3D zobrazení'}
              title={hudLayout === 'compact' ? 'Kompaktní 3D (přepnout na klasický)' : 'Klasický HUD (přepnout na kompaktní 3D)'}
              onClick={onToggleHudLayout}
            >
              {hudLayout === 'compact' ? <Minimize2 size={15} strokeWidth={1.8} /> : <Maximize2 size={15} strokeWidth={1.8} />}
              <span>{hudLayout === 'compact' ? '3D' : 'HUD'}</span>
            </button>
          )}
        </nav>
      </div>
    </aside>
  );
}
