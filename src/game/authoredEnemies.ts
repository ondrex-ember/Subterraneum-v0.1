/** Art Pass 03 · authored pixel-art billboards, independent of the rules engine.
 * Frames share a common coordinate system and a six-pixel transparent bottom margin.
 * Every character falls back independently to the original procedural sprite.
 */
import * as THREE from 'three';
import type { EnemySpriteId } from './types';
import { loadLocalTexture } from './localArtLoader';

const sprites = {
  smuggler: {
    idle: new URL('../assets/subterraneum/characters/smuggler-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/smuggler-attack.png', import.meta.url).href,
    width:336, height:390, idleBodyHeight:483*0.75,
  },
  wolf: {
    idle: new URL('../assets/subterraneum/characters/wolf-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/wolf-attack.png', import.meta.url).href,
    width:378, height:264, idleBodyHeight:335*0.75,
  },
  wraith: {
    idle: new URL('../assets/subterraneum/characters/wraith-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/wraith-attack.png', import.meta.url).href,
    width:336, height:390, idleBodyHeight:490*0.75,
  },
} as const;

export interface EnemyFrameSet {
  colorFrames: THREE.Texture[];
  emissiveFrames: THREE.Texture[];
  aspect: number;
  footRatio: number;
  heightScale?: number;
  authored?: boolean;
}

export const AUTHORED_ENEMY_IDS = Object.keys(sprites) as (keyof typeof sprites)[];

export async function loadAuthoredEnemySet(id: EnemySpriteId): Promise<EnemyFrameSet> {
  if (!Object.hasOwn(sprites,id)) throw new Error('No authored frame pair: '+id);
  const d = sprites[id as keyof typeof sprites];
  const results = await Promise.allSettled([d.idle,d.attack].map(url=>loadLocalTexture(url)));
  const textures = results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
  if (textures.length!==2) {
    textures.forEach(t=>t.dispose());
    throw new Error('Missing authored enemy frame: '+id);
  }
  for (const t of textures) {
    t.colorSpace=THREE.SRGBColorSpace;
    t.minFilter=THREE.NearestFilter;
    t.magFilter=THREE.NearestFilter;
    t.generateMipmaps=false;
    t.needsUpdate=true;
    if (t.image.width!==d.width || t.image.height!==d.height) {
      textures.forEach(tex=>tex.dispose());
      throw new Error('Unexpected enemy frame dimensions: '+id);
    }
  }
  return {
    colorFrames:textures,
    // Same detailed artwork used at very low emission to keep dimly lit silhouettes legible.
    emissiveFrames:textures,
    aspect:d.width/d.height,
    footRatio:(d.height-6)/d.height,
    heightScale:d.height/d.idleBodyHeight,
    authored:true,
  };
}

/** A purely visual counterattack envelope. The engine resolves the turn as before. */
export function enemyAttackMotion(elapsed: number) {
  if (elapsed < 0 || !Number.isFinite(elapsed) || elapsed>=0.76)
    return { attacking:false, lunge:0, lean:0 };
  // Wind-up, actual strike, recovery.
  const strike=elapsed<0.24 ? 0 : elapsed<0.46 ? Math.sin((elapsed-0.24)/0.22*Math.PI) : 0;
  const recovery=elapsed<0.5?1:Math.max(0,1-(elapsed-0.5)/0.26);
  return { attacking:elapsed<0.52, lunge:strike, lean:0.06*recovery };
}
