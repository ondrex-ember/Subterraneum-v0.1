import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { ART_MATERIAL_SIZE, markSecretStone, mirrorMaterial } from './authoredMaterials';

const n = ART_MATERIAL_SIZE;
const sample = new Uint32Array(n * n);
for (let i = 0; i < sample.length; i++) sample[i] = (0xff000000 | i) >>> 0;

test('authored floor parity variants join at all adjacent edges', () => {
  const horizontal = mirrorMaterial(sample, true, false);
  const vertical = mirrorMaterial(sample, false, true);
  const both = mirrorMaterial(sample, true, true);
  for (let k = 0; k < n; k++) {
    assert.equal(sample[k * n + n - 1], horizontal[k * n]);
    assert.equal(sample[(n - 1) * n + k], vertical[k]);
    assert.equal(horizontal[(n - 1) * n + k], both[k]);
    assert.equal(vertical[k * n + n - 1], both[k * n]);
  }
});

test('secret stone decoration leaves input and most wall pixels unchanged', () => {
  const base = new Uint32Array(n * n).fill(0xff787878);
  const marked = markSecretStone(base);
  assert.notEqual(marked[111*n + 85], base[111*n + 85]);
  assert.equal(base[111*n + 85], 0xff787878);
  assert.equal(marked[0], base[0]);
  assert.equal(marked[200*n + 200], base[200*n + 200]);
  assert.equal(marked.length, base.length);
});
