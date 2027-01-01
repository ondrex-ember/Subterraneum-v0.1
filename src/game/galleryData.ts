import {installPalusGalleryDoor} from './palus';
import {createEnemyPreset} from './enemyCatalog';
import {buildFloorFromBlueprint,type StaticFloorBlueprint} from './mapBlueprints';
import {syncConnectors} from './connectors';
import {addInfillBlueprint} from './staticInfill';
import type {DungeonEnemy,Direction,GameState,WorldContainer} from './types';

/** The water galleries under the garden, at the depth of the crypt. The way in is the garden well.
 * They lie exactly under the grounds: square x,y here is plan x-8, y+11 (the core map rule).
 * The floor is made the first time somebody climbs down, so a save that never did stays as it was. */
export const GALLERY=4;
export const GALLERY_PLAN={dx:-8,dy:11} as const;
/** Where the party stands after climbing down: on the ledge under the rungs, looking into the gallery. */
export const GALLERY_ENTRY={x:8,y:1,dir:2 as Direction};

/** What is read above the door of the passage to the church, and what the open cupboard beside it holds. */
export const PASSAGE_NOTE={title:'Chodba ke kostelu',latin:'NONDUM TEMPUS',body:'Chodba vede ke kostelu. Nad otevřenými dveřmi je vytesáno: „Ještě není čas.“'};
export const CABINET_LOOT={id:'nondum_cabinet',label:'Otevřená skříňka vedle dveří',items:[{item:'clavis_nondum_tempus' as const,amount:1}]};

export const GALLERY_BLUEPRINT:StaticFloorBlueprint=addInfillBlueprint({
 id:GALLERY,name:'Studniční chodby',subtitle:'Pod zahradou a rajským dvorem',era:'Klášterní vodní dílo · herní smyšlenka',
 isOutdoors:false,visualTheme:'crypt',wallKind:'wall',
 legend:{U:'hatch_up','~':'water',A:'alcove',I:'inscription',S:'secret_wall'},
 rows:[
  '#################.#####',
  '#######~U~#######.#####',
  '#######~.~#######.#####',
  '########.########.#####',
  '########.########.#####',
  '########.########.#####',
  '########.########.#####',
  '###............##.#####',
  '###.####.#####.##.#####',
  '###.####.#####.##.#####',
  '###.####.#####.##.#####',
  '###.####.#####.##.#####',
  '###.####.#####.##L#####',
  '#.....##.#####.##.#####',
  '#A....S..#####........#',
  '#.....##.#####.####...#',
  '########.#####.########',
  '########.###~~~~~######',
  '########.###~~~~~######',
  '########.###~~~~~######',
  '########.#####.########',
  '########.#####A########',
  '#######################',
  '#######################',
 ],
 tileProps:{
  // The passage north to the crypt; the bar is on this side, towards the well
  '17,12':{barred:true,barFrom:2},
  '6,14':{secretDc:10,note:{title:'Dutě znějící zdivo',body:'Na téhle straně chodby sedí kameny jen nasucho. Za nimi je cítit mouka a plíseň.'}},
  '1,14':{loot:{id:'gallery_kettle',label:'Cellarářův kotlík a zapomenutý bochník',items:[{item:'kettle',amount:1},{item:'bread',amount:1}]}},
  '14,21':{loot:{id:'gallery_cache',label:'Suchý výklenek nad hladinou',items:[{item:'grose',amount:12},{item:'bandage',amount:1}]}},
  // The door NONDUM TEMPUS stands open on the north side of this square, beside it the cupboard with its key
  '8,21':{note:{...PASSAGE_NOTE}},
  '9,20':{loot:{...CABINET_LOOT}},
 },
});

const foe=(species:'giant_rat'|'miner_wraith',x:number,y:number,name?:string):DungeonEnemy=>
 ({...createEnemyPreset(species,GALLERY,x,y,'gallery'),...(name&&{name,subtitle:'Stojí po kolena ve vodě a naslouchá'})});
export const galleryEnemies=():DungeonEnemy[]=>[foe('giant_rat',3,14),foe('miner_wraith',14,19,'Přízrak studnaře')];
export const galleryContainers=():WorldContainer[]=>[{
 id:'body_wellkeeper',kind:'corpse',label:'Tělo: Studnař',
 subtitle:'Kožená zástěra a hák na vědra. Na zdi vedle uhlem: „Šplouchnutí je slyšet daleko. Kdo vodu umlčí, projde.“',
 floor:GALLERY,x:14,y:16,looted:false,
 items:[{id:'body_wellkeeper_0',item:'torch_resin',amount:1},{id:'body_wellkeeper_1',item:'grose',amount:3}],
}];

/** Adds the floor with what lives and lies on it, once. */
export function installGallery(s:Pick<GameState,'floors'|'enemies'|'containers'>):void{
 if(s.floors[GALLERY]){installPalusGalleryDoor(s);return;}
 s.floors={...s.floors,[GALLERY]:buildFloorFromBlueprint(GALLERY_BLUEPRINT)};
 s.enemies=[...s.enemies,...galleryEnemies()];
 s.containers=[...s.containers,...galleryContainers()];
 installPalusGalleryDoor(s);
 syncConnectors(s.floors);
}
