import React from 'react';
export type MuscaSnapshot={left:number;altitude:number;hp:number;maxHp:number;heading:string;surface:'air'|'floor'|'wall'|'ceiling';warning?:string};
export function MuscaHud({hud,onReturn,onAltitude,onSnap}:{hud:MuscaSnapshot;onReturn:()=>void;onAltitude:(d:number)=>void;onSnap:()=>void}){
 return <>
  <section className="musca-hud" aria-label="Převtělení Musca" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
   <header><span>✦</span> MUSCA CAVERNALIS <span className="musca-heading">{hud.heading}</span><strong>{Math.ceil(hud.left)} s</strong></header>
   {hud.warning&&<div className="musca-warning" role="status">Pohyb {hud.warning}</div>}
   <div className="musca-gauges">
    <div><label>Život {hud.hp}/{hud.maxHp}</label><meter min={0} max={hud.maxHp} value={hud.hp}/></div>
    <div><label>Výdrž převtělení</label><meter min={0} max={30} value={Math.max(0,hud.left)}/></div>
    <div><label>{{air:'Výška',floor:'Podlaha',wall:'Stěna',ceiling:'Strop'}[hud.surface]}</label><b>{hud.altitude.toFixed(2)} m</b></div>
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
