import React,{useEffect,useRef,useState} from 'react';
import {Mountain,Pin,PinOff,X} from 'lucide-react';
import {travelBlocker,worldId,worldName,worldOrigin} from '../game/worlds';
import {recipeColor,recipeOf,recipeWords} from '../game/world/recipe';
import type {GameState,WorldState} from '../game/types';
import './WorldsPanel.css';

const colorOf=(w:WorldState)=>recipeColor(recipeOf(w.seed,w.generatorVersion));
const jobs=(n:number)=>n===1?'1 zakázka čeká':n<5?`${n} zakázky čekají`:`${n} zakázek čeká`;

/** The worlds behind the Průlom of the saved game: which one is open, which are on file, and the way into them. */
export function WorldsPanel({state,onEnter,onHold}:{state:GameState;onEnter:(to:string)=>void;onHold:(id:string,on:boolean)=>void}){
 const [open,setOpen]=useState(false),close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  close.current?.focus();
  // Before the title screen hears of it: there Enter starts the game
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);if(e.key==='Escape'||e.key==='Enter'||e.key===' ')e.stopPropagation();};
  window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);
 },[open]);
 const rows=[{world:state.world,held:!!state.worldHeld,here:true,active:state.quests?.active.length??0},
  ...(state.worlds??[]).map(k=>({world:k.world,held:!!k.held,here:false,active:k.quests?.active.length??0}))];
 const blocked=travelBlocker(state),waits=!!state.world.left&&!state.quests?.active.length;
 return <>
  <button type="button" className="ap05-title-seed worlds-open" data-testid="worlds-open" onClick={()=>setOpen(true)}>
   <span className="ap05-title-seed-left"><Mountain size={15} strokeWidth={1.55} aria-hidden="true"/><span>Za Průlomem</span></span>
   <b><i style={{background:colorOf(state.world)}} aria-hidden="true"/>{waits?'nový svět':worldName(state.world)}</b>
  </button>
  {open&&<div className="worlds-back" onClick={()=>setOpen(false)}>
   <div className="worlds" role="dialog" aria-modal="true" aria-label="Světy za Průlomem" data-testid="worlds" onClick={e=>e.stopPropagation()}>
    <header><h2>Světy za Průlomem</h2><button ref={close} type="button" aria-label="Zavřít" onClick={()=>setOpen(false)}><X size={17}/></button></header>
    <p>Hra, družina i zásoby zůstávají. Vejdeš rovnou k Útočišti. Po návratu do kláštera se Průlom sám otevře jinam; posledních pět světů se pamatuje, připíchnuté se neztratí.</p>
    {blocked&&<p className="worlds-blocked" role="status">{blocked}.</p>}
    <ul>{rows.map(({world,held,here,active})=>{
     const id=worldId(world);
     return <li key={id} style={{borderLeftColor:colorOf(world)}}>
      <div><strong>{worldName(world)}{here&&<em>{waits?'naposledy':'teď otevřený'}</em>}</strong>
       <span>{recipeWords(recipeOf(world.seed,world.generatorVersion)).join(' · ')}</span>
       <small>{worldOrigin(world)}{active>0&&' '+jobs(active)+'.'}</small></div>
      <button type="button" aria-pressed={held} aria-label={held?'Nepodržet':'Podržet'} title={held?'Podržený, neztratí se':'Podržet'} onClick={()=>onHold(id,!held)}>{held?<Pin size={15}/>:<PinOff size={15}/>}</button>
      <button type="button" disabled={!!blocked} onClick={()=>onEnter(id)}>Vejít</button>
     </li>;})}</ul>
    <button type="button" className="worlds-new" data-testid="worlds-new" disabled={!!blocked} onClick={()=>onEnter('new')}>Otevřít nový svět</button>
   </div>
  </div>}
 </>;
}
