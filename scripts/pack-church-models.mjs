/** Makes the church models of the game out of the author's package (Carbunculi_Kostel v0.6).
 *
 *   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
 *   node scripts/pack-church-models.mjs <unpacked package> [out dir]
 *
 * Three files: the far view, the shell seen from outside and what is under the roof. The undercroft (B1)
 * comes when one can go down. Meshes are joined by material, so the game finds a surface by its
 * material name, not by a node. Textures go to 512 px WebP, geometry is packed with meshopt. */
import {statSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, flatten, join, meshopt, prune, textureCompress} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';

const [from, to = 'src/assets/subterraneum/church'] = process.argv.slice(2);
if (!from) throw new Error('usage: node scripts/pack-church-models.mjs <unpacked package> [out dir]');

const UNDER = /B1_/;
const INSIDE = /^CHURCH_(PILLARS|VAULTS|FURNISHINGS|LITURGY|ORNAMENT_INTERIOR|L0_|L1_|L2_|STAIRCASE)/;
const PARTS = [
  {out: 'kostel_lod.glb', source: 'Carbunculi_Kostel_v0.6_LOD_EXTERIOR.glb', keep: () => true},
  {out: 'kostel_outer.glb', source: 'Carbunculi_Kostel_v0.6.glb', keep: n => !UNDER.test(n) && !INSIDE.test(n)},
  {out: 'kostel_inner.glb', source: 'Carbunculi_Kostel_v0.6.glb', keep: n => !UNDER.test(n) && INSIDE.test(n)},
];

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
mkdirSync(to, {recursive: true});

for (const part of PARTS) {
  const doc = await io.read(path.join(from, part.source));
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh() && !part.keep(node.getName())) node.setMesh(null);
  }
  await doc.transform(
    prune(),
    flatten(),
    dedup(),
    join({keepNamed: false}),
    prune(),
    textureCompress({encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 86}),
    meshopt({encoder: MeshoptEncoder, level: 'medium'}),
  );
  const out = path.join(to, part.out);
  await io.write(out, doc);
  let meshes = 0, triangles = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      meshes++;
      triangles += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
    }
  }
  console.log(part.out, (statSync(out).size / 1048576).toFixed(1), 'MB', meshes, 'draws', triangles, 'triangles');
}
