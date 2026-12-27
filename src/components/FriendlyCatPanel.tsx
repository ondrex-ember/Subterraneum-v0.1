import React,{useEffect,useRef,useState} from 'react';
import {CAT_PROFILE,localFriendlyCat} from '../game/friendlyCat';
import {bagCount} from '../game/inventory';
import {itemName,type ItemId} from '../game/itemCatalog';
import {CAT_GIFTS,hasGift,openGift,pocketPlaces,NAMELESS,BOND_GAIN,BOND_MAX,CAT_FOOD,CAT_LEVELS,MOOD_LABEL,MOOD_LINE,POCKET_PER_LEVEL,SCROLLS,WHISPERS,catBondNow,catName,nextCatLevel,tripGain,whisperDone,type CatCoat,type CatLevel,type GiftId} from '../game/catBond';
import type {GameState} from '../game/types';
import {PowerList} from './CatVigil';
import {StoreTransfer,type MoveItem} from './StoreTransfer';
const file=(name:string)=>new URL(`../assets/subterraneum/characters/felis/${name}-cat-sitting.png`,import.meta.url).href;
const portraits:Record<CatCoat,string>={black:file('black'),brownTabby:file('brown-tabby'),greyTabby:file('grey-tabby'),gingerTabby:file('ginger-tabby')};
/** The Scriptorium sprite in her own coat, used only as portrait art. */
export const CatPortrait=({coat}:{coat:CatCoat})=> <span className="felis-portrait" aria-hidden="true"><img src={portraits[coat]} alt="" draggable={false}/></span>;
export function FriendlyCatButton({state,onClick}:{state:GameState;onClick:()=>void}){
 const news=!!nextCatLevel(state)?.ready||!!openGift(state)||!!state.catBond?.whisper&&!state.catBond.whisper.answer&&!whisperDone(state.catBond);
 return <button type="button" className="felis-access" data-testid="friendly-cat-button" aria-label={`${catName(state)} – informace`} onClick={onClick}><CatPortrait coat={state.catBond?.coat??'black'}/><span>{state.catBond&&state.catBond.name!==NAMELESS?state.catBond.name:'Kočka'}</span>{news&&<i aria-hidden="true"/>}</button>;
}
export interface CatActions {
 onWhisper:(answer:'yes'|'no')=>void;
 onStroke:()=>void;
 onFeed:(id:ItemId)=>void;
 onRead:()=>void;
 /** Shows once more what she let him see when a level opened. */
 onRecall:(level:CatLevel)=>void;
 onGift:(id:GiftId)=>void;
 onMove:MoveItem;
}
const stats=[['SIL','Síla','sil'],['OBR','Obratnost','obr'],['ODO','Odolnost','odo'],['INT','Inteligence','int'],['MOU','Moudrost','mou'],['CHA','Charisma','cha']] as const;
const TABS=[['bond','Pouto'],['powers','Boj'],['pocket','Kapsa'],['scrolls','Svitky']] as const;
type CatTab=typeof TABS[number][0];

/** Everything about her. The same in her own window and in the party book. */
export function CatBook({state,actions}:{state:GameState;actions:CatActions}){
 const [tab,setTab]=useState<CatTab>('bond');
 const cat=localFriendlyCat(state),b=state.catBond;
 if(!cat)return null;
 const quiet=!state.activeEnemyId;
 const body=<>
  <div className="felis-vitals"><div><small>Životy</small><strong>{cat.hp} / {CAT_PROFILE.maxHp} HP</strong><meter min={0} max={CAT_PROFILE.maxHp} value={cat.hp} aria-label="Životy kočky"/></div><div><small>Obranné číslo</small><strong>AC {CAT_PROFILE.ac}</strong></div></div>
  <dl className="felis-stats">{stats.map(([abbr,label,key])=><div key={key} title={label}><dt>{abbr}</dt><dd>{CAT_PROFILE.abilities[key]}</dd></div>)}</dl>
 </>;
 if(!b||b.locked)return <div className="felis-book">
  <p>{!state.launch?'Drží se poblíž.':b&&b.name!==NAMELESS?'Jde s tebou, ale zatím si jen tak vykračuje. Pouto s ní začne, až ve Scriptoriu prostuduješ Cura Felium.':'Tahle kočka tě zatím nezná. Pouto s ní začíná ve Scriptoriu: pohlaď kotě v zahradě, dej mu jméno a prostuduj Cura Felium.'}</p>{body}
 </div>;
 const gift=openGift(state),now=catBondNow(b),gain=tripGain(b),level=CAT_LEVELS[b.level-1],up=nextCatLevel(state),w=b.whisper,done=whisperDone(b);
 const from=level.bond,to=up?.bond??BOND_MAX;
 const food=CAT_FOOD.filter(id=>bagCount(state,id)>0);
 const gains:[string,number,boolean][]=[['Boj, objev nebo splněný cíl',BOND_GAIN.deed,!!b.trip.deed],['Nový nápis nebo svitek',BOND_GAIN.lore,!!b.trip.lore],['Splněné vnuknutí',BOND_GAIN.whisper,done],['Péče o kočku',BOND_GAIN.care,!!b.trip.care]];
 return <div className="felis-book">
  <div className="felis-tabs" role="tablist">{TABS.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={tab===id} data-cat-tab={id} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {tab==='bond'&&<>
   <p className="felis-mood">Nálada: <b>{MOOD_LABEL[b.mood]}</b>. {MOOD_LINE[b.mood]}</p>
   <div className="felis-bond"><div><strong>{level.name}</strong><span>{b.level}. úroveň · Pouto {now}{up?` / ${to}`:''}</span></div>
    <i role="progressbar" aria-label="Pouto" aria-valuemin={from} aria-valuemax={to} aria-valuenow={now}><b style={{width:(to>from?Math.min(100,Math.max(0,(now-from)/(to-from)*100)):100)+'%'}}/></i></div>
   {gift&&<section className="felis-gift" data-testid="cat-gift"><h3>Dar za Pouto {gift.bond}</h3><p>Vyber jeden. Druhý si nechá pro sebe a volba už zůstane.</p>
    <div className="felis-gifts">{gift.pair.map(([id,label,text])=><button key={id} type="button" data-gift={id} disabled={!quiet} onClick={()=>actions.onGift(id)}><b>{label}</b><span>{text}</span></button>)}</div></section>}
   {w&&<section className="felis-whisper" data-done={done||undefined}>
    <h3>Vnuknutí</h3><blockquote>„{WHISPERS[w.id].voice}“</blockquote>
    <p>{WHISPERS[w.id].task}{WHISPERS[w.id].goal>1&&!done?` ${Math.min(w.count,WHISPERS[w.id].goal)} / ${WHISPERS[w.id].goal}`:''}{done?' ✓ Splněno.':w.answer==='no'?' Odmítnuto, nic se neděje.':w.answer==='yes'?' Platí.':''}</p>
    {!done&&<div className="felis-actions"><button type="button" disabled={!quiet||w.answer==='yes'} onClick={()=>actions.onWhisper('yes')}>To mě taky napadlo</button><button type="button" disabled={!quiet||w.answer==='no'} onClick={()=>actions.onWhisper('no')}>Dnes ne</button></div>}
   </section>}
   <section><h3>Péče</h3><div className="felis-actions">
    <button type="button" disabled={!quiet||!!b.trip.care} onClick={actions.onStroke}>Pohladit</button>
    {food.map(id=><button key={id} type="button" disabled={!quiet||!!b.trip.care&&!(id==='raw_meat'&&w?.id==='meat'&&w.answer!=='no'&&!done)} onClick={()=>actions.onFeed(id)}>Dát {itemName(id).toLocaleLowerCase('cs')} ({bagCount(state,id)})</button>)}
   </div>{b.trip.care&&<p>Na tuhle výpravu má péče dost.</p>}</section>
   <section><h3>Tahle výprava <span>+{gain} z 20</span></h3><ul className="felis-list">{gains.map(([label,n,ok])=><li key={label} data-done={ok||undefined}><span>{label}</span><b>{ok?'✓ ':''}+{n}</b></li>)}</ul></section>
   {up?<section className="felis-ritual"><h3>Další úroveň: {up.name}</h3>
    <ul className="felis-list">{up.needs.map(n=><li key={n.label} data-done={n.done||undefined}><span>{n.label}</span><b>{n.done?'✓':'–'}</b></li>)}</ul>
    <div className="felis-actions"><button type="button" data-primary="true" disabled={!up.ready||!quiet} onClick={actions.onRead}>Číst svitek nahlas u krbu</button></div>
    <p>Kapsa pak pojme {pocketPlaces({...b,level:up.level})} míst.</p></section>:<p>Víc už se od tebe nenaučí. Možná ty od ní.</p>}
   {body}
   <p>Není členem družiny. Drží se poblíž a pomáhá v boji v reálném čase. Do tahového boje nezasahuje.</p>
  </>}
  {tab==='powers'&&<><p>V boji v reálném čase. Tlačítko <kbd>8</kbd> vždycky nese jméno toho, co se zrovna hodí. Uražená kočka pomáhá stejně, jen se u toho tváří.</p>
   {CAT_LEVELS.map((l,i)=><section key={l.name} className="felis-power" data-done={b.level>i||undefined}><h3>{i+1}. úroveň: {l.name}{b.level<=i&&<span>zatím ne</span>}</h3><PowerList level={(i+1) as CatLevel}/></section>)}
   <section><h3>Dary</h3><p>Mezi úrovněmi si po každých 60 bodech Pouta vybereš jeden ze dvou.</p><ul className="felis-powers">{CAT_GIFTS.map(g=>{const own=g.pair.find(p=>hasGift(b,p[0]));return <li key={g.bond} data-own={own?true:undefined}><b>{own?own[1]:g.pair.map(p=>p[1]).join(' · nebo · ')} <kbd>{g.bond}</kbd></b><span>{own?own[2]:g.pair.map(p=>p[2]).join(' / ')}</span></li>;})}</ul></section></>}
  {tab==='pocket'&&<><p>Kapsa roste s úrovní, o {POCKET_PER_LEVEL} míst s každou. V boji zůstává zavřená.</p><StoreTransfer state={state} which="pocket" onMove={actions.onMove}/></>}
  {tab==='scrolls'&&CAT_LEVELS.slice(1).map((l,i)=>{const s=SCROLLS[l.scroll!],has=b.scrolls.includes(l.scroll!);return <section key={l.name} className="felis-scroll" data-done={has||undefined}>
    <h3>{i+2}. úroveň: {l.name}</h3>{has?<><strong>{s.author}</strong><small>{s.work}</small>{s.latin&&<blockquote lang="la">{s.latin}</blockquote>}<p>{s.meaning}</p>{b.level>=i+2&&<div className="felis-actions"><button type="button" disabled={!quiet} onClick={()=>actions.onRecall((i+2) as CatLevel)}>Vybavit si tu noc</button></div>}</>:<p>Svitek ještě leží {s.place}.</p>}
   </section>;})}
 </div>;
}
export function FriendlyCatInfo({state,actions,onClose}:{state:GameState;actions:CatActions;onClose:()=>void}){
 const close=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
 useEffect(()=>{const active=document.activeElement as HTMLElement|null;close.current?.focus();return()=>active?.focus();},[]);
 const trap=(e:React.KeyboardEvent)=>{
  if(e.key!=='Tab')return;
  const all=[...panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')],at=all.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();all[(at+(e.shiftKey?all.length-1:1))%all.length]?.focus();
 };
 const name=catName(state),known=state.catBond&&!state.catBond.locked;
 return <div className="felis-scrim" onClick={onClose}>
  <section ref={panel} className="felis-panel" role="dialog" aria-modal="true" aria-label={name} data-testid="friendly-cat-info" onClick={e=>e.stopPropagation()} onKeyDown={trap}>
   <header><CatPortrait coat={state.catBond?.coat??'black'}/><div><h2>{name}</h2><i>{CAT_PROFILE.species}</i><span className="felis-friendly">{known?`${CAT_LEVELS[state.catBond!.level-1].name} · doprovází tě`:'Přátelská · doprovází tě'}</span></div><button ref={close} className="felis-close" type="button" aria-label="Zavřít informace o kočce" onClick={onClose}>×</button></header>
   <CatBook state={state} actions={actions}/>
  </section>
 </div>;
}
