/** GOLDEN: how bright the house is (docs/SVETLO.md). Every knob of the monastery's light stands here, so that the
 * tuning still to come has one place. The sky says how much day there is; lamps, fire and windows come on top. */
import {Color} from 'three';

export const HOUSE_LIGHT={
 /** The light the rooms have of themselves, from deep night to full day: from above, from the floor, how strong. */
 night:{sky:0xb4a8b8,ground:0x8a6a4c,intensity:3.3},
 day:{sky:0xd2d8e2,ground:0x9c8870,intensity:4.4},
 /** The fog that far corners fade into. */
 fog:{night:0x0e0c0d,day:0x2a211c},
 /** Candles, sconces and the wheels of candles burn this much brighter than they are written. */
 lamps:1.2,
 /** The Cella is warmer and a little brighter than the rest of the house. */
 cella:{sky:0xf0c08a,ground:0xa86c3c,extra:1.5,lamps:1.2},
} as const;

const _a=new Color(),_b=new Color();
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

/** Fills in the two colours and returns the strength. `daylight` is sky.indoor, `cosy` 0 outside the Cella, 1 in it. */
export function houseLight(daylight:number,moon:number,flash:number,cosy:number,sky:Color,ground:Color):number{
 const day=clamp(daylight),dim=clamp(day*1.6),warm=clamp(cosy),{night,cella}=HOUSE_LIGHT;
 sky.setHex(night.sky).lerp(_a.setHex(HOUSE_LIGHT.day.sky),dim).lerp(_b.setHex(cella.sky),warm*(1-dim*.6));
 ground.setHex(night.ground).lerp(_a.setHex(HOUSE_LIGHT.day.ground),dim).lerp(_b.setHex(cella.ground),warm*(1-dim*.6));
 return night.intensity+day*(HOUSE_LIGHT.day.intensity-night.intensity)+moon*.05+flash*.55+warm*cella.extra;
}

/** How much brighter than written a lamp burns in the house. Windows follow the sky alone. */
export const lampGain=(kind:string,cosy:number):number=>
 kind==='moon'?1:HOUSE_LIGHT.lamps*(1+(HOUSE_LIGHT.cella.lamps-1)*clamp(cosy));
