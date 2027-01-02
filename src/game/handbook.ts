/** "Základy" in the Journal: what a player needs to know to get on. Numbers come from the rules themselves.
 * A page about a closed part of the game is left out of the public edition. Card: docs/ZAKLADY.md. */
import {PUBLIC_EDITION,PUBLIC_OPEN,type Area} from './edition';
import {BAG_PLACES,QUICK_SLOTS} from './inventory';
import {BASKET_LOGS,LOG_SECONDS,STOVE_LOGS} from './stove';
import {SKIN_SIPS,RAW_CALM} from './water';
import {LOG_YIELD,TINDER_YIELD,WOOD_REGROWS} from './woodcutting';

export interface HandbookPage {id:string;title:string;
 /** All of these must be open for the page to be shown. */
 areas?:readonly Area[];
 lines:readonly string[]}

const HOURS=(seconds:number)=>seconds/3600;

export const HANDBOOK:readonly HandbookPage[]=[
 {id:'controls',title:'Ovládání',lines:[
  'F nebo Enter udělá, co je právě před tebou: otevře dveře, použije věc, nabere vodu.',
  'I otevře batoh, O zakázky. P nebo Esc hru pozastaví, M vypne zvuk.',
  'Na telefonu spustíš akci tlačítkem s jejím názvem, batoh otevře tlačítko Vak a hru pozastaví Pauza.',
 ]},
 {id:'light',title:'Louč a křesadlo',lines:[
  'Bez světla nevidíš cestu. Klávesa T znovu zapálí načatou louč, teprve potom bere novou.',
  'Křesadlo máš v batohu od začátku a neubývá. Zapálit jde i od plamene nebo uhlíků poblíž.',
  'Ve vodě louč nezapálíš. Klávesa Z ji zhasne, na telefonu tlačítko s loučí.',
 ]},
 {id:'bag',title:'Batoh',lines:[
  `Do batohu se vejde ${BAG_PLACES} míst. Stejné věci se skládají na sebe.`,
  `V boji máš po ruce jen to, co visí na opasku: ${QUICK_SLOTS} věci na klávesách 4 a 5. Připrav si je předem v Deníku.`,
 ]},
 {id:'water',title:'Voda',lines:[
  `Měch pojme ${SKIN_SIPS} doušky. Naplníš ho u kamenných mís, studní a pramenů, piješ z Deníku v oddíle Batoh.`,
  `Syrová voda stojí ${RAW_CALM} bodů Klidu. Převařená a svěcená nestojí nic.`,
  'Hlad, žízeň a únava tě tíží jen v hluboké jeskyni.',
 ]},
 {id:'cella',title:'Cela',areas:['house'],lines:[
  'Do cely se chodí z Foculu dveřmi v západní zdi.',
  'Na lůžku si odpočineš: zdraví naplno a k tomu Klid. Plný Klid dají teprve roztopená kamna spolu s krbem ve Foculu.',
  'Na psacím stole leží Deník a Kniha zakázek. Co uložíš do truhly, počká na další výpravu.',
  'Na velkém stole leží model kláštera. Sedni si do křesla a stiskni F (na telefonu „Prohlédnout model“): dá se otočit, přiblížit a u každé stavby se dočteš, jak na tom je.',
 ]},
 {id:'wood',title:'Sekera a dřevo',areas:['house','surface'],lines:[
  'Sekera je v cele ve skříni na zbraně, nebo stojí u kamen. Vezmeš ji do batohu a můžeš ji zase vrátit.',
  'Les je za arboretem, které leží na východ od zahrady. Padlé kmeny najdeš i v západním lese, vchod je na břehu Moravy.',
  `Postav se čelem k padlému kmeni a stiskni F: ${LOG_YIELD} polen. Bez sekery kmen nerozštípeš.`,
  `Troud seškrábneš z hub bez sekery, po ${TINDER_YIELD} kusu.`,
  `Kmen i houby dají znovu po ${WOOD_REGROWS} krocích.`,
 ]},
 {id:'stove',title:'Kamna v cele',areas:['house'],lines:[
  'Stoupni před kamna a stiskni F: dřevo uložíš do koše, naložíš a zatopíš.',
  `Do kamen se vejde ${STOVE_LOGS} polen, do koše ${BASKET_LOGS}. Jedno poleno hoří ${HOURS(LOG_SECONDS)} hodiny.`,
  'K zatopení potřebuješ křesadlo a jeden troud. Hořící louč nestačí.',
  'Čas v kamnech běží, jen když jsi doma.',
 ]},
 {id:'save',title:'Uložení hry',lines:[
  'Hra se ukládá sama do tohoto prohlížeče.',
  'Na jiné zařízení ji přeneseš souborem: stáhneš ho a nahraješ v pauze v záložce Uložení nebo na úvodní obrazovce.',
 ]},
];

export const handbook=(isPublic=PUBLIC_EDITION):readonly HandbookPage[]=>
 HANDBOOK.filter(p=>!isPublic||(p.areas??[]).every(a=>PUBLIC_OPEN.includes(a)));
