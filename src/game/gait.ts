/** How the party walks: three paces, what each sounds like, and the Shift key that picks them.
 * Pure logic, no DOM. */

export type Gait='sneak'|'walk'|'run';
export const GAITS:readonly Gait[]=['sneak','walk','run'];
export const GAIT_LABELS:Record<Gait,string>={sneak:'Plížení',walk:'Chůze',run:'Běh'};

/** Creeping goes at a bit over half the walking pace. (Running is FREE_SPRINT_MULT, as before.) */
export const SNEAK_PACE=.55;
/** The eye goes down this many metres when the scribe crouches. */
export const CROUCH_EYE=-.46;

/** Real-time view: how far, in squares, a foe hears the party. Walking is what it always was. */
export const HEAR={sneak:.9,walk:2.3,run:4.6,land:5.5} as const;
/** A crouching party is seen only this much of the usual distance. */
export const SNEAK_SIGHT=.55;

export function hearRadius(gait:Gait,wet:boolean,landing:boolean):number{
  if(landing)return HEAR.land;
  // water splashes under a sneak as it does under a walk
  return gait==='sneak'?(wet?HEAR.walk:HEAR.sneak):HEAR[gait];
}

/** A press held longer than this is not a tap. */
export const TAP_MS=260;
/** The second tap of a pair has to start within this time. */
export const DOUBLE_MS=380;
/** While sneaking, Shift has to be held this long before the party stands up and runs. */
export const RISE_MS=280;

export interface ShiftKey{
  /** When the key that is down now was pressed. */
  down:number|null;
  /** When the last short tap ended. */
  tap:number|null;
  /** The press that is down now has switched sneaking, so it does not run. */
  spent:boolean;
}
export const SHIFT_UP:ShiftKey={down:null,tap:null,spent:false};

export function shiftDown(k:ShiftKey,now:number):{key:ShiftKey;toggle:boolean}{
  if(k.down!==null)return {key:k,toggle:false};
  const toggle=k.tap!==null&&now-k.tap<=DOUBLE_MS;
  return {key:{down:now,tap:null,spent:toggle},toggle};
}

export function shiftUp(k:ShiftKey,now:number):ShiftKey{
  const tapped=k.down!==null&&!k.spent&&now-k.down<=TAP_MS;
  return {down:null,tap:tapped?now:null,spent:false};
}

/** Whether the held Shift makes the party run now. */
export function shiftRuns(k:ShiftKey,sneaking:boolean,now:number):boolean{
  return k.down!==null&&!k.spent&&(!sneaking||now-k.down>=RISE_MS);
}
