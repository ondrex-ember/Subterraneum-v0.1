import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CornerUpLeft, CornerUpRight, Map as MapIcon, Users, X } from 'lucide-react';
import { Automap } from './Automap';
import { ItemIcon, ItemIconName } from './ItemIcon';
import { getCalmModifiers } from '../game/dndRules';
import { GameState, PartyMember } from '../game/types';

const portraits = {
  player: new URL('../assets/subterraneum/characters/portrait-scribe.png', import.meta.url).href,
  havel: new URL('../assets/subterraneum/characters/portrait-havel.png', import.meta.url).href,
};

type Panel = 'map' | 'party' | 'chronicle';
interface HudProps {
  game: GameState;
  combat: boolean;
  onTurn: (delta: -1 | 1) => void;
  onMove: (move: 'forward' | 'backward' | 'strafe_left' | 'strafe_right') => void;
  onTorch: () => void;
  onChalk: () => void;
  onBandage: () => void;
}

function Portrait({ member }: { member: PartyMember }) {
  return (
    <div className="ap03-portrait">
      <img src={portraits[member.id]} alt="" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      <span className="ap03-portrait-level" title={`Úroveň ${member.level} ze 3`}>{member.level}</span>
    </div>
  );
}

function MemberCard({ member: m, compact = false, impact }: { member: PartyMember; compact?: boolean; impact?:number }) {
  const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
  return (
    <div className={`ap03-member ${compact ? 'ap03-member-short' : ''} ${m.hp <= 0 ? 'ap03-member-down' : ''}`}>
      <Portrait member={m} />
      {impact!==undefined&&<span key={impact} className="ap05-member-hit" aria-hidden="true"/>}
      <div className="ap03-member-info">
        <div className="ap03-member-top">
          <span className="ap03-member-name">{m.name}</span>
          <span className="ap03-member-ac">AC {m.ac}</span>
        </div>
        <div className="ap03-hp-line">
          <div className="ap03-hp-track" role="progressbar" aria-label={`Zdraví: ${m.name}`} aria-valuenow={m.hp} aria-valuemax={m.maxHp} aria-valuemin={0}>
            <div className={ratio < 0.35 ? 'ap03-hp-low' : ''} style={{ width: `${ratio * 100}%` }} />
          </div>
          <span className="ap03-hp-number">HP {m.hp}/{m.maxHp}</span>
        </div>
        {!compact && (
          <>
            <div className="ap03-member-detail">{m.weaponName} · SIL+{m.stats.sil} OBR+{m.stats.obr} DUV+{m.stats.duv}</div>
            <div className="ap03-member-detail">Lvl {m.level}/3 · XP {m.xp}/{m.nextLevelXp}{m.guarding ? ' · Kryje se' : ''}</div>
          </>
        )}
      </div>
    </div>
  );
}

function Vital({
  label,
  value,
  variant,
  subLabel,
  subTier,
}: {
  label: string;
  value: number;
  variant: 'torch' | 'calm';
  subLabel?: string;
  subTier?: string;
}) {
  return (
    <div className={`ap03-vital ap03-vital-${variant}`} data-low={value<=20 ? "true":undefined}>
      <div><span className="font-display">{label}</span><b>{Math.round(value)}%</b></div>
      <div className="ap03-vital-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><i style={{width:`${Math.max(0,Math.min(100,value))}%`}} /></div>
      {subLabel && <div className="ap03-vital-sub" data-tier={subTier}>{subLabel}</div>}
    </div>
  );
}

export function DungeonHud({game, combat, onTurn, onMove, onTorch, onChalk, onBandage}: HudProps) {
  const [panel,setPanel] = useState<Panel|null>(null);
  useEffect(()=>{ setPanel(null); },[combat,game.floor]);
  const members = [game.party.player,game.party.havel];
  const floor = game.floors[game.floor];
  const calmMod = getCalmModifiers(game.calm);
  const canBandageOob =
    !combat &&
    game.belt.bandages > 0 &&
    (game.party.player.hp < game.party.player.maxHp ||
      game.party.havel.hp < game.party.havel.maxHp ||
      game.calm < 100);
  const impactFor=(m:PartyMember)=>game.lastFx?.target===m.id&&game.lastFx.hitFlash?game.lastFx.id:undefined;
  const loot: {name:ItemIconName; label:string; amount:number|string}[]=[{name:'coin',label:'Groše',amount:game.grose},{name:'key',label:'Klíč',amount:game.hasKey?'Ano':'Ne'},{name:'antimony',label:'Antimonit',amount:game.antimonyFound},{name:'folio',label:'Folia',amount:game.foliosFound}];
  const toggle = (id:Panel) => setPanel(p=>p===id?null:id);
  const detail = (id:Panel) => `ap03-detail ap03-detail-${id} ${panel===id?'ap03-detail-open':''}`;
  const close = (label:string) => <button className="ap03-panel-close" type="button" onClick={()=>setPanel(null)} aria-label={`Zavřít: ${label}`}><X size={18}/></button>;
  const moveButtons = [
    {label:'Otočit vlevo',key:'Q',Icon:CornerUpLeft,action:()=>onTurn(-1)},
    {label:'Krok vpřed',key:'W',Icon:ArrowUp,action:()=>onMove('forward')},
    {label:'Otočit vpravo',key:'E',Icon:CornerUpRight,action:()=>onTurn(1)},
    {label:'Úkrok vlevo',key:'',Icon:ArrowLeft,action:()=>onMove('strafe_left')},
    {label:'Krok vzad',key:'S',Icon:ArrowDown,action:()=>onMove('backward')},
    {label:'Úkrok vpravo',key:'',Icon:ArrowRight,action:()=>onMove('strafe_right')},
  ];
  return (
    <aside className="ap03-dock" data-combat={combat?'true':'false'} data-testid="dungeon-hud">
      <div className="ap03-dock-inner">
        <div className="ap03-vitals">
          <Vital
            label={game.floor === -1 ? 'Žár krbu' : 'Pochodeň'}
            value={game.floor === -1 ? game.monastery.fuel / 864 : game.torchFuel}
            variant="torch"
          />
          <Vital
            label="Klid / Bázeň"
            value={game.calm}
            variant="calm"
            subLabel={calmMod.label || undefined}
            subTier={calmMod.tier}
          />
        </div>
        <div className="ap03-party-compact">{members.map(m=><MemberCard key={m.id} member={m} compact impact={impactFor(m)}/>)}</div>
        <section className={detail('party')} id="ap03-party-panel" aria-label="Družina a výbava">
          <div className="ap03-panel-heading"><h2>Družina</h2>{close('Družina')}</div>
          <div className="ap03-party-full">{members.map(m=><MemberCard key={m.id} member={m} impact={impactFor(m)}/>)}</div>
          <div className="ap03-inventory" aria-label="Kořist">
            {loot.map(item=><span className="ap05-loot-slot" key={item.name} data-empty={item.amount===0||item.amount==='Ne'?'true':undefined}><ItemIcon name={item.name}/><span>{item.label}</span><b>{item.amount}</b></span>)}
          </div>
          <div className="ap05-belt" aria-label="Zásoby">
            <span title="Louče"><ItemIcon name="torch"/><b>{game.belt.torches}</b><span>Louče</span></span>
            <span title="Dýmové šišky"><ItemIcon name="smoke"/><b>{game.belt.smokePellets}</b><span>Dým</span></span>
            <span title="Obvazy"><ItemIcon name="bandage"/><b>{game.belt.bandages}</b><span>Obvazy</span></span>
            <span className="ap05-lockpicks"><b>{game.belt.lockpicks}</b><span>Paklíče</span></span>
          </div>
        </section>
        <section className={detail('map')} id="ap03-map-panel" aria-label="Mapa podzemí">
          <div className="ap03-panel-heading ap03-mobile-only"><h2>Mapa podzemí</h2>{close('Mapa')}</div>
          <Automap floor={floor} playerX={game.x} playerY={game.y} dir={game.dir} enemies={game.enemies} containers={game.containers} seed={game.seed}/>
        </section>
        <div className="ap03-navigation">
          <div className="ap03-moves" role="group" aria-label="Pohyb v podzemí">
            {moveButtons.map(({label,key,Icon,action})=><button key={label} type="button" title={`${label}${key?' ['+key+']':''}`} aria-label={label} disabled={combat} onClick={action} data-primary={key==='W'?'true':undefined}><Icon strokeWidth={1.7} size={19}/>{key&&<small>{key}</small>}</button>)}
          </div>
          <div className="ap03-tools">
            <button type="button" disabled={game.floor===-1||game.belt.torches<=0} onClick={onTorch} title="Rozsvítit louč [T]"><ItemIcon name="torch"/> Louč ({game.belt.torches})</button>
            <button type="button" onClick={onChalk} title="Označit křídou [C]"><ItemIcon name="chalk"/> Křída</button>
            <button type="button" disabled={!canBandageOob} onClick={onBandage} title="Ošetřit družinu mimo boj [B]"><ItemIcon name="bandage"/> Obvaz ({game.belt.bandages})</button>
          </div>
        </div>
        <section className={detail('chronicle')} id="ap03-chronicle-panel" aria-label="Kronika výpravy">
          <div className="ap03-panel-heading"><h2>Kronika výpravy</h2>{close('Kronika')}</div>
          <div className="ap03-chronicle">
            {game.logs.slice(0,6).map(entry => <div key={entry.id} data-kind={entry.kind}><div>{entry.text}</div>{entry.rollBadge&&<small>{entry.rollBadge}</small>}</div>)}
          </div>
        </section>
        <nav className="ap03-mobile-tabs" aria-label="Informace o výpravě">
          {([{id:'map',label:'Mapa',Icon:MapIcon},{id:'party',label:'Družina',Icon:Users},{id:'chronicle',label:'Kronika',Icon:null}] as const).map(({id,label,Icon})=>(
            <button key={id} type="button" onClick={()=>toggle(id)} aria-controls={`ap03-${id}-panel`} aria-expanded={panel===id} data-selected={panel===id?'true':'false'}>{Icon?<Icon size={16} strokeWidth={1.6}/>:<ItemIcon name="chronicle"/>}{label}</button>
          ))}
        </nav>
      </div>
    </aside>
  );
}
