import type {ItemId} from './itemCatalog';
import type {EnemySpriteId,LootEntry} from './types';

/** Lumen uses distinct torch items with distinct nominal burn lives.
 * The recipe registry is shared by the engine and the party book. */
type Ingredient={item:ItemId;amount:number};
export const SURVIVAL_RECIPES={
 stick:{label:'Opracovat kořen',ingredients:[{item:'cave_root',amount:1}],result:{item:'wooden_stick',amount:1}},
 sling:{label:'Vyrobit prak',ingredients:[{item:'animal_hide',amount:1},{item:'wooden_stick',amount:1}],result:{item:'sling',amount:1}},
 spider_thread:{label:'Spříst vlákno',ingredients:[{item:'spider_web',amount:1}],result:{item:'spider_thread',amount:1}},
 thread_bandage:{label:'Uplést obvaz',ingredients:[{item:'spider_thread',amount:3}],result:{item:'bandage',amount:1}},
 tallow:{label:'Zpracovat tuk na lůj',ingredients:[{item:'animal_fat',amount:1}],result:{item:'tallow',amount:1}},
 resin_torch:{label:'Složit louč (smola)',ingredients:[{item:'wooden_stick',amount:1},{item:'dry_moss',amount:1},{item:'pine_resin',amount:1}],result:{item:'torch_resin',amount:1}},
 simple_torch:{label:'Složit nouzovou louč',ingredients:[{item:'wooden_stick',amount:1},{item:'dry_moss',amount:1}],result:{item:'torch_simple',amount:1}},
 tallow_torch:{label:'Složit louč (lůj)',ingredients:[{item:'wooden_stick',amount:1},{item:'dry_moss',amount:1},{item:'tallow',amount:1}],result:{item:'torch_tallow',amount:1}},
} satisfies Record<string,{label:string;ingredients:Ingredient[];result:Ingredient}>;
export type SurvivalRecipeId=keyof typeof SURVIVAL_RECIPES;
export const SURVIVAL_RECIPE_IDS=Object.keys(SURVIVAL_RECIPES) as SurvivalRecipeId[];

/** Dynamic v2 beasts only. No extra XP or money, no material when spared/fled. */
export function generatedAnimalLoot(sprite:EnemySpriteId):LootEntry[]{
 const n=sprite==='wolf'?2:sprite==='giant_rat'||sprite==='giant_snake'||sprite==='giant_toad'?1:0;
 if(!n)return [];
 return [...(sprite==='giant_toad'?[]:[{item:'animal_fat' as const,amount:n}]),{item:'raw_meat',amount:n},{item:'cave_bone',amount:n},...(sprite==='wolf'||sprite==='giant_rat'?[{item:'animal_hide' as const,amount:n}]:[])];
}
