import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { OfficeFurniture } from './OfficeFurniture.jsx';
import { Employee3D } from './Employee3D.jsx';
import { officeAudio } from './audioManager.js';

function CameraController({ focusRequest, monitorFocusRequest, cameraPreset, positionRegistry, controlsRef }) {
  const { camera } = useThree();
  const focusActive = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(0.5, 13.8, 19.6));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.7, 0.2));

  // Employee close-up focus
  useEffect(() => {
    if (!focusRequest?.id) return;
    const entry = positionRegistry.current[focusRequest.id];
    if (!entry) return;
    desiredTarget.current.set(entry.x, 1.15, entry.z);
    desiredPos.current.set(entry.x + 2.1, 2.3, entry.z + 2.8);
    focusActive.current = true;
  }, [focusRequest?.id, focusRequest?.nonce, positionRegistry]);

  // Over-the-shoulder MONITOR FOCUS — lets user literally read what each employee is working on!
  useEffect(() => {
    if (!monitorFocusRequest?.id) return;
    const entry = positionRegistry.current[monitorFocusRequest.id];
    const desk = entry?.desk;
    if (!desk) return;
    const dx = desk.position[0];
    const dz = desk.position[2];
    const dir = desk.rotationY === 0 ? 1 : -1; // direction from seat toward monitor
    // Look straight at the monitor screen center from slightly behind the employee's shoulder
    desiredTarget.current.set(dx, 1.06, dz + dir * 0.12);
    desiredPos.current.set(dx + 0.34, 1.48, dz - dir * 1.18);
    focusActive.current = true;
  }, [monitorFocusRequest?.id, monitorFocusRequest?.nonce, positionRegistry]);

  // Camera View Presets ('overview' | 'lounge' | 'cafeteria' | 'pool' | 'meeting' | 'reset')
  useEffect(() => {
    if (!cameraPreset?.mode) return;
    if (cameraPreset.mode === 'overview' || cameraPreset.mode === 'reset') {
      desiredTarget.current.set(0, 0.7, 0.2);
      desiredPos.current.set(0.5, 13.8, 19.6);
      focusActive.current = true;
    } else if (cameraPreset.mode === 'lounge') {
      desiredTarget.current.set(-0.2, 0.7, 7.2);
      desiredPos.current.set(-3.4, 3.6, 11.4);
      focusActive.current = true;
    } else if (cameraPreset.mode === 'cafeteria') {
      desiredTarget.current.set(9.8, 0.8, 5.2);
      desiredPos.current.set(3.2, 5.4, 11.6);
      focusActive.current = true;
    } else if (cameraPreset.mode === 'pool') {
      desiredTarget.current.set(-8.8, 0.85, 6.8);
      desiredPos.current.set(-4.0, 4.0, 11.4);
      focusActive.current = true;
    } else if (cameraPreset.mode === 'meeting') {
      desiredTarget.current.set(9.2, 1.0, -5.6);
      desiredPos.current.set(2.2, 4.4, 0.8);
      focusActive.current = true;
    } else if (cameraPreset.mode === 'manager') {
      desiredTarget.current.set(-2.8, 1.0, -6.4);
      desiredPos.current.set(0.2, 2.8, -3.2);
      focusActive.current = true;
    }
  }, [cameraPreset?.mode, cameraPreset?.nonce]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const onStart = () => {
      focusActive.current = false;
    };
    controls.addEventListener('start', onStart);
    return () => controls.removeEventListener('start', onStart);
  }, [controlsRef]);

  useFrame((_, rawDelta) => {
    if (!focusActive.current || !controlsRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    camera.position.lerp(desiredPos.current, dt * 4.8);
    controlsRef.current.target.lerp(desiredTarget.current, dt * 5.2);
    controlsRef.current.update();
    if (camera.position.distanceTo(desiredPos.current) < 0.05) {
      focusActive.current = false;
    }
  });

  return null;
}

export function OfficeScene({
  team,
  selectedId,
  onSelectEmployee,
  focusRequest,
  monitorFocusRequest,
  cameraPreset,
  previewAnimRequest,
  taskStates = {},
  allSitUntil = 0,
  forceLunch = false,
  skyMode = 'day',
  quality = 'high',
  isDark = false,
}) {
  const positionRegistry = useRef({});
  const monitorStatesRef = useRef({});
  const activityRegistryRef = useRef({});
  const poolPlayersRef = useRef({});
  const controlsRef = useRef();
  const isHigh = quality === 'high';
  const isSunset = skyMode === 'sunset';
  const isNight = skyMode === 'night' || isDark;
  // Brightened cozy architectural Night Mode so people, glass walls & furniture are crystal clear!
  const bgHex = isNight ? '#1b273d' : isSunset ? '#fbd6b8' : '#d8eafb';
  const keyColor = isNight ? '#ffe9cc' : isSunset ? '#ffcf96' : '#fff6e8';

  return (
    <Canvas
      shadows={isHigh}
      dpr={isHigh ? [1, 1.8] : [1, 1]}
      camera={{ position: [0.5, 13.8, 19.6], fov: 40, near: 0.1, far: 100 }}
      gl={{ antialias: isHigh, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: isNight ? 1.18 : isSunset ? 1.04 : 1.08, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <color attach="background" args={[bgHex]} />
      <fog attach="fog" args={[bgHex, 40, 78]} />

      {/* Warm Daylight / Golden Sunset / Brightened Cozy Night Lighting */}
      <hemisphereLight args={[isNight ? '#dbeafe' : isSunset ? '#fed7aa' : '#ffffff', isNight ? '#475569' : '#cfa77c', isNight ? 1.05 : isSunset ? 0.92 : 1.05]} />
      <ambientLight intensity={isNight ? 0.62 : 0.36} />
      <directionalLight
        position={[14, isSunset ? 9 : 20, 14]}
        intensity={isNight ? 1.65 : isSunset ? 1.7 : 1.9}
        color={keyColor}
        castShadow={isHigh}
        shadow-mapSize-width={isHigh ? 2048 : 1024}
        shadow-mapSize-height={isHigh ? 2048 : 1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-near={1}
        shadow-camera-far={54}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-11, 6.5, -2]} intensity={isNight ? 0.85 : isSunset ? 0.55 : 0.72} color={isSunset ? '#fda4af' : '#bae6fd'} />
      {isHigh && (
        <>
          <directionalLight position={[11, 5.5, 4]} intensity={isNight ? 0.65 : 0.48} color="#fef3c7" />
          <pointLight position={[-2.8, 3.2, -5.8]} intensity={isNight ? 2.2 : 0.8} distance={16} color="#e0f2fe" />
          <pointLight position={[9.2, 3.2, -5.6]} intensity={isNight ? 2.4 : 0.7} distance={16} color="#fef3c7" />
          <pointLight position={[9.0, 3.2, 5.8]} intensity={isNight ? 2.0 : 0.6} distance={16} color="#fef3c7" />
          <pointLight position={[-8.8, 3.2, 6.8]} intensity={isNight ? 1.8 : 0.5} distance={14} color="#e0f2fe" />
        </>
      )}

      <OfficeFurniture
        team={team}
        isDark={isNight}
        skyMode={isNight ? 'night' : skyMode}
        monitorStatesRef={monitorStatesRef}
        poolPlayersRef={poolPlayersRef}
        onBallCollision={(intensity) => officeAudio.playPoolClack(intensity)}
      />

      {team.map((member, idx) => (
        <Employee3D
          key={member.id}
          member={member}
          memberIndex={idx}
          isSelected={member.id === selectedId}
          onSelect={onSelectEmployee}
          positionRegistry={positionRegistry}
          monitorStatesRef={monitorStatesRef}
          activityRegistryRef={activityRegistryRef}
          poolPlayersRef={poolPlayersRef}
          allSitUntil={allSitUntil}
          previewAnim={previewAnimRequest?.id === member.id ? previewAnimRequest : null}
          taskState={taskStates[member.id] || null}
          forceLunch={forceLunch}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.075}
        maxPolarAngle={Math.PI / 2.04}
        minPolarAngle={0.18}
        minDistance={1.0}
        maxDistance={38}
        target={[0, 0.7, 0.2]}
      />

      <CameraController
        focusRequest={focusRequest}
        monitorFocusRequest={monitorFocusRequest}
        cameraPreset={cameraPreset}
        positionRegistry={positionRegistry}
        controlsRef={controlsRef}
      />
    </Canvas>
  );
}
