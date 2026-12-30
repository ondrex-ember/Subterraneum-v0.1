/** Turns the delivered scribe (ondrej-player.glb, about 12 MB) into the game's (under 1 MB): colour 1024 px and relief
 * 512 px in WebP, no gloss map (the game is matte), animation keys thinned, geometry packed with meshopt. The skeleton,
 * the mesh and the three clips stay, so that a director can move him later.
 *
 *   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node scripts/adapt-hero-model.mjs <delivered ondrej-player.glb> [src/assets/subterraneum/characters/ondrej.glb]
 */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {textureCompress,resample,prune,dedup,meshopt} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import {statSync} from 'node:fs';
const [,, from,to='src/assets/subterraneum/characters/ondrej.glb']=process.argv;
if(!from){console.error('Give the delivered ondrej-player.glb.');process.exit(1);}
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(from);
for(const m of doc.getRoot().listMaterials())m.setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(1);
await doc.transform(
 prune(),dedup(),resample(),
 textureCompress({encoder:sharp,targetFormat:'webp',slots:/baseColor/,resize:[1024,1024],quality:90}),
 textureCompress({encoder:sharp,targetFormat:'webp',slots:/normal/,resize:[512,512],quality:90}),
 meshopt({encoder:MeshoptEncoder,level:'medium'}),
);
await io.write(to,doc);
console.log(to,statSync(to).size,'bytes');
