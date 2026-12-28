import { HALF_W, HALF_D, getObstacles } from './officeLayout.js';

const CELL = 0.4;
const PADDING = 0.34; // Employee collision radius buffer
const WALL_MARGIN = 0.55;

const MIN_X = -HALF_W + WALL_MARGIN;
const MAX_X = HALF_W - WALL_MARGIN;
const MIN_Z = -HALF_D + WALL_MARGIN;
const MAX_Z = HALF_D - WALL_MARGIN;

const COLS = Math.floor((MAX_X - MIN_X) / CELL) + 1;
const ROWS = Math.floor((MAX_Z - MIN_Z) / CELL) + 1;

const OBSTACLES = getObstacles();

function isInsideObstacle(x, z, pad = PADDING) {
  if (x < MIN_X || x > MAX_X || z < MIN_Z || z > MAX_Z) return true;
  for (const o of OBSTACLES) {
    if (x >= o.minX - pad && x <= o.maxX + pad && z >= o.minZ - pad && z <= o.maxZ + pad) {
      return true;
    }
  }
  return false;
}

// Precompute static walkability grid
const GRID = new Uint8Array(COLS * ROWS);
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const x = MIN_X + c * CELL;
    const z = MIN_Z + r * CELL;
    GRID[r * COLS + c] = isInsideObstacle(x, z, PADDING) ? 1 : 0;
  }
}

function worldToGrid(x, z) {
  const c = Math.max(0, Math.min(COLS - 1, Math.round((x - MIN_X) / CELL)));
  const r = Math.max(0, Math.min(ROWS - 1, Math.round((z - MIN_Z) / CELL)));
  return [c, r];
}

function gridToWorld(c, r) {
  return [MIN_X + c * CELL, MIN_Z + r * CELL];
}

function findNearestWalkable(c0, r0) {
  if (GRID[r0 * COLS + c0] === 0) return [c0, r0];
  const maxRadius = 10;
  for (let rad = 1; rad <= maxRadius; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS && GRID[r * COLS + c] === 0) {
          return [c, r];
        }
      }
    }
  }
  return [c0, r0];
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

// Breadth-First Search open-aisle pathfinding (strictly avoids diagonal corner clipping)
export function findPathBFS(startX, startZ, goalX, goalZ) {
  const [sc0, sr0] = worldToGrid(startX, startZ);
  const [gc0, gr0] = worldToGrid(goalX, goalZ);
  const [sc, sr] = findNearestWalkable(sc0, sr0);
  const [gc, gr] = findNearestWalkable(gc0, gr0);

  if (sc === gc && sr === gr) {
    return [[goalX, goalZ]];
  }

  const total = COLS * ROWS;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const startIdx = sr * COLS + sc;
  const goalIdx = gr * COLS + gc;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  let found = false;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const r = Math.floor(cur / COLS);
    const c = cur % COLS;

    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const nIdx = nr * COLS + nc;
      if (visited[nIdx] || GRID[nIdx] === 1) continue;
      // Prevent diagonal clipping past obstacle corners
      if (dc !== 0 && dr !== 0) {
        if (GRID[r * COLS + nc] === 1 || GRID[nr * COLS + c] === 1) continue;
      }
      visited[nIdx] = 1;
      parent[nIdx] = cur;
      queue[tail++] = nIdx;
    }
  }

  if (!found) {
    return [gridToWorld(sc, sr)];
  }

  const rawPath = [];
  let cur = goalIdx;
  while (cur !== -1) {
    const r = Math.floor(cur / COLS);
    const c = cur % COLS;
    rawPath.push(gridToWorld(c, r));
    cur = parent[cur];
  }
  rawPath.reverse();

  // Thin waypoints slightly for natural movement while keeping turns crisp
  const smoothed = [];
  for (let i = 0; i < rawPath.length; i++) {
    if (i === 0 || i === rawPath.length - 1) {
      smoothed.push(rawPath[i]);
    } else {
      const [px, pz] = smoothed[smoothed.length - 1];
      const [cx, cz] = rawPath[i];
      const [nx, nz] = rawPath[i + 1];
      const dx1 = cx - px;
      const dz1 = cz - pz;
      const dx2 = nx - cx;
      const dz2 = nz - cz;
      const cross = Math.abs(dx1 * dz2 - dz1 * dx2);
      if (cross > 0.01) {
        smoothed.push(rawPath[i]);
      }
    }
  }

  return smoothed.length > 0 ? smoothed : [[goalX, goalZ]];
}

// Runtime AABB safety resolver: guarantees an employee never clips into furniture
export function clampOutsideObstacles(x, z) {
  let cx = Math.max(MIN_X, Math.min(MAX_X, x));
  let cz = Math.max(MIN_Z, Math.min(MAX_Z, z));
  const pad = PADDING * 0.85;

  for (const o of OBSTACLES) {
    if (cx > o.minX - pad && cx < o.maxX + pad && cz > o.minZ - pad && cz < o.maxZ + pad) {
      const pushLeft = Math.abs(cx - (o.minX - pad));
      const pushRight = Math.abs(o.maxX + pad - cx);
      const pushTop = Math.abs(cz - (o.minZ - pad));
      const pushBottom = Math.abs(o.maxZ + pad - cz);
      const m = Math.min(pushLeft, pushRight, pushTop, pushBottom);
      if (m === pushLeft) cx = o.minX - pad;
      else if (m === pushRight) cx = o.maxX + pad;
      else if (m === pushTop) cz = o.minZ - pad;
      else cz = o.maxZ + pad;
    }
  }
  return [cx, cz];
}

// Dynamic employee-to-employee collision avoidance (predictive personal-space steering + separation)
export function applyCrowdAvoidance(selfId, x, z, dirX, dirZ, positionRegistry, minDist = 0.78) {
  if (!positionRegistry?.current) return [dirX, dirZ, 0, 0];
  let steerX = 0;
  let steerZ = 0;
  let pushX = 0;
  let pushZ = 0;
  const aheadX = x + dirX * 0.65;
  const aheadZ = z + dirZ * 0.65;

  for (const [otherId, other] of Object.entries(positionRegistry.current)) {
    if (otherId === selfId || !other) continue;
    const ox = other.x;
    const oz = other.z;
    if (typeof ox !== 'number' || typeof oz !== 'number') continue;

    // Immediate personal-space separation
    const dx = x - ox;
    const dz = z - oz;
    const d = Math.hypot(dx, dz);
    if (d > 0.0001 && d < minDist) {
      const strength = (minDist - d) / minDist;
      const nx = dx / d;
      const nz = dz / d;
      pushX += nx * strength * 0.55;
      pushZ += nz * strength * 0.55;
      steerX += nx * strength * 1.4;
      steerZ += nz * strength * 1.4;
    }

    // Predictive look-ahead avoidance (sidestep smoothly around oncoming/standing colleagues)
    const pdx = aheadX - ox;
    const pdz = aheadZ - oz;
    const pd = Math.hypot(pdx, pdz);
    if (pd > 0.0001 && pd < minDist * 1.15) {
      const w = (minDist * 1.15 - pd) / (minDist * 1.15);
      // Tangential right-hand rule bias so two oncoming walkers don't deadlock!
      const sideSign = selfId < otherId ? 1 : -1;
      steerX += (pdx / pd) * w * 0.9 - dirZ * sideSign * w * 0.6;
      steerZ += (pdz / pd) * w * 0.9 + dirX * sideSign * w * 0.6;
    }
  }

  let vx = dirX + steerX;
  let vz = dirZ + steerZ;
  const len = Math.hypot(vx, vz);
  if (len > 0.0001) {
    vx /= len;
    vz /= len;
  }
  return [vx, vz, pushX, pushZ];
}
