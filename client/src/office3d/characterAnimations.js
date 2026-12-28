import * as THREE from 'three';

// Reusable math objects (zero allocations in useFrame)
const _q = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * All 13 requested animations supported cleanly on real Rocketbox Bip01 rigs:
 * - Native Rocketbox clips: idle, walk, sit_down_chair, stand_up_chair, sit_chair_idle, talk, drink, yawn, wave
 * - Layered skeletal bone emotes (applied smoothly after mixer.update): type, stretch, head_scratch, facepalm, celebrate, eat
 */
export const ALL_ANIM_NAMES = [
  'idle',
  'walk',
  'sit_down',
  'stand_up',
  'type',
  'talk',
  'drink',
  'stretch',
  'head_scratch',
  'facepalm',
  'celebrate',
  'yawn',
  'eat',
];

const BASE_CLIP_FOR = {
  idle: { clip: 'idle', loop: true },
  walk: { clip: 'walk', loop: true },
  stroll: { clip: 'stroll', loop: true },
  sit_down: { clip: 'sit_down_chair', loop: false },
  stand_up: { clip: 'stand_up_chair', loop: false },
  type: { clip: 'sit_chair_idle', loop: true },
  talk: { clip: 'talk', loop: true },
  drink: { clip: 'drink', loop: true },
  yawn: { clip: 'yawn', loop: false },
  celebrate: { clip: 'wave', loop: false },
  stretch: { clip: 'idle_breathe', loop: true },
  head_scratch: { clip: 'idle_breathe', loop: true },
  facepalm: { clip: 'idle_breathe', loop: true },
  eat: { clip: 'sit_chair_idle', loop: true },
};

function multiplyBoneEuler(bone, rx, ry, rz, weight = 1) {
  if (!bone || weight <= 0.001) return;
  _euler.set(rx * weight, ry * weight, rz * weight);
  _q.setFromEuler(_euler);
  bone.quaternion.multiply(_q);
}

/**
 * Creates a smooth blended animation controller bound to a Rocketbox avatar instance.
 */
export function createCharacterAnimController(avatarInstance) {
  const { mixer, clipMap, bones } = avatarInstance;
  const actions = new Map();
  let currentClipName = null;
  let currentAnim = 'idle';
  let animTime = 0;

  // Resolve key humanoid bones (standard Rocketbox Bip01 naming)
  const rUpper = bones['Bip01 R UpperArm'];
  const rFore = bones['Bip01 R Forearm'];
  const rHand = bones['Bip01 R Hand'];
  const lUpper = bones['Bip01 L UpperArm'];
  const lFore = bones['Bip01 L Forearm'];
  const lHand = bones['Bip01 L Hand'];
  const spine1 = bones['Bip01 Spine1'];
  const spine2 = bones['Bip01 Spine2'];
  const neck = bones['Bip01 Neck'];
  const head = bones['Bip01 Head'];

  const getAction = (clipName, loop = true) => {
    if (!clipMap.has(clipName)) return null;
    if (actions.has(clipName)) {
      const existing = actions.get(clipName);
      existing.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      existing.clampWhenFinished = !loop;
      return existing;
    }
    const action = mixer.clipAction(clipMap.get(clipName));
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    actions.set(clipName, action);
    return action;
  };

  const setAnimation = (animName, { seatedBase = false, fadeDuration = 0.28, forceRestart = false, timeScale = 1 } = {}) => {
    const spec = BASE_CLIP_FOR[animName] || BASE_CLIP_FOR.idle;
    // Allow stretch/head_scratch/facepalm/yawn/drink to work cleanly whether seated or standing!
    let clipName = spec.clip;
    if (seatedBase && (animName === 'idle' || animName === 'stretch' || animName === 'head_scratch' || animName === 'facepalm' || animName === 'yawn' || animName === 'talk' || animName === 'drink' || animName === 'celebrate')) {
      clipName = 'sit_chair_idle';
    }
    if (!clipMap.has(clipName)) clipName = 'idle';

    const loop = seatedBase && animName !== 'stand_up' && animName !== 'sit_down' ? true : spec.loop;
    const isNewLogical = animName !== currentAnim || forceRestart;
    currentAnim = animName;
    if (isNewLogical) animTime = 0;

    if (clipName !== currentClipName || forceRestart) {
      const next = getAction(clipName, loop);
      const prev = currentClipName ? actions.get(currentClipName) : null;
      if (next) {
        if (forceRestart || !loop) next.reset();
        next.setEffectiveTimeScale(timeScale);
        next.setEffectiveWeight(1);
        if (prev && prev !== next) {
          prev.fadeOut(fadeDuration);
          next.reset().fadeIn(fadeDuration).play();
        } else {
          next.play();
        }
        currentClipName = clipName;
      }
    } else if (currentClipName && actions.has(currentClipName)) {
      actions.get(currentClipName).setEffectiveTimeScale(timeScale);
    }
  };

  const update = (dt, { speedScale = 1, working = false } = {}) => {
    animTime += dt;
    if (currentClipName === 'walk' || currentClipName === 'stroll') {
      const act = actions.get(currentClipName);
      if (act) act.setEffectiveTimeScale(speedScale);
    }

    mixer.update(dt);

    // Smooth procedural bone overlays for office-specific animations on the real Bip01 skeleton
    const w = Math.min(1, animTime / 0.28);

    switch (currentAnim) {
      case 'type': {
        const freq = working ? 11.5 : 6.0;
        const amp = working ? 0.14 : 0.06;
        // Raise arms forward over keyboard & subtly tap forearms/hands
        multiplyBoneEuler(rUpper, 0.35, -0.22, -0.62, w);
        multiplyBoneEuler(lUpper, 0.35, 0.22, 0.62, w);
        multiplyBoneEuler(rFore, 0.0, 0.45, -0.45 + Math.sin(animTime * freq) * amp, w);
        multiplyBoneEuler(lFore, 0.0, -0.45, 0.45 + Math.cos(animTime * freq + 1.1) * amp, w);
        multiplyBoneEuler(rHand, 0.0, 0.0, Math.sin(animTime * freq * 1.4) * amp * 0.6, w);
        multiplyBoneEuler(lHand, 0.0, 0.0, Math.cos(animTime * freq * 1.4) * amp * 0.6, w);
        multiplyBoneEuler(spine1, 0.0, 0.0, 0.14, w);
        multiplyBoneEuler(head, 0.0, Math.sin(animTime * (working ? 1.5 : 0.7)) * 0.16, 0.16, w);
        break;
      }

      case 'stretch': {
        const pulse = Math.sin(animTime * 2.1) * 0.12;
        multiplyBoneEuler(spine1, 0, 0, -0.18 - pulse * 0.3, w);
        multiplyBoneEuler(spine2, 0, 0, -0.12, w);
        multiplyBoneEuler(rUpper, -0.2, 0.2, -1.55 - pulse, w);
        multiplyBoneEuler(lUpper, -0.2, -0.2, 1.55 + pulse, w);
        multiplyBoneEuler(rFore, 0, 0, -0.25, w);
        multiplyBoneEuler(lFore, 0, 0, 0.25, w);
        multiplyBoneEuler(head, 0, 0, -0.2, w);
        break;
      }

      case 'head_scratch': {
        const rub = Math.sin(animTime * 9.5) * 0.12;
        multiplyBoneEuler(rUpper, 0.45, -0.25, -1.35, w);
        multiplyBoneEuler(rFore, 0.0, 0.6, -1.55 + rub, w);
        multiplyBoneEuler(rHand, 0.0, 0.0, rub * 0.8, w);
        multiplyBoneEuler(head, 0.14, -0.18, 0.12 + rub * 0.15, w);
        multiplyBoneEuler(neck, 0, 0, 0.08, w);
        break;
      }

      case 'facepalm': {
        const shake = Math.sin(animTime * 3.8) * 0.09;
        multiplyBoneEuler(spine1, 0, 0, 0.18, w);
        multiplyBoneEuler(rUpper, 0.55, -0.35, -1.12, w);
        multiplyBoneEuler(rFore, 0.0, 0.85, -1.45, w);
        multiplyBoneEuler(head, 0, shake, 0.32, w);
        break;
      }

      case 'celebrate': {
        const pump = Math.abs(Math.sin(animTime * 7.5)) * 0.22;
        multiplyBoneEuler(spine2, 0, 0, -0.08, w);
        multiplyBoneEuler(rUpper, -0.15, 0.15, -1.45 - pump, w);
        multiplyBoneEuler(lUpper, -0.15, -0.15, 1.45 + pump, w);
        multiplyBoneEuler(rFore, 0, 0.3, -0.55 + pump, w);
        multiplyBoneEuler(lFore, 0, -0.3, 0.55 - pump, w);
        multiplyBoneEuler(head, 0, Math.sin(animTime * 4) * 0.1, -0.12, w);
        break;
      }

      case 'eat': {
        const cycle = Math.sin(animTime * 2.4);
        const lift = Math.max(0, cycle);
        multiplyBoneEuler(rUpper, 0.45, -0.25, -0.55 - lift * 0.45, w);
        multiplyBoneEuler(rFore, 0.0, 0.65, -0.65 - lift * 0.78, w);
        multiplyBoneEuler(head, 0, 0, 0.16 + lift * 0.06, w);
        break;
      }

      default:
        break;
    }
  };

  const getClipDuration = (animName) => {
    const spec = BASE_CLIP_FOR[animName];
    if (!spec || !clipMap.has(spec.clip)) return 1.5;
    return clipMap.get(spec.clip).duration;
  };

  const dispose = () => {
    mixer.stopAllAction();
  };

  return {
    setAnimation,
    update,
    getClipDuration,
    getCurrentAnim: () => currentAnim,
    dispose,
  };
}
