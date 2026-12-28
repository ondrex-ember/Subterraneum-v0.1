/** The six people who give work: two of each party, drawn from the world's seed, so
 * they stay the same for a whole cave. All of them are fiction. */
import {hash32,rng32} from '../world/coords';
import type {CzNoun,FactionId} from './questTypes';

export interface QuestActor{id:string;faction:FactionId;name:CzNoun;}

export const FACTION_NAMES:Readonly<Record<FactionId,string>>={guild:'Cech kopáčů',chapel:'Strážci Scriptoria',smugglers:'Táboroví hledači'};
/** Short forms for the line about reputation. */
export const FACTION_SHORT:Readonly<Record<FactionId,string>>={guild:'Cech',chapel:'Scriptorium',smugglers:'Hledači'};

const person=(gender:'ma'|'f',nom:string,gen:string,dat:string,acc:string,loc:string,ins:string):CzNoun=>
  ({nom,gen,dat,acc,loc,ins,gender,in:`u ${gen}`,to:`k ${dat}`});

const POOLS:Readonly<Record<FactionId,readonly CzNoun[]>>={
  guild:[
    person('ma','mistr Vavřinec','mistra Vavřince','mistru Vavřinci','mistra Vavřince','mistru Vavřinci','mistrem Vavřincem'),
    person('f','kopáčka Běta','kopáčky Běty','kopáčce Bětě','kopáčku Bětu','kopáčce Bětě','kopáčkou Bětou'),
    person('ma','starý Matěj','starého Matěje','starému Matějovi','starého Matěje','starém Matějovi','starým Matějem'),
    person('f','tesařka Dorota','tesařky Doroty','tesařce Dorotě','tesařku Dorotu','tesařce Dorotě','tesařkou Dorotou'),
  ],
  chapel:[
    person('ma','bratr Prokop','bratra Prokopa','bratru Prokopovi','bratra Prokopa','bratru Prokopovi','bratrem Prokopem'),
    person('f','sestra Anežka','sestry Anežky','sestře Anežce','sestru Anežku','sestře Anežce','sestrou Anežkou'),
    person('ma','písař Jáchym','písaře Jáchyma','písaři Jáchymovi','písaře Jáchyma','písaři Jáchymovi','písařem Jáchymem'),
    person('f','knihovnice Ludmila','knihovnice Ludmily','knihovnici Ludmile','knihovnici Ludmilu','knihovnici Ludmile','knihovnicí Ludmilou'),
  ],
  smugglers:[
    person('ma','překupník Šimon','překupníka Šimona','překupníkovi Šimonovi','překupníka Šimona','překupníkovi Šimonovi','překupníkem Šimonem'),
    person('f','zrzavá Ruta','zrzavé Ruty','zrzavé Rutě','zrzavou Rutu','zrzavé Rutě','zrzavou Rutou'),
    person('ma','jednooký Vít','jednookého Víta','jednookému Vítovi','jednookého Víta','jednookém Vítovi','jednookým Vítem'),
    person('f','hledačka Johana','hledačky Johany','hledačce Johaně','hledačku Johanu','hledačce Johaně','hledačkou Johanou'),
  ],
};
const FACTIONS:readonly FactionId[]=['guild','chapel','smugglers'];

export function actorsOf(seed:number):QuestActor[]{
  return FACTIONS.flatMap((faction,f)=>{
    const random=rng32(hash32(seed,f,0x61637472)),pool=[...POOLS[faction]];
    return [0,1].map(i=>({id:`${faction}_${i}`,faction,name:pool.splice(Math.floor(random()*pool.length),1)[0]}));
  });
}
/** Which of the two asks this time. */
export const actorFor=(seed:number,faction:FactionId,serial:number):QuestActor=>actorsOf(seed).filter(a=>a.faction===faction)[hash32(seed,serial,0x61736b)%2];
export const actorById=(seed:number,id:string|undefined):QuestActor|undefined=>id?actorsOf(seed).find(a=>a.id===id):undefined;
