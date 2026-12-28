import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { POOL_TABLE } from './officeLayout.js';

const BALL_R = 0.036;
const INNER_X = POOL_TABLE.width / 2 - 0.14;
const INNER_Z = POOL_TABLE.depth / 2 - 0.14;
const FRICTION = 0.988;

const BALL_COLORS = [
  '#f8fafc', // 0: Cue ball (white)
  '#eab308', // 1: Yellow
  '#2563eb', // 2: Blue
  '#dc2626', // 3: Red
  '#7c3aed', // 4: Purple
  '#f97316', // 5: Orange
  '#15803d', // 6: Green
  '#7f1d1d', // 7: Maroon
  '#09090b', // 8: 8-Ball (black)
  '#fde047', // 9: Yellow stripe
  '#3b82f6', // 10: Blue stripe
];

const POCKETS = [
  [-INNER_X, -INNER_Z],
  [0, -INNER_Z - 0.02],
  [INNER_X, -INNER_Z],
  [-INNER_X, INNER_Z],
  [0, INNER_Z + 0.02],
  [INNER_X, INNER_Z],
];

function createInitialRack() {
  const balls = [{ x: -0.68, z: 0, vx: 0, vz: 0, pocketed: false, color: BALL_COLORS[0] }];
  let idx = 1;
  const startX = 0.42;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      if (idx >= BALL_COLORS.length) break;
      const x = startX + row * BALL_R * 1.82;
      const z = (col - row / 2) * BALL_R * 2.08;
      balls.push({ x, z, vx: 0, vz: 0, pocketed: false, color: BALL_COLORS[idx] });
      idx++;
    }
  }
  return balls;
}

/**
 * Interactive 8-Ball Pool Table with real-time 2D circle-circle & cushion bounce physics.
 * STRICT RULE: Balls move ONLY when at least one player is physically standing at the table!
 * When 2 players are at the table, they take alternating turns striking with their cues.
 */
export function PoolTable3D({ poolPlayersRef, onBallCollision }) {
  const meshRefs = useRef([]);
  const stateRef = useRef({
    balls: createInitialRack(),
    shotTimer: 1.4,
    turn: 0,
  });

  const { position, width, depth, height } = POOL_TABLE;
  const rackGeo = useMemo(() => new Array(BALL_COLORS.length).fill(0), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.04);
    const st = stateRef.current;
    const balls = st.balls;
    let movingCount = 0;

    // Step positions & cushion bounces
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.pocketed) continue;

      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.vx *= Math.pow(FRICTION, dt * 60);
      b.vz *= Math.pow(FRICTION, dt * 60);

      if (Math.hypot(b.vx, b.vz) < 0.025) {
        b.vx = 0;
        b.vz = 0;
      } else {
        movingCount++;
      }

      // Cushion bounce
      if (b.x < -INNER_X + BALL_R) {
        b.x = -INNER_X + BALL_R;
        b.vx = Math.abs(b.vx) * 0.85;
      } else if (b.x > INNER_X - BALL_R) {
        b.x = INNER_X - BALL_R;
        b.vx = -Math.abs(b.vx) * 0.85;
      }
      if (b.z < -INNER_Z + BALL_R) {
        b.z = -INNER_Z + BALL_R;
        b.vz = Math.abs(b.vz) * 0.85;
      } else if (b.z > INNER_Z - BALL_R) {
        b.z = INNER_Z - BALL_R;
        b.vz = -Math.abs(b.vz) * 0.85;
      }

      // Pocket drop check (respawn cue ball if scratched)
      for (const [px, pz] of POCKETS) {
        if (Math.hypot(b.x - px, b.z - pz) < 0.115) {
          if (i === 0) {
            b.x = -0.68;
            b.z = 0;
            b.vx = 0;
            b.vz = 0;
          } else {
            b.pocketed = true;
            b.vx = 0;
            b.vz = 0;
          }
          break;
        }
      }
    }

    // 2D elastic circle-circle ball collisions
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = BALL_R * 2;
        if (dist > 0.0001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const dvx = a.vx - b.vx;
          const dvz = a.vz - b.vz;
          const relVel = dvx * nx + dvz * nz;
          if (relVel > 0) {
            const impulse = relVel * 0.94;
            a.vx -= impulse * nx;
            a.vz -= impulse * nz;
            b.vx += impulse * nx;
            b.vz += impulse * nz;
            if (relVel > 0.15) onBallCollision?.(Math.min(1, relVel / 3));
          }
        }
      }
    }

    // Check how many real players are physically at the pool table right now!
    const playersAtTable = poolPlayersRef?.current
      ? Object.values(poolPlayersRef.current).filter(Boolean)
      : [];

    // Take alternating turn shots ONLY when >= 1 player is physically at the table!
    if (movingCount === 0 && playersAtTable.length > 0) {
      st.shotTimer -= dt;
      if (st.shotTimer <= 0) {
        const remaining = balls.slice(1).filter((b) => !b.pocketed);
        if (remaining.length <= 1) {
          st.balls = createInitialRack();
          st.shotTimer = 2.0;
        } else {
          const cue = balls[0];
          const target = remaining[st.turn % remaining.length];
          const dx = target.x - cue.x;
          const dz = target.z - cue.z;
          const d = Math.hypot(dx, dz) || 1;
          const power = 2.1 + Math.random() * 1.4;
          cue.vx = (dx / d) * power + (Math.random() - 0.5) * 0.25;
          cue.vz = (dz / d) * power + (Math.random() - 0.5) * 0.25;
          // Record which player just struck so their cue animation plays
          const shooter = playersAtTable[st.turn % playersAtTable.length];
          if (shooter?.onStrike) shooter.onStrike();
          st.turn++;
          st.shotTimer = 3.0 + Math.random() * 1.6;
        }
      }
    } else if (playersAtTable.length === 0) {
      // Hold timer ready so first player arriving shoots soon after positioning
      st.shotTimer = 1.2;
    }

    // Sync ball meshes
    for (let i = 0; i < balls.length; i++) {
      const m = meshRefs.current[i];
      if (!m) continue;
      const b = balls[i];
      m.visible = !b.pocketed;
      m.position.set(b.x, height + BALL_R, b.z);
    }
  });

  return (
    <group position={position}>
      {/* Sculpted Walnut Pedestal Legs */}
      {[
        [-width / 2 + 0.24, -depth / 2 + 0.2],
        [width / 2 - 0.24, -depth / 2 + 0.2],
        [-width / 2 + 0.24, depth / 2 - 0.2],
        [width / 2 - 0.24, depth / 2 - 0.2],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, height / 2 - 0.05, lz]} castShadow receiveShadow>
          <cylinderGeometry args={[0.075, 0.055, height - 0.1, 16]} />
          <meshStandardMaterial color="#3c2418" roughness={0.45} />
        </mesh>
      ))}

      {/* Lower Wooden Apron Body */}
      <mesh position={[0, height - 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.18, depth]} />
        <meshStandardMaterial color="#4a2c1d" roughness={0.42} metalness={0.08} />
      </mesh>

      {/* Rich Emerald Tournament Felt Slate */}
      <mesh position={[0, height - 0.005, 0]} receiveShadow>
        <boxGeometry args={[width - 0.18, 0.04, depth - 0.18]} />
        <meshStandardMaterial color="#0f766e" roughness={0.92} />
      </mesh>

      {/* Rails (Walnut frame around felt) */}
      {[
        [0, -depth / 2 + 0.06, width, 0.12],
        [0, depth / 2 - 0.06, width, 0.12],
      ].map(([x, z, w, d], i) => (
        <mesh key={`rz-${i}`} position={[x, height + 0.03, z]} castShadow>
          <boxGeometry args={[w, 0.08, d]} />
          <meshStandardMaterial color="#5a3522" roughness={0.36} />
        </mesh>
      ))}
      {[
        [-width / 2 + 0.06, 0, 0.12, depth],
        [width / 2 - 0.06, 0, 0.12, depth],
      ].map(([x, z, w, d], i) => (
        <mesh key={`rx-${i}`} position={[x, height + 0.03, z]} castShadow>
          <boxGeometry args={[w, 0.08, d]} />
          <meshStandardMaterial color="#5a3522" roughness={0.36} />
        </mesh>
      ))}

      {/* 6 Pockets */}
      {POCKETS.map(([px, pz], i) => (
        <mesh key={i} position={[px, height + 0.018, pz]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.088, 16]} />
          <meshStandardMaterial color="#050810" roughness={0.95} />
        </mesh>
      ))}

      {/* Animated Physics Balls */}
      {rackGeo.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          position={[0, height + BALL_R, 0]}
          castShadow
        >
          <sphereGeometry args={[BALL_R, 16, 14]} />
          <meshStandardMaterial color={BALL_COLORS[idx]} roughness={0.14} metalness={0.08} />
        </mesh>
      ))}
    </group>
  );
}
