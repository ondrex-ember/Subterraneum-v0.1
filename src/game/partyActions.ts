import {FOOD_PROFILES,isFood,feedSurvival,survivalStatus} from './survival';
import {
  appendLog,
  cloneState,
  DROPPED_PACK_PREFIX,
  getTileAt,
  moreWounded,
  relightTorch,
  useBandageOutOfCombat,
} from './engine';
import { GearSlot, itemDef, ItemId, itemName, MemberId } from './itemCatalog';
import { BAG_PLACES, bagCount, bagPlacesUsed, canWear, changeBag, handGivenUp, lentCount, ownCount, refreshMember, takeBack } from './inventory';
import type { GameState } from './types';
import {caveFireEnabled} from './caveFire';
import {drinkTonic,TONIC,tonicTarget} from './tonic';
import {isTorch,torchBlocker} from './torchSystem';
import {SURVIVAL_RECIPES,type SurvivalRecipeId} from './survivalRecipes';

/** Everything the party book can do. Each action returns the same state when it is not possible. */
const quiet = (state: GameState): boolean => state.mode === 'playing' && !state.activeEnemyId;

/** The bag side of a change of gear: the new piece leaves it, what comes off goes in. */
function moveGear(bag: Pick<GameState, 'bag'>, m: GameState['party']['player'], slot: GearSlot, id: ItemId | null): void {
  const worn = m.gear[slot];
  if (id) changeBag(bag, id, -1);
  if (worn) changeBag(bag, worn, 1);
  const gives = handGivenUp(m, slot, id);
  const given = gives ? m.gear[gives] : null;
  if (given) changeBag(bag, given, 1);
}

/** Why the change cannot be made: what comes off would not fit in the bag. null = go ahead. */
export function gearBlocker(state: GameState, member: MemberId, slot: GearSlot, id: ItemId | null): string | null {
  const after = { bag: { ...state.bag } };
  moveGear(after, state.party[member], slot, id);
  const over = bagPlacesUsed(after) - BAG_PLACES;
  return over > 0 ? `V batohu není místo, uvolni ${over}` : null;
}

/** Puts the item on (or takes the slot off with `null`); what was worn goes back to the bag. */
function changeGear(state: GameState, member: MemberId, slot: GearSlot, id: ItemId | null): GameState {
  if (gearBlocker(state, member, slot, id)) {
    const refused = cloneState(state);
    appendLog(refused, 'warning', 'V batohu není místo. Nejdřív něco sněz nebo odlož.');
    return refused;
  }
  const next = cloneState(state);
  const m = next.party[member];
  const worn = m.gear[slot];
  const gives = handGivenUp(m, slot, id);
  const given = gives ? m.gear[gives] : null;
  moveGear(next, m, slot, id);
  m.gear[slot] = id;
  if (gives) m.gear[gives] = null;
  refreshMember(m);
  appendLog(next, 'narrative', id ? `${m.name}: nasazeno ${itemName(id)}.` : `${m.name}: sundáno ${itemName(worn!)}.`);
  if (given) appendLog(next, 'narrative', `${m.name}: sundáno ${itemName(given)}, obouruční zbraň potřebuje obě ruce.`);
  return next;
}

export function equipItem(state: GameState, member: MemberId, id: ItemId): GameState {
  if (!quiet(state) || bagCount(state, id) < 1 || !canWear(state.party[member], id)) return state;
  return changeGear(state, member, itemDef(id).category as GearSlot, id);
}

export function unequipItem(state: GameState, member: MemberId, slot: GearSlot): GameState {
  if (!quiet(state) || !state.party[member].gear[slot]) return state;
  return changeGear(state, member, slot, null);
}

/** Why the item cannot be used right now; null = go ahead. */
export function useBlocker(state: GameState, id: ItemId): string | null {
  if (!quiet(state)) return 'V boji jen z opasku';
  const { player, havel } = state.party;
  const wounded = player.hp < player.maxHp || havel.hp < havel.maxHp;
  if (isTorch(id)) return torchBlocker(state,id);
  if (id === 'bandage') return wounded || state.calm < 100 ? null : 'Nikdo není raněný';
  if (id === TONIC) return tonicTarget(state) ? null : 'Nikdo z těch, kdo stojí, není raněný';
  if(isFood(id)&&caveFireEnabled(state)){
    if(state.activeContainerId||state.activeInscription)return 'Teď nelze jíst';
    if(player.hp<=0||havel.hp<=0)return 'Nejdřív pomoz padlému na nohy';
    return foodTarget(state)||survivalStatus(state).hunger>0?null:'Družina není hladová a HP z jídla už nezíská';
  }
  if(id==='cooked_mushrooms')return 'Jeskynní jídlo je určeno pro dynamické podzemí';
  if(id==='cooked_meat')return foodTarget(state)?null:'Nikdo nemůže získat další HP z jídla';
  return wounded ? null : 'Nikdo není raněný';
}

function foodCap(s:GameState,m:GameState['party']['player']){return caveFireEnabled(s)?Math.floor(m.maxHp*.8):m.maxHp;}
function foodTarget(s:GameState){
 return [s.party.player,s.party.havel].filter(m=>m.hp>0&&m.hp<foodCap(s,m)).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
}
export function useItem(state: GameState, id: ItemId): GameState {
  if (!itemDef(id).usable || bagCount(state, id) < 1 || useBlocker(state, id)) return state;
  if (isTorch(id)) return relightTorch(state,id);
  if (id === 'bandage') return useBandageOutOfCombat(state);
  const next = cloneState(state);
  if (id === TONIC) {
    const drunk = drinkTonic(next)!;
    appendLog(next, 'narrative', `${drunk.target.name} vypil tonikum síly (+${drunk.healed} HP).`);
    return next;
  }
  if(isFood(id)&&caveFireEnabled(next)){
    const target=foodTarget(next);let healed=0;
    changeBag(next,id,-1);
    const fed=feedSurvival(next,id);
    if(target){const old=target.hp;target.hp=Math.min(foodCap(next,target),target.hp+FOOD_PROFILES[id].heal);healed=target.hp-old;}
    const effects=[fed>0?`Hlad −${fed} %`:null,healed>0&&target?`${target.name} +${healed} HP`:null].filter(Boolean).join(' · ');
    appendLog(next,'narrative',`Družina snědla ${itemName(id).toLocaleLowerCase('cs')} (${effects}).`);
    return next;
  }
  const target = id==='bread'?moreWounded(next):foodTarget(next);if(!target)return state;
  changeBag(next, id, -1);const before=target.hp;
  target.hp = Math.min(foodCap(next,target), target.hp + (id==='cooked_meat'?8:5));
  appendLog(next, 'narrative', id==='bread'?`${target.name} snědl chléb (+5 HP).`:`${target.name}: ${itemName(id)} (+${target.hp-before} HP).`);
  return next;
}

/** Puts one piece on the ground. The pack stays there until someone takes it. */
export function dropItem(state: GameState, id: ItemId): GameState {
  if (!quiet(state) || bagCount(state, id) < 1 || itemDef(id).stack === 0) return state;
  const next = cloneState(state);
  // A lent piece thrown away does not lie around: picked up again, it would pass for one's own
  if (lentCount(state, id) && !ownCount(state, id)) {
    takeBack(next, id);
    appendLog(next, 'narrative', `${itemName(id)}: půjčený kus, vrací se do skříně v Celle.`);
    return next;
  }
  if (getTileAt(next, next.floor, next.x, next.y)?.kind !== 'floor') {
    appendLog(next, 'warning', 'Tady vak odložit nejde. Popojdi na volnou dlažbu.');
    return next;
  }
  const packId = `${DROPPED_PACK_PREFIX}${next.floor}_${next.x}_${next.y}`;
  let pack = next.containers.find((c) => c.id === packId);
  if (!pack) {
    pack = {
      id: packId,
      kind: 'dropped_pack',
      label: 'Odložený vak',
      subtitle: 'Tvoje věci. Počkají tu.',
      floor: next.floor,
      x: next.x,
      y: next.y,
      items: [],
      looted: false,
    };
    next.containers.push(pack);
  }
  changeBag(next, id, -1);
  if(id==='sling'&&!bagCount(next,'sling'))delete next.slingReady;
  const same = pack.items.find((i) => i.item === id);
  if (same) same.amount += 1;
  else pack.items.push({ id: `${packId}_${id}`, item: id, amount: 1 });
  appendLog(next, 'narrative', `Odloženo na zem: ${itemName(id)}.`);
  return next;
}

/** The two belt slots of the Scribe. The same item never sits in both. */
export function setQuickSlot(state: GameState, index: number, id: ItemId): GameState {
  if (!quiet(state) || !itemDef(id).quick || state.quick[index] === id) return state;
  const next = cloneState(state);
  const other = isTorch(id)?next.quick.findIndex(isTorch):next.quick.indexOf(id);
  if (other >= 0&&other!==index) next.quick[other] = isTorch(id)&&isTorch(next.quick[index])?null:next.quick[index];
  next.quick[index] = id;
  return next;
}

/** Calculate final capacity after consuming ingredients, not before. */
export function craftTorchBlocker(state:GameState):string|null{
 if(!quiet(state))return 'Výroba jen mimo boj';
 if(state.floor<1)return 'Louč lze složit pouze v podzemí';
 if(bagCount(state,'ember_coal')<1||bagCount(state,'charred_wood')<1)return 'Chybí uhlík nebo ohořelé dřevo';
 const preview={...state,bag:{...state.bag}};
 changeBag(preview,'ember_coal',-1);changeBag(preview,'charred_wood',-1);changeBag(preview,'torch_ember',1);
 return bagPlacesUsed(preview)>BAG_PLACES?'V batohu není místo na louč':null;
}
export function craftTorch(state:GameState):GameState{
 if(craftTorchBlocker(state))return state;
 const next=cloneState(state);
 changeBag(next,'ember_coal',-1);changeBag(next,'charred_wood',-1);changeBag(next,'torch_ember',1);
 appendLog(next,'loot','Z žhavého uhlíku a ohořelého dřeva jsi složil 1 louč strážce.');
 return next;
}

/** Atomic recipes; capacity is assessed after consumption, never lose inputs. */
export function survivalRecipeBlocker(state:GameState,id:SurvivalRecipeId):string|null{
 if(!quiet(state))return 'Výroba jen mimo boj';
 if(state.floor!==3||state.world.generatorVersion<2)return 'Výroba v dynamické jeskyni';
 const recipe=SURVIVAL_RECIPES[id];
 if(!recipe)return 'Neznámý recept';
 const missing=recipe.ingredients.filter(i=>bagCount(state,i.item)<i.amount);
 if(missing.length)return 'Chybí: '+missing.map(i=>itemName(i.item)).join(', ');
 const preview={...state,bag:{...state.bag}};
 for(const i of recipe.ingredients)changeBag(preview,i.item,-i.amount);
 changeBag(preview,recipe.result.item,recipe.result.amount);
 return bagPlacesUsed(preview)>BAG_PLACES?'V batohu není místo':null;
}
export function craftSurvival(state:GameState,id:SurvivalRecipeId):GameState{
 if(survivalRecipeBlocker(state,id))return state;
 const r=SURVIVAL_RECIPES[id],next=cloneState(state);
 for(const i of r.ingredients)changeBag(next,i.item,-i.amount);
 changeBag(next,r.result.item,r.result.amount);
 appendLog(next,'loot',`Vyrobeno: ${itemName(r.result.item)} × ${r.result.amount}.`);
 return next;
}
