/** Winter Garden (Hibernaculum): five oak troughs under the tall south windows of the corridor
 * between the kitchen and the refectory. Pure data and rules; no rendering, no DOM.
 * Herb ids are the crop ids of Scriptorium's GardenSystem, so the troughs can be linked later. */
export const HERBS={
  chamomile:{label:'Heřmánek',days:3},
  herb_blue:{label:'Levandule',days:6},
  sage:{label:'Šalvěj',days:6},
  yarrow:{label:'Řebříček',days:1.5},
  plantain:{label:'Jitrocel',days:1.5},
  mint:{label:'Máta',days:1.5},
  thyme:{label:'Tymián',days:3},
  kopr:{label:'Kopr',days:3},
  st_johns_wort:{label:'Třezalka',days:6},
  lemon_balm:{label:'Meduňka',days:3},
  fennel:{label:'Fenykl',days:3},
  wormwood:{label:'Pelyněk',days:6},
  hyssop:{label:'Yzop',days:3},
  herb_red:{label:'Krvavý květ',days:3},
} as const;
export type HerbId=keyof typeof HERBS;
export const HERB_IDS=Object.keys(HERBS) as HerbId[];
/** Days are Scriptorium's growing times. The local visit has no calendar, so one day passes as one room hour. */
export const GROW_DAY_SECONDS=3600;
export const HERB_YIELD=2;
export const TROUGH_COUNT=5;
export const TROUGH_FIRST_X=7;
export const TROUGH_Y=8;
/** `grow` comes only from Scriptorium: its own growing time in seconds. */
export interface Trough {herb:HerbId|null;wateredAt:number|null;grow?:number}
/** What a bandage can be made of, each with one rag. The salves are in the stores of Scriptorium only. */
export const PREPARATIONS={yarrow:'Řebříček',plantain:'Jitrocel',mast_jitrocelova:'Jitrocelová mast',mast_universalni:'Univerzální mast'} as const;
export type PreparationId=keyof typeof PREPARATIONS;
export const PREPARATION_IDS=Object.keys(PREPARATIONS) as PreparationId[];
/** One bandage per expedition. */
export interface Preparation {done:boolean;rags:number;from:Partial<Record<PreparationId,number>>}
export interface WinterGarden {
  troughs:Trough[];seeds:Partial<Record<HerbId,number>>;herbs:Partial<Record<HerbId,number>>;
  prep?:Preparation;
  /** The troughs of Scriptorium: only shown here, tended there, times by the real clock. `built` is missing until it answers. */
  linked?:true;built?:boolean;
}
export type TroughStage='empty'|'dry'|'sprout'|'growing'|'ripe';

/** `time` is the current room clock: the first troughs are already under way when somebody looks in. */
export function createWinterGarden(time=0):WinterGarden{
  const at=(herb:HerbId,share:number):Trough=>({herb,wateredAt:time-Math.round(growSeconds(herb)*share)});
  return {
    troughs:[at('chamomile',1),at('sage',1),at('herb_blue',.6),at('yarrow',.1),{herb:null,wateredAt:null}],
    seeds:{plantain:2,chamomile:1,mint:1,thyme:1,hyssop:1},herbs:{},prep:{done:false,rags:2,from:{}},
  };
}
/** Waiting for the first answer of Scriptorium. */
export const createLinkedGarden=():WinterGarden=>({troughs:Array.from({length:TROUGH_COUNT},()=>({herb:null,wateredAt:null})),seeds:{},herbs:{},linked:true});
/** The clock the troughs grow by: the room's own, or the real one when they belong to Scriptorium. */
export const gardenTime=(home:{time:number;garden?:WinterGarden})=>home.garden?.linked?Math.floor(Date.now()/1000):home.time;
export const troughGrow=(t:Trough)=>t.grow??(t.herb?growSeconds(t.herb):0);
/** Stock for the bandage: harvested here, or listed by Scriptorium. */
export const preparationStock=(g:WinterGarden,id:PreparationId)=>g.linked?g.prep?.from[id]??0:id==='yarrow'||id==='plantain'?g.herbs[id]??0:0;
export const growSeconds=(herb:HerbId)=>HERBS[herb].days*GROW_DAY_SECONDS;
export function troughIndex(x:number,y:number):number|null{
  const i=x-TROUGH_FIRST_X;
  return y===TROUGH_Y&&i>=0&&i<TROUGH_COUNT?i:null;
}
export const troughReadyIn=(t:Trough,time:number)=>t.herb===null||t.wateredAt===null?0:Math.max(0,t.wateredAt+troughGrow(t)-time);
export function troughStage(t:Trough,time:number):TroughStage{
  if(t.herb===null)return 'empty';
  if(t.wateredAt===null)return 'dry';
  const left=troughReadyIn(t,time)/troughGrow(t);
  return left<=0?'ripe':left>2/3?'sprout':'growing';
}
const STAGE_LABEL:Record<TroughStage,string>={empty:'prázdný',dry:'zaseto, čeká na vodu',sprout:'vzchází',growing:'roste',ripe:'zralý ke sklizni'};
export function troughLabel(t:Trough,time:number):string{
  const stage=troughStage(t,time);
  return t.herb===null?'Truhlík · '+STAGE_LABEL.empty:HERBS[t.herb].label+' · '+(stage==='ripe'?'ke sklizni':STAGE_LABEL[stage]);
}
export type GardenAction={kind:'sow';herb:HerbId}|{kind:'water'}|{kind:'harvest'}|{kind:'prepare';from:PreparationId};
/** Mutates an already cloned garden. Returns the log message, or null when the action is not possible. */
export function tendTrough(g:WinterGarden,index:number,time:number,action:Exclude<GardenAction,{kind:'prepare'}>):string|null{
  const t=g.troughs[index];if(!t)return null;
  const stage=troughStage(t,time);
  if(action.kind==='sow'){
    if(stage!=='empty'||!(g.seeds[action.herb]??0))return null;
    g.seeds[action.herb]!--;g.troughs[index]={herb:action.herb,wateredAt:null};
    return 'Zasel jsi: '+HERBS[action.herb].label+'. Teď ještě zalít.';
  }
  if(action.kind==='water'){
    if(stage!=='dry')return null;
    t.wateredAt=time;return HERBS[t.herb!].label+': zalito, začíná růst.';
  }
  if(stage!=='ripe')return null;
  const herb=t.herb!;
  g.herbs[herb]=(g.herbs[herb]??0)+HERB_YIELD;g.seeds[herb]=(g.seeds[herb]??0)+1;
  g.troughs[index]={herb:null,wateredAt:null};
  return 'Sklizeno: '+HERBS[herb].label+' '+HERB_YIELD+'×, k tomu semínko na další setbu.';
}
/** In a standalone game. Returns false when it cannot be done; the caller puts the bandage in the bag. */
export function prepareBandage(g:WinterGarden,from:PreparationId):boolean{
  if(!g.prep||g.prep.done||g.prep.rags<1||preparationStock(g,from)<1||g.linked)return false;
  g.prep.done=true;g.prep.rags--;g.herbs[from as HerbId]!--;
  return true;
}
const whole=(n:unknown,max=99999)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0?Math.min(n,max):0;
/** What Scriptorium sent is data from another page: only the known shape gets in. */
export function readLinkedGarden(v:unknown):WinterGarden|null{
  const sent=v as {built?:unknown;troughs?:unknown;seeds?:Record<string,unknown>;prep?:{done?:unknown;rags?:unknown;from?:Record<string,unknown>}}|null;
  if(typeof sent!=='object'||sent===null||!Array.isArray(sent.troughs))return null;
  const g=createLinkedGarden(),list=sent.troughs as ({herb?:unknown;since?:unknown;grow?:unknown}|null)[];
  g.built=sent.built===true;
  g.troughs=g.troughs.map((empty,i)=>{
    const t=list[i];
    if(!t||typeof t.herb!=='string'||!Object.hasOwn(HERBS,t.herb))return empty;
    return {herb:t.herb as HerbId,wateredAt:whole(t.since,Number.MAX_SAFE_INTEGER)||null,grow:whole(t.grow,1e8)||1};
  });
  for(const id of HERB_IDS){const n=whole(sent.seeds?.[id]);if(n)g.seeds[id]=n;}
  g.prep={done:sent.prep?.done===true,rags:whole(sent.prep?.rags),from:{}};
  for(const id of PREPARATION_IDS){const n=whole(sent.prep?.from?.[id]);if(n)g.prep.from[id]=n;}
  return g;
}
const validPrep=(v:unknown)=>{
  const p=v as Preparation|null;
  return typeof p==='object'&&p!==null&&typeof p.done==='boolean'&&Number.isSafeInteger(p.rags)&&p.rags>=0&&typeof p.from==='object'&&p.from!==null&&Object.entries(p.from).every(([k,n])=>k in PREPARATIONS&&Number.isSafeInteger(n)&&n>=0);
};
const count=(v:unknown)=>typeof v==='object'&&v!==null&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>k in HERBS&&Number.isSafeInteger(n)&&(n as number)>=0);
export function validWinterGarden(v:unknown):v is WinterGarden{
  if(typeof v!=='object'||v===null)return false;
  const g=v as WinterGarden;
  return Array.isArray(g.troughs)&&g.troughs.length===TROUGH_COUNT&&g.troughs.every(t=>typeof t==='object'&&t!==null&&(t.herb===null?t.wateredAt===null:Object.hasOwn(HERBS,t.herb)&&(t.wateredAt===null||Number.isSafeInteger(t.wateredAt))&&(t.grow===undefined||Number.isSafeInteger(t.grow)&&t.grow>0)))&&count(g.seeds)&&count(g.herbs)&&(g.prep===undefined||validPrep(g.prep));
}
