/** Makes the church models of the game out of the author's package (Carbunculi_Kostel v0.6).
 *
 *   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
 *   node scripts/pack-church-models.mjs <unpacked package> [out dir]
 *
 * The church: the far view, the shell seen from outside and what is under the roof. Under it: the crypt and the
 * labyrinth (B1), the passage from the well galleries and the door at its end, all three already in the metres of
 * that floor (src/game/undercroftData.ts), doors standing open. Meshes are joined by material, so the game finds a
 * surface by its material name, not by a node. Textures go to 512 px WebP, geometry is packed with meshopt. */
import {statSync, mkdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, flatten, join, meshopt, prune, textureCompress} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';

const [from, to = 'src/assets/subterraneum/church'] = process.argv.slice(2);
if (!from) throw new Error('usage: node scripts/pack-church-models.mjs <unpacked package> [out dir]');

const UNDER = /B1_/;
/** The door at the gallery end of the passage with the cupboard beside it; the rest of that file is the way itself. */
const DOOR = /NONDUM|KEY_CABINET|CLAVIS|CUPBOARD/;
/** From the metres of the church (x east, y up from the nave, z south) to the metres of the floor under it. */
const under = ([x, y, z]) => [x - 24, y + 3.2, z + 28];
/** The passage was modelled 0.5 m short of the grid's line at the church end and 1 m long at the turn: the middle
 * stretch is eased over, the flight and the door stay as they are. */
const eased = z => z <= -8.88 ? z : z <= -4.2 ? z + 1.5 * (z + 8.88) / 4.68 : z <= -1.8 ? z + 1.5 : z + 1.5 - .5 * Math.min(1, (z + 1.8) / 6.86);
const way = ([x, y, z]) => [x - 24, y + 3.2, eased(z) + 27];
/** The cupboard by the door was made for a wall 23 cm thinner than the game's: it is set back against it. */
const CUPBOARD = /^(KEY_CABINET|CLAVIS|CUPBOARD)/;
const set = p => { const [x, y, z] = way(p); return [x + .23, y, z]; };
/** The leaves the author left shut are swung open about their hinges. */
const layout = JSON.parse(readFileSync(path.join(from, 'B1_labyrinth_layout.json'), 'utf8'));
const shut = new Map(layout.doors.filter(d => d.initial_state === 'closed').map(d => [d.id, d]));
function swung(name) {
  const door = shut.get(name.match(/leaf_(B1_\d\d)/)?.[1]);
  if (!door) return p => p;
  const [px, , pz] = door.pivot_three, c = Math.cos(door.open_yaw_y_rad), s = Math.sin(door.open_yaw_y_rad);
  return ([x, y, z]) => [px + (x - px) * c + (z - pz) * s, y, pz - (x - px) * s + (z - pz) * c];
}

/** Writes the node's own placing and `move` into its vertices, so that it stands where the floor wants it. */
function bake(node, move) {
  const m = node.getWorldMatrix(), turn = swung(node.getName()), mesh = node.getMesh().clone();
  const at = v => move(turn([0, 1, 2].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i])));
  const origin = at([0, 0, 0]);
  for (const old of mesh.listPrimitives()) {
    const prim = old.clone(), position = prim.getAttribute('POSITION').clone(), normal = prim.getAttribute('NORMAL')?.clone();
    const v = [0, 0, 0];
    for (let i = 0; i < position.getCount(); i++) position.setElement(i, at(position.getElement(i, v)));
    for (let i = 0; normal && i < normal.getCount(); i++) {
      const tip = at(normal.getElement(i, v)).map((n, k) => n - origin[k]), long = Math.hypot(...tip) || 1;
      normal.setElement(i, tip.map(n => n / long));
    }
    prim.setAttribute('POSITION', position);
    if (normal) prim.setAttribute('NORMAL', normal);
    // The key is taken out of the cupboard: it keeps a material of its own, so that the game can find it. A hair off the
    // iron it was made of, or the merging of equal materials would give it back
    const metal = prim.getMaterial();
    if (/^CLAVIS/.test(node.getName())) prim.setMaterial(metal.clone().setName('clavis').setRoughnessFactor(Math.max(0, metal.getRoughnessFactor() - .01)));
    mesh.removePrimitive(old);
    mesh.addPrimitive(prim);
  }
  return mesh;
}
const INSIDE = /^CHURCH_(PILLARS|VAULTS|FURNISHINGS|LITURGY|ORNAMENT_INTERIOR|L0_|L1_|L2_|STAIRCASE)/;
const PARTS = [
  {out: 'kostel_lod.glb', source: 'Carbunculi_Kostel_v0.6_LOD_EXTERIOR.glb', keep: () => true},
  {out: 'kostel_outer.glb', source: 'Carbunculi_Kostel_v0.6.glb', keep: n => !UNDER.test(n) && !INSIDE.test(n)},
  {out: 'kostel_inner.glb', source: 'Carbunculi_Kostel_v0.6.glb', keep: n => !UNDER.test(n) && INSIDE.test(n)},
  {out: 'krypta.glb', source: 'Carbunculi_Kostel_v0.6.glb', keep: n => UNDER.test(n), move: under},
  {out: 'chodba.glb', source: 'Carbunculi_Nondum_Tempus_v0.6.glb', keep: n => !DOOR.test(n), move: way},
  {out: 'portal.glb', source: 'Carbunculi_Nondum_Tempus_v0.6.glb', keep: n => DOOR.test(n), move: way},
];

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
mkdirSync(to, {recursive: true});

for (const part of PARTS) {
  const doc = await io.read(path.join(from, part.source));
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue;
    if (!part.keep(node.getName())) node.setMesh(null);
    else if (part.move) {
      scene.addChild(doc.createNode(node.getName()).setMesh(bake(node, part.move === way && CUPBOARD.test(node.getName()) ? set : part.move)));
      node.setMesh(null);
    }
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
