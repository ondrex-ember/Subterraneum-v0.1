/** Art Pass 03 · authored pixel-art billboards, independent of the rules engine.
 * Frames share a common coordinate system and a small transparent bottom margin.
 * Every character falls back independently to the original procedural sprite.
 */
import * as THREE from 'three';
import type { EnemyLook,EnemySpriteId,DungeonEnemy } from './types';
import { loadLocalTexture } from './localArtLoader';

/** Renderer-only variants: the simulation still sees the original enemy sprite
 * and archetype, so damage, behavior in combat and rewards are unchanged. */
export type EnemyArtId=EnemySpriteId|EnemyLook;
export function enemyArtId(enemy:Pick<DungeonEnemy,'floor'|'sprite'>&Partial<Pick<DungeonEnemy,'id'|'look'>>):EnemyArtId{
 // Named actors keep their authored identity even when a scenario places them in Subterra.
 if(enemy.id==='smuggler_vit'&&enemy.sprite==='smuggler'||enemy.id==='wolf_morava'&&enemy.sprite==='wolf'||enemy.id==='wraith_censer'&&enemy.sprite==='wraith')return enemy.sprite;
 if(enemy.look)return enemy.look;
 if(enemy.floor!==3)return enemy.sprite;
 // Olda's design guards the first authored forge; deeper forges have the realistic variant.
 if(enemy.sprite==='fire_guardian'&&enemy.id?.startsWith('f:1,3:'))return 'fire_guardian_olda';
 return enemy.sprite==='smuggler'?'miner':enemy.sprite==='wolf'?'cave_dog':enemy.sprite==='wraith'?'miner_wraith':enemy.sprite;
}
const sprites = {
  giant_fly: {
    idle:new URL('../assets/subterraneum/characters/giant-fly-idle.png',import.meta.url).href,
    attack:new URL('../assets/subterraneum/characters/giant-fly-idle.png',import.meta.url).href,
    width:512,height:512,idleBodyHeight:308,footMargin:60,
  },
  fire_guardian: {
    idle:new URL('../assets/subterraneum/characters/fire-guardian-idle.png',import.meta.url).href,
    attack:new URL('../assets/subterraneum/characters/fire-guardian-attack.png',import.meta.url).href,
    width:156,height:184,idleBodyHeight:146,footMargin:2,
  },
  fire_guardian_olda: {
    idle:new URL('../assets/subterraneum/characters/fire-guardian-olda-idle.png',import.meta.url).href,
    attack:new URL('../assets/subterraneum/characters/fire-guardian-olda-attack.png',import.meta.url).href,
    width:156,height:184,idleBodyHeight:146,footMargin:2,
  },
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
  giant_rat: {
    idle: new URL('../assets/subterraneum/characters/giant-rat-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/giant-rat-attack.png', import.meta.url).href,
    width:132, height:98, idleBodyHeight:91, footMargin:2,
  },
  giant_snake: {
    idle: new URL('../assets/subterraneum/characters/giant-snake-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/giant-snake-attack.png', import.meta.url).href,
    width:128, height:100, idleBodyHeight:83, footMargin:2,
  },
  giant_toad: {
    idle: new URL('../assets/subterraneum/characters/giant-toad-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/giant-toad-attack.png', import.meta.url).href,
    width:140, height:96, idleBodyHeight:76, footMargin:2,
  },
  miner: {
    idle: new URL('../assets/subterraneum/characters/miner-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/miner-attack.png', import.meta.url).href,
    width:108, height:142, idleBodyHeight:111, footMargin:2,
  },
  cave_dog: {
    idle: new URL('../assets/subterraneum/characters/cave-dog-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/cave-dog-attack.png', import.meta.url).href,
    width:138, height:116, idleBodyHeight:94, footMargin:2,
  },
  miner_wraith: {
    idle: new URL('../assets/subterraneum/characters/miner-wraith-idle.png', import.meta.url).href,
    attack: new URL('../assets/subterraneum/characters/miner-wraith-attack.png', import.meta.url).href,
    width:126, height:142, idleBodyHeight:129, footMargin:2,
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

/** The painted figure for a page of the book; the spiders have only their models. */
export const enemyPortrait=(id:EnemyArtId):string|undefined=>id==='stone_giant'?new URL('../assets/subterraneum/characters/stone-giant-portrait.png',import.meta.url).href:Object.hasOwn(sprites,id)?sprites[id as keyof typeof sprites].idle:undefined;
export const AUTHORED_ENEMY_IDS = Object.keys(sprites) as EnemyArtId[];
export const AUTHORED_ENEMY_LABELS:Record<EnemyArtId,string>={
 bat:'Netopýr',giant_bat:'Obří netopýr',jackdaw:'Kavka',giant_jackdaw:'Obří kavka',
 giant_fly:'Jeskynní moucha',stone_giant:'Kamenný obr',smuggler:'Vít',wolf:'vlk',wraith:'strážce kadidelnice',giant_rat:'velká krysa',giant_snake:'velký had',giant_toad:'velká ropucha',
 spider_mother:'pavoučí matka',spiderling:'mladý pavouk',
 fire_guardian:'Ohnivý strážce',fire_guardian_olda:'Ohnivý strážce (Olda)',
 miner:'kopáč',cave_dog:'podzemní pes',miner_wraith:'přízrak horníka',
};

export async function loadAuthoredEnemySet(id: EnemyArtId): Promise<EnemyFrameSet> {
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
    footRatio:(d.height-('footMargin' in d?d.footMargin:6))/d.height,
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


/** Visual-only interpolation for a single already committed step on the map. */
export function enemyWalkMotion(elapsed:number,duration=.29){
 const t=Number.isFinite(elapsed)?Math.max(0,Math.min(1,elapsed/duration)):1;
 const travel=t*t*(3-2*t);
 return {travel,moving:t<1&&elapsed>=0,stride:t<1?Math.sin(t*Math.PI):0};
}
