import { Direction, DungeonTile, FloorMap } from './types';

/** Cardinal directions mapped to radians in top-down grid space (+X East, +Y South) */
export const DIR_TO_RAD: Record<Direction, number> = {
  0: -Math.PI / 2, // North (dy = -1)
  1: 0,            // East  (dx = +1)
  2: Math.PI / 2,  // South (dy = +1)
  3: Math.PI,      // West  (dx = -1)
};

export interface SmoothCamera {
  x: number;
  y: number;
  angle: number;
  bobPhase: number;
  bobAmp: number;
  floorId: number;
}

export interface TransparentHit {
  mapX: number;
  mapY: number;
  tile: DungeonTile;
  perpDist: number;
  wallX: number;
  side: 0 | 1;
}

export interface WallRayHit {
  hit: boolean;
  mapX: number;
  mapY: number;
  tile: DungeonTile | null;
  perpWallDist: number;
  side: 0 | 1;
  wallX: number;
  transparentHits: TransparentHit[];
}

export function isSolidRayWall(tile: DungeonTile | null): boolean {
  if (!tile) return true;
  return (
    tile.kind === 'wall' || tile.kind === 'cave_rock' ||
    tile.kind === 'bush_wall' ||
    tile.kind === 'secret_wall' ||
    tile.kind === 'sealed_deep' || tile.kind === 'breachable_wall'
  );
}

export function isTransparentDoorPlane(tile: DungeonTile | null): boolean {
  if (!tile) return false;
  return tile.kind === 'door_locked' || tile.kind === 'door_open';
}

export function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Smoothly glides the 3D camera toward the discrete grid cell center (x+0.5, y+0.5)
 * and target cardinal heading, giving crisp Lands-of-Lore / Grimrock 3D motion
 * while preserving exact tile-by-tile Dungeon Master gameplay.
 */
export function stepCameraTowards(
  cam: SmoothCamera,
  targetGridX: number,
  targetGridY: number,
  targetDir: Direction,
  floorId: number,
  dt: number
): boolean {
  const tx = targetGridX + 0.5;
  const ty = targetGridY + 0.5;
  const tAngle = DIR_TO_RAD[targetDir];

  // Snap instantaneously on floor transitions (stairs / hatch)
  if (cam.floorId !== floorId) {
    cam.x = tx;
    cam.y = ty;
    cam.angle = tAngle;
    cam.bobAmp = 0;
    cam.floorId = floorId;
    return true;
  }

  const dx = tx - cam.x;
  const dy = ty - cam.y;
  const distSq = dx * dx + dy * dy;
  const angDelta = normalizeAngleDelta(tAngle - cam.angle);

  const moveFactor = 1 - Math.exp(-16 * dt);
  const turnFactor = 1 - Math.exp(-18 * dt);

  let moving = false;

  if (distSq > 0.0001) {
    cam.x += dx * moveFactor;
    cam.y += dy * moveFactor;
    cam.bobPhase += dt * 22;
    cam.bobAmp = Math.min(1, Math.sqrt(distSq) * 2.2);
    moving = true;
  } else {
    cam.x = tx;
    cam.y = ty;
    cam.bobAmp *= Math.exp(-18 * dt);
    if (cam.bobAmp < 0.01) cam.bobAmp = 0;
  }

  if (Math.abs(angDelta) > 0.002) {
    cam.angle += angDelta * turnFactor;
    moving = true;
  } else {
    cam.angle = tAngle;
  }

  return moving;
}

/**
 * Pure Digital Differential Analysis (DDA) 3D raycaster.
 * Returns exact fish-eye-free perpendicular wall distance, hit texture coordinate (0..1),
 * cardinal face orientation, and any mid-tile transparent iron grates crossed along the ray.
 */
export function castWallRay(
  floorMap: FloorMap,
  startX: number,
  startY: number,
  rayDirX: number,
  rayDirY: number,
  maxSteps = 18
): WallRayHit {
  let mapX = Math.floor(startX);
  let mapY = Math.floor(startY);

  const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
  const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

  let stepX = 1;
  let stepY = 1;
  let sideDistX = 0;
  let sideDistY = 0;

  if (rayDirX < 0) {
    stepX = -1;
    sideDistX = (startX - mapX) * deltaDistX;
  } else {
    stepX = 1;
    sideDistX = (mapX + 1.0 - startX) * deltaDistX;
  }

  if (rayDirY < 0) {
    stepY = -1;
    sideDistY = (startY - mapY) * deltaDistY;
  } else {
    stepY = 1;
    sideDistY = (mapY + 1.0 - startY) * deltaDistY;
  }

  let side: 0 | 1 = 0;
  let hitTile: DungeonTile | null = null;
  let hit = false;
  const transparentHits: TransparentHit[] = [];

  for (let step = 0; step < maxSteps; step++) {
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }

    const tile =
      mapY >= 0 && mapY < floorMap.height && mapX >= 0 && mapX < floorMap.width
        ? floorMap.tiles[mapY][mapX]
        : null;

    if (isTransparentDoorPlane(tile) && tile) {
      // Intersect thin mid-tile plane at center of the doorway cell so player sees through iron bars!
      const entryDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      const midDist = Math.max(0.08, entryDist + (side === 0 ? deltaDistX : deltaDistY) * 0.5);
      // Verify hit falls inside this tile cell
      const hx = startX + rayDirX * midDist;
      const hy = startY + rayDirY * midDist;
      if (Math.floor(hx) === mapX && Math.floor(hy) === mapY) {
        const wallX = side === 0 ? hy - Math.floor(hy) : hx - Math.floor(hx);
        transparentHits.push({
          mapX,
          mapY,
          tile,
          perpDist: midDist,
          wallX,
          side,
        });
      }
      continue;
    }

    if (isSolidRayWall(tile)) {
      hit = true;
      hitTile = tile;
      break;
    }
  }

  const perpWallDist = Math.max(
    0.05,
    side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY
  );

  let wallX =
    side === 0
      ? startY + perpWallDist * rayDirY
      : startX + perpWallDist * rayDirX;
  wallX -= Math.floor(wallX);

  return {
    hit,
    mapX,
    mapY,
    tile: hitTile,
    perpWallDist,
    side,
    wallX,
    transparentHits,
  };
}
