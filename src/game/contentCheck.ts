/** Integrity of the authored data files. Type checks cannot see into JSON; this does. Rules: docs/OBSAH.md. */
import { ENEMY_SPECIES } from './enemyCatalog';
import { ITEM_CATALOG } from './itemCatalog';
import type { EnemyLook, EnemySpriteId } from './types';

export interface ContentFile { name: string; data: unknown }

/** Older files that carry their version under another key. Do not add to this list. */
const OWN_VERSION: Record<string, string> = { 'static-infill-v03.json': 'version' };
/** Loot that is not an item: money, and the worthless rest of a find. */
const NOT_ITEMS = new Set(['grose', 'dust']);
// A new sprite or look fails the type check here until it is listed.
const SPRITES: Record<EnemySpriteId, true> = { spider_mother: true, spiderling: true, smuggler: true, wolf: true, wraith: true, fire_guardian: true, stone_giant: true, giant_fly: true, giant_rat: true, giant_snake: true, giant_toad: true };
const LOOKS: Record<EnemyLook, true> = { miner: true, cave_dog: true, miner_wraith: true, fire_guardian_olda: true };

type Row = Record<string, unknown>;
const rows = (value: unknown): Row[] => (Array.isArray(value) ? value : []);
const known = (table: object, key: unknown) => typeof key === 'string' && Object.hasOwn(table, key);

function itemReferences(value: unknown, where: string, out: string[]) {
  if (Array.isArray(value)) { value.forEach((next, i) => itemReferences(next, `${where}[${i}]`, out)); return; }
  if (!value || typeof value !== 'object') return;
  for (const [key, next] of Object.entries(value)) {
    if ((key === 'item' || key === 'lockKey') && typeof next === 'string') {
      if (!known(ITEM_CATALOG, next) && !(key === 'item' && NOT_ITEMS.has(next))) out.push(`${where}.${key}: unknown item "${next}"`);
    } else itemReferences(next, `${where}.${key}`, out);
  }
}

function floorsPack(name: string, pack: Row, out: string[]) {
  const unique = (list: Row[], what: string) => {
    const seen = new Set<unknown>();
    for (const row of list) {
      if (seen.has(row.id)) out.push(`${name}: duplicate ${what} id "${row.id}"`);
      seen.add(row.id);
    }
    return seen;
  };
  const floors = unique(rows(pack.floors), 'floor');
  for (const [list, what] of [[rows(pack.enemies), 'enemy'], [rows(pack.containers), 'container'], [rows(pack.crates), 'crate']] as const) {
    unique(list, what);
    for (const row of list) if (!floors.has(row.floor)) out.push(`${name}: ${what} "${row.id}" is on floor ${row.floor}, which does not exist`);
  }
  for (const enemy of rows(pack.enemies)) {
    const bad = (text: string) => out.push(`${name}: enemy "${enemy.id}" ${text}`);
    if (!known(SPRITES, enemy.sprite)) bad(`has unknown sprite "${enemy.sprite}"`);
    if (enemy.look !== undefined && !known(LOOKS, enemy.look)) bad(`has unknown look "${enemy.look}"`);
    for (const key of ['hp', 'maxHp', 'ac', 'atkBonus', 'xpReward', 'x', 'y']) if (!Number.isFinite(enemy[key])) bad(`${key} is not a number`);
    if (!rows(enemy.intents).length) bad('has no intents');
    if (!enemy.dnd) bad('has no dnd profile');
  }
  for (const crate of rows(pack.crates)) {
    if (!(ENEMY_SPECIES as readonly unknown[]).includes(crate.species)) out.push(`${name}: crate "${crate.id}" has unknown species "${crate.species}"`);
  }
}

export function checkContent(files: ContentFile[]): string[] {
  const out: string[] = [];
  for (const { name, data } of files) {
    const pack = data as Row;
    const key = OWN_VERSION[name] ?? 'schemaVersion';
    if (!Number.isInteger(pack?.[key]) || (pack[key] as number) < 1) out.push(`${name}: missing ${key}`);
    itemReferences(data, name, out);
    if (name === 'static-floors.json') floorsPack(name, pack, out);
  }
  return out;
}
