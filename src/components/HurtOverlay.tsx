import React,{useEffect,useState} from 'react';
import type {Hurt,HurtLevel,Wear} from '../game/hurt';
import './HurtOverlay.css';

/** One blow as it is shown; `id` restarts the animation. */
export interface HurtMoment extends Hurt {id:number;by?:string;guarded?:boolean;
  /** Set when hunger or thirst took the point: no red flash, only the reason. */
  wear?:Wear}
interface Props {
  level:HurtLevel;
  name:string;
  hp:number;
  maxHp:number;
  moment:HurtMoment|null;
  otherName:string;
  /** Real-time fighting keeps its bar over the view; the plate has to clear it. */
  realtime:boolean;
}
const CALL_MS=3000;

/** Red edge of a blow, and what stays on the screen while the scribe is badly hurt. Never takes clicks. */
export function HurtOverlay({level,name,hp,maxHp,moment,otherName,realtime}:Props){
  // The big call comes when he falls under a quarter and then makes room for the enemy again.
  const [calling,setCalling]=useState(false);
  useEffect(()=>{
    if(level!=='critical'){setCalling(false);return;}
    setCalling(true);
    const t=window.setTimeout(()=>setCalling(false),CALL_MS);
    return ()=>window.clearTimeout(t);
  },[level]);
  const mine=moment?.member==='player';
  // Who was hit, how hard, by whom, what is left. No verbs: names of all kinds fit in.
  const wear=moment?.wear;
  const head=moment?wear?`${mine?'':otherName+': '}${wear.title} −${moment.amount} HP`:`${mine?'Zásah':otherName} −${moment.amount}${moment.guarded?' přes štít':''}`:'';
  const blow=moment?[head,wear?wear.advice:moment.by,`${moment.hp}/${moment.maxHp} HP`].filter(Boolean).join(' · '):'';
  return (
    <div className="hurt-layer" data-level={level} data-rt={realtime||undefined}>
      <div className="hurt-veil" aria-hidden="true"/>
      {moment&&!wear&&<div key={'f'+moment.id} className="hurt-flash" data-who={moment.member} aria-hidden="true"/>}
      {moment&&mine&&!wear&&<div key={'n'+moment.id} className="hurt-number" aria-hidden="true">−{moment.amount}</div>}
      {calling&&<div className="hurt-call" aria-hidden="true">{name} umírá · {hp}/{maxHp} HP</div>}
      <div className="hurt-plates">
        {moment&&<div key={'p'+moment.id} className="hurt-plate" data-kind={wear?'wear':'blow'} data-testid="hurt-blow" role="status">{blow}</div>}
        {!moment&&level!=='ok'&&(
          <div className="hurt-plate" data-kind={level} data-testid="hurt-state" role="status">
            {level==='critical'?`♥ ${name} umírá · ${hp}/${maxHp} HP · ustup a ošetři se`:`${name} je raněný · ${hp}/${maxHp} HP`}
          </div>
        )}
      </div>
    </div>
  );
}
