import React, { useMemo } from 'react';
import * as THREE from 'three';
import {
  MEETING_ROOM,
  CHAI_COUNTER,
  CAFE_COUNTER,
  CAFE_FRIDGE,
  WATER_COOLER,
  CAFE_TABLES,
  POOL_TABLE,
  HALF_W,
  WALL_HEIGHT,
} from './officeLayout.js';

function createWhiteboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 768, 420);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 752, 404);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px Inter, sans-serif';
  ctx.fillText('SOFT·TECH — Sprint Board', 32, 54);

  const cols = [
    { x: 32, title: 'TO DO', color: '#3b82f6', items: ['• Dark mode polish', '• Pool SFX mix', '• Git tags UI'] },
    { x: 274, title: 'IN PROGRESS', color: '#f59e0b', items: ['• 3D Meeting Room', '• Chai machine props', '• FSM tuning'] },
    { x: 516, title: 'DONE ✓', color: '#10b981', items: ['• Rocketbox GLBs', '• Role monitors', '• Git Studio'] },
  ];
  cols.forEach((col) => {
    ctx.fillStyle = col.color;
    ctx.fillRect(col.x, 82, 218, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillText(col.title, col.x + 14, 106);

    col.items.forEach((it, i) => {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(col.x, 134 + i * 74, 218, 60);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x, 134 + i * 74, 218, 60);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 17px Inter, sans-serif';
      ctx.fillText(it, col.x + 12, 170 + i * 74);
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function SimpleChair({ position, rotationY = 0, color = '#334155' }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.05, 0.42]} />
        <meshStandardMaterial color={color} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.68, -0.19]} castShadow>
        <boxGeometry args={[0.42, 0.46, 0.045]} />
        <meshStandardMaterial color={color} roughness={0.65} />
      </mesh>
      {[
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.22, lz]}>
          <cylinderGeometry args={[0.018, 0.016, 0.44, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function FoodPlate({ position, accent = '#ea580c' }) {
  return (
    <group position={position}>
      <mesh>
        <cylinderGeometry args={[0.13, 0.1, 0.018, 20]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.022, 0]}>
        <sphereGeometry args={[0.062, 12, 10]} />
        <meshStandardMaterial color={accent} roughness={0.7} />
      </mesh>
      <mesh position={[0.045, 0.02, 0.02]}>
        <sphereGeometry args={[0.036, 10, 8]} />
        <meshStandardMaterial color="#16a34a" roughness={0.75} />
      </mesh>
    </group>
  );
}

export function OfficeZones3D({ isDark = false }) {
  const wbTex = useMemo(() => createWhiteboardTexture(), []);
  const glassColor = isDark ? '#7dd3fc' : '#bae6fd';

  const mwLenNorth = MEETING_ROOM.doorMinZ - MEETING_ROOM.minZ;
  const mwCenterNorth = (MEETING_ROOM.minZ + MEETING_ROOM.doorMinZ) / 2;
  const mwLenSouth = MEETING_ROOM.maxZ - MEETING_ROOM.doorMaxZ;
  const mwCenterSouth = (MEETING_ROOM.doorMaxZ + MEETING_ROOM.maxZ) / 2;
  const msWidth = MEETING_ROOM.maxX - MEETING_ROOM.minX;
  const msCenterX = (MEETING_ROOM.minX + MEETING_ROOM.maxX) / 2;

  return (
    <group>
      {/* ===================== 1. GLASS-WALL MEETING ROOM ===================== */}
      <group>
        {/* Subtle carpet floor tile differentiating Meeting Room */}
        <mesh position={[msCenterX, 0.008, (MEETING_ROOM.minZ + MEETING_ROOM.maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[msWidth, MEETING_ROOM.maxZ - MEETING_ROOM.minZ]} />
          <meshStandardMaterial color={isDark ? '#1e293b' : '#dce6f2'} roughness={0.92} />
        </mesh>

        {/* West Glass Partition (North segment) */}
        <mesh position={[MEETING_ROOM.minX, WALL_HEIGHT * 0.42, mwCenterNorth]}>
          <boxGeometry args={[0.04, WALL_HEIGHT * 0.84, mwLenNorth]} />
          <meshPhysicalMaterial color={glassColor} transparent opacity={0.28} roughness={0.06} metalness={0.05} />
        </mesh>
        {/* West Glass Partition (South segment) */}
        <mesh position={[MEETING_ROOM.minX, WALL_HEIGHT * 0.42, mwCenterSouth]}>
          <boxGeometry args={[0.04, WALL_HEIGHT * 0.84, mwLenSouth]} />
          <meshPhysicalMaterial color={glassColor} transparent opacity={0.28} roughness={0.06} metalness={0.05} />
        </mesh>
        {/* South Glass Partition */}
        <mesh position={[msCenterX, WALL_HEIGHT * 0.42, MEETING_ROOM.maxZ]}>
          <boxGeometry args={[msWidth, WALL_HEIGHT * 0.84, 0.04]} />
          <meshPhysicalMaterial color={glassColor} transparent opacity={0.28} roughness={0.06} metalness={0.05} />
        </mesh>

        {/* Brushed aluminum door frame & top header beam */}
        <mesh position={[MEETING_ROOM.minX, WALL_HEIGHT * 0.84, (MEETING_ROOM.minZ + MEETING_ROOM.maxZ) / 2]}>
          <boxGeometry args={[0.09, 0.08, MEETING_ROOM.maxZ - MEETING_ROOM.minZ]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[msCenterX, WALL_HEIGHT * 0.84, MEETING_ROOM.maxZ]}>
          <boxGeometry args={[msWidth, 0.08, 0.09]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Vertical doorway mullions */}
        {[MEETING_ROOM.doorMinZ, MEETING_ROOM.doorMaxZ].map((dz, i) => (
          <mesh key={i} position={[MEETING_ROOM.minX, WALL_HEIGHT * 0.42, dz]}>
            <boxGeometry args={[0.09, WALL_HEIGHT * 0.84, 0.09]} />
            <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
          </mesh>
        ))}

        {/* Frosted glass safety band */}
        <mesh position={[msCenterX, 1.15, MEETING_ROOM.maxZ + 0.025]}>
          <boxGeometry args={[msWidth - 0.1, 0.24, 0.008]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.42} />
        </mesh>

        {/* Conference Table & 6 Chairs */}
        <group position={MEETING_ROOM.tablePos}>
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
            <boxGeometry args={[MEETING_ROOM.tableWidth, 0.06, MEETING_ROOM.tableDepth]} />
            <meshStandardMaterial color="#5c3d2e" roughness={0.38} />
          </mesh>
          {[-1.3, 1.3].map((lx, i) => (
            <mesh key={i} position={[lx, 0.36, 0]} castShadow>
              <boxGeometry args={[0.14, 0.72, 0.9]} />
              <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.3} />
            </mesh>
          ))}
        </group>
        {[-1.1, 0, 1.1].map((ox, i) => (
          <React.Fragment key={i}>
            <SimpleChair position={[MEETING_ROOM.tablePos[0] + ox, 0, MEETING_ROOM.tablePos[2] - 1.1]} rotationY={0} color="#1e3a8a" />
            <SimpleChair position={[MEETING_ROOM.tablePos[0] + ox, 0, MEETING_ROOM.tablePos[2] + 1.1]} rotationY={Math.PI} color="#1e3a8a" />
          </React.Fragment>
        ))}

        {/* Writable Sprint Whiteboard mounted on East Wall */}
        <group position={[HALF_W - 0.18, 1.85, -5.6]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[3.1, 1.68, 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[2.96, 1.56]} />
            <meshStandardMaterial map={wbTex} roughness={0.28} />
          </mesh>
        </group>
      </group>

      {/* ===================== 2. CHAI / COFFEE CORNER ===================== */}
      <group position={CHAI_COUNTER.position}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[CHAI_COUNTER.width, 0.9, CHAI_COUNTER.depth]} />
          <meshStandardMaterial color="#4a2c1d" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.91, 0]} castShadow>
          <boxGeometry args={[CHAI_COUNTER.width + 0.06, 0.05, CHAI_COUNTER.depth + 0.06]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.24} />
        </mesh>
        {/* Espresso / Chai Machine */}
        <group position={[-0.65, 1.18, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.48, 0.36]} />
            <meshStandardMaterial color="#1f2937" metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.04, 0.19]}>
            <boxGeometry args={[0.34, 0.1, 0.02]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.6} />
          </mesh>
        </group>
        {/* Electric Kettle */}
        <mesh position={[0.1, 1.09, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.28, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        {/* Cups Rack */}
        {[-0.1, 0.12, 0.34].map((ox, i) => (
          <mesh key={i} position={[0.68 + ox, 0.985, 0.08]}>
            <cylinderGeometry args={[0.04, 0.034, 0.095, 14]} />
            <meshStandardMaterial color={i === 1 ? '#38bdf8' : '#f8fafc'} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* ===================== 3. CAFETERIA ===================== */}
      <group>
        {/* Tiled floor strip for Cafeteria (brightened for night visibility!) */}
        <mesh position={[9.4, 0.007, 5.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.6, 8.2]} />
          <meshStandardMaterial color={isDark ? '#2a3a52' : '#e8ecf1'} roughness={0.68} />
        </mesh>

        {/* Service Counter + Microwave + Snack Tray */}
        <group position={CAFE_COUNTER.position}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[CAFE_COUNTER.width, 0.9, CAFE_COUNTER.depth]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[CAFE_COUNTER.width + 0.06, 0.05, CAFE_COUNTER.depth + 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} />
          </mesh>
          {/* Microwave */}
          <group position={[0, 1.12, -1.1]}>
            <mesh castShadow>
              <boxGeometry args={[0.48, 0.34, 0.62]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.3} />
            </mesh>
            <mesh position={[-0.245, 0, -0.05]}>
              <planeGeometry args={[0.38, 0.24]} />
              <meshStandardMaterial color="#0f172a" roughness={0.2} />
            </mesh>
          </group>
          {/* Plated snacks on counter */}
          <FoodPlate position={[0, 0.96, 0.4]} accent="#f59e0b" />
          <FoodPlate position={[0, 0.96, 1.0]} accent="#ef4444" />
        </group>

        {/* Stainless Fridge */}
        <group position={CAFE_FRIDGE.position}>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[CAFE_FRIDGE.width, 2.0, CAFE_FRIDGE.depth]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[-0.46, 1.25, 0.22]}>
            <boxGeometry args={[0.04, 0.45, 0.04]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* Water Cooler */}
        <group position={WATER_COOLER.position}>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.44, 1.0, 0.44]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.32} metalness={0.2} />
          </mesh>
          <mesh position={[0, 1.24, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.48, 24]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.78} roughness={0.1} />
          </mesh>
        </group>

        {/* Cafeteria Dining Tables + Chairs + Food Plates */}
        {CAFE_TABLES.map((t, ti) => (
          <group key={t.id} position={t.position}>
            <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
              <boxGeometry args={[t.width, 0.05, t.depth]} />
              <meshStandardMaterial color="#e6d8c3" roughness={0.38} />
            </mesh>
            {[
              [-0.72, -0.38],
              [0.72, -0.38],
              [-0.72, 0.38],
              [0.72, 0.38],
            ].map(([lx, lz], idx) => (
              <mesh key={idx} position={[lx, 0.36, lz]}>
                <cylinderGeometry args={[0.026, 0.022, 0.72, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.68} />
              </mesh>
            ))}
            <FoodPlate position={[-0.4, 0.76, -0.15]} accent={ti === 0 ? '#ea580c' : '#10b981'} />
            <FoodPlate position={[0.4, 0.76, 0.15]} accent={ti === 0 ? '#eab308' : '#ef4444'} />
            {/* 4 dining chairs around table */}
            <SimpleChair position={[-0.5, 0, -0.85]} rotationY={0} color="#0f766e" />
            <SimpleChair position={[0.5, 0, -0.85]} rotationY={0} color="#0f766e" />
            <SimpleChair position={[-0.5, 0, 0.85]} rotationY={Math.PI} color="#0f766e" />
            <SimpleChair position={[0.5, 0, 0.85]} rotationY={Math.PI} color="#0f766e" />
          </group>
        ))}
      </group>

      {/* Cue Rack on West Wall near Pool Table */}
      <group position={[-HALF_W + 0.18, 0.9, POOL_TABLE.position[2]]}>
        <mesh castShadow>
          <boxGeometry args={[0.1, 1.35, 0.9]} />
          <meshStandardMaterial color="#4a2c1d" roughness={0.5} />
        </mesh>
        {[-0.25, 0, 0.25].map((oz, i) => (
          <mesh key={i} position={[0.08, 0.05, oz]}>
            <cylinderGeometry args={[0.012, 0.018, 1.25, 10]} />
            <meshStandardMaterial color="#b07d4f" roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
