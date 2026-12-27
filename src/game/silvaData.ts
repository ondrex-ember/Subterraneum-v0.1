/** Shared, JSON-safe forest palette. One authored object per tile; collision is
 * the ordinary floor/bush_wall kind, never a second collision system. */
export const SILVA_GROUNDS = [
 {id:'path',label:'Lesní stezka',color:'#73604a'},
 {id:'leaves',label:'Spadané listí',color:'#785039'},
 {id:'needles',label:'Jehličí',color:'#504934'},
 {id:'soil',label:'Vlhká hlína',color:'#504236'},
 {id:'moss',label:'Mech',color:'#556044'},
 {id:'slate',label:'Břidlice a suť',color:'#596263'},
] as const;
export type SilvaGround=typeof SILVA_GROUNDS[number]['id'];
export const SILVA_DENSITIES=['clearing','sparse','dense'] as const;
export type SilvaDensity=typeof SILVA_DENSITIES[number];
type Family='birch'|'beech'|'oak'|'spruce'|'fir'|'stump'|'log'|'rock'|'fern'|'shrub'|'moss'|'fungi'|'root'|'twigs'|'shrine'|'grass';
const asset=(id:string,label:string,family:Family,variant:number,blocking:boolean)=>({id,label,family,variant,blocking});
export const SILVA_ASSETS=[
 asset('birch_young','Bříza · mladá','birch',0,true),asset('birch_tall','Bříza · vzrostlá','birch',1,true),asset('birch_bent','Bříza · pokřivená','birch',2,true),asset('birch_dead','Bříza · mrtvá','birch',3,true),
 asset('beech_young','Buk · mladý','beech',0,true),asset('beech_old','Buk · starý','beech',1,true),asset('beech_giant','Buk · mohutný','beech',2,true),asset('beech_fork','Buk · dvojkmen','beech',3,true),
 asset('beech_arch','Buk · převislé větve','beech',4,true),asset('beech_moss','Buk · prastarý mechový','beech',5,true),
 asset('oak_wide','Dub · rozložitý','oak',0,true),asset('oak_old','Dub · starý','oak',1,true),
 asset('spruce_young','Smrk · mladý','spruce',0,true),asset('spruce_tall','Smrk · vzrostlý','spruce',1,true),asset('fir_young','Jedle · mladá','fir',0,true),asset('fir_tall','Jedle · vzrostlá','fir',1,true),
 asset('stump_birch','Březový pařez','stump',0,true),asset('stump_old','Rozpadlý pařez','stump',1,true),asset('stump_beech','Bukový pařez','stump',2,true),asset('log_birch','Padlá bříza','log',0,true),asset('log_dark','Tlející kmen','log',1,true),asset('log_split','Zlomený kmen','log',2,true),
 asset('rock_slab','Břidlicová deska','rock',0,true),asset('rock_tall','Skalní žebro','rock',1,true),asset('rock_moss','Mechový balvan','rock',2,true),asset('rock_cluster','Skupina balvanů','rock',3,true),asset('rock_flat','Plochý kámen','rock',4,false),asset('rock_rubble','Kamenná suť','rock',5,false),asset('rock_split','Rozštípnutý balvan','rock',6,true),asset('rock_ledge','Skalní výchoz','rock',7,true),
 asset('rock_round','Oblý valoun','rock',8,true),asset('rock_long','Podlouhlý balvan','rock',9,true),asset('rock_boulder','Velký zaoblený balvan','rock',10,true),asset('rock_lying','Ležatá kamenná plotna','rock',11,false),asset('rock_outcrop','Rozsáhlý skalní výchoz','rock',12,true),asset('rock_lichen','Lišejníkové balvany','rock',13,true),
 asset('grass_tuft','Trs lesní trávy','grass',0,false),asset('grass_patch','Lesní tráva · skupina','grass',1,false),
 asset('fern_green','Kapradina · zelená','fern',0,false),asset('fern_dry','Kapradina · suchá','fern',1,false),asset('shrub_bare','Holé křoví','shrub',0,false),asset('shrub_copper','Rezavé křoví','shrub',1,false),asset('moss_pad','Mechový polštář','moss',0,false),asset('moss_rocks','Mech na kameni','moss',1,false),asset('fungi_shelf','Choroše','fungi',0,false),asset('fungi_cluster','Houby v listí','fungi',1,false),
 asset('root_arch','Obnažený kořen','root',0,false),asset('root_tangle','Spleť kořenů','root',1,false),asset('root_dark','Staré kořeny','root',2,false),asset('root_steps','Kořenové schůdky','root',3,false),asset('wayside_shrine','Kamenná boží muka','shrine',0,true),asset('twigs_small','Spadané větvičky','twigs',0,false),asset('twigs_birch','Březové větve','twigs',1,false),asset('twigs_heap','Hromádka větví','twigs',2,false),
] as const;
export type SilvaAsset=typeof SILVA_ASSETS[number];
export interface SilvaTile { ground:SilvaGround; density:SilvaDensity; asset?:string; scale?:number; rotation?:number; seed?:number; pathWidth?:number; pathCurve?:number; bank?:number }
export const silvaAsset=(id:unknown)=>SILVA_ASSETS.find(a=>a.id===id);
export function validSilva(value:unknown):value is SilvaTile {
 if(!value||typeof value!=='object')return false;
 const v=value as SilvaTile;
 return SILVA_GROUNDS.some(g=>g.id===v.ground)&&SILVA_DENSITIES.includes(v.density)&&
  (v.asset===undefined||!!silvaAsset(v.asset))&&
  (v.scale===undefined||Number.isFinite(v.scale)&&v.scale>=.5&&v.scale<=1.5)&&
  (v.rotation===undefined||Number.isFinite(v.rotation)&&v.rotation>=0&&v.rotation<=360)&&
  (v.seed===undefined||Number.isInteger(v.seed)&&v.seed>=0&&v.seed<=65535)&&
  (v.pathWidth===undefined||Number.isFinite(v.pathWidth)&&v.pathWidth>=1&&v.pathWidth<=2.7)&&
  (v.pathCurve===undefined||Number.isFinite(v.pathCurve)&&Math.abs(v.pathCurve)<=.65)&&
  (v.bank===undefined||Number.isFinite(v.bank)&&v.bank>=0&&v.bank<=1.6);
}
export const DEFAULT_SILVA:SilvaTile={ground:'leaves',density:'sparse'};
/** Original map is 9×8; the added 8×8 playable area is south of the entrance.
 * '#' cells are natural barriers, '.' cells are fully walkable. */
export const SILVA_ORIGINAL_ROWS=['#########','###.M.###','##.....##','##.#.#.##','#.....m.#','##.#.#.##','##..H..##','#########'];
export const SILVA_EXTENSION_ROWS=[
 '######.##',
 '##...#.##',
 '#..#...##',
 '#..#...##',
 '###..#.##',
 '#...#..##',
 '#.#....##',
 '##....###',
 '#########',
];
/** y=7 is the shared boundary; y 8..15 are eight fresh rows. */
const placed:Record<string,string>={
 '5,7':'beech_arch','7,7':'beech_moss','1,8':'spruce_tall','2,8':'birch_tall','5,8':'birch_tall','7,8':'beech_arch','8,8':'beech_old',
 '0,9':'beech_fork','1,9':'birch_tall','3,9':'birch_bent','7,9':'fir_tall','8,9':'spruce_young','4,9':'fern_green',
 '0,10':'oak_old','3,10':'beech_moss','8,10':'beech_giant','7,10':'beech_arch','2,10':'moss_pad',
 '1,11':'rock_slab','2,11':'rock_tall','5,11':'rock_moss','7,11':'fir_young','8,11':'spruce_tall','3,11':'rock_flat',
 '0,12':'beech_old','4,12':'wayside_shrine','7,12':'stump_birch','8,12':'fir_tall','2,12':'fungi_cluster','5,12':'twigs_birch',
 '2,13':'log_dark','7,13':'spruce_young','8,13':'beech_fork','4,13':'root_steps','1,13':'fern_dry',
 '1,14':'oak_wide','2,14':'birch_dead','3,14':'rock_ledge','4,14':'beech_giant','5,14':'beech_arch','6,14':'rock_cluster','7,14':'fir_tall','8,14':'log_split',
 '0,15':'rock_tall','1,15':'spruce_tall','2,15':'beech_old','3,15':'fir_tall','4,15':'oak_old','5,15':'beech_fork','6,15':'spruce_tall','7,15':'birch_tall','8,15':'fir_tall',
};
const path=new Set(['6,7','6,8','6,9','5,9','5,10','4,10','4,11','3,11','3,12','6,10','6,11','6,12','5,12','5,13','6,13','4,13','3,13','4,14']);
const legacyPath=new Set(['6,7','6,8','6,9','5,9','5,10','4,10','4,11','3,11','3,12','5,12','5,13','6,13']);
const legacyPlaced:Record<string,string>={'5,7':'birch_young','7,7':'beech_young','7,8':'birch_bent','3,10':'beech_old','7,10':'log_birch','4,12':'rock_split','4,13':'root_tangle','5,14':'spruce_tall'};
export function silvaSampleTile(x:number,y:number,blocked:boolean,legacy=false):SilvaTile{
 const k=x+','+y,n=(x*71+y*131)%65536,onPath=(legacy?legacyPath:path).has(k);
 const ground:SilvaGround=onPath?'path':y>=11&&x<=3?'slate':y>=12&&x>=5?'needles':(n%7===0?'moss':'leaves');
 let asset:string|undefined=(legacy?legacyPlaced[k]:undefined)??placed[k]??(blocked?['birch_young','beech_young','spruce_young','shrub_copper','rock_moss'][n%5]:undefined);
 if(asset&&!blocked&&silvaAsset(asset)?.blocking)asset=undefined;
 const bank=blocked?(.55+(n%7)*.14):onPath?.26:.42;
 return {ground,density:onPath?'clearing':blocked?'dense':'sparse',...(!legacy?{bank}:{}),...(!legacy&&onPath?{pathWidth:y<9?2.45:y<11?1.95:y>=12?1.45:1.75,pathCurve:((n%7)-3)*.17}:{}),...(asset?{asset,scale:.82+(n%5)*.07,rotation:(n*19)%360,seed:n}: {})};
}

/** Weather is presentation only, derived from expedition steps (no new save keys
 * or random rolls). Three long phases repeat and never affect movement/combat. */
export function silvaWeather(steps:number):'calm'|'mist'|'rain'{
 return (['calm','mist','rain'] as const)[Math.floor(Math.max(0,steps)/28)%3];
}


/** Extension of the existing southern border only: a natural monastic tree
 * collection, a wide opening, two side walks and an old specimen beech. */
export const SILVA_ARBORETUM_ROWS=[
 '###...###', // old boundary at y=15, opened only at x=3..5
 '##.....##',
 '#.......#',
 '#.#...#.#',
 '#.......#',
 '#...#...#',
 '#.......#',
 '##.....##',
 '#########',
] as const;
const arboretumPath=new Set([
 '4,15','4,16','3,16','5,16','3,17','5,17','3,18','5,18','3,19','5,19','3,20','5,20','3,21','5,21','3,22','4,22','5,22',
]);
const arboretumAssets:Record<string,string>={
 '0,16':'beech_fork','1,16':'rock_outcrop','7,16':'rock_boulder','8,16':'fir_tall',
 '0,17':'fir_tall','8,17':'birch_bent','1,17':'grass_patch','7,17':'rock_lying',
 '0,18':'oak_old','2,18':'birch_tall','6,18':'fir_tall','8,18':'beech_arch','4,18':'moss_pad',
 '0,19':'rock_long','8,19':'rock_round','2,19':'fern_green','6,19':'grass_patch',
 '0,20':'beech_old','4,20':'beech_moss','8,20':'oak_wide','1,20':'rock_rubble','7,20':'rock_lying',
 '0,21':'spruce_tall','8,21':'beech_fork','2,21':'grass_patch','6,21':'moss_rocks',
 '0,22':'rock_outcrop','1,22':'beech_giant','7,22':'rock_lichen','8,22':'spruce_young',
 '0,23':'rock_ledge','1,23':'oak_wide','2,23':'beech_arch','3,23':'rock_long','4,23':'beech_fork','5,23':'rock_boulder','6,23':'birch_dead','7,23':'fir_tall','8,23':'beech_old',
};
export function silvaArboretumTile(x:number,y:number,blocked:boolean):SilvaTile{
 const k=x+','+y,n=(x*71+y*131)%65536,onPath=arboretumPath.has(k);
 const a=arboretumAssets[k]??(blocked?['birch_young','beech_young','rock_round','spruce_young','beech_old'][n%5]:undefined);
 const asset=a&&(!silvaAsset(a)?.blocking||blocked)?a:undefined;
 const ground:SilvaGround=onPath?'path':blocked&&(x===0||x===8)&&n%3===0?'slate':!blocked&&n%4===0?'moss':n%5===0?'needles':'leaves';
 return {ground,density:blocked?'dense':'clearing',bank:blocked?.38+(n%5)*.11:onPath?.12:.16,...(onPath?{pathWidth:y===15||y===16?2.45:1.75+(n%3)*.13,pathCurve:((n%5)-2)*.13}:{}),...(asset?{asset,scale:blocked?.90+(n%4)*.10:.70+(n%3)*.09,rotation:(n*19)%360,seed:n}:{})};
}
