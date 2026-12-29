import type {GameState,SurvivalState} from './types';

/** Shared expedition needs, in percentage points of accumulated need.
 * Pure turn-based simulation: no timers, no random rolls, no changes to base stats. */
export const survivalEnabled=(s:GameState)=>s.floor===3&&s.world.generatorVersion>=2;
export const freshSurvival=():SurvivalState=>({hunger:0,fatigue:0,starvationTicks:0});
export const survivalStatus=(s:GameState):Readonly<SurvivalState>=>s.survival??freshSurvival();
export const survivalNeeded=(s:GameState)=>{const a=survivalStatus(s);return a.hunger>0||a.fatigue>0||(a.thirst??0)>0;};
/** Six stages, so that thirst is felt long before it hurts: dry mouth, thirst, great thirst, torment, parched. */
export const THIRST_STAGES={dry:25,thirsty:45,great:65,torment:80,parched:95} as const;
export const thirstLabel=(value:number)=>value>=THIRST_STAGES.parched?'Vyprahlost':value>=THIRST_STAGES.torment?'Trýznivá žízeň':value>=THIRST_STAGES.great?'Velká žízeň':value>=THIRST_STAGES.thirsty?'Žízeň':value>=THIRST_STAGES.dry?'Sucho v ústech':'Napitá';
export const HUNGER_LIMIT=100;
/** Hunger at its worst and a parched throat take a point every so many demanding actions. */
export const STARVATION_INTERVAL=24;
/** Neither takes a member below half of full health. */
export const wearFloor=(m:{maxHp:number})=>Math.ceil(m.maxHp/2);
/** What the chronicle says when a point is lost; the screen reads these to say why. */
export const WEAR_LOG={
 hunger:'Hladovění vyčerpává družinu (−1 HP). Najezte se.',
 thirst:'Žízeň vyčerpává družinu (−1 HP). Napijte se z měchu nebo u vody.',
} as const;
export const SHORT_REST_FUEL=8;
export const SHORT_REST_RECOVERY=30;
export const FOOD_PROFILES={
 bread:{satiety:32,heal:5},
 cooked_meat:{satiety:48,heal:8},
 cooked_mushrooms:{satiety:24,heal:4},
} as const;
export type FoodId=keyof typeof FOOD_PROFILES;
export const isFood=(id:unknown):id is FoodId=>typeof id==='string'&&Object.hasOwn(FOOD_PROFILES,id);
export const hungerLabel=(value:number)=>value>=100?'Hladovění':value>=70?'Velký hlad':value>=40?'Hlad':'Sytost';
export const fatigueLabel=(value:number)=>value>=85?'Vyčerpání':value>=55?'Únava':value>=25?'Námaha':'Odpočatá';
export function fatiguePenalty(s:GameState):number{
 if(!survivalEnabled(s))return 0;
 const {fatigue}=survivalStatus(s);
 return fatigue>=85?-2:fatigue>=55?-1:0;
}
export type SurvivalEffort='step'|'water'|'fight'|'shot'|'light'|'force';
/** From sated to starving and from quenched to parched it is a walk of some 800 steps (29. 12. 2026).
 * Eighths only, a save checks that. */
export const EFFORT={
 step:{hunger:.125,fatigue:.75,thirst:.125},water:{hunger:.125,fatigue:1.5,thirst:.125},
 fight:{hunger:.25,fatigue:2,thirst:.25},shot:{hunger:.125,fatigue:1.5,thirst:.125},
 light:{hunger:.125,fatigue:.5,thirst:.125},force:{hunger:.125,fatigue:2,thirst:.125},
} as const;
/** One point from everyone who is still above the floor. */
function wear(s:GameState):boolean{
 let damage=false;
 for(const m of Object.values(s.party))if(m.hp>wearFloor(m)){m.hp--;damage=true;}
 return damage;
}
/** Mutates only a caller-owned state. Returns messages for the existing chronicle.
 * Starvation is attrition, not an untimely death or resurrection. */
export function applySurvivalEffort(s:GameState,kind:SurvivalEffort):string[]{
 if(!survivalEnabled(s)||s.mode!=='playing')return [];
 const a=s.survival??=freshSurvival(),h=a.hunger,f=a.fatigue,t=a.thirst??0,cost=EFFORT[kind],messages:string[]=[];
 a.thirst=Math.min(100,t+cost.thirst);
 a.hunger=Math.min(HUNGER_LIMIT,h+cost.hunger);
 a.fatigue=Math.min(100,f+cost.fatigue+(h>=70?.25:0)+(t>=THIRST_STAGES.great?.25:0)+(kind==='step'||kind==='water'?s.party.havel.gear.armor==='mail_shirt'?.25:0:0));
 if(h<40&&a.hunger>=40)messages.push('Družina má hlad. Jídlo v batohu hlad sníží i při plném zdraví.');
 if(h<70&&a.hunger>=70)messages.push('Velký hlad zrychluje únavu. Najdi jídlo.');
 if(h<100&&a.hunger>=100)messages.push('Družina hladoví. Každých 24 dalších náročných akcí může ubrat 1 HP oběma, nejvýš do poloviny životů.');
 const crossed=(at:number)=>t<at&&a.thirst!>=at;
 if(crossed(THIRST_STAGES.thirsty))messages.push('Družina má žízeň. Napij se z měchu (Deník, Batoh) nebo u vody.');
 if(crossed(THIRST_STAGES.great))messages.push('Velká žízeň zrychluje únavu. Doplň a vypij vodu.');
 if(crossed(THIRST_STAGES.torment))messages.push('Žízeň je trýznivá. Životy zatím neubírá, ale brzy začne.');
 if(crossed(THIRST_STAGES.parched))messages.push('Družina je vyprahlá. Každých 24 dalších náročných akcí může ubrat 1 HP oběma, nejvýš do poloviny životů.');
 if(f<55&&a.fatigue>=55)messages.push('Únava družiny: −1 k fyzickým hodům (útok, podražení, prak, páčení).');
 if(f<85&&a.fatigue>=85)messages.push('Družina je vyčerpaná: −2 k fyzickým hodům. Vyhledej ohniště nebo tábořiště.');
 // Count only actions begun at maximum hunger. No health loss while reading menus,
 // resting, or after leaving the dynamic cave. It stops at half of full health.
 if(h>=100){
  a.starvationTicks++;
  if(a.starvationTicks>=STARVATION_INTERVAL){
   a.starvationTicks=0;
   if(wear(s))messages.push(WEAR_LOG.hunger);
  }
 }else a.starvationTicks=0;
 // Thirst wears the party down the same way, on its own count.
 if(t>=THIRST_STAGES.parched){
  a.parched=(a.parched??0)+1;
  if(a.parched>=STARVATION_INTERVAL){
   delete a.parched;
   if(wear(s))messages.push(WEAR_LOG.thirst);
  }
 }else delete a.parched;
 return messages;
}
export function feedSurvival(s:GameState,id:FoodId):number{
 if(!survivalEnabled(s))return 0;
 const a=s.survival??=freshSurvival(),old=a.hunger;
 a.hunger=Math.max(0,old-FOOD_PROFILES[id].satiety);
 if(a.hunger<100)a.starvationTicks=0;
 return old-a.hunger;
}
export function recoverSurvival(s:GameState,full:boolean):number{
 if(!survivalEnabled(s))return 0;
 const a=s.survival??=freshSurvival(),old=a.fatigue;
 a.fatigue=full?0:Math.max(0,old-SHORT_REST_RECOVERY);
 return old-a.fatigue;
}
