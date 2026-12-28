import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getDeskForMember, ROAM_WAYPOINTS, POOL_TABLE, CHAI_COUNTER, MEETING_ROOM } from './officeLayout.js';
import { findPathBFS, clampOutsideObstacles, applyCrowdAvoidance } from './pathfinding.js';
import { createAvatarInstance, WALK_SPEED } from './avatarAssets.js';
import { createCharacterAnimController } from './characterAnimations.js';
import { attachHandProp, detachHandProp } from './handProps.js';
import { pickHinglishLine } from './hinglishLines.js';
import { officeAudio } from './audioManager.js';
import {
  BEHAVIOR_STATES,
  STATUS_META,
  createPersonality,
  getRoleMonitorMode,
  getInitialLaunchActivity,
  isLunchTimeNow,
  pickCoordinatedActivity,
  pickZoneSpot,
  logSimTransition,
} from './behaviorFSM.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const BADGE_STYLE_BY_COLOR = {
  amber: 'bg-amber-500 text-white border-amber-200',
  red: 'bg-red-600 text-white border-red-200',
  emerald: 'bg-emerald-600 text-white border-emerald-200',
  orange: 'bg-orange-500 text-white border-orange-200',
  violet: 'bg-violet-600 text-white border-violet-200',
  indigo: 'bg-indigo-600 text-white border-indigo-200',
  sky: 'bg-sky-600 text-white border-sky-200',
  teal: 'bg-teal-600 text-white border-teal-200',
  rose: 'bg-rose-600 text-white border-rose-200',
  blue: 'bg-white text-slate-900 border-slate-300 dark:bg-slate-900 dark:text-white dark:border-slate-600',
};

export function Employee3D({
  member,
  memberIndex = 0,
  isSelected,
  onSelect,
  positionRegistry,
  monitorStatesRef,
  activityRegistryRef,
  poolPlayersRef,
  allSitUntil = 0,
  previewAnim = null,
  taskState = null,
  forceLunch = false,
}) {
  const rootRef = useRef();
  const modelHolderRef = useRef();
  const [hovered, setHovered] = useState(false);
  const [reaction, setReaction] = useState('');
  const [simLabel, setSimLabel] = useState('At Desk');
  const [simColor, setSimColor] = useState('blue');
  const [avatarReady, setAvatarReady] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const reactionTimer = useRef(null);
  const avatarRef = useRef(null);
  const animRef = useRef(null);
  const modeMountedRef = useRef(false);
  const launchDispatchedRef = useRef(false);

  const desk = useMemo(() => getDeskForMember(member), [member.deskIndex]);
  const personality = useMemo(() => createPersonality(member), [member.id]);
  const roleMode = useMemo(() => getRoleMonitorMode(member), [member.role, member.isManager]);
  const launchPlan = useMemo(() => getInitialLaunchActivity(memberIndex), [memberIndex]);

  const showReaction = (text, ms = 3800) => {
    setReaction(text);
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setReaction(''), ms);
  };

  useEffect(() => {
    return () => {
      if (reactionTimer.current) clearTimeout(reactionTimer.current);
      if (poolPlayersRef?.current) delete poolPlayersRef.current[member.id];
      if (activityRegistryRef?.current) delete activityRegistryRef.current[member.id];
    };
  }, [member.id, poolPlayersRef, activityRegistryRef]);

  const syncBehaviorUI = (nextBehavior, activityText = '') => {
    const prev = activityRegistryRef?.current?.[member.id];
    if (prev && prev !== nextBehavior) {
      logSimTransition({
        employee: member.name.split(' ')[0],
        from: prev,
        to: nextBehavior,
        detail: activityText || STATUS_META[nextBehavior]?.label || '',
      });
    }
    if (activityRegistryRef?.current) {
      activityRegistryRef.current[member.id] = nextBehavior;
    }

    const meta = STATUS_META[nextBehavior] || STATUS_META.IDLE_DESK;
    setSimLabel(meta.label);
    setSimColor(meta.color);

    if (monitorStatesRef?.current) {
      monitorStatesRef.current[member.id] = {
        simState: nextBehavior,
        roleMode,
        activity: activityText || member.activity || '',
      };
    }

    // Remove pool registration if leaving POOL
    if (nextBehavior !== BEHAVIOR_STATES.POOL && poolPlayersRef?.current) {
      delete poolPlayersRef.current[member.id];
    }

    // Attach / detach real 3D hand props on Bip01 R Hand bone!
    if (avatarRef.current) {
      if (meta.prop) attachHandProp(avatarRef.current, meta.prop);
      else detachHandProp(avatarRef.current);
    }
  };

  // Load distinct rigged Microsoft Rocketbox MIT GLB avatar + shared animations
  useEffect(() => {
    let cancelled = false;
    setAvatarReady(false);
    setLoadError(false);

    createAvatarInstance(member)
      .then((instance) => {
        if (cancelled) {
          instance.mixer.stopAllAction();
          return;
        }
        avatarRef.current = instance;
        const ctrl = createCharacterAnimController(instance);
        animRef.current = ctrl;

        if (modelHolderRef.current) {
          while (modelHolderRef.current.children.length > 0) {
            modelHolderRef.current.remove(modelHolderRef.current.children[0]);
          }
          modelHolderRef.current.add(instance.root);
        }

        // Attach prop immediately if already in an activity
        const prop = STATUS_META[nav.current.behavior]?.prop;
        if (prop) attachHandProp(instance, prop);

        if (nav.current.loco === 'seated') {
          ctrl.setAnimation('type', { seatedBase: true, fadeDuration: 0.01 });
        } else {
          ctrl.setAnimation('idle', { seatedBase: false, fadeDuration: 0.01 });
        }
        setAvatarReady(true);
      })
      .catch((err) => {
        console.error('Avatar load failed for', member.name, err);
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
      animRef.current?.dispose();
      animRef.current = null;
      avatarRef.current = null;
    };
  }, [member.id, member.gender, member.deskIndex]);

  // Persistent locomotion + Behavior FSM state
  const nav = useRef({
    x: desk.seatPos[0],
    z: desk.seatPos[2],
    yaw: desk.facingYaw,
    path: [],
    loco: 'seated', // 'seated' | 'standing_up' | 'walking_to_seat' | 'turning_to_seat' | 'sitting_down' | 'walking_to_zone' | 'at_zone' | 'roaming'
    locoTimer: 0,
    behavior: BEHAVIOR_STATES.IDLE_DESK,
    behaviorTimer: launchPlan.delay,
    pauseTimer: 0.8 + Math.random() * 1.8,
    fidgetTimer: 6 + Math.random() * 6,
    speechTimer: 3.5 + Math.random() * 6,
    keyTapTimer: 0.4 + Math.random() * 0.8,
    lunchPendingTimer: -1,
    speed: 0,
    prevWorking: false,
    stuckTimer: 0,
    doneTimer: 0,
    cueStrikeTimer: 0,
    desiredTarget: null,
  });

  // Register live position & initial state immediately
  useEffect(() => {
    if (positionRegistry) {
      positionRegistry.current[member.id] = {
        get x() {
          return nav.current.x;
        },
        get z() {
          return nav.current.z;
        },
        desk,
      };
    }
    if (activityRegistryRef?.current) {
      activityRegistryRef.current[member.id] = BEHAVIOR_STATES.IDLE_DESK;
    }
    syncBehaviorUI(BEHAVIOR_STATES.IDLE_DESK);
    return () => {
      if (positionRegistry) delete positionRegistry.current[member.id];
    };
  }, [member.id, desk, positionRegistry]);

  const sendToDesk = (nextBehavior, reactionMsg) => {
    const n = nav.current;
    const ctrl = animRef.current;
    n.behavior = nextBehavior;
    if (nextBehavior === BEHAVIOR_STATES.IDLE_DESK) {
      n.behaviorTimer = personality.deskMin + Math.random() * (personality.deskMax - personality.deskMin);
    }
    syncBehaviorUI(nextBehavior, reactionMsg);
    if (reactionMsg) showReaction(reactionMsg, 3600);

    if (n.loco === 'seated') {
      if (nextBehavior === BEHAVIOR_STATES.STUCK) {
        ctrl?.setAnimation(Math.random() < 0.5 ? 'head_scratch' : 'facepalm', { seatedBase: true, fadeDuration: 0.25, forceRestart: true });
      } else if (nextBehavior === BEHAVIOR_STATES.DONE) {
        ctrl?.setAnimation('celebrate', { seatedBase: true, fadeDuration: 0.2, forceRestart: true });
      } else {
        ctrl?.setAnimation('type', { seatedBase: true, fadeDuration: 0.25 });
      }
      return;
    }

    if (n.loco === 'sitting_down' || n.loco === 'turning_to_seat' || n.loco === 'walking_to_seat') return;
    n.path = findPathBFS(n.x, n.z, desk.approachPos[0], desk.approachPos[2]);
    n.loco = 'walking_to_seat';
    ctrl?.setAnimation('walk', { seatedBase: false, fadeDuration: 0.25 });
  };

  const sendToZone = (nextBehavior, spot, reactionMsg) => {
    const n = nav.current;
    const ctrl = animRef.current;
    n.behavior = nextBehavior;
    n.desiredTarget = spot;
    n.behaviorTimer = personality.breakDurationMin + Math.random() * (personality.breakDurationMax - personality.breakDurationMin);
    syncBehaviorUI(nextBehavior, reactionMsg);
    if (reactionMsg) showReaction(reactionMsg, 3400);

    if (n.loco === 'seated' || n.loco === 'sitting_down') {
      n.loco = 'standing_up';
      n.locoTimer = Math.min(1.25, (ctrl?.getClipDuration('stand_up') || 1.3) * 0.52);
      ctrl?.setAnimation('stand_up', { seatedBase: false, fadeDuration: 0.2, forceRestart: true });
    } else {
      n.path = findPathBFS(n.x, n.z, spot[0], spot[1]);
      n.loco = nextBehavior === BEHAVIOR_STATES.WALK ? 'roaming' : 'walking_to_zone';
      ctrl?.setAnimation('walk', { seatedBase: false, fadeDuration: 0.25 });
    }
  };

  const pickSpotForState = (state) => {
    if (state === BEHAVIOR_STATES.WALK) {
      return ROAM_WAYPOINTS[Math.floor(Math.random() * ROAM_WAYPOINTS.length)];
    }
    if (state === BEHAVIOR_STATES.POOL) {
      // Assign free Pool end slot (0 or 1) so 2 players stand on opposite ends!
      const activeIds = Object.keys(poolPlayersRef?.current || {});
      const occupiedSlot = activeIds.length % 2;
      return pickZoneSpot(state, memberIndex, occupiedSlot);
    }
    return pickZoneSpot(state, memberIndex);
  };

  // Explicit mode commands (All Sit temporary 60s / All Roam / move_employee)
  useEffect(() => {
    if (!modeMountedRef.current) {
      modeMountedRef.current = true;
      return;
    }
    if (member.mode === 'sit') {
      sendToDesk(BEHAVIOR_STATES.IDLE_DESK, 'Heading to desk (60s)');
    } else {
      const wp = ROAM_WAYPOINTS[Math.floor(Math.random() * ROAM_WAYPOINTS.length)];
      sendToZone(BEHAVIOR_STATES.WALK, wp, pickHinglishLine('WALK'));
    }
  }, [member.mode, desk]);

  // All Sit temporary 60s override trigger
  useEffect(() => {
    if (allSitUntil > Date.now() && nav.current.behavior !== BEHAVIOR_STATES.WORKING) {
      sendToDesk(BEHAVIOR_STATES.IDLE_DESK, 'All Sit — back at desk');
    }
  }, [allSitUntil]);

  // Wall-clock autonomous FSM scheduler (ticks every 500ms even if GPU is slow or tab is minimized!)
  useEffect(() => {
    const startMs = Date.now();
    // Schedule initial launch activity ONCE using wall-clock timestamp (never clamped dt!)
    if (!nav.current.nextSwitchAt) {
      nav.current.nextSwitchAt = startMs + Math.max(400, launchPlan.delay * 1000);
    }

    const tickId = setInterval(() => {
      const n = nav.current;
      const now = Date.now();
      const ctrl = animRef.current;
      const isAllSitActive = allSitUntil > now;

      // Transient DONE / STUCK expiration
      if (n.doneUntil && now >= n.doneUntil && n.behavior === BEHAVIOR_STATES.DONE) {
        n.doneUntil = 0;
        n.behavior = BEHAVIOR_STATES.IDLE_DESK;
        n.nextSwitchAt = now + (personality.deskMin + Math.random() * 6) * 1000;
        syncBehaviorUI(BEHAVIOR_STATES.IDLE_DESK);
        if (n.loco === 'seated' && !previewAnim) ctrl?.setAnimation('type', { seatedBase: true, fadeDuration: 0.35 });
      }
      if (n.stuckUntil && now >= n.stuckUntil && n.behavior === BEHAVIOR_STATES.STUCK) {
        n.stuckUntil = 0;
        n.behavior = BEHAVIOR_STATES.IDLE_DESK;
        n.nextSwitchAt = now + (personality.deskMin + Math.random() * 6) * 1000;
        syncBehaviorUI(BEHAVIOR_STATES.IDLE_DESK);
        if (n.loco === 'seated' && !previewAnim) ctrl?.setAnimation('type', { seatedBase: true, fadeDuration: 0.35 });
      }

      // Lunch check (1-2 PM or Developer Lunch preview)
      if (isLunchTimeNow(forceLunch) && !isAllSitActive && n.behavior !== BEHAVIOR_STATES.WORKING && n.behavior !== BEHAVIOR_STATES.LUNCH) {
        if (!n.lunchAt) n.lunchAt = now + (forceLunch ? 500 + (memberIndex % 6) * 800 : personality.lunchDelaySec * 1000);
        if (now >= n.lunchAt) {
          n.lunchAt = 0;
          sendToZone(BEHAVIOR_STATES.LUNCH, pickSpotForState(BEHAVIOR_STATES.LUNCH), pickHinglishLine('LUNCH'));
          return;
        }
      }

      // Autonomous Activity Switch (works day & night, zero clicks needed!)
      if (
        !previewAnim &&
        !isAllSitActive &&
        n.behavior !== BEHAVIOR_STATES.WORKING &&
        n.behavior !== BEHAVIOR_STATES.STUCK &&
        n.behavior !== BEHAVIOR_STATES.DONE &&
        n.behavior !== BEHAVIOR_STATES.LUNCH &&
        (n.loco === 'seated' || n.loco === 'at_zone' || n.loco === 'roaming') &&
        now >= (n.nextSwitchAt || 0)
      ) {
        if (!launchDispatchedRef.current && launchPlan.state !== BEHAVIOR_STATES.IDLE_DESK) {
          launchDispatchedRef.current = true;
          const next = launchPlan.state;
          const spot = pickSpotForState(next);
          n.nextSwitchAt = now + (16 + Math.random() * 12) * 1000;
          sendToZone(next, spot, pickHinglishLine(next));
        } else {
          launchDispatchedRef.current = true;
          const next = pickCoordinatedActivity({
            memberId: member.id,
            currentState: n.behavior,
            allStates: activityRegistryRef?.current || {},
            personality,
          });
          if (next === BEHAVIOR_STATES.IDLE_DESK) {
            // Stay at desk only 10-28 seconds!
            n.nextSwitchAt = now + (10 + Math.random() * 18) * 1000;
            sendToDesk(BEHAVIOR_STATES.IDLE_DESK, 'Checking desk...');
          } else {
            const spot = pickSpotForState(next);
            n.nextSwitchAt = now + (18 + Math.random() * 14) * 1000;
            sendToZone(next, spot, pickHinglishLine(next));
          }
        }
      }
    }, 500);

    return () => clearInterval(tickId);
  }, [member.id, launchPlan, personality, allSitUntil, previewAnim, forceLunch]);
  // Real prompt/task state OR Developer Settings Task Test
  useEffect(() => {
    const n = nav.current;
    const ts = taskState?.state;
    const msg = taskState?.message || '';
    if (ts === 'WORKING') {
      n.stuckUntil = 0;
      n.doneUntil = 0;
      sendToDesk(BEHAVIOR_STATES.WORKING, msg || 'Working on prompt...');
    } else if (ts === 'STUCK') {
      n.stuckUntil = Date.now() + 12_000;
      n.doneUntil = 0;
      sendToDesk(BEHAVIOR_STATES.STUCK, pickHinglishLine('STUCK'));
    } else if (ts === 'DONE') {
      n.stuckUntil = 0;
      n.doneUntil = Date.now() + 5_500;
      officeAudio.playSuccessChime();
      sendToDesk(BEHAVIOR_STATES.DONE, pickHinglishLine('DONE'));
    } else if (ts === 'IDLE') {
      n.stuckUntil = 0;
      n.doneUntil = 0;
      sendToDesk(BEHAVIOR_STATES.IDLE_DESK, 'Back to desk');
    }
  }, [taskState?.state, taskState?.message, taskState?.ts]);

  // Sync legacy member.status === 'working'
  useEffect(() => {
    const n = nav.current;
    const isWorking = member.status === 'working';
    if (isWorking && !n.prevWorking) {
      sendToDesk(BEHAVIOR_STATES.WORKING, member.activity || 'Working on your prompt...');
    } else if (!isWorking && n.prevWorking && n.behavior === BEHAVIOR_STATES.WORKING) {
      n.doneTimer = 5.0;
      officeAudio.playSuccessChime();
      sendToDesk(BEHAVIOR_STATES.DONE, pickHinglishLine('DONE'));
    }
    n.prevWorking = isWorking;
  }, [member.status, member.activity]);

  // Lunch Schedule (1-2 PM OR Developer Lunch preview)
  useEffect(() => {
    const n = nav.current;
    if (isLunchTimeNow(forceLunch)) {
      if (n.behavior !== BEHAVIOR_STATES.WORKING && n.behavior !== BEHAVIOR_STATES.LUNCH) {
        n.lunchPendingTimer = forceLunch ? 0.5 + (memberIndex % 6) * 0.8 : personality.lunchDelaySec;
      }
    } else if (n.behavior === BEHAVIOR_STATES.LUNCH) {
      n.lunchPendingTimer = -1;
      sendToDesk(BEHAVIOR_STATES.IDLE_DESK, 'Back from lunch');
    }
  }, [forceLunch]);

  // Developer Settings Animation Preview hook
  useEffect(() => {
    const ctrl = animRef.current;
    const animName = previewAnim?.anim;
    if (!ctrl || !avatarReady || !animName) return;
    const isSeated = nav.current.loco === 'seated';
    ctrl.setAnimation(animName, {
      seatedBase: isSeated && animName !== 'walk' && animName !== 'stand_up',
      fadeDuration: 0.25,
      forceRestart: true,
    });
    showReaction(`Preview: ${animName}`, 2800);
  }, [previewAnim?.anim, previewAnim?.nonce, avatarReady]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const n = nav.current;
    const ctrl = animRef.current;
    const gender = avatarRef.current?.gender || (member.gender === 'female' ? 'female' : 'male');
    const calibratedWalkSpeed = WALK_SPEED[gender] || 1.05;
    const isWorking = n.behavior === BEHAVIOR_STATES.WORKING;

    // Brief cue-strike gesture animation when pool turn triggers
    if (n.cueStrikeTimer > 0) {
      n.cueStrikeTimer = Math.max(0, n.cueStrikeTimer - dt);
      if (n.cueStrikeTimer === 0 && n.behavior === BEHAVIOR_STATES.POOL && n.loco === 'at_zone') {
        ctrl?.setAnimation('idle', { seatedBase: false, fadeDuration: 0.3 });
      }
    }

    // Subtle mechanical keyboard taps when seated typing
    if (n.loco === 'seated' && (n.behavior === BEHAVIOR_STATES.WORKING || n.behavior === BEHAVIOR_STATES.IDLE_DESK)) {
      n.keyTapTimer -= dt;
      if (n.keyTapTimer <= 0) {
        n.keyTapTimer = (isWorking ? 0.14 : 0.5) + Math.random() * (isWorking ? 0.22 : 0.9);
        officeAudio.playKeyTap();
      }
    }

    // Periodic Hinglish speech bubbles during breaks, chats, meeting, pool, lunch (ZERO API calls!)
    if (['CHAI', 'LUNCH', 'POOL', 'CHAT_GROUP', 'MEETING', 'LOUNGE'].includes(n.behavior) && n.loco === 'at_zone') {
      n.speechTimer -= dt;
      if (n.speechTimer <= 0) {
        n.speechTimer = 7.5 + Math.random() * 9.0;
        const line = pickHinglishLine(n.behavior);
        if (line) showReaction(line, 3600);
      }
    }

    // Autonomous life & lunch transitions are now driven by wall-clock setInterval above
    // so they never freeze in backgrounded or slow-GPU frames!

    // ---- Locomotion State Machine ----
    if (n.loco === 'standing_up') {
      n.locoTimer -= dt;
      n.speed = 0;
      n.x = THREE.MathUtils.lerp(n.x, desk.approachPos[0], dt * 2.5);
      n.z = THREE.MathUtils.lerp(n.z, desk.approachPos[2], dt * 2.5);
      if (n.locoTimer <= 0) {
        const target = n.desiredTarget || ROAM_WAYPOINTS[Math.floor(Math.random() * ROAM_WAYPOINTS.length)];
        n.path = findPathBFS(n.x, n.z, target[0], target[1]);
        n.loco = n.behavior === BEHAVIOR_STATES.WALK ? 'roaming' : 'walking_to_zone';
        ctrl?.setAnimation('walk', { seatedBase: false, fadeDuration: 0.25 });
      }
    } else if (n.loco === 'turning_to_seat') {
      n.speed = 0;
      n.yaw = lerpAngle(n.yaw, desk.facingYaw, dt * 6.5);
      let diff = ((desk.facingYaw - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.08) {
        n.yaw = desk.facingYaw;
        n.loco = 'sitting_down';
        n.locoTimer = Math.min(1.5, (ctrl?.getClipDuration('sit_down') || 1.5) * 0.6);
        ctrl?.setAnimation('sit_down', { seatedBase: false, fadeDuration: 0.22, forceRestart: true });
      }
    } else if (n.loco === 'sitting_down') {
      n.locoTimer -= dt;
      n.speed = 0;
      n.x = THREE.MathUtils.lerp(n.x, desk.seatPos[0], dt * 2.8);
      n.z = THREE.MathUtils.lerp(n.z, desk.seatPos[2], dt * 2.8);
      n.yaw = lerpAngle(n.yaw, desk.facingYaw, dt * 6);
      if (n.locoTimer <= 0) {
        n.x = desk.seatPos[0];
        n.z = desk.seatPos[2];
        n.yaw = desk.facingYaw;
        n.loco = 'seated';
        if (!previewAnim) {
          if (n.behavior === BEHAVIOR_STATES.STUCK) {
            ctrl?.setAnimation('head_scratch', { seatedBase: true, fadeDuration: 0.3, forceRestart: true });
          } else if (n.behavior === BEHAVIOR_STATES.DONE) {
            ctrl?.setAnimation('celebrate', { seatedBase: true, fadeDuration: 0.25, forceRestart: true });
          } else {
            ctrl?.setAnimation('type', { seatedBase: true, fadeDuration: 0.35 });
          }
        }
      }
    } else if (n.loco === 'walking_to_seat' || n.loco === 'walking_to_zone' || n.loco === 'roaming') {
      if (n.path.length > 0) {
        const [tx, tz] = n.path[0];
        const dx = tx - n.x;
        const dz = tz - n.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.2) {
          n.path.shift();
          if (n.path.length === 0) {
            if (n.loco === 'walking_to_seat') {
              n.loco = 'turning_to_seat';
              ctrl?.setAnimation('idle', { seatedBase: false, fadeDuration: 0.25 });
            } else if (n.loco === 'walking_to_zone') {
              n.loco = 'at_zone';
              // Register physically arrived pool player so balls ONLY move now!
              if (n.behavior === BEHAVIOR_STATES.POOL && poolPlayersRef?.current) {
                poolPlayersRef.current[member.id] = {
                  name: member.name,
                  onStrike: () => {
                    n.cueStrikeTimer = 1.2;
                    ctrl?.setAnimation('talk', { seatedBase: false, fadeDuration: 0.15, forceRestart: true });
                    showReaction(pickHinglishLine('POOL'), 2400);
                  },
                };
              }
              if (!previewAnim) {
                const zoneAnim =
                  n.behavior === BEHAVIOR_STATES.CHAI
                    ? 'drink'
                    : n.behavior === BEHAVIOR_STATES.LUNCH
                    ? 'eat'
                    : n.behavior === BEHAVIOR_STATES.CHAT_GROUP || n.behavior === BEHAVIOR_STATES.MEETING
                    ? 'talk'
                    : n.behavior === BEHAVIOR_STATES.LOUNGE
                    ? 'drink'
                    : 'idle';
                ctrl?.setAnimation(zoneAnim, { seatedBase: false, fadeDuration: 0.35 });
              }
            } else {
              n.pauseTimer = 2.0 + Math.random() * 2.5;
              if (!previewAnim) ctrl?.setAnimation('idle', { seatedBase: false, fadeDuration: 0.35 });
            }
          }
        } else {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const [steerX, steerZ, pushX, pushZ] = applyCrowdAvoidance(
            member.id,
            n.x,
            n.z,
            dirX,
            dirZ,
            positionRegistry,
            0.78
          );
          const targetYaw = Math.atan2(steerX, steerZ);
          n.yaw = lerpAngle(n.yaw, targetYaw, dt * 6.5);

          const slowFactor = dist < 0.55 ? 0.65 : 1.0;
          const targetSpeed = calibratedWalkSpeed * slowFactor;
          n.speed = THREE.MathUtils.lerp(n.speed, targetSpeed, dt * 6.0);

          const step = Math.min(dist, n.speed * dt);
          const nextX = n.x + steerX * step + pushX * dt * 1.4;
          const nextZ = n.z + steerZ * step + pushZ * dt * 1.4;
          const [cx, cz] = clampOutsideObstacles(nextX, nextZ);
          n.x = cx;
          n.z = cz;

          if (ctrl && !previewAnim && ctrl.getCurrentAnim() !== 'walk') {
            ctrl.setAnimation('walk', { seatedBase: false, fadeDuration: 0.22 });
          }
        }
      } else if (n.loco === 'roaming') {
        n.speed = THREE.MathUtils.lerp(n.speed, 0, dt * 7);
        n.pauseTimer -= dt;
        if (n.pauseTimer <= 0) {
          const wp = ROAM_WAYPOINTS[Math.floor(Math.random() * ROAM_WAYPOINTS.length)];
          n.path = findPathBFS(n.x, n.z, wp[0], wp[1]);
          if (!previewAnim) ctrl?.setAnimation('walk', { seatedBase: false, fadeDuration: 0.25 });
        }
      }
    } else if (n.loco === 'seated') {
      n.speed = 0;
      n.x = THREE.MathUtils.lerp(n.x, desk.seatPos[0], dt * 5);
      n.z = THREE.MathUtils.lerp(n.z, desk.seatPos[2], dt * 5);
      n.yaw = lerpAngle(n.yaw, desk.facingYaw, dt * 6);
    } else if (n.loco === 'at_zone') {
      n.speed = 0;
      let lookX = null;
      let lookZ = null;
      if (n.behavior === BEHAVIOR_STATES.POOL) {
        lookX = POOL_TABLE.position[0];
        lookZ = POOL_TABLE.position[2];
      } else if (n.behavior === BEHAVIOR_STATES.CHAI) {
        lookX = CHAI_COUNTER.position[0];
        lookZ = CHAI_COUNTER.position[2];
      } else if (n.behavior === BEHAVIOR_STATES.MEETING) {
        lookX = MEETING_ROOM.tablePos[0];
        lookZ = MEETING_ROOM.tablePos[2];
      } else if (n.behavior === BEHAVIOR_STATES.LOUNGE) {
        lookX = -0.2;
        lookZ = 5.75;
      }
      if (lookX !== null && lookZ !== null) {
        const targetYaw = Math.atan2(lookX - n.x, lookZ - n.z);
        n.yaw = lerpAngle(n.yaw, targetYaw, dt * 4.5);
      }
    }

    if (rootRef.current) {
      rootRef.current.position.set(n.x, 0, n.z);
      rootRef.current.rotation.y = n.yaw;
    }

    if (ctrl) {
      const speedScale = n.speed > 0.05 ? THREE.MathUtils.clamp(n.speed / calibratedWalkSpeed, 0.55, 1.35) : 1;
      ctrl.update(dt, { speedScale, working: isWorking });
    }
  });

  const badgeCls = isSelected
    ? 'bg-blue-600 text-white border-blue-300'
    : BADGE_STYLE_BY_COLOR[simColor] || BADGE_STYLE_BY_COLOR.blue;

  return (
    <group
      ref={rootRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(member);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {(isSelected || hovered || simLabel === 'Working' || simLabel === 'Stuck' || simLabel === 'Done') && (
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.46, 48]} />
          <meshStandardMaterial
            color={
              simLabel === 'Stuck'
                ? '#ef4444'
                : simLabel === 'Done'
                ? '#10b981'
                : simLabel === 'Working'
                ? '#f59e0b'
                : isSelected
                ? '#2563eb'
                : '#38bdf8'
            }
            emissive={
              simLabel === 'Stuck'
                ? '#ef4444'
                : simLabel === 'Done'
                ? '#10b981'
                : simLabel === 'Working'
                ? '#f59e0b'
                : isSelected
                ? '#2563eb'
                : '#38bdf8'
            }
            emissiveIntensity={0.85}
            transparent
            opacity={0.88}
          />
        </mesh>
      )}

      <group ref={modelHolderRef} />

      {!avatarReady && !loadError && (
        <mesh position={[0, 0.85, 0]}>
          <capsuleGeometry args={[0.18, 1.1, 6, 12]} />
          <meshStandardMaterial color={member.accentColor || '#3b82f6'} transparent opacity={0.4} />
        </mesh>
      )}

      <Html
        position={[0, isSelected || hovered ? 2.1 : 2.02, 0]}
        center
        zIndexRange={[20, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className="flex flex-col items-center gap-1">
          {reaction && (
            <div
              className="max-w-[195px] truncate rounded-lg px-2.5 py-0.5 text-[10px] font-semibold text-white border border-sky-400/70 shadow-lg"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
            >
              {reaction}
            </div>
          )}
          <div className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-md border ${badgeCls}`}>
            <span className={`h-2 w-2 rounded-full shrink-0 ${simLabel === 'Working' || simLabel === 'Stuck' ? 'bg-white animate-pulse' : 'bg-current opacity-80'}`} />
            <span>{member.name.split(' ')[0]}</span>
            {member.isManager && <span className="text-amber-300">★</span>}
            <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-black/15">
              {simLabel}
            </span>
          </div>
        </div>
      </Html>
    </group>
  );
}
