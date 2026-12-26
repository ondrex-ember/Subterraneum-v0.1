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
export interface Trough {herb:HerbId|null;wateredAt:number|null}
export interface WinterGarden {troughs:Trough[];seeds:Partial<Record<HerbId,number>>;herbs:Partial<Record<HerbId,number>>}
export type TroughStage='empty'|'dry'|'sprout'|'growing'|'ripe';

/** `time` is the current room clock: the first troughs are already under way when somebody looks in. */
export function createWinterGarden(time=0):WinterGarden{
  const at=(herb:HerbId,share:number):Trough=>({herb,wateredAt:time-Math.round(growSeconds(herb)*share)});
  return {
    troughs:[at('chamomile',1),at('sage',1),at('herb_blue',.6),at('yarrow',.1),{herb:null,wateredAt:null}],
    seeds:{plantain:2,chamomile:1,mint:1,thyme:1,hyssop:1},herbs:{},
  };
}
export const growSeconds=(herb:HerbId)=>HERBS[herb].days*GROW_DAY_SECONDS;
export function troughIndex(x:number,y:number):number|null{
  const i=x-TROUGH_FIRST_X;
  return y===TROUGH_Y&&i>=0&&i<TROUGH_COUNT?i:null;
}
export const troughReadyIn=(t:Trough,time:number)=>t.herb===null||t.wateredAt===null?0:Math.max(0,t.wateredAt+growSeconds(t.herb)-time);
export function troughStage(t:Trough,time:number):TroughStage{
  if(t.herb===null)return 'empty';
  if(t.wateredAt===null)return 'dry';
  const left=troughReadyIn(t,time)/growSeconds(t.herb);
  return left<=0?'ripe':left>2/3?'sprout':'growing';
}
const STAGE_LABEL:Record<TroughStage,string>={empty:'prázdný',dry:'zaseto, čeká na vodu',sprout:'vzchází',growing:'roste',ripe:'zralý ke sklizni'};
export function troughLabel(t:Trough,time:number):string{
  const stage=troughStage(t,time);
  return t.herb===null?'Truhlík · '+STAGE_LABEL.empty:HERBS[t.herb].label+' · '+(stage==='ripe'?'ke sklizni':STAGE_LABEL[stage]);
}
export type GardenAction={kind:'sow';herb:HerbId}|{kind:'water'}|{kind:'harvest'};
/** Mutates an already cloned garden. Returns the log message, or null when the action is not possible. */
export function tendTrough(g:WinterGarden,index:number,time:number,action:GardenAction):string|null{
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
const count=(v:unknown)=>typeof v==='object'&&v!==null&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>k in HERBS&&Number.isSafeInteger(n)&&(n as number)>=0);
export function validWinterGarden(v:unknown):v is WinterGarden{
  if(typeof v!=='object'||v===null)return false;
  const g=v as WinterGarden;
  return Array.isArray(g.troughs)&&g.troughs.length===TROUGH_COUNT&&g.troughs.every(t=>typeof t==='object'&&t!==null&&(t.herb===null?t.wateredAt===null:Object.hasOwn(HERBS,t.herb)&&(t.wateredAt===null||Number.isSafeInteger(t.wateredAt))))&&count(g.seeds)&&count(g.herbs);
}
