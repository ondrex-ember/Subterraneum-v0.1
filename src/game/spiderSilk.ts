/** What spiders leave behind: silk, for thread and from the thread a bandage. */
import type {ContainerItem,DungeonEnemy,WorldContainer} from './types';
import {TONIC} from './tonic';

/** Decided by the author on 28. 12. 2026: a young one now and then, the mother and her nest always. */
export const SILK={youngPercent:35,mother:3,nest:4} as const;
type Roll=(sides:number)=>number;

const web=(id:string,amount:number):ContainerItem=>({id,item:'spider_web',amount});

/** The container a killed spider leaves, or null. The nest can be searched once nobody guards it,
 * so its silk lies in the cocoon together with what the mother leaves. */
export function silkOf(spider:DungeonEnemy,roll:Roll,vial=false):WorldContainer|null{
 const base={id:`box_${spider.id}`,floor:spider.floor,looted:false,sourceEnemyId:spider.id};
 if(spider.sprite==='spider_mother'){
  const home=spider.spiderBrood;
  return {...base,kind:'cocoon',label:'Kokon pavoučí matky',
   subtitle:vial?'V hedvábí uvízla lahvička. Komu patřila, se už nedozvíte.':'Husté hedvábí, ze kterého jde spříst vlákno.',
   x:home?.homeX??spider.x,y:home?.homeY??spider.y,
   items:[...(vial?[{id:`${spider.id}_${TONIC}`,item:TONIC,amount:1}]:[]),
    web(`${spider.id}_web`,roll(SILK.mother)),web(`${spider.id}_nest`,roll(SILK.nest))]};
 }
 if(roll(100)>SILK.youngPercent)return null;
 return {...base,kind:'web',label:'Zbytky pavouka',subtitle:'Mezi nohama zůstalo klubko hedvábí.',x:spider.x,y:spider.y,items:[web(`${spider.id}_web`,1)]};
}
