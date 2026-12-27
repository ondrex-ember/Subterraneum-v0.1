/**
 * Procedural 3D Gothic Vault Architecture, Normal/Roughness Map Generators & Composite Medieval Props
 * Pure Three.js geometry & texture factory (zero React dependencies).
 *
 * Crafts:
 *  - True 3D pointed Gothic groin vaults (křížová žebrová klenba) with curved vault webs,
 *    chamfered diagonal & transverse stone ribs, and carved keystone ceiling bosses (svorníky).
 *  - Procedural tangent-space Sobel Normal Maps + Roughness Maps derived directly from our
 *    128×128 pixel-art stone textures so mortar joints physically catch grazing torchlight!
 *  - Composite 3–10 part grounded medieval props (alcove reliquary chest, stone lectern,
 *    iron-bound Boží muka shrine, wall sconce, iron portcullis gate, wooden ladder, stairs,
 *    and first-person 3D iron-caged torch + Havel flail / Písař dagger / abbey kite shield).
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CELL_SIZE = 3.0;
export const WALL_HEIGHT = 2.65;
export const VAULT_RISE = 0.82;

/** Pure CPU Sobel normal-map + roughness-map byte generator (unit-testable in Node!) */
export function computeNormalAndRoughnessBytes(
  rgbaU32: Uint32Array,
  w: number,
  h: number,
  strength = 2.4
): { normalBytes: Uint8Array; roughnessBytes: Uint8Array } {
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const px = rgbaU32[i];
    const r = px & 0xff;
    const g = (px >>> 8) & 0xff;
    const b = (px >>> 16) & 0xff;
    height[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const normalBytes = new Uint8Array(w * h * 4);
  const roughnessBytes = new Uint8Array(w * h * 4);

  const sampleH = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return height[wy * w + wx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const c = sampleH(x, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const nx = (-dx * invLen) * 0.5 + 0.5;
      const ny = (dy * invLen) * 0.5 + 0.5;
      const nz = (dz * invLen) * 0.5 + 0.5;

      const idx = (y * w + x) * 4;
      normalBytes[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      normalBytes[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      normalBytes[idx + 2] = Math.max(0, Math.min(255, Math.round(nz * 255)));
      normalBytes[idx + 3] = 255;

      // Dark recessed mortar is rougher (matte), raised stone bevels slightly smoother to catch firelight!
      const roughVal = 244; // pigment/brightness must never control polish
      roughnessBytes[idx] = roughVal;
      roughnessBytes[idx + 1] = roughVal;
      roughnessBytes[idx + 2] = roughVal;
      roughnessBytes[idx + 3] = 255;
    }
  }

  return { normalBytes, roughnessBytes };
}

/** Wraps a Uint32Array pixel texture into a crisp nearest-neighbor Three.js DataTexture */
export function createPixelDataTexture(
  pixels: Uint32Array,
  w: number,
  h: number,
  isColor = true,
  repeat = false,
  anisotropy = 4
): THREE.DataTexture {
  const bytes = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const px = pixels[i];
    const o = i * 4;
    bytes[o] = px & 0xff;
    bytes[o + 1] = (px >>> 8) & 0xff;
    bytes[o + 2] = (px >>> 16) & 0xff;
    bytes[o + 3] = (px >>> 24) & 0xff;
  }

  const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  tex.flipY = true;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Creates paired tangent-space Normal + Roughness DataTextures from a 128×128 pixel texture */
export function createNormalAndRoughnessTextures(
  pixels: Uint32Array,
  w: number,
  h: number,
  strength = 2.5,
  anisotropy = 4
): { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const { normalBytes, roughnessBytes } = computeNormalAndRoughnessBytes(pixels, w, h, strength);

  const normalMap = new THREE.DataTexture(normalBytes, w, h, THREE.RGBAFormat);
  normalMap.flipY = true;
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.magFilter = THREE.NearestFilter;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = anisotropy;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughnessBytes, w, h, THREE.RGBAFormat);
  roughnessMap.flipY = true;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.magFilter = THREE.NearestFilter;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = anisotropy;
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

/**
 * Generates a TRUE 3D Gothic Pointed Groin Vault Web (`křížová klenba`) for one tile bay!
 * Vertices curve smoothly upward from the four spring corners (y = wallH) to a pointed Gothic
 * groin apex (y = wallH + vaultRise), with inward/downward facing normals for interior rendering.
 */
export function createGothicGroinVaultGeometry(
  cellSize = CELL_SIZE,
  wallH = WALL_HEIGHT,
  vaultRise = VAULT_RISE,
  segs = 8
): THREE.BufferGeometry {
  const half = cellSize * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Pointed Gothic groin surface height: y(u, v) where u,v in [-1, 1]
  // At corners (|u|=1, |v|=1) -> 0; along edges -> pointed arch; at center (0,0) -> vaultRise!
  const vaultHeight = (u: number, v: number): number => {
    const au = Math.abs(u);
    const av = Math.abs(v);
    // Pointed arch profile (Gothic lancet curve instead of flat barrel!)
    const archU = Math.pow(Math.max(0, 1 - au), 0.72);
    const archV = Math.pow(Math.max(0, 1 - av), 0.72);
    // Groin vault intersection: higher ridge along X and Z axes, dipping steeply into the 4 corners
    const groin = Math.min(archU, archV) * 0.55 + Math.max(archU, archV) * 0.45;
    // Slight domical medieval lift near the central boss
    const centerLift = Math.max(0, 1 - Math.hypot(u, v) * 0.82) * 0.18;
    return wallH + vaultRise * Math.min(1.06, groin + centerLift);
  };

  for (let iz = 0; iz <= segs; iz++) {
    const tz = iz / segs;
    const v = tz * 2 - 1;
    for (let ix = 0; ix <= segs; ix++) {
      const tx = ix / segs;
      const u = tx * 2 - 1;
      const x = u * half;
      const z = v * half;
      const y = vaultHeight(u, v);
      positions.push(x, y, z);
      uvs.push(tx, tz);
    }
  }

  const row = segs + 1;
  // Wind triangles so normals point DOWNWARD into the dungeon chamber!
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a single 3D Diagonal Gothic Stone Rib (`klenební žebro`) arching cleanly from one
 * corner corbel up through the apex boss to the opposite corner!
 */
export function createGothicDiagonalRibGeometry(
  cellSize = CELL_SIZE,
  wallH = WALL_HEIGHT,
  vaultRise = VAULT_RISE
): THREE.BufferGeometry {
  const half = cellSize * 0.5 - 0.08;
  const pts: THREE.Vector3[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = t * 2 - 1; // -1 .. +1
    const arch = Math.pow(Math.max(0, 1 - Math.abs(s)), 0.72);
    const y = wallH - 0.12 + (vaultRise + 0.14) * arch;
    pts.push(new THREE.Vector3(s * half, y, s * half));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo=new THREE.TubeGeometry(curve, 14, 0.112, 5, false);
  const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();return flat;
}

/**
 * Generates a 3D Transverse Pointed Gothic Arch Rib (`pas`) spanning across a corridor bay!
 */
export function createGothicTransverseArchGeometry(
  cellSize = CELL_SIZE,
  wallH = WALL_HEIGHT,
  vaultRise = VAULT_RISE
): THREE.BufferGeometry {
  const half = cellSize * 0.5 - 0.06;
  const pts: THREE.Vector3[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = t * 2 - 1;
    const arch = Math.pow(Math.max(0, 1 - Math.abs(s)), 0.68);
    const y = wallH - 0.24 + (vaultRise + 0.1) * arch;
    pts.push(new THREE.Vector3(s * half, y, 0));
  }
  // Nocturna: individual block-shaped voussoirs, not a smooth tube. The curve
  // and portal clearances stay the same; the arch is strictly decorative.
  const blocks: THREE.BufferGeometry[] = [];
  for (let i=0;i<pts.length-1;i++) {
    const p0=pts[i], p1=pts[i+1];
    const center=p0.clone().add(p1).multiplyScalar(0.5);
    const delta=p1.clone().sub(p0);
    const block=new THREE.BoxGeometry(Math.max(0.08,delta.length()+0.012),0.31,0.31);
    block.rotateZ(Math.atan2(delta.y,delta.x));
    block.translate(center.x,center.y,0);
    blocks.push(block);
  }
  const geo=mergeGeometries(blocks);
  blocks.forEach(b=>b.dispose());
  if(!geo) throw new Error('Stone arch geometry merge failed.');
  return geo;
}

/**
 * Creates a soft radial Gaussian smoke/mist texture on an offscreen 2D canvas
 * for silky 3D volumetric floor vapor ribbons (ZERO pixel grid dots!).
 */
export function createSoftMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(140, 175, 200, 0.42)');
  grad.addColorStop(0.45, 'rgba(110, 145, 175, 0.22)');
  grad.addColorStop(0.8, 'rgba(70, 96, 130, 0.06)');
  grad.addColorStop(1, 'rgba(40, 56, 85, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact shadow disc texture so enemies & props never float! */
export function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 5, 12, 0.85)');
  grad.addColorStop(0.55, 'rgba(10, 9, 20, 0.45)');
  grad.addColorStop(1, 'rgba(10, 9, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
let cachedHaloTex: THREE.CanvasTexture | null | undefined;
/** Soft warm radial glow behind wall sconce flames (lazy-cached, zero extra render passes). */
export function createTorchHaloTexture(): THREE.CanvasTexture | null {
  if (cachedHaloTex !== undefined) return cachedHaloTex;
  if (typeof document === 'undefined') { cachedHaloTex = null; return null; }
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) { cachedHaloTex = null; return null; }
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 244, 195, 0.90)');
  g.addColorStop(0.24, 'rgba(255, 166, 64, 0.52)');
  g.addColorStop(0.58, 'rgba(220, 94, 24, 0.16)');
  g.addColorStop(1, 'rgba(120, 34, 8, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedHaloTex = tex;
  return tex;
}

let cachedShaftTex: THREE.CanvasTexture | null | undefined;
/** Subtle diagonal volumetric god-ray texture for ceiling openings & stairways. */
export function createLightShaftTexture(): THREE.CanvasTexture | null {
  if (cachedShaftTex !== undefined) return cachedShaftTex;
  if (typeof document === 'undefined') { cachedShaftTex = null; return null; }
  const w = 64, h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) { cachedShaftTex = null; return null; }
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.14, 'rgba(255, 255, 255, 0.85)');
  vGrad.addColorStop(0.62, 'rgba(255, 255, 255, 0.34)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.24, 'rgba(255,255,255,0.65)');
  hGrad.addColorStop(0.42, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.56, 'rgba(255,255,255,0.52)');
  hGrad.addColorStop(0.76, 'rgba(255,255,255,0.88)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedShaftTex = tex;
  return tex;
}

export function createLightShaftGroup(
  colorHex = 0x8fb8e6,
  height = WALL_HEIGHT + 0.55,
  width = 1.6,
  opacity = 0.14
): THREE.Group {
  const g = new THREE.Group();
  const tex = createLightShaftTexture();
  if (!tex) return g;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  for (let i = 0; i < 2; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    plane.position.set(0, height * 0.5, 0);
    plane.rotation.y = i * (Math.PI / 2) + 0.35;
    plane.rotation.z = 0.22;
    plane.renderOrder = 3;
    g.add(plane);
  }
  return g;
}


/* ── Composite 3D Grounded Medieval Prop Factories (3–10 Parts Each!) ─────── */

export interface SharedPropMaterials {
  stoneCarved: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  forgedIron: THREE.MeshStandardMaterial;
  brassGold: THREE.MeshStandardMaterial;
  crimsonCloth: THREE.MeshStandardMaterial;
  flameCore: THREE.MeshBasicMaterial;
  flameOuter: THREE.MeshBasicMaterial;
  parchment: THREE.MeshStandardMaterial;
  steelBlade: THREE.MeshStandardMaterial;
}

/** 3D Carved Gothic Pilaster Column (plinth + shaft + molded capital) */
export function createPilasterMeshGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.45), mats.stoneDark);
  plinth.position.y = 0.17;
  g.add(plinth);

  const blocks: THREE.BufferGeometry[] = [];
  const h = (WALL_HEIGHT - 0.58) / 6;
  for (let i = 0; i < 6; i++) {
    const part = new THREE.CylinderGeometry(0.205, 0.212, h - 0.011, 6);
    part.translate(0, 0.34 + h * (i + 0.5), 0);
    blocks.push(part);
  }
  const shaftGeo = mergeGeometries(blocks);
  blocks.forEach((b) => b.dispose());
  if (shaftGeo) g.add(new THREE.Mesh(shaftGeo, mats.stoneCarved));

  const neckRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.185, 0.09, 6), mats.stoneDark);
  neckRing.position.y = WALL_HEIGHT - 0.28;
  g.add(neckRing);

  const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), mats.stoneCarved);
  corbel.position.y = WALL_HEIGHT - 0.19;
  g.add(corbel);

  const capital = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.15, 0.52), mats.stoneCarved);
  capital.position.y = WALL_HEIGHT - 0.07;
  g.add(capital);
  return g;
}


/** 3D Gothic Iron Portcullis Archway (locked or raised open!) */
export function createGothicGateGroup(isOpen: boolean, mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const jambH = WALL_HEIGHT - 0.3;

  // Left & Right chamfered stone jambs
  for (const sx of [-1.24, 1.24]) {
    const courses=7;
    const blocks:THREE.BufferGeometry[]=[];
    for(let i=0;i<courses;i++){
      const stone=new THREE.BoxGeometry(0.54+(i%2)*0.035,jambH/courses-0.014,0.52);
      stone.translate(sx,jambH/courses*(i+0.5),0);
      blocks.push(stone);
    }
    const jambGeo=mergeGeometries(blocks);
    blocks.forEach(b=>b.dispose());
    if(jambGeo)g.add(new THREE.Mesh(jambGeo,mats.stoneCarved));
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.58), mats.stoneDark);
    cap.position.set(sx, jambH + 0.06, 0);
    g.add(cap);
  }

  // Pointed Gothic lintel stone arch spanning the top
  const archGeo = createGothicTransverseArchGeometry(CELL_SIZE, WALL_HEIGHT - 0.18, 0.58);
  const arch = new THREE.Mesh(archGeo, mats.stoneCarved);
  g.add(arch);

  const upperFill = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE, 0.42, 0.44), mats.stoneDark);
  upperFill.position.set(0, WALL_HEIGHT + 0.32, 0);
  g.add(upperFill);

  // Forged iron portcullis bars (lowered when locked, hoisted up when open!)
  const portcullis = new THREE.Group();
  const barH = isOpen ? 0.55 : WALL_HEIGHT - 0.15;
  const barY = isOpen ? WALL_HEIGHT - 0.35 : barH * 0.5;

  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.072, barH, 0.072), mats.forgedIron);
    bar.position.set(i * 0.31, barY, 0);
    portcullis.add(bar);
    // Pointed bottom iron spear tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), mats.forgedIron);
    tip.rotation.x = Math.PI;
    tip.position.set(i * 0.31, barY - barH * 0.5 - 0.05, 0);
    portcullis.add(tip);
  }

  // Horizontal forged iron crossbars
  const crossYs = isOpen ? [WALL_HEIGHT - 0.25] : [0.55, 1.35, 2.05];
  for (const cy of crossYs) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.115), mats.forgedIron);
    cross.position.set(0, cy, 0);
    portcullis.add(cross);
  }

  // Rounded wrought rivet heads on both faces of each forged intersection.
  const rivetGeo = new THREE.SphereGeometry(0.026, 6, 4);
  const rivets = new THREE.InstancedMesh(rivetGeo, mats.forgedIron, crossYs.length * 7 * 2);
  const matrix = new THREE.Matrix4();
  let rivetIndex = 0;
  for (const cy of crossYs) {
    for(let i=-3;i<=3;i++) {
      for (const side of [-1,1]) {
        matrix.makeTranslation(i*0.31, cy, side*0.066);
        rivets.setMatrixAt(rivetIndex++,matrix);
      }
    }
  }
  rivets.instanceMatrix.needsUpdate = true;
  portcullis.add(rivets);

  // Heavy riveted medieval lock plate & small recessed keyhole when locked.
  if (!isOpen) {
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.14), mats.forgedIron);
    lockPlate.position.set(0.46, 1.24, 0.02);
    portcullis.add(lockPlate);

    const keyShadowMat = new THREE.MeshBasicMaterial({ color:0x100e0b });
    for(const side of [-1,1]) {
      const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.080,0.080,0.022,10),mats.brassGold);
      escutcheon.rotation.x = Math.PI/2;
      escutcheon.position.set(0.46,1.24,side*0.092+0.02);
      portcullis.add(escutcheon);

      const circle = new THREE.Mesh(new THREE.CircleGeometry(0.025,10),keyShadowMat);
      circle.position.set(0.46,1.26,side*0.105+0.02);
      if(side<0)circle.rotation.y=Math.PI;
      portcullis.add(circle);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.026,0.043,0.006),keyShadowMat);
      slot.position.set(0.46,1.225,side*0.107+0.02);
      portcullis.add(slot);
      for(const dx of [-0.15,0.15])for(const dy of [-0.175,0.175]) {
        const r=new THREE.Mesh(new THREE.SphereGeometry(0.024,6,4),mats.forgedIron);
        r.position.set(0.46+dx,1.24+dy,side*0.093+0.02);
        portcullis.add(r);
      }
    }
  }

  g.add(portcullis);
  return g;
}

/** 3D Stone Pedestal + Iron-Bound Reliquary Chest (alcove loot prop) */
export function createAlcoveChestGroup(hasLoot: boolean, mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped stone pedestal base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.16, 0.86), mats.stoneDark);
  base.position.y = 0.08;
  g.add(base);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.64, 0.68), mats.stoneCarved);
  pillar.position.y = 0.48;
  g.add(pillar);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.88), mats.stoneCarved);
  slab.position.y = 0.86;
  g.add(slab);

  if (hasLoot) {
    // Oak chest body
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.54), mats.oakWood);
    chest.position.y = 1.1;
    g.add(chest);

    // Arched chest lid
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.84, 8, 1, false, 0, Math.PI),
      mats.oakWood
    );
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 1.28;
    g.add(lid);

    // Wrought-iron straps follow the curved lid and continue on the vertical boards.
    for (const bx of [-0.27, 0.27]) {
      const strapArc = new THREE.Mesh(new THREE.CylinderGeometry(0.279,0.279,0.075,12,1,true,0,Math.PI),mats.forgedIron);
      strapArc.rotation.z=Math.PI/2;
      strapArc.position.set(bx,1.28,0);
      g.add(strapArc);
      for(const side of [-1,1]){
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075,0.37,0.023), mats.forgedIron);
        strap.position.set(bx,1.10,side*0.279);
        g.add(strap);
        for(const y of [0.97,1.13,1.25]){
          const rivet=new THREE.Mesh(new THREE.SphereGeometry(0.017,6,4),mats.forgedIron);
          rivet.position.set(bx,y,side*0.295);
          g.add(rivet);
        }
      }
    }
    // Small antique hasp and lock rather than a gold bar through the entire chest.
    for(const side of [-1,1]) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.115,0.16,0.035),mats.forgedIron);
      clasp.position.set(0,1.26,side*0.290);
      g.add(clasp);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.15,0.11,0.047),mats.brassGold);
      lock.position.set(0,1.18,side*0.305);
      g.add(lock);
      const keySlot=new THREE.Mesh(new THREE.BoxGeometry(0.018,0.048,0.005),new THREE.MeshBasicMaterial({color:0x100e0b}));
      keySlot.position.set(0,1.18,side*0.332);
      g.add(keySlot);
    }

    // Wax-sealed parchment scroll beside chest
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.32, 6), mats.parchment);
    scroll.rotation.x = Math.PI / 2;
    scroll.position.set(0.46, 0.98, 0.08);
    g.add(scroll);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.038,0.013,8), mats.crimsonCloth);
    seal.position.set(0.46,1.035,0.09);
    g.add(seal);
  }
  return g;
}

/** Low-profile barrel near a corridor wall. Decorative only, not a blocking tile. */
export function createDecorativeBarrelGroup(mats: SharedPropMaterials): THREE.Group {
  const g=new THREE.Group();
  const profile=[
    new THREE.Vector2(0,0.015), new THREE.Vector2(0.24,0.015),new THREE.Vector2(0.29,0.14),
    new THREE.Vector2(0.325,0.40),new THREE.Vector2(0.30,0.67),new THREE.Vector2(0.24,0.79),
    new THREE.Vector2(0,0.79)
  ];
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(profile,14),mats.oakWood);
  g.add(barrel);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(0.235,0.235,0.035,14),mats.oakWood);
  lid.position.y=0.795;
  g.add(lid);
  for(const [y,r] of [[0.10,0.281],[0.24,0.315],[0.59,0.312],[0.72,0.276]]){
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(r+0.012,r+0.012,0.037,14,1,true),mats.forgedIron);
    hoop.position.y=y;g.add(hoop);
  }
  return g;
}

/** 3D Monastic Reading Lectern with Illuminated Latin Plaque */
export function createInscriptionLecternGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.66), mats.stoneDark);
  base.position.y = 0.09;
  g.add(base);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.36), mats.stoneCarved);
  stand.position.y = 0.64;
  g.add(stand);

  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.56), mats.oakWood);
  desk.position.set(0, 1.15, 0);
  desk.rotation.x = 0.28;
  g.add(desk);

  const folio = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.42), mats.parchment);
  folio.position.set(0, 1.22, 0.02);
  folio.rotation.x = 0.28;
  g.add(folio);

  // Small beeswax candle glowing on lectern corner
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 6), mats.parchment);
  candle.position.set(0.32, 1.24, -0.14);
  g.add(candle);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.11, 5), mats.flameCore);
  flame.position.set(0.32, 1.38, -0.14);
  flame.name = 'animated_flame';
  g.add(flame);
  return g;
}

/** 3D Stone Boží Muka Wayside Shrine with Warm Glowing Lantern (Floor 0 Chronicon!) */
export function createBoziMukaShrineGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.15), mats.stoneDark);
  step.position.y = 0.11;
  g.add(step);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.45, 8), mats.stoneCarved);
  column.position.y = 0.94;
  g.add(column);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.56, 0.64), mats.stoneCarved);
  housing.position.y = 1.92;
  g.add(housing);

  // Warm glowing lantern panes on all 4 sides
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.68), mats.flameCore);
  lantern.position.y = 1.92;
  lantern.name = 'animated_flame';
  g.add(lantern);
  const lanternSide = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.38), mats.flameCore);
  lanternSide.position.y = 1.92;
  lanternSide.name = 'animated_flame';
  g.add(lanternSide);

  // Steep pitched stone cap + forged iron cross
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.42, 4), mats.stoneDark);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.41;
  g.add(roof);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.06), mats.brassGold);
  crossV.position.y = 2.74;
  g.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.06), mats.brassGold);
  crossH.position.y = 2.79;
  g.add(crossH);
  return g;
}

/** 3D Forged-Iron Wall Sconce Torch (mounted on corridor walls!) */
export function createWallSconceGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const solid = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    geo.translate(x, y, z);
    parts.push(geo);
  };
  solid(new THREE.BoxGeometry(.115, .38, .038), 0, -.045, .027);
  for (const y of [-.21, .11]) solid(new THREE.SphereGeometry(.036, 4, 2), 0, y, .052);
  solid(new THREE.BoxGeometry(.048, .046, .33), 0, -.064, .205);
  const brace = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -.205, .045), new THREE.Vector3(0, -.20, .19),
    new THREE.Vector3(0, -.13, .27), new THREE.Vector3(0, -.064, .35),
  ]);
  parts.push(new THREE.TubeGeometry(brace, 4, .023, 4, false));
  // Forged Gothic scroll curl tucked under the bracket
  const scroll = new THREE.TorusGeometry(.052, .014, 3, 8);
  scroll.rotateY(Math.PI / 2);
  solid(scroll, 0, -.14, .135);
  solid(new THREE.CylinderGeometry(.091, .035, .075, 6), 0, .005, .39);
  for (const [y, r] of [[.043, .089], [.16, .128]]) {
    const ring = new THREE.TorusGeometry(r, .017, 3, 6);
    ring.rotateX(Math.PI / 2);
    solid(ring, 0, y, .39);
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a) * .089, .043, .39 + Math.sin(a) * .089);
    const u = new THREE.Vector3(Math.cos(a) * .128, .16, .39 + Math.sin(a) * .128);
    const d = u.clone().sub(v), bar = new THREE.BoxGeometry(.028, d.length(), .028);
    bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    bar.translate(...v.add(u).multiplyScalar(.5).toArray());
    parts.push(bar);
  }
  const metal = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  if (metal) {
    const iron = mats.forgedIron.clone();
    iron.color.setHex(0x35312d);
    iron.map = null; iron.normalMap = null; iron.roughnessMap = null;
    iron.metalness = .34; iron.roughness = .76;
    iron.emissive.setHex(0x35270f); iron.emissiveIntensity = .08;
    g.add(new THREE.Mesh(metal, iron));
  }

  const haloTex = createTorchHaloTexture();
  if (haloTex) {
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffa64d,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: true,
      toneMapped: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 0.34, 0.38);
    halo.scale.set(1.42, 1.42, 1);
    halo.name = 'sconce_halo';
    halo.renderOrder = 1;
    g.add(halo);
  }

  const coreFlame = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22, 5), mats.flameCore);
  coreFlame.position.set(0, 0.23, 0.39);
  coreFlame.name = 'animated_flame';
  g.add(coreFlame);

  const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), mats.flameOuter);
  outerFlame.position.set(0, 0.28, 0.39);
  outerFlame.name = 'animated_flame';
  g.add(outerFlame);
  return g;
}


/** 3D Escape Ladder Leading Up Through Open Hatch (`hatch_up`) */
export function createHatchLadderGroup(mats: SharedPropMaterials, destination:'grove'|'foculus'='grove',
  upperStone?:THREE.MeshStandardMaterial, sky?:THREE.Texture|null, foliage?:THREE.Texture|null): THREE.Group {
 const g=new THREE.Group();
 const height=WALL_HEIGHT+.54, rim=height-.05;
 const box=(mat:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{
   const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);g.add(o);return o;
 };
 // Matching rungs and inclined rails reach the real opening at the top.
 for(const x of [-.32,.32]){
   const rail=box(mats.oakWood,.085,height+.16,.085,x,(height+.16)*.5,-.06);
   rail.rotation.x=.12;
 }
 for(let i=0;i<8;i++)box(mats.oakWood,.69,.067,.067,0,.32+i*.38,-.24+i*.045);
 // Aperture surround and shaft. Four solids, not a full face placed over the opening.
 for(const x of [-.70,.70])box(mats.stoneCarved,.22,.22,1.62,x,rim,0);
 for(const z of [-.70,.70])box(mats.stoneCarved,1.18,.22,.22,0,rim,z);
 const litStone=new THREE.MeshBasicMaterial({color:destination==='foculus'?0xc6a685:0x8292ae,map:(upperStone??mats.stoneDark).map,fog:false,toneMapped:false});
 for(const x of [-.66,.66])box(litStone,.12,.58,1.39,x,rim+.36,0);
 for(const z of [-.65,.65])box(litStone,1.25,.58,.12,0,rim+.36,z);
 // The lid is lifted away from the aperture and visible behind the stone lip.
 const lid=box(mats.oakWood,1.24,.105,1.26,0,rim+.74,-.80);lid.rotation.x=1.1;
 for(const x of [-.43,.43]){
   const strap=box(mats.forgedIron,.085,.12,1.13,x,rim+.74,-.80);strap.rotation.x=1.1;
 }
 if(destination==='foculus'){
   // Warm room beyond the top. An offset patch of authentic room masonry and oak,
   // partly occluded by the shaft; represents the destination, not a blue outdoors.
   box(litStone,2.25,1.15,.16,0,rim+1.16,-.95);
   const roomStone=new THREE.MeshBasicMaterial({color:0xb89c7e,map:(upperStone??mats.stoneCarved).map,toneMapped:false,fog:false});
   box(roomStone,2.15,.12,1.7,0,rim+1.39,.14);
   box(litStone,.15,.66,1.4,-.92,rim+.73,.02);
 }else{
   // Outside shaft: its own trimmed ceiling ring, then the real grove art.
   for(const x of [-1.10,1.10])box(mats.stoneDark,.80,.24,3,x,rim-.08,0);
   for(const z of [-1.10,1.10])box(mats.stoneDark,1.40,.24,.80,0,rim-.08,z);
   const canopy=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({map:sky??null,color:sky?0xffffff:0x28394d,side:THREE.DoubleSide,fog:false,toneMapped:false}));
   canopy.rotation.x=Math.PI/2;canopy.position.set(0,rim+2.3,0);g.add(canopy);
   if(foliage){
     const tree=new THREE.Mesh(new THREE.PlaneGeometry(3.0,2.6),new THREE.MeshBasicMaterial({map:foliage,color:0xa1adbb,alphaTest:.46,side:THREE.DoubleSide,fog:false,toneMapped:false}));
     tree.position.set(-.7,rim+1.32,-1.23);g.add(tree);
   }
 }
  const shaft = createLightShaftGroup(
   destination === 'foculus' ? 0xf0be7a : 0x8fb8e6,
   WALL_HEIGHT + 0.55,
   1.55,
   destination === 'foculus' ? 0.11 : 0.15
 );
 shaft.position.set(0.18, 0.05, 0.12);
 g.add(shaft);
 return g;
}

/** 3D Carved Stone Stairs Leading Up or Down */
export function createStoneStairsGroup(down: boolean, mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const stepH = down ? 0.14 : 0.22 + i * 0.24;
    const stepY = down ? 0.07 - i * 0.02 : stepH * 0.5;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, down ? 0.14 : 0.24, 0.34),
      i % 2 === 0 ? mats.stoneCarved : mats.stoneDark
    );
    step.position.set(0, down ? 0.04 : 0.12 + i * 0.22, -0.75 + i * 0.28);
    g.add(step);
    void stepY;
  }
  // Low stone flanking balustrades
  for (const sx of [-0.88, 0.88]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 1.85), mats.stoneDark);
    wall.position.set(sx, 0.47, 0);
    g.add(wall);
  }
  return g;
}

/**
 * 3D First-Person Heroic Iron-Caged Medieval Torch (attached to camera bottom-right!)
 * Multi-part oak haft, leather grip wraps, forged iron brazier basket, glowing coal bed &
 * layered translucent multi-tongue fire revealing a luminous white-gold inner core!
 */
export function createFirstPersonTorchGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  // Diagonal oak handle
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.72, 7), mats.oakWood);
  haft.position.y = -0.34;
  g.add(haft);

  // Leather grip wraps
  for (let i = 0; i < 3; i++) {
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 7), mats.crimsonCloth);
    wrap.position.y = -0.22 - i * 0.11;
    g.add(wrap);
  }

  // Forged iron collar & fire cage basket
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.045, 0.08, 8), mats.forgedIron);
  collar.position.y = 0.03;
  g.add(collar);

  const coalCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), mats.flameOuter);
  coalCore.position.y = 0.11;
  coalCore.name = 'torch_flame_part';
  g.add(coalCore);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.17, 0.015), mats.forgedIron);
    prong.position.set(Math.cos(a) * 0.068, 0.11, Math.sin(a) * 0.068);
    prong.rotation.z = -Math.cos(a) * 0.18;
    prong.rotation.x = Math.sin(a) * 0.18;
    g.add(prong);
  }
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 5, 10), mats.forgedIron);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.16;
  g.add(topRing);

  // Luminous white-gold inner core flame (always visible inside translucent outer tongues!)
  const innerGroup = new THREE.Group();
  innerGroup.position.y = 0.15;
  innerGroup.name = 'torch_flame_inner';
  const coreMain = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.15, 5), mats.flameCore);
  coreMain.position.y = 0.075;
  innerGroup.add(coreMain);
  const coreBulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), mats.flameCore);
  coreBulb.position.y = 0.035;
  innerGroup.add(coreBulb);
  g.add(innerGroup);

  // Sculpted 3-tongue translucent orange-amber outer fire (renders cleanly over luminous core!)
  const outerGroup = new THREE.Group();
  outerGroup.position.y = 0.14;
  outerGroup.name = 'torch_flame_outer';
  const mainTongue = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 6), mats.flameOuter);
  mainTongue.position.y = 0.12;
  outerGroup.add(mainTongue);

  const leftTongue = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 5), mats.flameOuter);
  leftTongue.position.set(-0.038, 0.085, 0.01);
  leftTongue.rotation.z = 0.24;
  outerGroup.add(leftTongue);

  const rightTongue = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.15, 5), mats.flameOuter);
  rightTongue.position.set(0.036, 0.08, -0.01);
  rightTongue.rotation.z = -0.22;
  outerGroup.add(rightTongue);
  g.add(outerGroup);

  return g;
}

/** 3D First-Person Party Weapons (Havel's flail, silvered sword, dagger, Písař's staff, Abbey shield) */
export function createFirstPersonWeaponRig(mats: SharedPropMaterials): {
  flail: THREE.Group;
  sword: THREE.Group;
  dagger: THREE.Group;
  staff: THREE.Group;
  shield: THREE.Group;
} {
  // 1. Havel's Spiked Iron Flail (composite oak haft + ferrule + chain links + spiked ball)
  const flail = new THREE.Group();
  const fHaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.56, 8), mats.oakWood);
  fHaft.position.y = -0.18;
  flail.add(fHaft);
  const fCap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.028, 0.07, 8), mats.forgedIron);
  fCap.position.y = 0.09;
  flail.add(fCap);
  const fPommel = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mats.brassGold);
  fPommel.position.y = -0.46;
  flail.add(fPommel);
  for (let i = 0; i < 4; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 5, 8), mats.forgedIron);
    link.position.set(0.04 + i * 0.03, 0.13 + i * 0.028, 0);
    link.rotation.y = (i % 2) * (Math.PI / 2);
    flail.add(link);
  }
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.092, 0), mats.forgedIron);
  ball.position.set(0.18, 0.25, 0);
  flail.add(ball);
  for (let a = 0; a < 6; a++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.078, 4), mats.steelBlade);
    const ang = (a / 6) * Math.PI * 2;
    spike.position.set(0.18 + Math.cos(ang) * 0.105, 0.25 + Math.sin(ang) * 0.105, 0);
    spike.rotation.z = ang - Math.PI / 2;
    flail.add(spike);
  }
  flail.visible = false;

  // 2. Havel's Silvered Longsword (grip + brass pommel + crossguard + beveled fuller blade)
  const sword = new THREE.Group();
  const sGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 0.22, 8), mats.oakWood);
  sGrip.position.y = -0.14;
  sword.add(sGrip);
  const sPommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), mats.brassGold);
  sPommel.position.y = -0.26;
  sword.add(sPommel);
  const sGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.036), mats.brassGold);
  sGuard.position.y = -0.02;
  sword.add(sGuard);
  const sBlade = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.62, 0.014), mats.steelBlade);
  sBlade.position.y = 0.30;
  sword.add(sBlade);
  const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), mats.steelBlade);
  sTip.scale.set(1, 1, 0.25);
  sTip.rotation.y = Math.PI / 4;
  sTip.position.y = 0.69;
  sword.add(sTip);
  sword.visible = false;

  // 3. Forged Poniard Dagger
  const dagger = new THREE.Group();
  const dGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 8), mats.oakWood);
  dGrip.position.y = -0.1;
  dagger.add(dGrip);
  const dPommel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), mats.brassGold);
  dPommel.position.y = -0.19;
  dagger.add(dPommel);
  const dGuard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.03), mats.brassGold);
  dagger.add(dGuard);
  const dBlade = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.42, 4), mats.steelBlade);
  dBlade.scale.set(1, 1, 0.28);
  dBlade.position.y = 0.22;
  dagger.add(dBlade);
  dagger.visible = false;

  // 4. Písař's Pilgrim Staff
  const staff = new THREE.Group();
  const stPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.92, 8), mats.oakWood);
  stPole.position.y = 0.1;
  staff.add(stPole);
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 6, 10), mats.brassGold);
  stRing.position.y = 0.46;
  staff.add(stRing);
  const stFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.023, 0.1, 8), mats.forgedIron);
  stFerrule.position.y = 0.56;
  staff.add(stFerrule);
  staff.visible = false;

  // 5. Havel's Iron-Bound Oak Abbey Shield
  const shield = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.045), mats.oakWood);
  shield.add(board);
  const rimTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.054), mats.forgedIron);
  rimTop.position.y = 0.28;
  shield.add(rimTop);
  const rimBot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.054), mats.forgedIron);
  rimBot.position.y = -0.28;
  shield.add(rimBot);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.48, 0.055), mats.crimsonCloth);
  shield.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.055), mats.crimsonCloth);
  crossH.position.y = 0.08;
  shield.add(crossH);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), mats.forgedIron);
  boss.scale.set(1, 1, 0.45);
  boss.position.set(0, 0.08, 0.028);
  shield.add(boss);
  shield.visible = false;

  return { flail, sword, dagger, staff, shield };
}

/** A nailed crate with air holes, or what is left of it once it burst. Something inside is awake: see `crate_body`. */
export function createEnemyCrateGroup(opened: boolean, mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    return geo;
  };
  const add = (parts: THREE.BufferGeometry[], mat: THREE.Material, to: THREE.Object3D) => {
    const geo = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (geo) to.add(new THREE.Mesh(geo, mat));
  };
  if (opened) {
    // Lies flat, so nothing stands in the way any more
    add([
      plank(1.05, 0.05, 0.2, -0.3, 0.04, 0.25, 0, 0.5), plank(0.95, 0.05, 0.18, 0.28, 0.05, -0.2, 0, -0.35),
      plank(0.8, 0.05, 0.2, 0.1, 0.09, 0.32, 0, 1.2, 0.09), plank(0.7, 0.05, 0.17, -0.38, 0.06, -0.32, 0, 2.2),
      plank(0.55, 0.05, 0.18, 0.5, 0.05, 0.38, 0, 0.15),
    ], mats.oakWood, g);
    add([plank(0.62, 0.03, 0.05, -0.1, 0.12, 0, 0, 0.8), plank(0.4, 0.03, 0.05, 0.36, 0.09, 0.08, 0, -0.9)], mats.forgedIron, g);
    return g;
  }
  const body = new THREE.Group();
  body.name = 'crate_body';
  const W = 1.12, H = 0.98, boards: THREE.BufferGeometry[] = [], iron: THREE.BufferGeometry[] = [];
  // Five boards a side with gaps between them; the dark core shows through
  for (let i = 0; i < 5; i++) {
    const y = 0.11 + i * (H - 0.03) / 5;
    for (const s of [-1, 1]) boards.push(plank(W, 0.165, 0.05, 0, y, s * W / 2), plank(0.05, 0.165, W, s * W / 2, y, 0));
    boards.push(plank(W + 0.06, 0.05, 0.205, 0, H + 0.02, (i - 2) * 0.226));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) boards.push(plank(0.12, H, 0.12, x * (W / 2 + 0.01), H / 2, z * (W / 2 + 0.01)));
  for (const s of [-1, 1]) for (const y of [0.2, 0.8]) iron.push(plank(W + 0.17, 0.05, 0.025, 0, y, s * (W / 2 + 0.075)), plank(0.025, 0.05, W + 0.17, s * (W / 2 + 0.075), y, 0));
  add(boards, mats.oakWood, body);
  add(iron, mats.forgedIron, body);
  add([plank(W - 0.08, H - 0.06, W - 0.08, 0, H / 2, 0)], mats.stoneDark, body);
  g.add(body);
  return g;
}

/** A brick that does not quite sit in its wall; taken out, a dark hole. Local origin in the face of the wall, at height `y`.
 * It wears the very piece of the wall it was cut from, so only the shifted pattern and the gap give it away. */
export function createLooseBrickGroup(taken: boolean, wall: THREE.Material, y: number): THREE.Group {
  const g = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.476, 0.236), new THREE.MeshBasicMaterial({ color: 0x0b0806 }));
  hole.position.z = 0.012;
  g.add(hole);
  const geo = new THREE.BoxGeometry(0.46, 0.21, taken ? 0.24 : 0.09);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * (0.46 / CELL_SIZE), (y + (uv.getY(i) - 0.5) * 0.21) / WALL_HEIGHT);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(taken ? 0.7 : 0.86), 3));
  const brick = new THREE.Mesh(geo, wall);
  if (taken) {
    brick.position.set(0.16, 0.105 - y, 0.42);
    brick.rotation.set(0, 0.6, 0);
  } else {
    brick.position.set(0.006, -0.006, 0.03);
    brick.rotation.set(0.02, 0.06, 0.028);
  }
  g.add(brick);
  return g;
}

/** A caged tallow lantern on a short chain. Local origin on the floor under it. */
export function createHangingLanternGroup(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const y = 2.12, iron: THREE.BufferGeometry[] = [];
  const put = (geo: THREE.BufferGeometry, x: number, py: number, z: number) => iron.push(geo.translate(x, py, z));
  put(new THREE.BoxGeometry(0.022, 0.62, 0.022), 0, y + 0.6, 0);
  put(new THREE.BoxGeometry(0.24, 0.03, 0.24), 0, y - 0.15, 0);
  put(new THREE.BoxGeometry(0.2, 0.03, 0.2), 0, y + 0.17, 0);
  put(new THREE.BoxGeometry(0.11, 0.09, 0.11), 0, y + 0.23, 0);
  for (const x of [-0.095, 0.095]) for (const z of [-0.095, 0.095]) put(new THREE.BoxGeometry(0.018, 0.32, 0.018), x, y, z);
  const geo = mergeGeometries(iron);
  iron.forEach((p) => p.dispose());
  if (geo) g.add(new THREE.Mesh(geo, mats.forgedIron));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.15, 5), mats.flameCore);
  flame.position.y = y - 0.05;
  g.add(flame);
  return g;
}

/** Outline of a hole for the cat, from its left foot over the arch to the right one; metres, floor at 0. */
const catArch = (): [number, number][] => {
  const w = 0.34, spring = 0.36, out: [number, number][] = [[-w, 0]];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (Math.PI * i) / 8;
    // Worn, not cut: the arch is a little uneven
    out.push([Math.cos(a) * (w + (i % 3 === 1 ? 0.018 : 0)), spring + Math.sin(a) * (0.31 + (i % 2 ? 0.014 : 0))]);
  }
  out.push([w, 0]);
  return out;
};
/** The same face as gothicWallAO, with a hole for the cat by the floor. Local origin in the middle of the face. */
export function createCatHoleWallGeometry(width: number, height: number): THREE.BufferGeometry {
  const h = height / 2, shape = new THREE.Shape();
  shape.moveTo(-width / 2, -h);
  for (const [x, y] of catArch()) shape.lineTo(x, y - h);
  shape.lineTo(width / 2, -h);
  shape.lineTo(width / 2, h);
  shape.lineTo(-width / 2, h);
  const geo = new THREE.ShapeGeometry(shape);
  const p = geo.getAttribute('position'), uv = geo.getAttribute('uv'), colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, p.getX(i) / width + 0.5, p.getY(i) / height + 0.5);
    const a = Math.abs(p.getX(i)) < 0.4 ? 0.78 : p.getY(i) < 0 ? 0.74 : 0.82;
    colors.push(a, a, a);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}
/** The way through the wall itself, along Z, one square long; seen from inside and through its mouths. */
export function createCatTunnel(wall: THREE.Material, length: number): THREE.Mesh {
  const arch = catArch(), pos: number[] = [], uv: number[] = [], col: number[] = [], steps = 4;
  const quad = (a: number[], b: number[], c: number[], d: number[], ua: number, ub: number, va: number, vb: number, la: number, lb: number) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
    for (const l of [la, la, lb, la, lb, lb]) col.push(l, l, l);
  };
  const rim = [...arch, arch[0]];
  for (let s = 0; s < steps; s++) {
    const z0 = -length / 2 + (length * s) / steps, z1 = -length / 2 + (length * (s + 1)) / steps;
    const light = (z: number) => 0.34 + 0.4 * Math.abs(z / (length / 2)) ** 2;
    let run = 0;
    for (let i = 0; i < rim.length - 1; i++) {
      const [x0, y0] = rim[i], [x1, y1] = rim[i + 1], len = Math.hypot(x1 - x0, y1 - y0);
      quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], run / length, (run + len) / length, z0 / length, z1 / length, light(z0), light(z1));
      run += len;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, wall);
}
/** An iron lever low on a wall, facing +Z. Its foot is at the origin. */
export function createCatLever(pulled: boolean, mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.05), mats.forgedIron);
  plate.position.set(0, 0.3, 0.03);
  const arm = new THREE.Group();
  arm.position.set(0, 0.32, 0.06);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.44, 6), mats.forgedIron);
  rod.position.y = 0.22;
  const grip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 5), mats.oakWood);
  grip.position.y = 0.45;
  arm.add(rod, grip);
  arm.rotation.x = pulled ? 2.2 : 0.75;
  g.add(plate, arm);
  return g;
}
/** A small bag forgotten on the floor. */
export function createCatFind(mats: SharedPropMaterials): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.MeshLambertMaterial({ color: 0x6f5334, flatShading: true });
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), cloth);
  bag.scale.set(1.15, 0.72, 0.95);
  bag.position.y = 0.115;
  const neck = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.15, 6), cloth);
  neck.position.set(0.05, 0.25, 0);
  neck.rotation.z = -0.4;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.02), mats.brassGold);
  buckle.position.set(0.02, 0.13, 0.165);
  g.add(bag, neck, buckle);
  return g;
}
/** Twelve old strokes and a fresh one, scratched low into a wall facing +Z. */
export function createCatTally(): THREE.Group {
  const g = new THREE.Group();
  const old = new THREE.MeshBasicMaterial({ color: 0x8d7c62 }), fresh = new THREE.MeshBasicMaterial({ color: 0xe8d3a4 });
  for (let i = 0; i < 13; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(i === 12 ? 0.021 : 0.016, 0.17 + ((i * 7) % 5) * 0.012), i === 12 ? fresh : old);
    s.position.set(-0.42 + i * 0.066 + (i === 12 ? 0.03 : 0), 0.34 + ((i * 5) % 3) * 0.01, 0.02);
    s.rotation.z = -0.12 + ((i * 3) % 7) * 0.035;
    g.add(s);
  }
  return g;
}
