import React from 'react';
export type MuscaSnapshot={left:number;altitude:number;hp:number;maxHp:number;heading:string;surface:'air'|'floor'|'wall'|'ceiling';warning?:string};
/** GOLDEN: the facets and the soft edge of a fly's sight, for whoever looks through her eyes. */
export function MuscaOptics(){
 return (
  <div className="musca-optics" aria-hidden="true">
   <svg viewBox="0 0 1000 600" preserveAspectRatio="none">
    <defs><radialGradient id="musca-vignette"><stop offset=".32" stopColor="#0b1510" stopOpacity="0"/><stop offset="1" stopColor="#101a11" stopOpacity=".72"/></radialGradient></defs>
    <rect width="1000" height="600" fill="url(#musca-vignette)"/>
    <g fill="none" stroke="#85927a" strokeOpacity=".25" strokeWidth="1.5">
     <path d="M340 0 250 155 340 310 660 310 750 155 660 0 M340 310 250 465 340 600 M660 310 750 465 660 600 M0 155H250 M750 155H1000 M0 465H250 M750 465H1000"/>
     <path d="M0 0 90 155 0 310 M1000 0 910 155 1000 310 M0 310 90 465 0 600 M1000 310 910 465 1000 600" opacity=".55"/>
    </g>
   </svg>
  </div>
 );
}
export function MuscaHud({hud,onReturn,onAltitude,onSnap}:{hud:MuscaSnapshot;onReturn:()=>void;onAltitude:(d:number)=>void;onSnap:()=>void}){
 return <>
  <MuscaOptics/>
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
