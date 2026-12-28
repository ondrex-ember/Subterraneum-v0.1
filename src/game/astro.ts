/** Where the Moon and the stars stand over Olomouc at a given moment.
 *
 * The Moon and the Sun by the low precision formulas of the Astronomical Almanac (the Moon good to about
 * 0.3 degree), the stars from their catalogue place turned by the sidereal time. Precession since J2000
 * (a third of a degree) is left out. Pure functions; astro.test.ts holds them against independent values.
 */
import {olomoucClock} from './titleAtmosphere';

const LAT=49.5938,LON=17.2509;
const rad=Math.PI/180;
const sin=(d:number)=>Math.sin(d*rad),cos=(d:number)=>Math.cos(d*rad);
const turn=(d:number)=>((d%360)+360)%360;

/** A direction in the sky: azimuth from north through east, height above the horizon, both in degrees. */
export interface Horizon{azimuth:number;elevation:number}
export interface Moon extends Horizon{
 /** how much of the disc the sun lights, 0 new, 1 full */
 lit:number;
 waxing:boolean;
 /** which way the lit edge looks, in radians clockwise from straight up as one sees it */
 limb:number;
}

/** The moment meant by a day and the hour on the clock in Olomouc. */
export function olomoucInstant(date:Date,hour:number):Date{
 const c=olomoucClock(date);
 return new Date(Date.UTC(c.year,c.month,c.day)+(hour-c.utcOffset)*3600000);
}

const daysFromJ2000=(at:Date)=>at.getTime()/86400000+2440587.5-2451545;
/** Local sidereal time in degrees: the right ascension that stands in the south. */
export const siderealTime=(at:Date):number=>turn(280.46061837+360.98564736629*daysFromJ2000(at)+LON);

/** From right ascension and declination (degrees) to the sky over Olomouc, `sidereal` as above. */
export function toHorizon(ra:number,dec:number,sidereal:number):Horizon{
 const h=sidereal-ra;
 const elevation=Math.asin(sin(LAT)*sin(dec)+cos(LAT)*cos(dec)*cos(h))/rad;
 const azimuth=turn(Math.atan2(-cos(dec)*sin(h),sin(dec)*cos(LAT)-cos(dec)*cos(h)*sin(LAT))/rad);
 return {azimuth,elevation};
}

/** Ecliptic longitude and latitude to right ascension and declination. */
function equatorial(lon:number,lat:number,t:number):{ra:number;dec:number}{
 const e=23.439-.013*t;
 return {
  ra:turn(Math.atan2(sin(lon)*cos(e)-Math.tan(lat*rad)*sin(e),cos(lon))/rad),
  dec:Math.asin(sin(lat)*cos(e)+cos(lat)*sin(e)*sin(lon))/rad,
 };
}

export function olomoucMoon(at:Date):Moon{
 const t=daysFromJ2000(at)/36525,sidereal=siderealTime(at);
 const lon=218.32+481267.881*t+6.29*sin(134.9+477198.85*t)-1.27*sin(259.2-413335.38*t)+.66*sin(235.7+890534.23*t)
  +.21*sin(269.9+954397.70*t)-.19*sin(357.5+35999.05*t)-.11*sin(186.6+966404.05*t);
 const lat=5.13*sin(93.3+483202.03*t)+.28*sin(228.2+960400.87*t)-.28*sin(318.3+6003.18*t)-.17*sin(217.6-407332.20*t);
 const parallax=.9508+.0518*cos(134.9+477198.85*t)+.0095*cos(259.2-413335.38*t)+.0078*cos(235.7+890534.23*t)+.0028*cos(269.9+954397.70*t);
 const g=357.528+35999.05*t,sunLon=280.46+36000.771*t+1.915*sin(g)+.02*sin(2*g);
 const m=equatorial(lon,lat,t),s=equatorial(sunLon,0,t);
 const moon=toHorizon(m.ra,m.dec,sidereal),sun=toHorizon(s.ra,s.dec,sidereal);
 // Seen from the ground and not from the middle of the Earth the moon stands up to a degree lower.
 moon.elevation-=parallax*cos(moon.elevation);
 const lit=(1-cos(lat)*cos(lon-sunLon))/2;
 // The lit edge faces the sun: the bearing from the moon to the sun across the sky.
 const d=sun.azimuth-moon.azimuth;
 const right=cos(sun.elevation)*sin(d),up=cos(moon.elevation)*sin(sun.elevation)-sin(moon.elevation)*cos(sun.elevation)*cos(d);
 return {...moon,lit,waxing:sin(lon-sunLon)>0,limb:Math.atan2(right,up)};
}
