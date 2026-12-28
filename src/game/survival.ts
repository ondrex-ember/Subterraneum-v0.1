import type {GameState,SurvivalState} from './types';

/** Shared expedition needs, in percentage points of accumulated need.
 * Pure turn-based simulation: no timers, no random rolls, no changes to base stats. */
export const survivalEnabled=(s:GameState)=>s.floor===3&&s.world.generatorVersion===2;
export const freshSurvival=():SurvivalState=>({hunger:0,fatigue:0,starvationTicks:0});
export const survivalStatus=(s:GameState):Readonly<SurvivalState>=>s.survival??freshSurvival();
export const survivalNeeded=(s:GameState)=>{const a=survivalStatus(s);return a.hunger>0||a.fatigue>0||(a.thirst??0)>0;};
export const thirstLabel=(value:number)=>value>=100?'Vyprahlost':value>=70?'Velká žízeň':value>=40?'Žízeň':'Napitá';
export const HUNGER_LIMIT=100;
export const STARVATION_INTERVAL=8;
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
/** Thirst was cut to a third on 29. 12. 2026: a walk of 400 steps from quenched to parched. Quarters only, a save checks that. */
export const EFFORT={
 step:{hunger:.5,fatigue:.75,thirst:.25},water:{hunger:.5,fatigue:1.5,thirst:.25},
 fight:{hunger:1,fatigue:2,thirst:.5},shot:{hunger:.5,fatigue:1.5,thirst:.25},
 light:{hunger:.25,fatigue:.5,thirst:.25},force:{hunger:.5,fatigue:2,thirst:.25},
} as const;
/** Mutates only a caller-owned state. Returns messages for the existing chronicle.
 * Starvation is attrition, not an untimely death or resurrection. */
export function applySurvivalEffort(s:GameState,kind:SurvivalEffort):string[]{
 if(!survivalEnabled(s)||s.mode!=='playing')return [];
 const a=s.survival??=freshSurvival(),h=a.hunger,f=a.fatigue,t=a.thirst??0,cost=EFFORT[kind],messages:string[]=[];
 a.thirst=Math.min(100,t+cost.thirst);
 a.hunger=Math.min(HUNGER_LIMIT,h+cost.hunger);
 a.fatigue=Math.min(100,f+cost.fatigue+(h>=70?.25:0)+(t>=70?.25:0)+(kind==='step'||kind==='water'?s.party.havel.gear.armor==='mail_shirt'?.25:0:0));
 if(h<40&&a.hunger>=40)messages.push('Družina má hlad. Jídlo v batohu hlad sníží i při plném zdraví.');
 if(h<70&&a.hunger>=70)messages.push('Velký hlad zrychluje únavu. Najdi jídlo.');
 if(h<100&&a.hunger>=100)messages.push('Družina hladoví. Každých osm dalších náročných akcí může ubrat 1 HP oběma.');
 if(t<40&&a.thirst>=40)messages.push('Družina má žízeň. Napij se z měchu (Deník, Batoh) nebo u vody.');
 if(t<70&&a.thirst>=70)messages.push('Velká žízeň zrychluje únavu. Doplň a vypij vodu.');
 if(t<100&&a.thirst>=100)messages.push('Družina je vyprahlá. Každých osm dalších náročných akcí může ubrat 1 HP oběma.');
 if(f<55&&a.fatigue>=55)messages.push('Únava družiny: −1 k fyzickým hodům (útok, podražení, prak, páčení).');
 if(f<85&&a.fatigue>=85)messages.push('Družina je vyčerpaná: −2 k fyzickým hodům. Vyhledej ohniště nebo tábořiště.');
 // Count only actions begun at maximum hunger. No health loss while reading menus,
 // resting, or after leaving the dynamic cave. Living characters retain at least 1 HP.
 if(h>=100){
  a.starvationTicks++;
  if(a.starvationTicks>=STARVATION_INTERVAL){
   a.starvationTicks=0;
   let damage=false;
   for(const m of Object.values(s.party))if(m.hp>1){m.hp--;damage=true;}
   if(damage)messages.push('Hladovění vyčerpává družinu (−1 HP každému, kdo má více než 1 HP).');
  }
 }else a.starvationTicks=0;
 // Thirst wears the party down the same way, on its own count.
 if(t>=100){
  a.parched=(a.parched??0)+1;
  if(a.parched>=STARVATION_INTERVAL){
   delete a.parched;
   let damage=false;
   for(const m of Object.values(s.party))if(m.hp>1){m.hp--;damage=true;}
   if(damage)messages.push('Žízeň vyčerpává družinu (−1 HP každému, kdo má více než 1 HP).');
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
