/** The sky over the monastery: one rule for everything that looks out or stands outside.
 *
 * It is worked out from the date, the hour and the weather in Olomouc. A new building never
 * decides these things itself: what is outdoors says what it is made of (see portalViews.ts),
 * a window says which way it faces (`facing` of its light, see windowFactor).
 * Pure functions, no saved state and no game rule.
 */
import * as THREE from 'three';
import {olomoucClock,olomoucSun,type TitleAtmosphere,type WeatherKind} from './titleAtmosphere';
import {olomoucInstant,olomoucMoon,siderealTime,type Moon} from './astro';

export type Season='spring'|'summer'|'autumn'|'winter';
export type Facing='N'|'E'|'S'|'W';
export interface Foliage{
 /** 0 bare branches, 1 full crown */
 leaf:number;
 /** light green of young leaves */
 fresh:number;
 /** autumn colour */
 gold:number;
}
export interface Sky{
 /** Changes only when something visible does; redraw textures and colours then. */
 key:string;
 elevation:number;
 azimuth:number;
 /** 0 night, 1 full day */
 daylight:number;
 /** 0..1, what the moon gives: nothing at new moon or before she rises, little under clouds */
 moon:number;
 /** the Moon herself: where she stands, how much of her is lit and which way */
 moonAt:Moon;
 /** how clearly the stars show, 0..1 */
 stars:number;
 /** sidereal time over Olomouc in degrees: it turns the stars round the pole */
 sidereal:number;
 /** cloud cover 0..1 */
 cover:number;
 weather:WeatherKind;
 season:Season;
 foliage:Foliage;
 /** colours of the sky overhead and above the trees */
 zenith:number;
 horizon:number;
 /** colour and strength of the light on what stands outside and carries no light of its own */
 tint:number;
 brightness:number;
 /** how much day comes into the rooms, 0..1 */
 indoor:number;
 /** colour of what comes through a window */
 windowColor:number;
 /** how thick the air is between the window and the trees, 0..1 */
 haze:number;
 rain:number;
 snowfall:number;
 wind:number;
}

const smooth=(a:number,b:number,x:number)=>THREE.MathUtils.smoothstep(x,a,b);
const col=(hex:number)=>new THREE.Color(hex);
const COVER:Record<WeatherKind,number>={clear:.08,cloudy:.68,fog:.8,rain:.9,snow:.85,storm:1};
const HAZE:Record<WeatherKind,number>={clear:0,cloudy:.02,fog:.22,rain:.09,snow:.11,storm:.13};

/** `?date=2027-07-15` shows another day, for trying the seasons out. Noon in Olomouc stands for the day. */
export function skyDate(now:Date,search=''):Date{
 const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(new URLSearchParams(search).get('date')??'');
 if(!m)return now;
 const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],11));
 return Number.isNaN(d.getTime())?now:d;
}

/** The day the sky, the trees and the frost go by: the one tried out, else today or the one of `?date=`. */
export const skyDay=(atmosphere:Pick<TitleAtmosphere,'day'>|undefined,now:Date,search=''):Date=>atmosphere?.day??skyDate(now,search);

/** Whole calendar months, as the chronicle and the fields of Scriptorium count them. */
export function seasonOf(month:number):Season{
 return month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
}

/** The year on the trees goes by days, not by the first of a month. */
export function foliageOn(dayOfYear:number):Foliage{
 const d=dayOfYear;
 const leaf=d<84?0:d<130?(d-84)/46:d<288?1:d<324?1-(d-288)/36:0;
 // The gold goes with the leaves: what still stands green in winter is not tinted by it.
 return {leaf,fresh:leaf>0&&d<200?1-smooth(130,175,d):0,gold:smooth(255,292,d)*Math.min(1,leaf*3)};
}

export function computeSky(atmosphere:TitleAtmosphere,date:Date):Sky{
 const clock=olomoucClock(date),weather=atmosphere.weather;
 const dayOfYear=(Date.UTC(clock.year,clock.month,clock.day)-Date.UTC(clock.year,0,0))/86400000;
 const {elevation,azimuth}=olomoucSun(date,atmosphere.hour);
 const season=seasonOf(clock.month),cover=COVER[weather];
 const daylight=smooth(-7,12,elevation),twilight=smooth(-12,-1,elevation),low=1-smooth(2,18,elevation);
 const instant=olomoucInstant(date,atmosphere.hour),moonAt=olomoucMoon(instant),sidereal=siderealTime(instant);
 const moon=moonAt.lit*smooth(-1,8,moonAt.elevation)*(1-cover*.85)*(1-smooth(-10,-2,elevation));
 const stars=(1-smooth(-12,-5,elevation))*(1-smooth(.3,.75,cover));
 const zenith=col(0x04060f).lerp(col(0x34517e),twilight).lerp(col(0x5f93d6),daylight*smooth(-2,18,elevation));
 const horizon=col(0x0b1020).lerp(col(0x6c6f93),twilight).lerp(col(0xbcd6ee),daylight*smooth(-2,18,elevation));
 if(elevation>-8)horizon.lerp(col(0xf2a066),low*twilight*.85*(1-cover*.7));
 const grey=col(0x0a0c12).lerp(col(0x9aa4ae),daylight*.85+twilight*.1);
 zenith.lerp(grey.clone().multiplyScalar(weather==='storm'?.34:weather==='rain'?.62:.85),cover);
 horizon.lerp(grey,cover);
 const night=.02+moon*(season==='winter'?.17:.1);
 const brightness=night+daylight*(1.5-night)*(1-cover*.28-(weather==='storm'?.28:0));
 const tint=col(0x6c83bd).lerp(col(0xfff0d6),daylight);
 tint.lerp(col(0xffb070),low*twilight*.6*(1-cover)).lerp(col(0xaab4c2),cover*.55*daylight);
 const windowColor=col(0x7f97c8).lerp(col(0xe4ecf6),daylight).lerp(col(0xffb478),low*daylight*.75*(1-cover));
 const rain=weather==='storm'?1:weather==='rain'?.7:0,snowfall=weather==='snow'?1:0;
 // What the heaven shows of itself: the stars go round (a degree in four minutes) and the moon across it.
 const wheel=stars>0?Math.floor(sidereal):-1;
 const lamp=daylight<.4&&moonAt.elevation>-2?Math.round(moonAt.azimuth)+','+Math.round(moonAt.elevation):'';
 return {
  key:[weather,dayOfYear,Math.round(elevation*2),Math.round(azimuth/4),Math.round(moon*20),Math.round(stars*10),wheel,lamp].join('|'),
  elevation,azimuth,daylight,moon,moonAt,stars,sidereal,cover,weather,season,foliage:foliageOn(dayOfYear),
  zenith:zenith.getHex(),horizon:horizon.getHex(),tint:tint.getHex(),brightness,
  indoor:daylight*(1-cover*.45),windowColor:windowColor.getHex(),haze:HAZE[weather],rain,snowfall,
  wind:Math.min(1,atmosphere.windKmh/40),
 };
}

const BEARING:Record<Facing,number>={N:0,E:90,S:180,W:270};
/** Strength of a window: the daylight of the whole sky, the sun itself when it stands on that side, the moon. */
export function windowFactor(sky:Sky,facing:Facing):number{
 const sun=sky.elevation>0?Math.max(0,Math.cos((sky.azimuth-BEARING[facing])*Math.PI/180))*(1-sky.cover)**2*smooth(0,8,sky.elevation):0;
 return sky.indoor*.9+sun*.75+sky.moon*(.1+.12*Math.max(0,Math.cos((sky.moonAt.azimuth-BEARING[facing])*Math.PI/180)));
}

/** Lightning of a storm, 0..1: a double flicker now and then, the same for everyone who asks at that time. */
export function lightning(sky:Sky,time:number):number{
 if(sky.weather!=='storm')return 0;
 const slot=Math.floor(time/6.5),h=Math.abs(Math.sin(slot*127.1+311.7)*43758.5453)%1;
 if(h>.65)return 0;
 const t=time-slot*6.5-1-h*4;
 return t<0||t>.42?0:t<.08?1:t<.16?.15:t<.24?.8:.8*(1-(t-.24)/.18);
}
