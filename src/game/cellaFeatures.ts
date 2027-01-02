/** GOLDEN (docs/CELLA-FUNKCE.md): everything the Cella has, in one list, and what of it the public gets.
 * The public list lives in src/maps/cella-public.json and changes only by a commit. Pure: no storage, no game state. */
import published from '../maps/cella-public.json';
import type {CellaFreeId,CellaPropId,CellaWallId} from './cellaLayout';
import type {FloorMap} from './types';

export const CELLA_GROUPS=['Nábytek a zařízení','Výbava','Knihy','Formule'] as const;
type Group=typeof CELLA_GROUPS[number];
interface Spec{group:Group;label:string;note?:string;
 /** Stations of the Cella layout this one draws and makes usable. */
 wall?:readonly CellaWallId[];
 free?:CellaFreeId;
 /** Pieces added in the Cella editor. */
 props?:readonly CellaPropId[];
 /** A piece of the Cella library. */
 book?:string;
 /** Without that one this one has no place. */
 needs?:string}

const SPECS={
 desk:{group:'Nábytek a zařízení',label:'Psací stůl s Deníkem a Knihou zakázek',wall:['desk']},
 trips:{group:'Nábytek a zařízení',label:'Zkušební cesty ze stolu',note:'Vydat se a Cvičiště pohybu, na heslo',needs:'desk'},
 bed:{group:'Nábytek a zařízení',label:'Postel',wall:['bed']},
 washstand:{group:'Nábytek a zařízení',label:'Umyvadlo',wall:['washstand']},
 chest:{group:'Nábytek a zařízení',label:'Truhla',wall:['chest']},
 stove:{group:'Nábytek a zařízení',label:'Kachlová kamna s košem',wall:['stove']},
 tray:{group:'Nábytek a zařízení',label:'Stůl s jídlem',wall:['tray']},
 cabinet:{group:'Nábytek a zařízení',label:'Skříňka',wall:['cabinet']},
 armchair:{group:'Nábytek a zařízení',label:'Gotické křeslo',props:['armchair']},
 bigTable:{group:'Nábytek a zařízení',label:'Velký trámový stůl',props:['bigTable']},
 model:{group:'Nábytek a zařízení',label:'Živý model kláštera na stole',note:'z křesla klávesou F',needs:'bigTable'},
 clothes:{group:'Nábytek a zařízení',label:'Věšák s oděvy',wall:['clothes']},
 rug:{group:'Nábytek a zařízení',label:'Tkaný běhoun',free:'rug'},
 chandelier:{group:'Nábytek a zařízení',label:'Závěsný svícen',note:'bez něj je v cele šero',free:'chandelier'},
 decor:{group:'Nábytek a zařízení',label:'Drobná výzdoba z editoru',note:'džbán, konvice, byliny a jídlo',props:['jug','pitcher','herbs','bread','cheese','crumbs']},
 axe:{group:'Výbava',label:'Sekera u kamen',note:'stojí u koše, když je skříň na zbraně skrytá',needs:'stove'},
 armory:{group:'Výbava',label:'Skříň na zbraně',wall:['armory']},
 toolCabinet:{group:'Výbava',label:'Skříň na nářadí',note:'krumpáče a louče',wall:['toolCabinet']},
 bookshelf:{group:'Knihy',label:'Knihovničky',wall:['bookshelf0','bookshelf1','bookshelf2']},
 spis:{group:'Knihy',label:'Spis o pavoucích',book:'tractatus_araneis',needs:'bookshelf'},
 mappa:{group:'Knihy',label:'Mapa kláštera',book:'mappa_monasterii',needs:'bookshelf'},
 musca:{group:'Formule',label:'Musca a přátelská moucha'},
 aranea:{group:'Formule',label:'Aranea a přátelský pavouček'},
 vespertilio:{group:'Formule',label:'Vespertilio a přátelský netopýr'},
 monedula:{group:'Formule',label:'Monedula a přátelská kavka'},
} satisfies Record<string,Spec>;

export type CellaFeatureId=keyof typeof SPECS;
export const CELLA_FEATURES:Readonly<Record<CellaFeatureId,Spec>>=SPECS;
export const CELLA_FEATURE_IDS=Object.keys(SPECS) as CellaFeatureId[];
export const isCellaFeature=(v:unknown):v is CellaFeatureId=>typeof v==='string'&&Object.hasOwn(SPECS,v);
/** Part of the room itself, never hidden: the windows with their shutters. */
export const CELLA_ALWAYS=['cellaWindow','roundWindow'] as const;

/** What is not to be there when only `shown` is: the rest, and whatever has lost its place with it. */
export function hiddenBy(shown:readonly CellaFeatureId[]):CellaFeatureId[]{
 return CELLA_FEATURE_IDS.filter(id=>{
  const needs=CELLA_FEATURES[id].needs as CellaFeatureId|undefined;
  return !shown.includes(id)||!!needs&&!shown.includes(needs);
 });
}

export const cellaHas=(map:Pick<FloorMap,'cellaHidden'>|undefined,id:CellaFeatureId):boolean=>!map?.cellaHidden?.includes(id);
/** With the weapons cabinet gone the working axe stands by the stove, or nobody could have firewood. */
export const axeByStove=(map:Pick<FloorMap,'cellaHidden'>|undefined):boolean=>
 !cellaHas(map,'armory')&&cellaHas(map,'axe')&&cellaHas(map,'stove');

type Hidden=readonly string[]|undefined;
const gone=(hidden:Hidden,of:(s:Spec)=>boolean)=>!!hidden?.length&&CELLA_FEATURE_IDS.some(id=>hidden.includes(id)&&of(CELLA_FEATURES[id]));
export const wallShown=(hidden:Hidden,id:CellaWallId):boolean=>!gone(hidden,s=>!!s.wall?.includes(id));
export const freeShown=(hidden:Hidden,id:CellaFreeId):boolean=>!gone(hidden,s=>s.free===id);
export const propShown=(hidden:Hidden,asset:CellaPropId):boolean=>!gone(hidden,s=>!!s.props?.includes(asset));
export const bookShown=(map:Pick<FloorMap,'cellaHidden'>|undefined,book:string):boolean=>!gone(map?.cellaHidden,s=>s.book===book);

/** The list as a file holds it; null when it is not one. An unknown name is a mistake, not to be passed over. */
export function readCellaList(v:unknown):CellaFeatureId[]|null{
 const o=v as {schemaVersion?:unknown;shown?:unknown}|null;
 if(!o||o.schemaVersion!==1||!Array.isArray(o.shown)||!o.shown.every(isCellaFeature))return null;
 return CELLA_FEATURE_IDS.filter(id=>(o.shown as unknown[]).includes(id));
}
/** The whole content of src/maps/cella-public.json for this choice. */
export const cellaListText=(shown:readonly CellaFeatureId[]):string=>
 JSON.stringify({schemaVersion:1,shown:CELLA_FEATURE_IDS.filter(id=>shown.includes(id))},null,1)+'\n';

/** What the public gets, as committed. */
export const PUBLIC_CELLA:readonly CellaFeatureId[]=readCellaList(published)??[];
/** What the public game does not have. The formulas are held back everywhere, not only in the room. */
export const PUBLIC_HIDDEN:readonly CellaFeatureId[]=hiddenBy(PUBLIC_CELLA);
