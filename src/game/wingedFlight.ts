/** How high a giant winged foe flies in a fight (docs/VESPERTILIO-MONEDULA.md). Picture only: distances, strikes and
 * damage are still those of the square it is on. A golden for anything else that fights from the air. */
import type {EnemyAiState} from './realtimeCombat';
import type {WingedSpell} from './winged';

/** Metres above the floor under it. `roofed` is the highest it goes with a ceiling over it. */
export const FOE_FLIGHT={rest:1.35,cruise:1.65,gather:.6,strike:2.2,low:.8,hurt:.65,down:.35,flee:2.5,roofed:2.15,
  /** How fast the height follows, per second: a dive is quicker than anything else. */
  follow:4,dive:14,pitch:.16,pitchMax:.55} as const;

export type FoeFlight={state?:EnemyAiState;windup?:number;lunge?:number;time:number;phase:number;roofed:boolean};
/** Where it wants to be. `state` undefined is the fight by turns: it hovers. */
export function foeHeight(spell:WingedSpell,f:FoeFlight):number{
 const bat=spell==='vespertilio',bob=Math.sin(f.time*(bat?5.2:3)+f.phase)*(bat?.16:.1),F=FOE_FLIGHT;
 const y=f.state===undefined?F.cruise+bob
  :f.state==='windup'?F.cruise+F.gather*(f.windup??0)
  // the blow: from above, down onto the one it strikes
  :f.state==='strike'?F.strike-(F.strike-F.low)*Math.min(1,f.lunge??0)
  :f.state==='recover'?F.low+.25+bob
  :f.state==='staggered'?F.hurt
  :f.state==='surrendering'?F.down
  :f.state==='fleeing'?F.flee+bob
  :F.cruise+bob;
 return f.roofed?Math.min(F.roofed,y):y;
}
/** One frame of the flight: the new height, and how far the nose dips or lifts for it (radians, positive is down). */
export function flyFoe(y:number,target:number,striking:boolean,dt:number):{y:number;pitch:number}{
 const step=Math.max(0,Math.min(.1,dt)),next=y+(target-y)*Math.min(1,step*(striking?FOE_FLIGHT.dive:FOE_FLIGHT.follow));
 const speed=step>0?(next-y)/step:0;
 return {y:next,pitch:Math.max(-FOE_FLIGHT.pitchMax,Math.min(FOE_FLIGHT.pitchMax,-speed*FOE_FLIGHT.pitch))};
}

/** One wingbeat of a bat or a jackdaw. The way down takes the longer part of it; on the way up the wing is drawn in at
 * the wrist; the body rides a little against the wings. `down` is the share of the beat, `fold` how far it draws in,
 * `bob` metres of the body, and a glide of `glide` seconds comes every `glideEvery`, held at `glideLift`. */
export const WING_BEAT={down:.56,fold:.34,bob:.018,glideEvery:4.2,glide:.8,glideEase:.18,glideLift:.16} as const;
export interface WingPose{lift:number;down:number;fold:number;bob:number}
export function wingBeat(time:number,hz:number,airborne:boolean,glides=false):WingPose{
 if(!airborne)return {lift:0,down:0,fold:1,bob:0};
 const t=((time*hz)%1+1)%1,down=t<WING_BEAT.down,u=down?t/WING_BEAT.down:(t-WING_BEAT.down)/(1-WING_BEAT.down);
 // +1 wings at the top, -1 at the bottom
 const at=(down?1:-1)*Math.cos(Math.PI*u);
 const beat={lift:Math.max(0,at),down:Math.max(0,-at),fold:down?0:WING_BEAT.fold*Math.sin(Math.PI*u),bob:-WING_BEAT.bob*Math.cos(Math.PI*2*t)};
 if(!glides)return beat;
 const s=((time%WING_BEAT.glideEvery)+WING_BEAT.glideEvery)%WING_BEAT.glideEvery;
 const g=Math.max(0,Math.min(1,s/WING_BEAT.glideEase,(WING_BEAT.glide-s)/WING_BEAT.glideEase)),on=1-g;
 return {lift:beat.lift*on+WING_BEAT.glideLift*g,down:beat.down*on,fold:beat.fold*on,bob:beat.bob*on};
}
