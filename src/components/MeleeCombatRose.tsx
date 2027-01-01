import React from 'react';
import type {RealtimeHudSnapshot} from '../game/realtimeCombat';
import type {MeleeAttackMode} from '../game/types';

/** The supplied five-direction rose, placed in the existing free-3D crosshair slot. */
export function MeleeCombatRose({hud}:{hud:RealtimeHudSnapshot}){
  const mode=hud.swingPhase==='idle'?hud.style:hud.swingStyle;
  const isActiveSwing=hud.swingPhase==='swing';
  const isCharging=hud.charging&&hud.chargeRatio>.12;
  const activeStroke=isActiveSwing?'#ffffff':isCharging?'#ff9843':hud.blocking?'#88d4f2':'#e8c27a';
  const idleStroke='#f5ebd6', activeOp=.98, idleOp=.28, wActive=isActiveSwing?2.5:2.1, wIdle=1.25;
  const chevrons:readonly [MeleeAttackMode,string][]=[
    ['overhead','M23 14 L29 7 L35 14'],['underhand','M23 44 L29 51 L35 44'],
    ['slash_left','M14 23 L7 29 L14 35'],['slash_right','M44 23 L51 29 L44 35'],
  ];
  const target=hud.focusedEnemy?.inMeleeReach;
  return <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true" data-testid="melee-combat-rose" data-mode={mode}
    style={{filter:'drop-shadow(0 1px 2px rgba(0,0,0,0.85))'}}>
    {chevrons.map(([id,d])=><path key={id} d={d} fill="none" stroke={mode===id?activeStroke:idleStroke}
      strokeWidth={mode===id?wActive:wIdle} strokeOpacity={mode===id?activeOp:idleOp} strokeLinecap="round" strokeLinejoin="round"/>)}
    <polygon points="29,23 35,29 29,35 23,29" fill={mode==='thrust'?activeStroke:'none'}
      fillOpacity={mode==='thrust'?.28:0} stroke={mode==='thrust'?activeStroke:idleStroke}
      strokeWidth={mode==='thrust'?wActive:1.15} strokeOpacity={mode==='thrust'?activeOp:.42}/>
    <circle cx="29" cy="29" r={target?2.1:1.5} fill={target?'#e0583c':mode==='thrust'?activeStroke:'#f5ebd6'}/>
    {isCharging&&<circle cx="29" cy="29" r="24" fill="none" stroke="#ff9843" strokeWidth="2.2"
      strokeDasharray={`${Math.round(hud.chargeRatio*151)} 151`} transform="rotate(-90 29 29)"/>}
  </svg>;
}
