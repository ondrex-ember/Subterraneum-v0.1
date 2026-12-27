import React,{useCallback,useEffect,useRef,useState} from 'react';
import {CAT_LEVELS,CAT_MEMORIES,POCKET_PER_LEVEL,SCROLLS,type CatCoat,type CatLevel} from '../game/catBond';
import {CAT_POWERS,CAT_STEALTH,type CatPowerId} from '../game/catPowers';
import {CatPortrait} from './FriendlyCatPanel';
import {VigilArt} from './CatVigilArt';

/** What each level can do in the real-time fight, in the order it comes. */
export const LEVEL_POWERS:Record<CatLevel,{passive?:string;powers:CatPowerId[]}>={
 1:{passive:'Naježí se, když tě někdo loví mimo výhled. Do rozhozeného protivníka sama sekne.',powers:[]},
 2:{passive:`Když stojíš, všimnou si tě o ${CAT_STEALTH} pole později.`,powers:['eyes']},
 3:{powers:['roar','giant']},
 4:{powers:['still','scout']},
 5:{powers:['glow','become']},
};
const KEY:Partial<Record<CatPowerId,string>>={become:'9',giant:'drž 8'};
export const PowerList=({level}:{level:CatLevel})=>{const l=LEVEL_POWERS[level];return <ul className="felis-powers">{l.passive&&<li><b>Sama od sebe</b><span>{l.passive}</span></li>}{l.powers.map(id=><li key={id}><b>{CAT_POWERS[id].label} <kbd>{KEY[id]??'8'}</kbd></b><span>{CAT_POWERS[id].hint.replace(/^Drž \[8\]\. /,'')}</span></li>)}</ul>;};

/** Seconds a sentence stays before the next one comes by itself. */
const SECONDS=[8,5,4.5,5.5];
/** The scroll has been read: the fire goes down, she lets him see one memory and shows what she can do now. */
export function CatVigil({level,name,coat,onClose}:{level:CatLevel;name:string;coat:CatCoat;onClose:()=>void}){
 const memory=CAT_MEMORIES[level],scroll=CAT_LEVELS[level-1].scroll,box=useRef<HTMLElement>(null);
 const last=1+(memory?.lines.length??0),[beat,setBeat]=useState(0);
 const next=useCallback(()=>{if(beat>=last)onClose();else setBeat(beat+1);},[beat,last,onClose]);
 useEffect(()=>{if(beat>=last)return;const t=window.setTimeout(()=>setBeat(beat+1),(SECONDS[beat]??5)*1000);return()=>window.clearTimeout(t);},[beat,last]);
 useEffect(()=>{const before=document.activeElement as HTMLElement|null;box.current?.focus();return()=>before?.focus();},[]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onClose();}
   else if((e.key===' '||e.key==='Enter')&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();e.stopImmediatePropagation();next();}
  };
  window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
 },[next,onClose]);
 if(!memory||!scroll)return null;
 const s=SCROLLS[scroll],said=memory.lines.slice(0,beat),done=beat>=last;
 return <div className="vigil" data-testid="cat-vigil" data-beat={beat}>
  <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Vzpomínka: ${memory.who} ${memory.year}`} onClick={e=>{if(!(e.target as HTMLElement).closest('button')&&!done)next();}}>
   <div className="vigil-frame"><div data-on={beat===0||undefined}><VigilArt level={1} label="Oheň ve Foculu pohasíná a kočka poslouchá"/></div><div data-on={beat>0||undefined}><VigilArt level={level} label={`Vzpomínka na léto ${memory.year}`}/></div></div>
   <div className="vigil-text" aria-live="polite">
    {beat===0&&<><p className="vigil-who">{s.author} · {s.work}</p>{s.latin&&<p className="vigil-latin" lang="la">{s.latin}</p>}<p>{s.meaning}</p></>}
    {beat>0&&!done&&<><p className="vigil-who">{memory.who} · L. P. {memory.year}</p><p className="vigil-lines">{said.map((l,i)=><span key={i} data-new={i===said.length-1||undefined}>{l} </span>)}</p></>}
    {done&&<div className="vigil-end"><CatPortrait coat={coat}/><div><h2>{name} · {CAT_LEVELS[level-1].name}</h2><p>{level}. úroveň · kapsa {level*POCKET_PER_LEVEL} míst</p></div><PowerList level={level}/></div>}
   </div>
   <footer><i aria-hidden="true">{Array.from({length:last+1},(_,i)=><b key={i} data-on={i<=beat||undefined}/>)}</i><button type="button" onClick={onClose}>{done?'Vstát od ohně':'Přeskočit'}</button></footer>
  </section>
 </div>;
}
