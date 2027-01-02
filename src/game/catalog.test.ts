import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { checkContent, type ContentFile } from './contentCheck';

// Directory URLs, so that a change of any data file picks this test (scripts/qa-changed.mjs).
const folders = [new URL('../maps/', import.meta.url), new URL('../data/', import.meta.url)];
const files: ContentFile[] = folders.filter((folder) => existsSync(folder)).flatMap((folder) =>
  readdirSync(folder).filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, data: JSON.parse(readFileSync(new URL(name, folder), 'utf8')) })));

test('shipped data refers only to things that exist', () => {
  assert.ok(files.length >= 6);
  assert.deepEqual(checkContent(files), []);
});

test('every data file is described in docs/OBSAH.md', () => {
  const rules = readFileSync(new URL('../../docs/OBSAH.md', import.meta.url), 'utf8');
  assert.deepEqual(files.map((file) => file.name).filter((name) => !rules.includes(`\`${name}\``)), []);
});

test('typos and dangling references are caught', () => {
  const enemy = { id: 'a', floor: 0, sprite: 'wolf', hp: 1, maxHp: 1, ac: 10, atkBonus: 0, xpReward: 0, x: 1, y: 1, intents: [{}], dnd: {} };
  const check = (change: object, extra: object = {}) =>
    checkContent([{ name: 'static-floors.json', data: { schemaVersion: 1, floors: [{ id: 0 }], enemies: [{ ...enemy, ...change }], containers: [], ...extra } }]).join('\n');
  assert.equal(check({}), '');
  assert.match(check({ loot: [{ item: 'braed' }] }), /unknown item "braed"/);
  assert.match(check({ floor: 99 }), /floor 99/);
  assert.match(check({ sprite: 'wolff' }), /unknown sprite/);
  assert.match(check({ hp: '12' }), /hp is not a number/);
  assert.match(check({}, { enemies: [enemy, enemy] }), /duplicate enemy id/);
  assert.match(check({}, { schemaVersion: undefined }), /missing schemaVersion/);
  assert.match(check({}, { containers: [{ id: 'c', floor: 0, items: [{ item: 'toString' }] }] }), /unknown item/);
});
