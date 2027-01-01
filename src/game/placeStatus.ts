/** The lines under the name of the place (golden, docs/HLAVICKA.md): the time of day, the weather, how warm it is
 * and what at home asks for care. Only for the eye: no rule reads these numbers and nothing is saved. */
import {currentMonasteryRoom} from './monasteryData';
import {LOG_SECONDS,stoveLit} from './stove';
import {formatTimePhaseLabel,olomoucSun,sunEverydayLabel,type TimeLabelMode,type TitleAtmosphere} from './titleAtmosphere';
import type {GameState} from './types';

/** Degrees over the unheated house: the Cella's own stove, what of the Foculus hearth reaches the Cella
 * (together 80/20, as the bed rest counts them) and the hearth in its own kitchen. */
export const STOVE_WARMTH=12,HEARTH_SHARE=3,HEARTH_OWN=15;

type HouseRoom=NonNullable<ReturnType<typeof currentMonasteryRoom>>;

/** Thick walls: the house follows the weather only in part, about the year's mean of 9 °C. */
export function roomTemperature(room:HouseRoom,outdoorC:number,fires:{stove:boolean;hearth:boolean}):number{
 const heat=room==='cella'?(fires.stove?STOVE_WARMTH:0)+(fires.hearth?HEARTH_SHARE:0)
  :(room==='foculus'||room==='coquina')&&fires.hearth?HEARTH_OWN:0;
 return Math.round(9+.4*(outdoorC-9)+heat);
}

const degrees=(n:number)=>`${n<0?'−':''}${Math.abs(n)} °C`;

export interface PlaceStatus {sky:string;note?:string}

/** Null under the ground: nobody there knows what the sky does, and the floor keeps its own subtitle. */
export function placeStatus(state:Pick<GameState,'floor'|'x'|'y'|'monastery'|'frost'>,outdoors:boolean,atmosphere:TitleAtmosphere,date:Date,mode:TimeLabelMode):PlaceStatus|null{
 const room=currentMonasteryRoom(state);
 if(!room&&!outdoors)return null;
 // The same sun as the one in the windows (sky.ts), the date of `?date=` included
 const everydayLabel=sunEverydayLabel(atmosphere.hour,olomoucSun(date,atmosphere.hour).elevation);
 const time=formatTimePhaseLabel({everydayLabel,canonicalLabel:atmosphere.canonicalLabel},mode);
 // A temperature guessed from the month is not worth telling; the ponds do not trust it either
 const outside=atmosphere.source==='fallback'?null:atmosphere.temperatureC;
 const sky=[time,atmosphere.weatherLabel,outside===null?'':(room?'venku ':'')+degrees(outside)].filter(Boolean).join(' · ');
 const note:string[]=[];
 if(room){
  const stove=state.monastery.stove,lit=stoveLit(stove),hearth=state.monastery.fuel>0;
  if(outside!==null)note.push('uvnitř '+degrees(roomTemperature(room,outside,{stove:lit,hearth})));
  if(lit){
   const low=stove!.heat<LOG_SECONDS;
   if(room==='cella')note.push(low?'kamna dohořívají':'kamna hoří');
   else if(low)note.push('kamna v Celle dohořívají');
  }
  if(!hearth)note.push('krb vyhasl');
 }else if(state.frost)note.push('rybníky zamrzlé');
 const line=note.join(' · ');
 return {sky,note:line?line[0].toUpperCase()+line.slice(1):undefined};
}
