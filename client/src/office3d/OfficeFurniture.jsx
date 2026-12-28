import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  ROOM_WIDTH,
  ROOM_DEPTH,
  WALL_HEIGHT,
  HALF_W,
  HALF_D,
  DESKS,
  LOUNGE_SOFA,
  COFFEE_TABLE,
  BOOKSHELF,
  PLANTS,
} from './officeLayout.js';
import { OfficeZones3D } from './OfficeZones3D.jsx';
import { PoolTable3D } from './PoolTable3D.jsx';
import {
  createOakFloorTexture,
  createWoodSlatTexture,
  createCityWindowTexture,
  createLogoPlaqueTexture,
  createNameplateTexture,
  createLiveMonitorTexture,
  createArtworkTexture,
  createClockFaceTexture,
  createRugTexture,
} from './textures.js';

function WallClock({ position }) {
  const hourRef = useRef();
  const minRef = useRef();
  const secRef = useRef();
  const faceTex = useMemo(() => createClockFaceTexture(), []);

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    if (secRef.current) secRef.current.rotation.z = -(s / 60) * Math.PI * 2;
    if (minRef.current) minRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (hourRef.current) hourRef.current.rotation.z = -(h / 12) * Math.PI * 2;
  });

  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.08, 40]} />
        <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.043]}>
        <circleGeometry args={[0.37, 40]} />
        <meshStandardMaterial map={faceTex} roughness={0.35} />
      </mesh>
      <group ref={hourRef} position={[0, 0, 0.052]}>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[0.022, 0.19, 0.008]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>
      <group ref={minRef} position={[0, 0, 0.06]}>
        <mesh position={[0, 0.13, 0]}>
          <boxGeometry args={[0.015, 0.27, 0.008]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>
      <group ref={secRef} position={[0, 0, 0.068]}>
        <mesh position={[0, 0.135, 0]}>
          <boxGeometry args={[0.007, 0.3, 0.006]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.074]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.015, 16]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

// Each workstation has its own LIVE CanvasTexture monitor bound to the assigned employee's FSM state!
function Workstation({ desk, member, nameplateTex, monitorStatesRef }) {
  const { position, rotationY, width, depth, monitors, hasPhone, hasLamp, hasLaptop, isManager } = desk;
  const topColor = isManager ? '#5a3a29' : '#e6d8c3';
  const legColor = isManager ? '#111827' : '#334155';

  const primaryTex = useMemo(() => createLiveMonitorTexture(member || {}, false), [desk.id]);
  const secondaryTex = useMemo(() => createLiveMonitorTexture(member || {}, true), [desk.id]);
  const tickRef = useRef(-1);
  const lastStateRef = useRef('');

  // Smoothly redraw monitors when FSM state changes or every ~0.55s for scrolling code/screensaver
  useFrame(({ clock }) => {
    const info = member?.id && monitorStatesRef?.current?.[member.id];
    const simState = info?.simState || (member?.status === 'working' ? 'WORKING' : member?.mode === 'roam' ? 'WALK' : 'IDLE_DESK');
    const roleMode = info?.roleMode || 'code';
    const act = info?.activity || member?.activity || '';
    const t = Math.floor(clock.elapsedTime * 1.8);
    const sig = `${simState}|${roleMode}|${act}`;

    if (t !== tickRef.current || sig !== lastStateRef.current) {
      tickRef.current = t;
      lastStateRef.current = sig;
      const drawMember = { ...(member || {}), activity: act };
      primaryTex.userData?.draw?.(drawMember, t, simState, roleMode);
      secondaryTex.userData?.draw?.(drawMember, t, simState, roleMode);
    }
  });

  const liveInfo = member?.id && monitorStatesRef?.current?.[member.id];
  const isWorking = member?.status === 'working' || liveInfo?.simState === 'WORKING';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Smooth desktop with rounded edge feel */}
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.055, depth]} />
        <meshStandardMaterial color={topColor} roughness={0.38} metalness={0.08} />
      </mesh>

      {/* Subtle LED task strip under front edge of desk (glows amber when employee is working!) */}
      <mesh position={[0, 0.71, depth / 2 - 0.02]}>
        <boxGeometry args={[width - 0.28, 0.014, 0.014]} />
        <meshStandardMaterial
          color={isWorking ? '#f59e0b' : isManager ? '#38bdf8' : '#60a5fa'}
          emissive={isWorking ? '#f59e0b' : isManager ? '#38bdf8' : '#60a5fa'}
          emissiveIntensity={isWorking ? 1.5 : 0.45}
        />
      </mesh>

      {/* Modesty panel */}
      <mesh position={[0, 0.44, depth / 2 - 0.06]} castShadow>
        <boxGeometry args={[width - 0.22, 0.52, 0.03]} />
        <meshStandardMaterial color={isManager ? '#3c2418' : '#cbd5e1'} roughness={0.55} />
      </mesh>

      {/* Manager Desk Brass Nameplate */}
      {isManager && nameplateTex && (
        <group position={[-0.65, 0.805, 0.34]} rotation={[-0.2, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.095, 0.04]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.022]}>
            <planeGeometry args={[0.39, 0.082]} />
            <meshStandardMaterial map={nameplateTex} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* Tapered modern steel desk legs */}
      {[
        [-width / 2 + 0.1, -depth / 2 + 0.1],
        [width / 2 - 0.1, -depth / 2 + 0.1],
        [-width / 2 + 0.1, depth / 2 - 0.1],
        [width / 2 - 0.1, depth / 2 - 0.1],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, 0.36, lz]} castShadow>
          <cylinderGeometry args={[0.028, 0.024, 0.72, 14]} />
          <meshStandardMaterial color={legColor} metalness={0.68} roughness={0.28} />
        </mesh>
      ))}

      {/* Monitors (facing seated employee at -Z) with LIVE CanvasTexture */}
      {monitors === 2 ? (
        <>
          {[-0.32, 0.32].map((mx, i) => (
            <group key={i} position={[mx, 0.768, 0.17]} rotation={[0, i === 0 ? 0.15 : -0.15, 0]}>
              <mesh position={[0, 0.012, 0]}>
                <cylinderGeometry args={[0.09, 0.1, 0.016, 20]} />
                <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.15, 0.02]}>
                <cylinderGeometry args={[0.016, 0.02, 0.28, 12]} />
                <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.285, -0.01]} castShadow>
                <boxGeometry args={[0.58, 0.36, 0.026]} />
                <meshStandardMaterial color="#0b1120" roughness={0.3} metalness={0.4} />
              </mesh>
              <mesh position={[0, 0.285, -0.024]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[0.55, 0.33]} />
                <meshStandardMaterial
                  map={i === 0 ? primaryTex : secondaryTex}
                  emissive="#1e3a8a"
                  emissiveIntensity={isWorking ? 0.55 : 0.32}
                  emissiveMap={i === 0 ? primaryTex : secondaryTex}
                />
              </mesh>
            </group>
          ))}
        </>
      ) : (
        <group position={[-0.04, 0.768, 0.17]}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[0.1, 0.11, 0.016, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.16, 0.02]}>
            <cylinderGeometry args={[0.018, 0.022, 0.29, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.3, -0.01]} castShadow>
            <boxGeometry args={[0.68, 0.4, 0.026]} />
            <meshStandardMaterial color="#0b1120" roughness={0.3} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.3, -0.024]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.64, 0.36]} />
            <meshStandardMaterial
              map={primaryTex}
              emissive="#1e3a8a"
              emissiveIntensity={isWorking ? 0.55 : 0.32}
              emissiveMap={primaryTex}
            />
          </mesh>
        </group>
      )}

      {/* Sleek Laptop */}
      {hasLaptop && (
        <group position={[width / 2 - 0.34, 0.768, -0.08]} rotation={[0, -0.26, 0]}>
          <mesh position={[0, 0.008, 0]}>
            <boxGeometry args={[0.32, 0.014, 0.22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
          </mesh>
          <group position={[0, 0.015, 0.1]} rotation={[-0.35, 0, 0]}>
            <mesh position={[0, 0.105, 0]}>
              <boxGeometry args={[0.32, 0.21, 0.01]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.105, -0.007]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.295, 0.185]} />
              <meshStandardMaterial
                map={secondaryTex}
                emissive="#0ea5e9"
                emissiveIntensity={0.32}
                emissiveMap={secondaryTex}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* Desk mat + wireless keyboard & mouse */}
      <mesh position={[0.02, 0.77, -0.18]}>
        <boxGeometry args={[0.72, 0.006, 0.26]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.778, -0.18]}>
        <boxGeometry args={[0.42, 0.012, 0.13]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </mesh>
      <mesh position={[0.29, 0.78, -0.18]} scale={[0.85, 0.45, 1.25]}>
        <sphereGeometry args={[0.036, 14, 10]} />
        <meshStandardMaterial color="#334155" roughness={0.32} />
      </mesh>

      {/* Desk telephone */}
      {hasPhone && (
        <group position={[-width / 2 + 0.22, 0.768, -0.02]} rotation={[0, 0.35, 0]}>
          <mesh position={[0, 0.028, 0]}>
            <boxGeometry args={[0.16, 0.056, 0.14]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[-0.04, 0.072, 0]}>
            <capsuleGeometry args={[0.018, 0.12, 6, 10]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} />
          </mesh>
        </group>
      )}

      {/* Architect Desk Lamp */}
      {hasLamp && (
        <group position={[-width / 2 + 0.2, 0.768, 0.2]}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 0.022, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.2, 0]} rotation={[0.18, 0, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.38, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.37, -0.06]} rotation={[0.45, 0, 0]}>
            <coneGeometry args={[0.085, 0.1, 20]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.7} />
          </mesh>
        </group>
      )}

      {/* Ceramic Coffee Mug */}
      <mesh position={[0.44, 0.81, -0.22]}>
        <cylinderGeometry args={[0.036, 0.032, 0.086, 18]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.22} />
      </mesh>

      {/* Ergonomic Contoured Mesh Office Chair (rounded cushion, curved back, headrest, 5-star wheels) */}
      <group position={[0, 0, -0.82]}>
        <mesh position={[0, 0.055, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.08, 14]} />
          <meshStandardMaterial color="#111827" metalness={0.75} roughness={0.28} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <group key={i} rotation={[0, a, 0]}>
              <mesh position={[0, 0.05, 0.15]}>
                <boxGeometry args={[0.032, 0.024, 0.28]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.025, 0.28]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.025, 0.025, 0.022, 12]} />
                <meshStandardMaterial color="#09090b" roughness={0.4} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.026, 0.032, 0.36, 14]} />
          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.22} />
        </mesh>
        {/* Contoured seat cushion */}
        <mesh position={[0, 0.45, 0]} scale={[1.05, 0.28, 1.0]} castShadow receiveShadow>
          <sphereGeometry args={[0.26, 22, 14]} />
          <meshStandardMaterial color={isManager ? '#0f172a' : '#273244'} roughness={0.72} />
        </mesh>
        {/* Curved backrest */}
        <mesh position={[0, 0.78, -0.22]} scale={[0.96, 1.15, 0.24]} castShadow>
          <sphereGeometry args={[0.25, 22, 16]} />
          <meshStandardMaterial color={isManager ? '#0f172a' : '#334155'} roughness={0.78} />
        </mesh>
        {/* Headrest */}
        <mesh position={[0, 1.08, -0.22]} scale={[1.2, 0.48, 0.35]} castShadow>
          <sphereGeometry args={[0.12, 18, 12]} />
          <meshStandardMaterial color={isManager ? '#0f172a' : '#1e293b'} roughness={0.68} />
        </mesh>
        {/* Sleek armrests */}
        {[-0.27, 0.27].map((ax, idx) => (
          <group key={idx} position={[ax, 0.62, -0.02]}>
            <mesh position={[0, -0.08, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.16, 10]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
            <mesh scale={[0.8, 0.3, 2.2]}>
              <sphereGeometry args={[0.052, 14, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.45} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

// Organic potted indoor ficus/monstera plant (smooth pot + trunk + layered botanical leaf canopy)
function Plant({ position }) {
  const leafPositions = [
    [0, 0.92, 0, 0.2, 0, 0, '#15803d'],
    [0.16, 0.88, 0.12, 0.17, 0.4, 0.5, '#16a34a'],
    [-0.17, 0.86, 0.1, 0.18, -0.35, -0.5, '#14532d'],
    [0.1, 0.98, -0.14, 0.17, -0.5, 0.3, '#22c55e'],
    [-0.14, 1.0, -0.1, 0.16, 0.5, -0.3, '#16a34a'],
    [0.02, 1.12, 0.02, 0.18, 0.15, 0.2, '#15803d'],
  ];
  return (
    <group position={position}>
      {/* Tapered ceramic planter */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.17, 0.48, 28]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.04, 24]} />
        <meshStandardMaterial color="#3f2718" roughness={0.95} />
      </mesh>
      {/* Natural curved stem */}
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.032, 0.5, 10]} />
        <meshStandardMaterial color="#5c3d2e" roughness={0.9} />
      </mesh>
      {leafPositions.map(([x, y, z, s, rx, rz, c], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[rx, i * 1.1, rz]} scale={[1.2, 0.35, 1.65]} castShadow>
          <sphereGeometry args={[s, 14, 10]} />
          <meshStandardMaterial color={c} roughness={0.62} />
        </mesh>
      ))}
    </group>
  );
}

export function OfficeFurniture({ team = [], isDark = false, skyMode = 'day', monitorStatesRef, poolPlayersRef, onBallCollision }) {
  const floorTex = useMemo(() => createOakFloorTexture(), []);
  const woodSlatTex = useMemo(() => createWoodSlatTexture(), []);
  const cityTex = useMemo(() => createCityWindowTexture(skyMode), [skyMode]);
  const logoTex = useMemo(() => createLogoPlaqueTexture(), []);
  const nameplateTex = useMemo(() => createNameplateTexture('MANISH MAURYA', 'ENGINEERING MANAGER'), []);
  const art0 = useMemo(() => createArtworkTexture(0), []);
  const art1 = useMemo(() => createArtworkTexture(1), []);
  const art2 = useMemo(() => createArtworkTexture(2), []);
  const rugTex = useMemo(() => createRugTexture(), []);

  const wallColor = isDark ? '#334155' : '#f4f6f9';
  const trimColor = isDark ? '#1e293b' : '#cbd5e1';

  return (
    <group>
      {/* Oak wood plank floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM_WIDTH, ROOM_DEPTH]} />
        <meshStandardMaterial map={floorTex} roughness={0.48} metalness={0.08} />
      </mesh>

      {/* Architectural plinth base */}
      <mesh position={[0, -0.11, 0]} receiveShadow>
        <boxGeometry args={[ROOM_WIDTH + 0.6, 0.2, ROOM_DEPTH + 0.6]} />
        <meshStandardMaterial color={isDark ? '#090d16' : '#dce3ed'} roughness={0.75} />
      </mesh>

      {/* Back Wall (North) */}
      <mesh position={[0, WALL_HEIGHT / 2, -HALF_D]} receiveShadow>
        <boxGeometry args={[ROOM_WIDTH + 0.3, WALL_HEIGHT, 0.22]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>

      {/* Architectural Walnut Wood Slat Feature Panel behind SOFT·TECH Plaque */}
      <mesh position={[-2.8, WALL_HEIGHT / 2, -HALF_D + 0.12]} receiveShadow>
        <boxGeometry args={[6.4, WALL_HEIGHT - 0.1, 0.04]} />
        <meshStandardMaterial map={woodSlatTex} roughness={0.68} />
      </mesh>

      {/* Left Wall (West) */}
      <mesh position={[-HALF_W, WALL_HEIGHT / 2, 0]} receiveShadow>
        <boxGeometry args={[0.22, WALL_HEIGHT, ROOM_DEPTH + 0.2]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>

      {/* Right Wall (East) */}
      <mesh position={[HALF_W, WALL_HEIGHT / 2, 0]} receiveShadow>
        <boxGeometry args={[0.22, WALL_HEIGHT, ROOM_DEPTH + 0.2]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>

      {/* Sleek baseboards */}
      <mesh position={[0, 0.075, -HALF_D + 0.12]}>
        <boxGeometry args={[ROOM_WIDTH, 0.15, 0.04]} />
        <meshStandardMaterial color={trimColor} roughness={0.45} />
      </mesh>
      <mesh position={[-HALF_W + 0.12, 0.075, 0]}>
        <boxGeometry args={[0.04, 0.15, ROOM_DEPTH]} />
        <meshStandardMaterial color={trimColor} roughness={0.45} />
      </mesh>
      <mesh position={[HALF_W - 0.12, 0.075, 0]}>
        <boxGeometry args={[0.04, 0.15, ROOM_DEPTH]} />
        <meshStandardMaterial color={trimColor} roughness={0.45} />
      </mesh>

      {/* Panoramic City-View Windows on West & East Walls */}
      {[-3.2, 2.2].map((wz, i) => (
        <group key={`win-w-${i}`} position={[-HALF_W + 0.13, 1.95, wz]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[2.9, 2.0, 0.05]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[2.7, 1.8]} />
            <meshStandardMaterial map={cityTex} emissive="#ffffff" emissiveMap={cityTex} emissiveIntensity={isDark ? 0.55 : 0.72} />
          </mesh>
          <mesh position={[0, 0, 0.042]}>
            <boxGeometry args={[0.05, 1.82, 0.03]} />
            <meshStandardMaterial color="#334155" metalness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.042]}>
            <boxGeometry args={[2.72, 0.05, 0.03]} />
            <meshStandardMaterial color="#334155" metalness={0.6} />
          </mesh>
        </group>
      ))}

      {[-0.4, 3.0].map((wz, i) => (
        <group key={`win-e-${i}`} position={[HALF_W - 0.13, 1.95, wz]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[2.8, 2.0, 0.05]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[2.6, 1.8]} />
            <meshStandardMaterial map={cityTex} emissive="#ffffff" emissiveMap={cityTex} emissiveIntensity={isDark ? 0.55 : 0.72} />
          </mesh>
          <mesh position={[0, 0, 0.042]}>
            <boxGeometry args={[0.05, 1.82, 0.03]} />
            <meshStandardMaterial color="#334155" metalness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Subtle architectural LED cove strips */}
      <mesh position={[0, WALL_HEIGHT - 0.1, -HALF_D + 0.15]}>
        <boxGeometry args={[ROOM_WIDTH - 0.6, 0.055, 0.04]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={isDark ? 1.5 : 0.85} />
      </mesh>

      {/* SOFT·TECH Illuminated Wall Logo Plaque */}
      <group position={[-2.8, 2.25, -HALF_D + 0.18]}>
        <mesh castShadow>
          <boxGeometry args={[4.6, 1.44, 0.12]} />
          <meshStandardMaterial color="#090e1a" metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.065]}>
          <planeGeometry args={[4.46, 1.32]} />
          <meshStandardMaterial map={logoTex} emissive="#38bdf8" emissiveIntensity={0.25} emissiveMap={logoTex} />
        </mesh>
      </group>

      {/* Live Moving Wall Clock */}
      <WallClock position={[1.9, 2.35, -HALF_D + 0.15]} />

      {/* Framed Artwork on Back Wall */}
      {[
        { pos: [-8.6, 2.15, -HALF_D + 0.15], tex: art0 },
        { pos: [-7.0, 2.15, -HALF_D + 0.15], tex: art1 },
        { pos: [6.4, 2.15, -HALF_D + 0.15], tex: art2 },
      ].map((a, i) => (
        <group key={i} position={a.pos}>
          <mesh castShadow>
            <boxGeometry args={[1.0, 1.24, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.034]}>
            <planeGeometry args={[0.88, 1.12]} />
            <meshStandardMaterial map={a.tex} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Recessed ceiling perimeter light strip (never blocks the SOFT·TECH logo or camera view!) */}
      <group position={[0, WALL_HEIGHT - 0.04, -HALF_D + 0.22]}>
        <mesh>
          <boxGeometry args={[ROOM_WIDTH - 0.8, 0.04, 0.14]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={isDark ? 1.15 : 0.72} />
        </mesh>
      </group>
      <group position={[-HALF_W + 0.22, WALL_HEIGHT - 0.04, 0]}>
        <mesh>
          <boxGeometry args={[0.14, 0.04, ROOM_DEPTH - 0.8]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={isDark ? 1.0 : 0.65} />
        </mesh>
      </group>
      <group position={[HALF_W - 0.22, WALL_HEIGHT - 0.04, 0]}>
        <mesh>
          <boxGeometry args={[0.14, 0.04, ROOM_DEPTH - 0.8]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={isDark ? 1.0 : 0.65} />
        </mesh>
      </group>

      {/* Workstations mapped to team members (live per-employee monitors!) */}
      {DESKS.map((d) => {
        const assignedMember = team.find((m) => (m.deskIndex ?? 0) % DESKS.length === d.id) || null;
        return (
          <Workstation
            key={d.id}
            desk={d}
            member={assignedMember}
            nameplateTex={nameplateTex}
            monitorStatesRef={monitorStatesRef}
          />
        );
      })}

      {/* Lounge Area Rug */}
      <mesh position={[-0.2, 0.008, 7.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.0, 4.2]} />
        <meshStandardMaterial map={rugTex} roughness={0.95} />
      </mesh>

      {/* Smooth Rounded Modern Leather Lounge Sofa */}
      <group position={LOUNGE_SOFA.position}>
        <mesh position={[0, 0.24, 0]} scale={[1, 0.52, 1]} castShadow receiveShadow>
          <boxGeometry args={[LOUNGE_SOFA.width, 0.56, LOUNGE_SOFA.depth]} />
          <meshStandardMaterial color="#334155" roughness={0.72} />
        </mesh>
        {/* Rounded plush seat cushions */}
        {[-0.82, 0, 0.82].map((cx, i) => (
          <mesh key={i} position={[cx, 0.38, -0.04]} scale={[1.1, 0.24, 0.96]} castShadow>
            <sphereGeometry args={[0.37, 20, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.75} />
          </mesh>
        ))}
        {/* Horizontal Curved Backrest (fixed rotation so it lies horizontally along the sofa!) */}
        <mesh position={[0, 0.62, 0.34]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.58]} castShadow>
          <capsuleGeometry args={[0.21, LOUNGE_SOFA.width - 0.5, 8, 16]} />
          <meshStandardMaterial color="#3b4c63" roughness={0.72} />
        </mesh>
        {/* Rounded armrests */}
        {[-LOUNGE_SOFA.width / 2 + 0.14, LOUNGE_SOFA.width / 2 - 0.14].map((ax, idx) => (
          <mesh key={idx} position={[ax, 0.44, 0]} scale={[0.9, 0.6, 1]} castShadow>
            <boxGeometry args={[0.26, 0.52, LOUNGE_SOFA.depth]} />
            <meshStandardMaterial color="#334155" roughness={0.72} />
          </mesh>
        ))}
        {/* Accent throw pillows */}
        <mesh position={[-0.9, 0.56, 0.16]} rotation={[0.25, 0.25, 0.12]} scale={[1, 0.9, 0.42]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color="#2563eb" roughness={0.78} />
        </mesh>
        <mesh position={[0.9, 0.56, 0.16]} rotation={[0.25, -0.25, -0.12]} scale={[1, 0.9, 0.42]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color="#0ea5e9" roughness={0.78} />
        </mesh>
      </group>

      {/* Glass & Oak Coffee Table */}
      <group position={COFFEE_TABLE.position}>
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[COFFEE_TABLE.width, 0.04, COFFEE_TABLE.depth]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.55} metalness={0.25} roughness={0.08} />
        </mesh>
        <mesh position={[0, 0.37, 0]}>
          <boxGeometry args={[COFFEE_TABLE.width - 0.12, 0.025, COFFEE_TABLE.depth - 0.12]} />
          <meshStandardMaterial color="#5c3d2e" roughness={0.5} />
        </mesh>
        {[
          [-0.6, -0.28],
          [0.6, -0.28],
          [-0.6, 0.28],
          [0.6, 0.28],
        ].map(([lx, lz], idx) => (
          <mesh key={idx} position={[lx, 0.19, lz]}>
            <cylinderGeometry args={[0.026, 0.022, 0.38, 14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.25} />
          </mesh>
        ))}
        <mesh position={[-0.28, 0.43, 0.02]} rotation={[0, 0.2, 0]}>
          <boxGeometry args={[0.34, 0.022, 0.24]} />
          <meshStandardMaterial color="#2563eb" roughness={0.45} />
        </mesh>
        <mesh position={[0.36, 0.455, -0.05]}>
          <cylinderGeometry args={[0.038, 0.032, 0.075, 16]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.2} />
        </mesh>
      </group>

      {/* Bookshelf along West Wall */}
      <group position={BOOKSHELF.position}>
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[BOOKSHELF.width, 2.0, BOOKSHELF.depth]} />
          <meshStandardMaterial color="#5c3d2e" roughness={0.58} />
        </mesh>
        {[0.38, 0.82, 1.26, 1.7].map((sy, r) => (
          <group key={r}>
            {[0, 1, 2, 3, 4, 5, 6].map((b) => {
              const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#0ea5e9', '#ec4899'];
              return (
                <mesh key={b} position={[0.12, sy + 0.14, -1.0 + b * 0.32]} castShadow>
                  <boxGeometry args={[0.26, 0.24 + ((b + r) % 3) * 0.04, 0.18]} />
                  <meshStandardMaterial color={colors[(b * 2 + r) % colors.length]} roughness={0.55} />
                </mesh>
              );
            })}
          </group>
        ))}
      </group>

      {/* Phase 3: Glass Meeting Room, Chai Corner, Cafeteria & Interactive 8-Ball Pool Table */}
      <OfficeZones3D isDark={isDark} />
      <PoolTable3D poolPlayersRef={poolPlayersRef} onBallCollision={onBallCollision} />

      {/* Potted Indoor Plants */}
      {PLANTS.map((p, i) => (
        <Plant key={i} position={p.position} />
      ))}
    </group>
  );
}
