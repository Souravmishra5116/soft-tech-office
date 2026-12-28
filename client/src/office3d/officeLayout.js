// Central layout & AABB obstacle definition for Soft-Tech Virtual 3D Software Office (Phase 3)
// Enlarged room interior spans x: [-14, 14], z: [-10, 10]

export const ROOM_WIDTH = 28;
export const ROOM_DEPTH = 20;
export const WALL_HEIGHT = 3.8;
export const HALF_W = ROOM_WIDTH / 2;
export const HALF_D = ROOM_DEPTH / 2;

// Workspace Desks (spacious aisles on the west/north side)
export const DESKS = [
  {
    id: 0,
    label: 'Manager Desk',
    isManager: true,
    position: [-2.8, 0, -6.4],
    rotationY: 0,
    width: 2.3,
    depth: 1.05,
    seatPos: [-2.8, 0, -7.28],
    approachPos: [-2.8, 0, -8.15],
    facingYaw: 0,
    monitors: 2,
    hasPhone: true,
    hasLamp: true,
    hasLaptop: true,
  },
  {
    id: 1,
    label: 'Desk 1',
    position: [-8.6, 0, -2.6],
    rotationY: Math.PI,
    width: 1.8,
    depth: 0.88,
    seatPos: [-8.6, 0, -1.78],
    approachPos: [-8.6, 0, -0.9],
    facingYaw: Math.PI,
    monitors: 2,
    hasPhone: true,
    hasLamp: true,
    hasLaptop: false,
  },
  {
    id: 2,
    label: 'Desk 2',
    position: [-5.2, 0, -2.6],
    rotationY: Math.PI,
    width: 1.8,
    depth: 0.88,
    seatPos: [-5.2, 0, -1.78],
    approachPos: [-5.2, 0, -0.9],
    facingYaw: Math.PI,
    monitors: 1,
    hasPhone: false,
    hasLamp: true,
    hasLaptop: true,
  },
  {
    id: 3,
    label: 'Desk 3',
    position: [-1.8, 0, -2.6],
    rotationY: Math.PI,
    width: 1.8,
    depth: 0.88,
    seatPos: [-1.8, 0, -1.78],
    approachPos: [-1.8, 0, -0.9],
    facingYaw: Math.PI,
    monitors: 2,
    hasPhone: true,
    hasLamp: false,
    hasLaptop: false,
  },
  {
    id: 4,
    label: 'Desk 4',
    position: [-8.6, 0, 1.2],
    rotationY: Math.PI,
    width: 1.8,
    depth: 0.88,
    seatPos: [-8.6, 0, 2.02],
    approachPos: [-8.6, 0, 2.9],
    facingYaw: Math.PI,
    monitors: 1,
    hasPhone: true,
    hasLamp: true,
    hasLaptop: true,
  },
  {
    id: 5,
    label: 'Desk 5',
    position: [-5.2, 0, 1.2],
    rotationY: Math.PI,
    width: 1.8,
    depth: 0.88,
    seatPos: [-5.2, 0, 2.02],
    approachPos: [-5.2, 0, 2.9],
    facingYaw: Math.PI,
    monitors: 2,
    hasPhone: false,
    hasLamp: true,
    hasLaptop: true,
  },
];

// Lounge Zone (south center) — wide clear walkway between sofa and coffee table!
export const LOUNGE_SOFA = { position: [-0.2, 0, 8.55], width: 3.1, depth: 0.9 };
export const COFFEE_TABLE = { position: [-0.2, 0, 5.75], width: 1.7, depth: 0.8 };
export const BOOKSHELF = { position: [-13.35, 0, -3.2], width: 0.58, depth: 3.0 };

// Game Zone: 8-Ball Pool Table (south-west)
export const POOL_TABLE = {
  position: [-8.8, 0, 6.8],
  width: 2.55,
  depth: 1.38,
  height: 0.82,
};

// Chai / Coffee Corner (east mid, right next to Cafeteria)
export const CHAI_COUNTER = { position: [6.8, 0, 0.3], width: 2.5, depth: 0.72 };

// Cafeteria Zone (south-east)
export const CAFE_COUNTER = { position: [12.9, 0, 5.4], width: 0.9, depth: 4.4 };
export const CAFE_FRIDGE = { position: [12.9, 0, 2.2], width: 0.9, depth: 0.95 };
export const WATER_COOLER = { position: [12.9, 0, 8.4], width: 0.62, depth: 0.62 };
export const CAFE_TABLES = [
  { id: 'cafe-a', position: [7.6, 0, 5.0], width: 1.75, depth: 1.05 },
  { id: 'cafe-b', position: [9.4, 0, 7.6], width: 1.75, depth: 1.05 },
];

// Meeting Room (north-east, enclosed with glass partitions & walkable sliding doorway!)
export const MEETING_ROOM = {
  minX: 4.5,
  maxX: 13.8,
  minZ: -9.8,
  maxZ: -1.8,
  doorMinZ: -5.8,
  doorMaxZ: -3.5, // wide 2.3m sliding glass door
  tablePos: [9.2, 0, -5.6],
  tableWidth: 3.4,
  tableDepth: 1.45,
};

// Organic potted indoor plants placed cleanly in open corners
export const PLANTS = [
  { position: [-12.9, 0, -8.8], radius: 0.48 },
  { position: [-12.9, 0, 8.9], radius: 0.48 },
  { position: [3.2, 0, -8.8], radius: 0.45 },
  { position: [3.4, 0, 8.9], radius: 0.45 },
  { position: [12.9, 0, -8.8], radius: 0.45 },
  { position: [-4.4, 0, 8.9], radius: 0.42 },
  { position: [12.9, 0, -0.4], radius: 0.44 },
];

// Open-aisle roaming waypoints guaranteed to stay clear of all furniture & glass walls
export const ROAM_WAYPOINTS = [
  [-2.8, -4.4],
  [-6.8, -4.4],
  [1.4, -4.4],
  [1.4, -0.2],
  [-3.4, -0.2],
  [-6.9, -0.2],
  [-11.2, -0.2],
  [-2.0, 3.6],
  [2.4, 3.6],
  [-6.8, 3.8],
  [-11.0, 3.8],
  [6.8, 2.2],
  [9.8, 2.6],
  [9.8, 5.2],
  [5.4, 6.2],
  [2.6, 6.6],
  [6.0, -4.6], // inside Meeting Room doorway!
  [9.2, -3.4], // inside Meeting Room
  [9.2, -7.8], // inside Meeting Room
];

// Build exact AABB obstacle rectangles (including glass walls leaving doorway open!)
export function getObstacles() {
  const obs = [];

  for (const d of DESKS) {
    obs.push({
      name: d.label,
      minX: d.position[0] - d.width / 2,
      maxX: d.position[0] + d.width / 2,
      minZ: d.position[2] - d.depth / 2,
      maxZ: d.position[2] + d.depth / 2,
    });
  }

  // Lounge sofa & coffee table
  obs.push({
    name: 'Sofa',
    minX: LOUNGE_SOFA.position[0] - LOUNGE_SOFA.width / 2,
    maxX: LOUNGE_SOFA.position[0] + LOUNGE_SOFA.width / 2,
    minZ: LOUNGE_SOFA.position[2] - LOUNGE_SOFA.depth / 2,
    maxZ: LOUNGE_SOFA.position[2] + LOUNGE_SOFA.depth / 2,
  });
  obs.push({
    name: 'CoffeeTable',
    minX: COFFEE_TABLE.position[0] - COFFEE_TABLE.width / 2,
    maxX: COFFEE_TABLE.position[0] + COFFEE_TABLE.width / 2,
    minZ: COFFEE_TABLE.position[2] - COFFEE_TABLE.depth / 2,
    maxZ: COFFEE_TABLE.position[2] + COFFEE_TABLE.depth / 2,
  });

  // Bookshelf
  obs.push({
    name: 'Bookshelf',
    minX: BOOKSHELF.position[0] - BOOKSHELF.width / 2,
    maxX: BOOKSHELF.position[0] + BOOKSHELF.width / 2,
    minZ: BOOKSHELF.position[2] - BOOKSHELF.depth / 2,
    maxZ: BOOKSHELF.position[2] + BOOKSHELF.depth / 2,
  });

  // Pool table
  obs.push({
    name: 'PoolTable',
    minX: POOL_TABLE.position[0] - POOL_TABLE.width / 2,
    maxX: POOL_TABLE.position[0] + POOL_TABLE.width / 2,
    minZ: POOL_TABLE.position[2] - POOL_TABLE.depth / 2,
    maxZ: POOL_TABLE.position[2] + POOL_TABLE.depth / 2,
  });

  // Chai corner counter
  obs.push({
    name: 'ChaiCounter',
    minX: CHAI_COUNTER.position[0] - CHAI_COUNTER.width / 2,
    maxX: CHAI_COUNTER.position[0] + CHAI_COUNTER.width / 2,
    minZ: CHAI_COUNTER.position[2] - CHAI_COUNTER.depth / 2,
    maxZ: CHAI_COUNTER.position[2] + CHAI_COUNTER.depth / 2,
  });

  // Cafeteria counter, fridge, water cooler & dining tables
  obs.push({
    name: 'CafeCounter',
    minX: CAFE_COUNTER.position[0] - CAFE_COUNTER.width / 2,
    maxX: CAFE_COUNTER.position[0] + CAFE_COUNTER.width / 2,
    minZ: CAFE_COUNTER.position[2] - CAFE_COUNTER.depth / 2,
    maxZ: CAFE_COUNTER.position[2] + CAFE_COUNTER.depth / 2,
  });
  obs.push({
    name: 'CafeFridge',
    minX: CAFE_FRIDGE.position[0] - CAFE_FRIDGE.width / 2,
    maxX: CAFE_FRIDGE.position[0] + CAFE_FRIDGE.width / 2,
    minZ: CAFE_FRIDGE.position[2] - CAFE_FRIDGE.depth / 2,
    maxZ: CAFE_FRIDGE.position[2] + CAFE_FRIDGE.depth / 2,
  });
  obs.push({
    name: 'WaterCooler',
    minX: WATER_COOLER.position[0] - WATER_COOLER.width / 2,
    maxX: WATER_COOLER.position[0] + WATER_COOLER.width / 2,
    minZ: WATER_COOLER.position[2] - WATER_COOLER.depth / 2,
    maxZ: WATER_COOLER.position[2] + WATER_COOLER.depth / 2,
  });
  for (const t of CAFE_TABLES) {
    obs.push({
      name: t.id,
      minX: t.position[0] - t.width / 2,
      maxX: t.position[0] + t.width / 2,
      minZ: t.position[2] - t.depth / 2,
      maxZ: t.position[2] + t.depth / 2,
    });
  }

  // Meeting Room conference table
  obs.push({
    name: 'MeetingTable',
    minX: MEETING_ROOM.tablePos[0] - MEETING_ROOM.tableWidth / 2,
    maxX: MEETING_ROOM.tablePos[0] + MEETING_ROOM.tableWidth / 2,
    minZ: MEETING_ROOM.tablePos[2] - MEETING_ROOM.tableDepth / 2,
    maxZ: MEETING_ROOM.tablePos[2] + MEETING_ROOM.tableDepth / 2,
  });

  // Meeting Room Glass Partition Walls (leaving sliding doorway OPEN at z: [-5.8, -3.5]!)
  obs.push({
    name: 'MeetingGlassWestNorth',
    minX: MEETING_ROOM.minX - 0.12,
    maxX: MEETING_ROOM.minX + 0.12,
    minZ: MEETING_ROOM.minZ,
    maxZ: MEETING_ROOM.doorMinZ,
  });
  obs.push({
    name: 'MeetingGlassWestSouth',
    minX: MEETING_ROOM.minX - 0.12,
    maxX: MEETING_ROOM.minX + 0.12,
    minZ: MEETING_ROOM.doorMaxZ,
    maxZ: MEETING_ROOM.maxZ,
  });
  obs.push({
    name: 'MeetingGlassSouth',
    minX: MEETING_ROOM.minX,
    maxX: MEETING_ROOM.maxX,
    minZ: MEETING_ROOM.maxZ - 0.12,
    maxZ: MEETING_ROOM.maxZ + 0.12,
  });

  // Potted plants
  for (const p of PLANTS) {
    obs.push({
      name: 'Plant',
      minX: p.position[0] - p.radius,
      maxX: p.position[0] + p.radius,
      minZ: p.position[2] - p.radius,
      maxZ: p.position[2] + p.radius,
    });
  }

  return obs;
}

export function getDeskForMember(member) {
  const idx = (member?.deskIndex ?? 0) % DESKS.length;
  return DESKS[idx];
}
