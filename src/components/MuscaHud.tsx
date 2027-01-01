import React from 'react';
import {CellaBestiaryHud} from './CellaBestiaryHud';
export type MuscaSnapshot={left:number;altitude:number;hp:number;maxHp:number;heading:string;surface:'air'|'floor'|'wall'|'ceiling';warning?:string;cellaTheme?:boolean;
 /** Out of the window, over the abbey. */
 outside?:boolean};
export function MuscaHud({hud,onReturn,onAltitude,onSnap}:{hud:MuscaSnapshot;onReturn:()=>void;onAltitude:(d:number)=>void;onSnap:()=>void}){
 if(hud.cellaTheme)return <CellaBestiaryHud form="musca" left={hud.left} hp={hud.hp} maxHp={hud.maxHp} heading={hud.heading}
  surface={hud.outside&&hud.surface==='air'?'Nad klášterem':{air:'Let',floor:'Podlaha',wall:'Stěna',ceiling:'Strop'}[hud.surface]} sense={{kind:'motion',warning:hud.warning}}
  reading={hud.altitude.toFixed(2)+' m'} readingLabel="Výška" surfaceGlyph={hud.surface==='air'?'↕':hud.surface==='wall'?'▥':hud.surface==='ceiling'?'▔':'▁'}
  actions={[
   {id:'up',label:'Výš',keyName:'Space',icon:'↑',disabled:hud.surface!=='air',run:()=>onAltitude(.25)},
   {id:'down',label:'Níž',keyName:'X',icon:'↓',disabled:hud.surface!=='air',run:()=>onAltitude(-.25)},
   {id:'snap',label:hud.surface==='air'?'Přichytit':'Odpoutat',keyName:'G',icon:'◇',pressed:hud.surface!=='air',run:onSnap},
   {id:'return',label:'Návrat',keyName:'Y',icon:'↶',run:onReturn},
  ]}/>;
 return <>
  <section className="musca-hud" aria-label="Převtělení Musca" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
   <header><span>✦</span> MUSCA CAVERNALIS <span className="musca-heading">{hud.heading}</span><strong>{Number.isFinite(hud.left)?`${Math.ceil(hud.left)} s`:'∞'}</strong></header>
   {hud.warning&&<div className="musca-warning" role="status">Pohyb {hud.warning}</div>}
   <div className="musca-gauges">
    <div><label>Život {hud.hp}/{hud.maxHp}</label><meter min={0} max={hud.maxHp} value={hud.hp}/></div>
    <div><label>Výdrž převtělení</label><meter min={0} max={30} value={Math.max(0,Math.min(30,hud.left))}/></div>
    <div><label>{{air:hud.outside?'Nad klášterem':'Výška',floor:'Podlaha',wall:'Stěna',ceiling:'Strop'}[hud.surface]}</label><b>{hud.altitude.toFixed(2)} m</b></div>
   </div>
   <div className="musca-actions">
    <button type="button" disabled={hud.surface!=='air'} onClick={()=>onAltitude(.25)}>↑ Výš <kbd>Space</kbd></button>
    <button type="button" disabled={hud.surface!=='air'} onClick={()=>onAltitude(-.25)}>↓ Níž <kbd>X</kbd></button>
    <button type="button" aria-pressed={hud.surface!=='air'} onClick={onSnap}>{hud.surface==='air'?'Přichytit':'Odpoutat'} <kbd>G</kbd></button>
    <button type="button" onClick={onReturn}>Návrat <kbd>Y</kbd></button>
   </div>
  </section>
 </>;
}
