import type {GameState} from './types';

/** THE LIBRARY. Books, scrolls and maps kept in a container. Read where they stand: nothing goes to the bag.
 * A container is only a list of ids, so a new shelf or the whole library is one more row (docs/KNIHOVNA.md). */
export type LibraryKind='book'|'scroll'|'map';
export interface LibraryPage {heading?:string;text:string}
export interface LibraryItem {id:string;kind:LibraryKind;title:string;latin:string;blurb:string;
 pages?:readonly LibraryPage[];
 /** A map is drawn by the game from its own data, not painted. */
 map?:'monastery';
 /** What studying it gives: the second step of the spider formula. */
 study?:'aranea'}

export const LIBRARY_KIND:Record<LibraryKind,string>={book:'Kniha',scroll:'Svitek',map:'Mapa'};

export const LIBRARY:readonly LibraryItem[]=[
 {id:'tractatus_araneis',kind:'book',title:'Tractatus de Araneis et Noctis Filis',latin:'DE ARANEIS',study:'aranea',
  blurb:'Vazba z tmavé jilmové kůry, spony ze zčernalého stříbra. V rozích místo iluminací jemné sítě šedým inkoustem.',
  pages:[
   {heading:'Secundo folio',text:'„…et filum nigrum in tenebris texit…“ (…a černou nit v temnotě spřádá…). Přepis ztracených zpěvů, který pořídil neznámý irský misionář.'},
   {heading:'I. Strážci prahu',text:'Staří druidové neměli pavouka za nečistého, nýbrž za mistra ticha a míry. Síť napjatá v posvátném dubu za ranní rosy byla zrcadlem nebeských kruhů. Kdo přečetl chvění vláken, když nevál vítr, zaslechl hlasy předků.'},
   {heading:'II. Ritus Roris Argenti',text:'Jen za novu. Rosa ze sítí lesních křižáků do měděné misky, k ní drcený blín a popel z jmelí: Aqua Textoris, voda tkalce. Kdo si ji nakape na víčka, vidí vlákna, jež pojí živé s jejich blízkým koncem.'},
   {heading:'III. Sanguis et Sericum',text:'O sešití osudu: živá pavučina na otevřenou ránu zastaví krev a vplete do ní cizí sílu. Okraje těchto listů se někdo pokusil vyškrábat a přepsat žalmy. Starý inkoust prosvítá.'},
  ]},
 {id:'mappa_monasterii',kind:'map',title:'Mapa kláštera sv. Carbuncula',latin:'MAPPA MONASTERII',map:'monastery',
  blurb:'Velký list pergamenu: zdi, dvory, rybníky i to, co teprve čeká na stavbu.'},
];

export const CONTAINERS={cella:['tractatus_araneis','mappa_monasterii']} as const satisfies Record<string,readonly string[]>;
export type ContainerId=keyof typeof CONTAINERS;

export const containerItems=(id:ContainerId):LibraryItem[]=>CONTAINERS[id].map(item=>LIBRARY.find(i=>i.id===item)!);
export const studied=(s:Pick<GameState,'aranea'>,item:LibraryItem)=>item.study==='aranea'&&s.aranea===2;
