import * as THREE from 'three';

/**
 * Attachable 3D hand props mounted directly onto Rocketbox Bip01 R Hand bone:
 * - 'cup': warm ceramic chai / coffee cup
 * - 'cue': wooden 8-ball pool cue stick with blue chalk tip
 * - 'plate': ceramic dining plate with meal for Lunch / Cafeteria
 */
export function createHandProp(kind) {
  const group = new THREE.Group();
  group.name = `softtech-hand-prop-${kind}`;

  if (kind === 'cup') {
    const cupGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.11, 16);
    const cupMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
    const cup = new THREE.Mesh(cupGeo, cupMat);
    cup.castShadow = true;
    group.add(cup);

    const liquidGeo = new THREE.CylinderGeometry(0.039, 0.039, 0.012, 16);
    const liquidMat = new THREE.MeshStandardMaterial({ color: '#6b3e26', roughness: 0.15 });
    const liquid = new THREE.Mesh(liquidGeo, liquidMat);
    liquid.position.y = 0.048;
    group.add(liquid);

    const handleGeo = new THREE.TorusGeometry(0.025, 0.006, 8, 14, Math.PI);
    const handle = new THREE.Mesh(handleGeo, cupMat);
    handle.position.set(0.042, 0.005, 0);
    handle.rotation.z = -Math.PI / 2;
    group.add(handle);

    group.position.set(0.06, 0.02, 0.04);
    group.rotation.set(0, 0, Math.PI / 2);
  } else if (kind === 'cue') {
    const stickGeo = new THREE.CylinderGeometry(0.009, 0.018, 1.38, 12);
    const stickMat = new THREE.MeshStandardMaterial({ color: '#b07d4f', roughness: 0.35 });
    const stick = new THREE.Mesh(stickGeo, stickMat);
    stick.castShadow = true;
    group.add(stick);

    const buttGeo = new THREE.CylinderGeometry(0.0185, 0.0195, 0.34, 12);
    const buttMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.35 });
    const butt = new THREE.Mesh(buttGeo, buttMat);
    butt.position.y = -0.52;
    group.add(butt);

    const tipGeo = new THREE.CylinderGeometry(0.0092, 0.0092, 0.028, 10);
    const tipMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.75 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = 0.695;
    group.add(tip);

    group.position.set(0.08, 0.02, 0.04);
    group.rotation.set(Math.PI / 2.2, 0, -0.35);
  } else if (kind === 'plate') {
    const plateGeo = new THREE.CylinderGeometry(0.115, 0.088, 0.018, 20);
    const plateMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22 });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.castShadow = true;
    group.add(plate);

    const food1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.7 })
    );
    food1.position.set(-0.022, 0.024, 0);
    group.add(food1);

    const food2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.7 })
    );
    food2.position.set(0.036, 0.02, 0.018);
    group.add(food2);

    group.position.set(0.09, 0.01, 0.06);
    group.rotation.set(0, 0, 0);
  }

  return group;
}

export function attachHandProp(avatarInstance, kind) {
  if (avatarInstance?._activeHandProp?.kind === kind) return avatarInstance._activeHandProp.prop;
  detachHandProp(avatarInstance);
  if (!avatarInstance?.bones || !kind) return null;
  const handBone = avatarInstance.bones['Bip01 R Hand'] || avatarInstance.bones['Bip01 L Hand'];
  if (!handBone) return null;
  const prop = createHandProp(kind);
  handBone.add(prop);
  avatarInstance._activeHandProp = { bone: handBone, prop, kind };
  return prop;
}

export function detachHandProp(avatarInstance) {
  const active = avatarInstance?._activeHandProp;
  if (active?.bone && active?.prop) {
    active.bone.remove(active.prop);
  }
  if (avatarInstance) avatarInstance._activeHandProp = null;
}
