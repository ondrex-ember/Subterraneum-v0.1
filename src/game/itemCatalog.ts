import type { EnemyDamageTrait } from './types';
import type { ItemIconName } from '../components/ItemIcon';
import type { WeaponModelId } from './weaponModels';

/** Single registry of everything that can lie in a bag, a body or an equipment slot.
 * `scriptorium: true` = the same ID exists in Scriptorium's ItemsDB.
 * Default texts are English; the game shows `cs`. */
export type ItemCategory = 'weapon' | 'offhand' | 'armor' | 'relic' | 'consumable' | 'quest' | 'material';
export type GearSlot = 'weapon' | 'offhand' | 'armor' | 'relic';
export type MemberId = 'player' | 'havel';
/** Combat action an item performs from a belt slot. */
export type QuickActionId = 'player_smoke' | 'player_bandage' | 'player_torch' | 'player_tonic';

export interface ItemDef {
  category: ItemCategory;
  icon: ItemIconName;
  name: { en: string; cs: string };
  desc: { en: string; cs: string };
  /** Pieces per one place in the bag. */
  stack: number;
  scriptorium?: true;
  /** Expedition-only ingredient; never sent as a new item ID to Scriptorium. */
  localOnly?: true;
  /** Who may wear it. The Scribe sheds no blood, so no blade ever fits his hand. */
  wearers?: MemberId[];
  ac?: number;
  hit?: number;
  damage?: { die: number; bonus: number; type: EnemyDamageTrait };
  guard?: true;
  vul?: number;
  swing?: 'flail' | 'dagger' | 'staff';
  /** Takes both hands: nothing can be held in the other one. */
  twoHanded?: true;
  /** Made by a designer: src/assets/subterraneum/weapons/<model>.vox, see weaponModels.ts. */
  model?: WeaponModelId;
  quick?: QuickActionId;
  usable?: true;
}

const BOTH: MemberId[] = ['player', 'havel'];

export const ITEM_CATALOG = {
  // Quest and material: no place in the bag
  cellar_key: { category: 'quest', icon: 'key', stack: 0, name: { en: 'Grate Key', cs: 'Klíč od mříže' }, desc: { en: 'Opens the forged cellar grate.', cs: 'Odemkne kovanou sklepní mříž.' } },
  bestiary_key: { category: 'quest', icon: 'key', stack: 0, localOnly: true, name: { en: 'Bestiary Key', cs: 'Klíč od Bestiáře' }, desc: { en: 'Opens the Bestiary under the Foculus and all its cages.', cs: 'Odemkne Bestiář pod Foculem i všechny jeho klece.' } },
  clavis_nondum_tempus: { category: 'quest', icon: 'key', stack: 0, localOnly: true, name: { en: 'Nondum Tempus Key', cs: 'Klíč Nondum Tempus' }, desc: { en: 'A small iron key from the cupboard by the door to the church. What it opens is not yet known.', cs: 'Malý železný klíč ze skříňky u dveří ke kostelu. Co otevírá, zatím nevíš.' } },
  forbidden_folio: { category: 'quest', icon: 'folio', stack: 0, name: { en: 'Forbidden Folio', cs: 'Zakázané folium' }, desc: { en: 'A leaf for the Scrinium Abbatis.', cs: 'List pro Scrinium Abbatis.' } },
  antimony: { category: 'quest', icon: 'antimony', stack: 0, scriptorium: true, name: { en: 'Antimony', cs: 'Antimonit' }, desc: { en: 'A heavy, lustrous grey-black ore.', cs: 'Těžká, lesklá šedočerná ruda.' } },

  // Scriptorium tool IDs; provided by expedition launch, never procedurally awarded.
  iron_pickaxe: { category:'quest',icon:'pickaxe',stack:1,scriptorium:true,name:{en:'Iron Pickaxe',cs:'Železný krumpáč'},desc:{en:'Breaks cracked limestone.',cs:'Okamžitě prorazí rozpraskaný vápenec.'} },
  stone_pickaxe: { category:'quest',icon:'pickaxe',stack:1,scriptorium:true,name:{en:'Stone Pickaxe',cs:'Kamenný krumpáč'},desc:{en:'Breaks cracked limestone.',cs:'Okamžitě prorazí rozpraskaný vápenec.'} },
  worn_iron_pickaxe: { category:'quest',icon:'pickaxe',stack:1,scriptorium:true,name:{en:'Worn Pickaxe',cs:'Opotřebený krumpáč'},desc:{en:'Breaks cracked limestone.',cs:'Okamžitě prorazí rozpraskaný vápenec.'} },
  // Materials for assembling a torch inside the dungeon.
  kettle: { category:'quest',icon:'kettle',stack:0,localOnly:true,name:{en:'Kettle',cs:'Kotlík'},desc:{en:'Water boiled in it over a stone hearth no longer unsettles the mind.',cs:'Voda převařená v něm na kamenném ohništi už neubírá Klid.'} },
  ember_coal: { category:'material',icon:'ember_coal',stack:5,localOnly:true,name:{en:'Glowing Ember',cs:'Žhavý uhlík'},desc:{en:'A living ember. Combine with charred wood to make a torch.',cs:'Doutnající uhlík. S ohořelým dřevem z něj složíš louč.'} },
  charred_wood: { category:'material',icon:'charred_wood',stack:5,localOnly:true,name:{en:'Charred Wood',cs:'Ohořelé dřevo'},desc:{en:'A scorched piece of wood for a torch.',cs:'Ohořelý kus dřeva, základ nové louče.'} },
  cave_root: {category:'material',icon:'cave_root',stack:5,localOnly:true,name:{en:'Dry root',cs:'Suchý kořen'},desc:{en:'Trim into one stick.',cs:'Opracuj na jeden klacek pro výrobu louče.'}},
  wooden_stick: {category:'material',icon:'wooden_stick',stack:5,localOnly:true,name:{en:'Wooden stick',cs:'Klacek'},desc:{en:'Torch handle.',cs:'Rukojeť louče. Přidej suchý mech a smolu nebo lůj.'}},
  dry_moss: {category:'material',icon:'dry_moss',stack:5,localOnly:true,name:{en:'Dry moss',cs:'Suchý mech'},desc:{en:'Fibrous torch wick.',cs:'Suchý vláknitý knot pro výrobu louče.'}},
  firewood: {category:'material',icon:'firewood',stack:4,localOnly:true,name:{en:'Firewood',cs:'Dřevo'},desc:{en:'A split log for a stove. Chopped with an axe from a fallen trunk in the forest.',cs:'Naštípané poleno do kamen. Nasekáš ho sekerou z padlého kmene v lese.'}},
  tinder: {category:'material',icon:'tinder',stack:5,localOnly:true,name:{en:'Tinder',cs:'Troud'},desc:{en:'Dried bracket fungus that catches a spark from flint and steel.',cs:'Suchý choroš, který chytne jiskru z křesadla. Seškrábneš ho v lese u hub.'}},
  pine_resin: {category:'material',icon:'pine_resin',stack:5,localOnly:true,name:{en:'Resin',cs:'Pryskyřice'},desc:{en:'Fuel from resinous roots.',cs:'Smolné palivo z kořenů. Použij s mechem a klackem.'}},
  animal_fat: {category:'material',icon:'animal_fat',stack:5,localOnly:true,name:{en:'Animal fat',cs:'Živočišný tuk'},desc:{en:'Process into tallow.',cs:'Zpracuj na lůj v nabídce výroby v jeskyni.'}},
  tallow: {category:'material',icon:'tallow',stack:5,localOnly:true,name:{en:'Tallow',cs:'Lůj'},desc:{en:'Alternative torch fuel.',cs:'Palivo do louče místo pryskyřice.'}},
  raw_meat: {category:'material',icon:'raw_meat',stack:5,localOnly:true,name:{en:'Raw meat',cs:'Syrové maso'},desc:{en:'Cook at a lit hearth.',cs:'Syrové maso. Opeč na hořícím ohništi.'}},
  cave_mushroom: {category:'material',icon:'cave_mushroom',stack:5,localOnly:true,name:{en:'Cave mushroom',cs:'Jeskynní houba'},desc:{en:'A fictional edible cave species. Roast at a lit hearth.',cs:'Jedlý druh z jeskyní Subterry. Opeč jej na ohništi. Po sběru znovu dorůstá.'}},
  cooked_mushrooms: {category:'consumable',icon:'cooked_mushrooms',stack:5,localOnly:true,usable:true,name:{en:'Roasted cave mushrooms',cs:'Pečené houby'},desc:{en:'Reduces Hunger by 24 points; +4 HP, capped at 80% in the dynamic cave.',cs:'Hlad −24 bodů. +4 HP zraněnějšímu, nejvýše do 80 % zdraví.'}},
  cooked_meat: {category:'consumable',icon:'cooked_meat',stack:5,localOnly:true,usable:true,name:{en:'Roasted meat',cs:'Pečené maso'},desc:{en:'+8 HP, up to 80% in the dynamic cave; reduces Hunger by 48 points.',cs:'+8 HP, v dynamické jeskyni nejvýše do 80 % zdraví; Hlad −48 bodů.'}},
  cave_bone: {category:'material',icon:'cave_bone',stack:5,localOnly:true,name:{en:'Bone',cs:'Kost'},desc:{en:'Material for future recipes.',cs:'Materiál pro budoucí výrobu.'}},
  cave_stone: {category:'material',icon:'cave_stone',stack:8,localOnly:true,name:{en:'Stone',cs:'Kámen'},desc:{en:'Four stones turn a fire into a hearth. One stone is one shot of the sling or one throw by hand [Y].',cs:'Čtyři kameny promění oheň v ohniště. Jeden kámen je jeden výstřel z praku nebo jeden hod rukou [Y]; suť se obnovuje po 10–15 krocích.'}},
  animal_hide: {category:'material',icon:'animal_hide',stack:5,localOnly:true,name:{en:'Hide',cs:'Kůže'},desc:{en:'Hide from a cave dog or rat. Craft a sling or camp.',cs:'Kůže ze psa nebo krysy. Na prak a tábořiště.'}},
  spider_web: {category:'material',icon:'spider_web',stack:5,localOnly:true,name:{en:'Cobweb',cs:'Pavučina'},desc:{en:'Silk of a cave spider. Spin it into thread.',cs:'Hedvábí jeskynního pavouka. Spřádá se z něj vlákno.'}},
  spider_thread: {category:'material',icon:'spider_thread',stack:5,localOnly:true,name:{en:'Spider thread',cs:'Pavoučí vlákno'},desc:{en:'Three threads make a bandage.',cs:'Pevné a jemné. Ze tří vláken je jeden obvaz.'}},
  sling: {category:'material',icon:'sling',stack:1,localOnly:true,name:{en:'Staff sling',cs:'Prak'},desc:{en:'A wooden staff sling and leather pouch. Havel fires one stone at a visible enemy 2–4 tiles ahead [R].',cs:'Krátký tyčový prak s koženým vakem. Havel vystřelí jeden kámen na viditelného nepřítele 2–4 pole před družinou [R].'}},
  // Consumables
  flint_steel: {category:'quest',icon:'flint_steel',stack:0,localOnly:true,name:{en:'Flint and steel',cs:'Křesadlo'},desc:{en:'Reusable fire starter.',cs:'Stálá výbava. Znovu zapálí zhasnutou louč, neubývá používáním.'}},
  torch_simple: {category:'consumable',icon:'torch_simple',stack:5,localOnly:true,quick:'player_torch',usable:true,name:{en:'Makeshift torch',cs:'Louč (provizorní)'},desc:{en:'100 standard steps, dimmer fire.',cs:'100 běžných kroků. Slabší svit, nouzová louč.'}},
  torch_tallow: {category:'consumable',icon:'torch_tallow',stack:5,localOnly:true,quick:'player_torch',usable:true,name:{en:'Tallow torch',cs:'Louč (lojová)'},desc:{en:'130 standard steps, steady glow.',cs:'130 běžných kroků. Klidnější, méně oslnivé světlo.'}},
  torch_ember: {category:'consumable',icon:'torch_ember',stack:5,localOnly:true,quick:'player_torch',usable:true,name:{en:'Guardian torch',cs:'Louč strážce'},desc:{en:'180 standard steps, fiery glow.',cs:'180 běžných kroků. Žhavý dar Ohnivého strážce.'}},
  torch_resin: { category: 'consumable', icon: 'torch', stack: 5, scriptorium: true, quick: 'player_torch', usable: true, name: { en: 'Torch (resin)', cs: 'Louč (smolná)' }, desc: { en: '150 standard steps. A new torch restores Calm.', cs: '150 běžných kroků. Čerstvá louč obnoví 10 Klidu.' } },
  bandage: { category: 'consumable', icon: 'bandage', stack: 5, quick: 'player_bandage', usable: true, name: { en: 'Herbal Bandage', cs: 'Bylinný obvaz' }, desc: { en: 'Heals the more wounded one; in a fight it gets the fallen mercenary back on his feet.', cs: 'Ošetří zraněnějšího; v boji postaví padlého žoldnéře na nohy.' } },
  stamina_tonic: { category: 'consumable', icon: 'tonic', stack: 5, scriptorium: true, quick: 'player_tonic', usable: true, name: { en: 'Stamina Tonic', cs: 'Tonikum síly' }, desc: { en: '+30 HP to the more wounded one, in a fight from the belt. It does not raise the fallen.', cs: '+30 HP zraněnějšímu, v boji z opasku. Padlého na nohy nepostaví.' } },
  smoke_pellet: { category: 'consumable', icon: 'smoke', stack: 5, quick: 'player_smoke', name: { en: 'Smoke Pellet', cs: 'Dýmová šiška' }, desc: { en: 'Blinds the enemy. Fight only.', cs: 'Oslepí nepřítele. Jen v boji.' } },
  bread: { category: 'consumable', icon: 'bread', stack: 5, scriptorium: true, usable: true, name: { en: 'Bread', cs: 'Chléb' }, desc: { en: '+5 HP to the more wounded one. Also needed for a short rest.', cs: '+5 HP zraněnějšímu (v dynamické jeskyni nejvýše do 80 %). V jeskyni Hlad −32 bodů. Je potřeba i ke krátkému odpočinku.' } },
  lockpick: { category: 'consumable', icon: 'lockpick', stack: 10, name: { en: 'Lockpick', cs: 'Paklíč' }, desc: { en: 'Used at a locked grate, breaks on failure.', cs: 'Použije se u zamčené mříže.' } },

  // Weapons
  pilgrim_staff: { category: 'weapon', icon: 'staff', stack: 1, wearers: ['player'], hit: 0, swing: 'staff', name: { en: 'Pilgrim Staff', cs: 'Poutnická hůl' }, desc: { en: 'Trips the enemy. Draws no blood.', cs: 'Podrazí nohy, krev neprolije.' } },
  dagger: { category: 'weapon', icon: 'dagger', stack: 1, scriptorium: true, wearers: ['havel'], damage: { die: 4, bonus: 1, type: 'steel' }, hit: 2, swing: 'dagger', name: { en: 'Dagger', cs: 'Dýka' }, desc: { en: 'Light and accurate, but shallow.', cs: 'Lehká a přesná, ale mělká rána.' } },
  iron_flail: { category: 'weapon', icon: 'flail', stack: 1, scriptorium: true, wearers: ['havel'], damage: { die: 6, bonus: 2, type: 'steel' }, hit: 0, swing: 'flail', name: { en: 'Iron-Shod Flail', cs: 'Okovaný cep' }, desc: { en: 'Heavy steel. Apparitions shrug half of it off.', cs: 'Těžká ocel. Přízrak z ní půlku setřese.' } },
  silvered_sword: { category: 'weapon', icon: 'sword', stack: 1, wearers: ['havel'], damage: { die: 8, bonus: 1, type: 'silver' }, hit: 1, swing: 'dagger', name: { en: 'Silvered Sword', cs: 'Postříbřený meč' }, desc: { en: 'Silver bites even an apparition.', cs: 'Stříbro zraní i přízrak.' } },
  // Not in Scriptorium yet, therefore localOnly
  axe: { category: 'weapon', icon: 'axe', stack: 1, localOnly: true, wearers: ['havel'], damage: { die: 6, bonus: 0, type: 'steel' }, hit: 0, swing: 'dagger', model: 'axe', name: { en: 'Axe', cs: 'Sekera' }, desc: { en: 'A working axe for one hand. The other keeps the shield.', cs: 'Pracovní sekera do jedné ruky. Druhá udrží štít.' } },
  halberd: { category: 'weapon', icon: 'halberd', stack: 1, localOnly: true, wearers: ['havel'], damage: { die: 10, bonus: 1, type: 'steel' }, hit: 0, swing: 'dagger', model: 'halberd', twoHanded: true, name: { en: 'Halberd', cs: 'Halapartna' }, desc: { en: 'A long shaft with blade, spike and hook. Takes both hands, so no shield.', cs: 'Dlouhé ratiště se sekerou, hrotem a hákem. Chce obě ruce, na štít nezbude žádná.' } },

  // Second hand
  wooden_shield: { category: 'offhand', icon: 'shield', stack: 1, wearers: ['havel'], ac: 1, guard: true, name: { en: 'Wooden Shield', cs: 'Dřevěný štít' }, desc: { en: 'Allows the Shield Wall.', cs: 'Umožní Štítovou hradbu.' } },
  pavise: { category: 'offhand', icon: 'pavise', stack: 1, wearers: ['havel'], ac: 2, guard: true, name: { en: 'Pavise', cs: 'Pavéza' }, desc: { en: 'A tall painted shield. Allows the Shield Wall.', cs: 'Vysoký malovaný štít. Umožní Štítovou hradbu.' } },

  // Armour
  kutna: { category: 'armor', icon: 'habit', stack: 1, scriptorium: true, wearers: ['player'], ac: 0, name: { en: 'Habit', cs: 'Kutna' }, desc: { en: 'Honest cloth, no protection.', cs: 'Poctivé sukno, žádná ochrana.' } },
  gambeson: { category: 'armor', icon: 'gambeson', stack: 1, wearers: BOTH, ac: 2, name: { en: 'Gambeson', cs: 'Prošívanice' }, desc: { en: 'Quilted linen. The Scribe can wear it under the habit.', cs: 'Prošívané plátno. Písař ji unese pod kutnou.' } },
  mail_shirt: { category: 'armor', icon: 'mail', stack: 1, wearers: ['havel'], ac: 4, name: { en: 'Mail Shirt', cs: 'Kroužková košile' }, desc: { en: 'Old rings, still sound.', cs: 'Staré kroužky, pořád drží.' } },

  // Relics
  scapular: { category: 'relic', icon: 'scapular', stack: 1, wearers: ['player'], vul: 1, name: { en: 'Scapular', cs: 'Škapulíř' }, desc: { en: 'Firms the will against curses and in prayer.', cs: 'Posílí vůli proti kletbě i při modlitbě.' } },
  silver_ring: { category: 'relic', icon: 'ring', stack: 1, wearers: BOTH, ac: 1, name: { en: 'Silver Ring', cs: 'Stříbrný prsten' }, desc: { en: 'Blows somehow slide past.', cs: 'Rány se mu jaksi vyhýbají.' } },
} satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEM_CATALOG;
export const ITEM_IDS = Object.keys(ITEM_CATALOG) as ItemId[];
export const GEAR_SLOTS: GearSlot[] = ['weapon', 'offhand', 'armor', 'relic'];

export const itemDef = (id: ItemId): ItemDef => ITEM_CATALOG[id];
export const itemName = (id: ItemId): string => ITEM_CATALOG[id].name.cs;
export const isGear = (id: ItemId): boolean => (GEAR_SLOTS as string[]).includes(ITEM_CATALOG[id].category);
