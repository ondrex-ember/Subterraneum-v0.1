import {spiderEnemy} from './spiderNest';
import {generatedAnimalLoot} from './survivalRecipes';
import type {DungeonEnemy,EnemyIntent,EnemyLook,EnemySpriteId,FloorId,LootEntry} from './types';

/** The only place with the strength of a species. The cave generator, the map editor, crates, the Bestiary
 * and its book all read it from here. Named foes of the static floors (Vít, the wolf of the Morava, the censer
 * wraith) are people of their own and keep their numbers in static-floors.json.
 * `depth` is the distance from the authored cave; it matters only to species that live down there. */
export type SpeciesId='giant_rat'|'giant_snake'|'giant_toad'|'spiderling'|'spider_mother'|'wolf'|'cave_dog'|'smuggler'|'miner'|'wraith'|'miner_wraith'|'fire_guardian'|'fire_guardian_olda'|'stone_giant'|'giant_fly'|'bat'|'giant_bat'|'jackdaw'|'giant_jackdaw';
type Strength=Pick<DungeonEnemy,'name'|'subtitle'|'hp'|'ac'|'atkBonus'|'xpReward'|'loot'|'dnd'|'intents'>;
export interface Species{
 id:SpeciesId;
 label:string;
 sprite:EnemySpriteId;
 /** Drawn as something else than its rules say; the cave does this by itself, elsewhere it has to be asked for. */
 look?:EnemyLook;
 badge:string; color:string;
 /** What the book in the Bestiary says about it. Describes this game, not zoology. */
 lore:string;
 strength:(depth:number)=>Strength;
}
/** What the editor and the crates take: the third circle of rooms around the authored cave. */
export const USUAL_DEPTH=3;

const beastSenses={int:2,mou:10,cha:5};
const animal=(p:{name:string;subtitle:string;hp:number;ac:number;atk:number;sil:number;obr:number;odo:number;morale:number;quick:string;heavy:string},sprite:EnemySpriteId)=>(depth:number):Strength=>({
 name:p.name,subtitle:p.subtitle,hp:p.hp+Math.min(8,depth),ac:p.ac,atkBonus:p.atk,xpReward:0,loot:generatedAnimalLoot(sprite),
 dnd:{archetype:'beast',abilities:{sil:p.sil,obr:p.obr,odo:p.odo,...beastSenses},moraleDc:p.morale,fleeHpRatio:.25,resistances:[],vulnerabilities:[]},
 intents:[
  {kind:'quick',label:p.quick,damageRange:[2,4],detail:'Rychlý útok zblízka'},
  {kind:'heavy',label:p.heavy,damageRange:[3,5],detail:'Kryj družinu'},
 ],
});
/** Guards of the generated rooms: a man, a dog or a ghost, all of the same strength. */
const caveGuard=(archetype:'humanoid'|'beast'|'undead',name:string,subtitle:string)=>(depth:number):Strength=>{
 const beast=archetype==='beast',undead=archetype==='undead',sprite=beast?'wolf':undead?'wraith':'smuggler';
 return {name,subtitle,hp:12+Math.min(18,depth*2),ac:10+Math.min(4,depth),atkBonus:1+Math.min(3,depth),xpReward:10,loot:generatedAnimalLoot(sprite),
  dnd:{archetype,abilities:{sil:12,obr:12,odo:12,int:beast?3:9,mou:10,cha:8},moraleDc:11,fleeHpRatio:.25,resistances:undead?['steel']:[],vulnerabilities:undead?['sacred']:[]},
  intents:[
   {kind:'quick',label:beast?'Kousnutí':'Výpad',damageRange:[2,4],detail:'Rychlý útok'},
   {kind:undead?'drain_light':'heavy',label:undead?'Pohlcení světla':beast?'Skok šelmy':'Těžký úder',damageRange:[3,5],detail:'Kryj družinu'},
  ]};
};
const fireGuardian=(depth:number):Strength=>({
 name:'Ohnivý strážce',subtitle:'Prokleté brnění opuštěné kovárny',hp:24+Math.min(8,depth),ac:13,atkBonus:3,xpReward:10,
 loot:[{item:'ember_coal',amount:1},{item:'charred_wood',amount:1}],
 dnd:{archetype:'undead',abilities:{sil:15,obr:10,odo:14,int:13,mou:12,cha:8},moraleDc:11,fleeHpRatio:0,resistances:['fire'],vulnerabilities:[]},
 intents:[
  {kind:'quick',label:'Úder rozpáleným kladivem',damageRange:[3,5],detail:'Krátký výpad těžkým kladivem'},
  {kind:'heavy',label:'Žhavý úder',damageRange:[4,7],detail:'Nápřah nad hlavou — kryj družinu nebo ho přeruš',disruptable:true},
 ],
});
const spider=(sprite:'spider_mother'|'spiderling')=>():Strength=>{const {name,subtitle,hp,ac,atkBonus,xpReward,loot,dnd,intents}=spiderEnemy(sprite,'',1,0,0);return {name,subtitle,hp,ac,atkBonus,xpReward,loot,dnd,intents};};
const fixed=(s:Strength)=>()=>s;
const grose=(amount:number):LootEntry=>({item:'grose',amount});
const heavy=(label:string,damageRange:[number,number],detail:string):EnemyIntent=>({kind:'heavy',label,damageRange,detail,disruptable:true});

const LIST:Species[]=[
 {id:'giant_rat',label:'Velká krysa',sprite:'giant_rat',badge:'K',color:'#b08e6b',
  lore:'Žije v šachtách a kostnicích. Když ji zraníš, přivolá další, které ji slyší.',
  strength:animal({name:'Velká krysa',subtitle:'Obrovský podzemní hlodavec',hp:11,ac:12,atk:3,sil:10,obr:15,odo:10,morale:10,quick:'Kousnutí',heavy:'Prudký výpad'},'giant_rat')},
 {id:'giant_snake',label:'Velký had',sprite:'giant_snake',badge:'Z',color:'#70a868',
  lore:'Leží stočený a čeká. Kdo nemá dost Postřehu, toho překvapí.',
  strength:animal({name:'Velký had',subtitle:'Had z temných puklin',hp:16,ac:13,atk:3,sil:13,obr:15,odo:12,morale:11,quick:'Bleskové kousnutí',heavy:'Útok ze svinutí'},'giant_snake')},
 {id:'giant_toad',label:'Velká ropucha',sprite:'giant_toad',badge:'R',color:'#6b9e8a',
  lore:'Drží se u vody. Pomalá, ale vydrží nejvíc ze všech jeskynních zvířat.',
  strength:animal({name:'Velká ropucha',subtitle:'Obyvatel mokrých dutin',hp:21,ac:10,atk:2,sil:15,obr:8,odo:15,morale:12,quick:'Výpad tlamou',heavy:'Mohutný skok'},'giant_toad')},
 {id:'spiderling',label:'Mladý pavouk',sprite:'spiderling',badge:'A',color:'#c34b35',lore:'Sám neškodí, v hnízdě jich útočí několik najednou.',strength:spider('spiderling')},
 {id:'spider_mother',label:'Pavoučí matka',sprite:'spider_mother',badge:'M',color:'#b5a28c',lore:'Neodejde od kokonu. Sáhni na mládě a rozzuří se.',strength:spider('spider_mother')},
 {id:'wolf',label:'Vlk',sprite:'wolf',badge:'V',color:'#9aa8b8',lore:'Zavrčí, a příští skok bude silnější. Ohně se bojí a raněný prchá.',
  strength:fixed({name:'Vlk z moravské nivy',subtitle:'Hladový samotář',hp:44,ac:13,atkBonus:7,xpReward:70,loot:[grose(6),{item:'bandage',amount:1}],
   dnd:{archetype:'beast',abilities:{sil:14,obr:15,odo:12,int:2,mou:10,cha:6},moraleDc:12,fleeHpRatio:.35,resistances:[],vulnerabilities:['fire'],traitLabel:'Bojí se ohně · Při zranění prchá'},
   intents:[{kind:'howl',label:'Tiché zavrčení · chystá skok',damageRange:[5,8],detail:'−8 Klidu · posílí další útok',calmLoss:8,saveDc:11,empowersNextAttack:true},heavy('Skok po hrdle',[11,17],'Prudký výpad')]})},
 {id:'cave_dog',label:'Podzemní pes',sprite:'wolf',look:'cave_dog',badge:'D',color:'#756650',lore:'Zdivočel v puklinách pod kryptou. Na rozdíl od vlka se ohně nebojí.',strength:caveGuard('beast','Zdivočelý podzemní pes','Šelma z temných puklin')},
 {id:'smuggler',label:'Pašerák',sprite:'smuggler',badge:'P',color:'#d47948',lore:'Míří na slabšího z družiny. Raněný je ochotný jednat.',
  strength:fixed({name:'Sklepní pašerák',subtitle:'Ozbrojený narušitel',hp:50,ac:12,atkBonus:6,xpReward:65,loot:[grose(12),{item:'bread',amount:1}],
   dnd:{archetype:'humanoid',abilities:{sil:13,obr:14,odo:12,int:10,mou:9,cha:11},moraleDc:12,fleeHpRatio:.4,resistances:[],vulnerabilities:[],traitLabel:'Vyjednávání · Míří na slabšího'},
   intents:[heavy('Napřahuje okovaný cep',[9,15],'Těžký úder'),{kind:'quick',label:'Rychlý výpad dýkou',damageRange:[6,11],detail:'Míří na slabšího člena',targetsWeakest:true}]})},
 {id:'miner',label:'Kopáč',sprite:'smuggler',look:'miner',badge:'H',color:'#897157',lore:'Zabloudil a nikomu nevěří. Dá se s ním mluvit.',strength:caveGuard('humanoid','Zbloudilý kopáč','Obyvatel podzemí')},
 {id:'wraith',label:'Přízrak',sprite:'wraith',badge:'W',color:'#9c7ce3',lore:'Ocel mu skoro neublíží, modlitba ano. Bere Klid a míří na slabšího.',
  strength:fixed({name:'Přízrak krypty',subtitle:'Bloudící stín',hp:62,ac:13,atkBonus:7,xpReward:95,loot:[grose(12)],
   dnd:{archetype:'undead',abilities:{sil:12,obr:13,odo:14,int:13,mou:12,cha:14},moraleDc:11,fleeHpRatio:.25,resistances:['steel'],vulnerabilities:['sacred'],traitLabel:'Odolnost: Ocel · Slabina: Modlitba'},
   intents:[{kind:'curse',label:'Šeptající chlad krypty',damageRange:[6,11],detail:'míří na Písaře · −12 Klidu',calmLoss:12,saveDc:13,targetsWeakest:true},heavy('Úder žhnoucím řetězem',[12,18],'Silná rána')]})},
 {id:'miner_wraith',label:'Přízrak horníka',sprite:'wraith',look:'miner_wraith',badge:'N',color:'#8fa6c9',lore:'Ze světla se stáhne, ve tmě jde po tobě.',strength:caveGuard('undead','Přízrak horníka','Neklidný obyvatel hlubin')},
 {id:'fire_guardian',label:'Ohnivý strážce',sprite:'fire_guardian',badge:'O',color:'#e8663a',lore:'Prázdné brnění z opuštěné kovárny. Oheň ho neraní, těžký úder jde přerušit.',strength:fireGuardian},
 {id:'fire_guardian_olda',label:'Ohnivý strážce (Olda)',sprite:'fire_guardian',look:'fire_guardian_olda',badge:'Q',color:'#c9502c',lore:'Strážce první kovárny, jak ho nakreslil Olda.',strength:fireGuardian},
 {id:'stone_giant',label:'Kamenný obr',sprite:'stone_giant',badge:'G',color:'#9b917c',lore:'Prastarý kamenný obyvatel vysokých dómů. Neútočí, dokud jej nenapadneš. Neopouští svou skalní síň.',
  strength:fixed({name:'Kamenný obr',subtitle:'Prastarý strážce skal',hp:80,ac:15,atkBonus:6,xpReward:85,loot:[],
   dnd:{archetype:'undead',abilities:{sil:22,obr:6,odo:20,int:8,mou:13,cha:6},moraleDc:20,fleeHpRatio:0,resistances:[],vulnerabilities:[],traitLabel:'Neutrální · brání se až po útoku'},
   intents:[heavy('Kamenná pěst',[8,13],'Pomalý mohutný nápřah'),heavy('Úder oběma pažemi',[10,16],'Ustup z dosahu')]})},
 {id:'giant_fly',label:'Jeskynní moucha',sprite:'giant_fly',badge:'F',color:'#9c9573',
  lore:'Musca cavernalis. Obří moucha s rychlými výpady, slabým zrakem do dálky a citlivostí na pohyb. Lze ji ovládnout formulí Musca, dokud o družině neví.',
  strength:fixed({name:'Jeskynní moucha',subtitle:'Musca cavernalis · rychlý létající hmyz',hp:10,ac:14,atkBonus:3,xpReward:8,loot:[],
   dnd:{archetype:'beast',abilities:{sil:5,obr:19,odo:7,int:1,mou:13,cha:3},moraleDc:9,fleeHpRatio:.2,resistances:[],vulnerabilities:['fire'],traitLabel:'Rychlý let · Slabina: oheň · Musca'},
   intents:[{kind:'quick',label:'Bodnutí sosákem',damageRange:[2,4],detail:'Krátký rychlý výpad'},heavy('Střemhlavý nálet',[3,5],'Ustup nebo kryj družinu')]})},

 ...(['bat','giant_bat','jackdaw','giant_jackdaw'] as const).map((id):Species=>{
  const bat=id==='bat'||id==='giant_bat',friend=id==='bat'||id==='jackdaw';
  const name=bat?(friend?'Přátelský netopýr':'Obří netopýr'):(friend?'Přátelská kavka':'Obří kavka');
  return {id,sprite:id,label:name,badge:bat?'V':'M',color:bat?'#887b69':'#75808a',lore:friend?'Přátelský host převtělení.':'Brání se, pokud jej vyrušíš útokem.',
   strength:fixed({name,subtitle:bat?'Vespertilio':'Monedula',hp:bat?(friend?18:45):(friend?25:50),ac:14,atkBonus:friend?0:4,xpReward:friend?0:20,loot:[],
    dnd:{archetype:'beast',abilities:{sil:8,obr:16,odo:12,int:3,mou:15,cha:4},moraleDc:10,fleeHpRatio:.2,resistances:[],vulnerabilities:[],traitLabel:friend?'Přátelský host':'Neutrální do vyrušení'},
    intents:[{kind:'quick',label:bat?'Kousnutí':'Klovnutí',damageRange:friend?[0,0]:bat?[5,8]:[6,10],detail:'Krátký nálet'}]})};
 }),
];
export const ENEMY_SPECIES:readonly SpeciesId[]=LIST.map(s=>s.id);
const BY_ID=Object.fromEntries(LIST.map(s=>[s.id,s])) as Record<SpeciesId,Species>;
export const isSpecies=(id:unknown):id is SpeciesId=>typeof id==='string'&&Object.hasOwn(BY_ID,id);
export const speciesOf=(id:SpeciesId):Species=>BY_ID[id];
/** The species a placed enemy is drawn as; its own name and numbers may have been changed in the editor. */
export const speciesOfEnemy=(e:Pick<DungeonEnemy,'sprite'|'look'>):Species=>BY_ID[(e.look??e.sprite) as SpeciesId];
export const speciesStrength=(id:SpeciesId,depth=USUAL_DEPTH):Strength=>structuredClone(BY_ID[id].strength(depth));

export function createEnemyPreset(id:SpeciesId,floor:FloorId,x:number,y:number,suffix:string):DungeonEnemy{
 const {sprite,look}=BY_ID[id],s=speciesStrength(id),enemyId=`${id}_${floor}_${x}_${y}_${suffix}`;
 return {id:enemyId,sprite,...(look&&{look}),floor,x,y,...s,maxHp:s.hp,conditions:[],conditionDurations:{},intentIndex:0,defeated:false,moraleState:'steady',
  ...((sprite==='spider_mother'||sprite==='spiderling')&&{spiderBrood:spiderEnemy(sprite,enemyId,floor,x,y).spiderBrood})};
}
