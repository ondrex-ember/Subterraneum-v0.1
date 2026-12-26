import React,{useEffect,useRef} from 'react';
import {CAT_PROFILE,type FriendlyCat} from '../game/friendlyCat';
const portrait=new URL('../assets/subterraneum/characters/felis/black-cat-sitting.png',import.meta.url).href;
/** The actual Scriptorium black sprite is used only as local portrait art. */
const CatPortrait=()=> <span className="felis-portrait" aria-hidden="true"><img src={portrait} alt="" draggable={false}/></span>;
export function FriendlyCatButton({onClick}:{onClick:()=>void}){
 return <button type="button" className="felis-access" data-testid="friendly-cat-button" aria-label="Černá kočka – informace" onClick={onClick}><CatPortrait/><span>Kočka</span></button>;
}
const stats=[['SIL','Síla','sil'],['OBR','Obratnost','obr'],['ODO','Odolnost','odo'],['INT','Inteligence','int'],['MOU','Moudrost','mou'],['CHA','Charisma','cha']] as const;
export function FriendlyCatInfo({cat,onClose}:{cat:FriendlyCat;onClose:()=>void}){
 const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const active=document.activeElement as HTMLElement|null;close.current?.focus();return()=>active?.focus();},[]);
 return <div className="felis-scrim" onClick={onClose}>
  <section className="felis-panel" role="dialog" aria-modal="true" aria-label="Černá kočka" data-testid="friendly-cat-info" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Tab'){e.preventDefault();close.current?.focus();}}}>
   <header><CatPortrait/><div><h2>{CAT_PROFILE.name}</h2><i>{CAT_PROFILE.species}</i><span className="felis-friendly">Přátelská · {cat.following?'doprovází tě':'ve Foculu'}</span></div><button ref={close} className="felis-close" type="button" aria-label="Zavřít informace o kočce" onClick={onClose}>×</button></header>
   <div className="felis-vitals"><div><small>Životy</small><strong>{cat.hp} / {CAT_PROFILE.maxHp} HP</strong><meter min={0} max={CAT_PROFILE.maxHp} value={cat.hp} aria-label="Životy kočky"/></div><div><small>Obranné číslo</small><strong>AC {CAT_PROFILE.ac}</strong></div></div>
   <dl className="felis-stats">{stats.map(([abbr,label,key])=><div key={key} title={label}><dt>{abbr}</dt><dd>{CAT_PROFILE.abilities[key]}</dd></div>)}</dl>
   <p>Není členem družiny. Drží se poblíž, do boje nezasahuje.</p>
  </section>
 </div>;
}
