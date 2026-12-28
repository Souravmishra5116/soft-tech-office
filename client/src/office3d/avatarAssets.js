import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

// Shared GLTF loader configured for Rocketbox EXT_meshopt_compression + WebP textures
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const avatarCache = new Map();
const animPackCache = new Map();

// Calibrated natural walk speeds (m/s) straight from rocketbox-threejs index.json
// Ensures zero foot sliding!
export const WALK_SPEED = {
  male: 1.012,
  female: 1.214,
};

export const STROLL_SPEED = {
  male: 0.693,
  female: 0.926,
};

// Map each employee to a distinct MIT-licensed Rocketbox business outfit & face
const AVATAR_BY_ID = {
  'mgr-manish': { id: 'Business_Male_01', gender: 'male' },
  'dev-priya': { id: 'Business_Female_01', gender: 'female' },
  'dev-rahul': { id: 'Business_Male_02', gender: 'male' },
  'dev-ananya': { id: 'Business_Female_02', gender: 'female' },
  'dev-vikram': { id: 'Business_Male_03', gender: 'male' },
  'dev-neha': { id: 'Business_Female_03', gender: 'female' },
};

const MALE_POOL = ['Business_Male_01', 'Business_Male_02', 'Business_Male_03', 'Business_Male_04'];
const FEMALE_POOL = ['Business_Female_01', 'Business_Female_02', 'Business_Female_03', 'Business_Female_04'];

export function resolveAvatarForMember(member) {
  if (member?.id && AVATAR_BY_ID[member.id]) {
    return AVATAR_BY_ID[member.id];
  }
  const gender = member?.gender === 'female' ? 'female' : 'male';
  const pool = gender === 'female' ? FEMALE_POOL : MALE_POOL;
  const idx = (member?.deskIndex ?? 0) % pool.length;
  return { id: pool[idx], gender };
}

/**
 * Strip horizontal (X/Z) root drift from Bip01 Pelvis.position tracks so characters
 * never slide/snap when looping walk, stroll, sit_down, or stand_up clips.
 * Vertical (Y) height is preserved so hips bob naturally and lower accurately onto chairs!
 */
function makeClipInPlace(clip) {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    if (track.name.includes('Bip01 Pelvis') && track.name.endsWith('.position')) {
      const vals = track.values;
      if (vals.length >= 3) {
        const baseX = vals[0];
        const baseZ = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = baseX;
          vals[i + 2] = baseZ;
        }
      }
    }
  }
  return cloned;
}

export async function loadAvatarTemplate(avatarId) {
  if (avatarCache.has(avatarId)) {
    return avatarCache.get(avatarId);
  }
  const url = `/models/avatars/${avatarId}.glb`;
  const promise = loader.loadAsync(url).then((gltf) => {
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false; // prevent skinned mesh popping at edges
        if (obj.material) {
          obj.material = obj.material.clone();
          if (obj.material.map) {
            obj.material.map.colorSpace = THREE.SRGBColorSpace;
          }
          // Slightly refine cloth/skin roughness for natural studio lighting
          if (obj.material.roughness !== undefined) {
            obj.material.roughness = Math.max(0.45, Math.min(0.88, obj.material.roughness));
          }
        }
      }
    });
    return gltf;
  });
  avatarCache.set(avatarId, promise);
  return promise;
}

export async function loadAnimationPack(gender = 'male') {
  const key = gender === 'female' ? 'female' : 'male';
  if (animPackCache.has(key)) {
    return animPackCache.get(key);
  }
  const url = `/models/animations/rocketbox-anims-${key}.glb`;
  const promise = loader.loadAsync(url).then((gltf) => {
    const clipMap = new Map();
    for (const clip of gltf.animations || []) {
      clipMap.set(clip.name, makeClipInPlace(clip));
    }
    return clipMap;
  });
  animPackCache.set(key, promise);
  return promise;
}

export async function createAvatarInstance(member) {
  const info = resolveAvatarForMember(member);
  const [gltf, clipMap] = await Promise.all([
    loadAvatarTemplate(info.id),
    loadAnimationPack(info.gender),
  ]);

  const root = SkeletonUtils.clone(gltf.scene);
  const bones = {};
  root.traverse((obj) => {
    if (obj.isBone && obj.name) {
      bones[obj.name] = obj;
    }
  });

  // Set shadows flag cleanly on cloned meshes
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });

  const mixer = new THREE.AnimationMixer(root);
  return { root, bones, mixer, clipMap, gender: info.gender, avatarId: info.id };
}
