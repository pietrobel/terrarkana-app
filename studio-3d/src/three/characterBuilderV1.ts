import * as THREE from 'three';
import { buildCharacterAnimations } from './animations';
import { canCharacterHaveBeard, isFaceShadowActive } from '../data/characters';
import { createCharacterMaterials, type CharacterMaterialSet } from './materials';
import type {
  AnimationId,
  CharacterCustomization,
  CharacterProfile,
  MeshStats,
} from '../types/character';

export interface BuiltCharacter {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  clips: Record<AnimationId, THREE.AnimationClip>;
  stats: MeshStats;
  materials: CharacterMaterialSet;
  dispose: () => void;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function computeStats(root: THREE.Object3D): MeshStats {
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  let nodes = 0;

  root.traverse((child) => {
    nodes += 1;
    if (child instanceof THREE.Mesh) {
      meshes += 1;
      const geo = child.geometry;
      const pos = geo.getAttribute('position');
      if (pos) vertices += pos.count;
      if (geo.index) {
        triangles += geo.index.count / 3;
      } else if (pos) {
        triangles += pos.count / 3;
      }
    }
  });

  return {
    triangles: Math.round(triangles),
    vertices: Math.round(vertices),
    meshes,
    nodes,
  };
}

function createSculptedHeadGeometryV1(feminine: boolean): THREE.BufferGeometry {
  const w = feminine ? 0.94 : 1.02;
  const jaw = feminine ? 0.72 : 0.84;
  const pts = [
    new THREE.Vector2(0.0, -0.145),
    new THREE.Vector2(0.068 * jaw, -0.13),
    new THREE.Vector2(0.118 * jaw, -0.065),
    new THREE.Vector2(0.142 * w, 0.015),
    new THREE.Vector2(0.148 * w, 0.085),
    new THREE.Vector2(0.128 * w, 0.145),
    new THREE.Vector2(0.072 * w, 0.18),
    new THREE.Vector2(0.0, 0.188),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.rotateY(Math.PI / 8);
  geo.scale(0.95, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

function addRoundGlassesV1(headGroup: THREE.Group, mats: CharacterMaterialSet) {
  const glasses = new THREE.Group();
  glasses.name = 'round_glasses';
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#cde8f0',
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 12), mats.metal);
    rim.position.set(side * 0.054, 0.038, 0.16);
    glasses.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 10), lensMat);
    lens.position.set(side * 0.054, 0.038, 0.16);
    glasses.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.15), mats.metal);
    arm.position.set(side * 0.095, 0.04, 0.09);
    glasses.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.008), mats.metal);
  bridge.position.set(0, 0.042, 0.162);
  glasses.add(bridge);
  headGroup.add(glasses);
}

function addFaceFeaturesV1(
  headGroup: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
) {
  const isShadowFace = isFaceShadowActive(profile, customization);
  const skinMat = isShadowFace ? mats.shadowFaceSkin : mats.skin;

  const earGeo = new THREE.BoxGeometry(0.032, 0.068, 0.042);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(0.138, 0.015, -0.012);
  leftEar.rotation.z = -0.18;
  leftEar.rotation.y = 0.25;
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(-0.138, 0.015, -0.012);
  rightEar.rotation.z = 0.18;
  rightEar.rotation.y = -0.25;
  headGroup.add(rightEar);

  const noseGeo = new THREE.ConeGeometry(0.024, 0.062, 4);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(0.32);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.005, isShadowFace ? 0.144 : 0.148);
  headGroup.add(nose);

  const eyeZ = 0.136;
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.052, 0.038, eyeZ);
    eyeGroup.rotation.y = side * 0.16;

    const sclera = new THREE.Mesh(
      new THREE.BoxGeometry(isShadowFace ? 0.036 : 0.044, isShadowFace ? 0.022 : 0.032, 0.016),
      isShadowFace ? mats.shadowEyeWhite : mats.eyeWhite,
    );
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.BoxGeometry(
        isShadowFace ? 0.02 : 0.026,
        isShadowFace ? 0.016 : 0.026,
        0.018,
      ),
      isShadowFace ? mats.shadowEyeIris : mats.eyeIris,
    );
    iris.position.z = 0.004;
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(
        isShadowFace ? 0.01 : 0.013,
        isShadowFace ? 0.01 : 0.014,
        0.019,
      ),
      mats.eyePupil,
    );
    pupil.position.z = 0.006;
    eyeGroup.add(pupil);

    if (!isShadowFace) {
      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.02), mats.eyeGlint);
      glint.position.set(side * -0.005, 0.006, 0.007);
      eyeGroup.add(glint);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.009, 0.02), mats.hair);
      lid.position.set(0, 0.018, 0.006);
      lid.rotation.z = side * (profile.feminine ? -0.1 : -0.04);
      eyeGroup.add(lid);
    }

    headGroup.add(eyeGroup);

    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, profile.feminine ? 0.012 : 0.017, 0.02),
      mats.hair,
    );
    brow.position.set(side * 0.054, 0.072, 0.136);
    brow.rotation.z = side * (profile.id === 'ismara' ? -0.12 : -0.06);
    headGroup.add(brow);
  }

  if (customization.showGlasses || (customization.showHeadwear && customization.headwear === 'round_glasses')) {
    addRoundGlassesV1(headGroup, mats);
  }

  const effectiveBeard = canCharacterHaveBeard(profile) ? customization.beard : 'none';
  if (effectiveBeard === 'none') {
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(profile.feminine ? 0.044 : 0.05, isShadowFace ? 0.008 : 0.011, 0.016),
      isShadowFace ? mats.shadowVoid : mats.mouth,
    );
    mouth.position.set(0, -0.062, 0.128);
    headGroup.add(mouth);
  }

  const beard = effectiveBeard;
  if (beard === 'short_beard') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.105, 0.12), mats.hair);
    b.position.set(0, -0.095, 0.088);
    headGroup.add(b);
    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.09, 5), mats.hair);
    chin.rotation.x = Math.PI;
    chin.position.set(0, -0.16, 0.092);
    headGroup.add(chin);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.045), mats.hair);
    stache.position.set(0, -0.044, 0.132);
    headGroup.add(stache);
  } else if (beard === 'long_wise') {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.11, 0.125), mats.hair);
    upper.position.set(0, -0.098, 0.088);
    headGroup.add(upper);
    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.28, 6), mats.hair);
    lower.rotation.x = Math.PI;
    lower.position.set(0, -0.25, 0.095);
    headGroup.add(lower);
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.035, 6), mats.metal);
    clasp.position.set(0, -0.22, 0.105);
    headGroup.add(clasp);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.05), mats.hair);
    stache.position.set(0, -0.042, 0.136);
    headGroup.add(stache);
  } else if (beard === 'pointed') {
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.19, 5), mats.hair);
    goatee.rotation.x = Math.PI;
    goatee.position.set(0, -0.16, 0.105);
    headGroup.add(goatee);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.024, 0.038), mats.hair);
    stache.position.set(0, -0.045, 0.132);
    headGroup.add(stache);
  }
}

function addHairV1(headGroup: THREE.Group, customization: CharacterCustomization, mats: CharacterMaterialSet) {
  const hairGroup = new THREE.Group();
  hairGroup.name = 'hairGroup';

  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.166, 1), mats.hair);
  cap.position.set(0, 0.062, -0.018);
  cap.scale.set(0.97, 0.9, 1.02);
  hairGroup.add(cap);

  const nape = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.11), mats.hair);
  nape.position.set(0, -0.02, -0.105);
  hairGroup.add(nape);

  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), mats.hair);
    lock.position.set(side * 0.115, 0.065, 0.088);
    lock.rotation.x = Math.PI + 0.18;
    lock.rotation.z = side * 0.18;
    hairGroup.add(lock);
  }

  switch (customization.hairStyle) {
    case 'ponytail': {
      const bang = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.075), mats.hair);
      bang.position.set(-0.02, 0.138, 0.118);
      bang.rotation.z = -0.12;
      hairGroup.add(bang);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 8), mats.accent);
      band.position.set(0, 0.08, -0.175);
      band.rotation.x = 0.35;
      hairGroup.add(band);
      const tailTop = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 6), mats.hair);
      tailTop.position.set(0, 0.01, -0.23);
      tailTop.rotation.x = 2.65;
      hairGroup.add(tailTop);
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), mats.hair);
      tailTip.position.set(0, -0.11, -0.245);
      tailTip.rotation.x = 3.0;
      hairGroup.add(tailTip);
      break;
    }
    case 'bun_pins': {
      const bun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), mats.hair);
      bun.position.set(0, 0.11, -0.185);
      hairGroup.add(bun);
      const pin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.25, 5), mats.metal);
      pin1.position.set(0, 0.11, -0.19);
      pin1.rotation.z = 0.9;
      hairGroup.add(pin1);
      const pin2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.23, 5), mats.metal);
      pin2.position.set(0, 0.11, -0.19);
      pin2.rotation.z = -0.7;
      hairGroup.add(pin2);
      break;
    }
    case 'royal_braid':
    case 'forest_braid': {
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.058 - i * 0.008, 0), mats.hair);
        seg.position.set(0, -0.02 - i * 0.095, -0.155 - i * 0.012);
        hairGroup.add(seg);
      }
      const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 8), mats.metal);
      clasp.position.set(0, -0.35, -0.195);
      clasp.rotation.x = Math.PI / 2;
      hairGroup.add(clasp);
      break;
    }
    case 'scholar_gray':
    case 'astronomer_long':
    case 'serene_long': {
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.12), mats.hair);
      curtain.position.set(0, -0.12, -0.108);
      hairGroup.add(curtain);
      for (const side of [-1, 1]) {
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.24, 0.09), mats.hair);
        drape.position.set(side * 0.125, -0.08, 0.02);
        hairGroup.add(drape);
      }
      break;
    }
    case 'wavy_bob':
    case 'wild_ram':
    case 'curly': {
      for (const side of [-1, 1]) {
        const wave = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), mats.hair);
        wave.position.set(side * 0.13, -0.05, -0.02);
        wave.scale.set(0.65, 1.35, 1.0);
        hairGroup.add(wave);
      }
      const backWave = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.18, 0.13), mats.hair);
      backWave.position.set(0, -0.06, -0.1);
      hairGroup.add(backWave);
      break;
    }
    case 'bard_swept':
    case 'runner_spiky': {
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), mats.hair);
        spike.position.set((i - 1.5) * 0.065, 0.175, 0.06 - (i % 2) * 0.04);
        spike.rotation.x = -0.35;
        spike.rotation.z = (i - 1.5) * -0.18;
        hairGroup.add(spike);
      }
      break;
    }
    case 'forge_tied': {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.22, 6), mats.hair);
      tail.position.set(0, -0.04, -0.19);
      tail.rotation.x = 2.75;
      hairGroup.add(tail);
      break;
    }
    default: {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.08), mats.hair);
      tuft.position.set(0, 0.145, 0.095);
      hairGroup.add(tuft);
      break;
    }
  }

  headGroup.add(hairGroup);
}

function addHeadwearV1(
  headGroup: THREE.Group,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
) {
  const hw = new THREE.Group();
  hw.name = 'headwear';

  switch (customization.headwear) {
    case 'brass_goggles': {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.04, 10), mats.leatherDark);
      strap.position.set(0, 0.105, -0.004);
      strap.scale.set(0.98, 1.0, 1.06);
      hw.add(strap);
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 8), mats.metal);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(side * 0.058, 0.11, 0.16);
        hw.add(rim);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 8), mats.glowCyan);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(side * 0.058, 0.11, 0.162);
        hw.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.024), mats.metal);
      bridge.position.set(0, 0.11, 0.165);
      hw.add(bridge);
      break;
    }
    case 'deep_hood':
    case 'alchemist_hood': {
      const hoodMain = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.42, 7), mats.primary);
      hoodMain.position.set(0, 0.12, -0.025);
      hoodMain.rotation.x = -0.34;
      hoodMain.scale.set(0.96, 1.0, 1.18);
      hw.add(hoodMain);
      const hoodBack = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.34, 6), mats.primary);
      hoodBack.position.set(0, 0.03, -0.145);
      hoodBack.rotation.x = -1.1;
      hw.add(hoodBack);
      const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.042, 6, 8), mats.secondary);
      cowl.position.set(0, 0.04, 0.085);
      cowl.scale.set(0.96, 1.12, 0.9);
      hw.add(cowl);
      break;
    }
    case 'multiples_crown': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.155, 0.045, 8), mats.metal);
      band.position.set(0, 0.115, 0);
      hw.add(band);
      const heights = [0.06, 0.1, 0.15, 0.1, 0.06];
      heights.forEach((h, idx) => {
        const angle = (idx - 2) * 0.46;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 4), mats.metal);
        spire.position.set(Math.sin(angle) * 0.155, 0.135 + h / 2, Math.cos(angle) * 0.155);
        hw.add(spire);
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), mats.glowCyan);
      gem.position.set(0, 0.145, 0.165);
      hw.add(gem);
      break;
    }
    case 'scholar_beret': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.16, 0.045, 8), mats.accent);
      brim.position.set(0, 0.135, 0);
      hw.add(brim);
      const puff = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.175, 0.11, 8), mats.primary);
      puff.position.set(-0.02, 0.195, -0.01);
      puff.rotation.z = 0.1;
      hw.add(puff);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 5, 8), mats.metal);
      trim.position.set(0, 0.125, 0);
      trim.rotation.x = Math.PI / 2;
      hw.add(trim);
      break;
    }
    case 'lighthouse_cap': {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.162, 0.11, 8), mats.primary);
      crown.position.set(0, 0.165, -0.01);
      hw.add(crown);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.032, 8), mats.metal);
      band.position.set(0, 0.125, -0.005);
      hw.add(band);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.024, 6, 1, false, -0.9, 1.8), mats.leatherDark);
      visor.position.set(0, 0.115, 0.08);
      visor.rotation.x = 0.18;
      hw.add(visor);
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mats.glowAmber);
      badge.position.set(0, 0.16, 0.165);
      hw.add(badge);
      break;
    }
    case 'merchant_hat': {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.16, 0.085, 7), mats.primary);
      cap.position.set(0.035, 0.155, 0);
      cap.rotation.z = -0.26;
      hw.add(cap);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.28, 4), mats.secondary);
      plume.position.set(-0.16, 0.24, -0.02);
      plume.rotation.z = 0.58;
      plume.rotation.x = -0.2;
      hw.add(plume);
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), mats.metal);
      pin.position.set(-0.1, 0.17, 0.11);
      hw.add(pin);
      break;
    }
    case 'traveler_hat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.025, 9), mats.boots);
      brim.position.set(0, 0.135, 0);
      brim.rotation.x = -0.08;
      hw.add(brim);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.18, 7), mats.primary);
      crown.position.set(0, 0.22, -0.01);
      hw.add(crown);
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.24, 4), mats.accent);
      feather.position.set(0.15, 0.25, -0.02);
      feather.rotation.z = -0.45;
      feather.rotation.x = -0.25;
      hw.add(feather);
      break;
    }
    case 'captain_helm': {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.metal);
      dome.position.set(0, 0.075, -0.01);
      dome.scale.set(0.98, 1.04, 1.05);
      hw.add(dome);
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.12), mats.metal);
        cheek.position.set(side * 0.145, -0.01, 0.02);
        hw.add(cheek);
      }
      const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.085, 0.028), mats.metal);
      nasal.position.set(0, 0.055, 0.165);
      hw.add(nasal);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.24), mats.primary);
      crest.position.set(0, 0.26, -0.02);
      hw.add(crest);
      break;
    }
    case 'leaf_crown': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.015, 5, 10), mats.wood);
      ring.position.set(0, 0.105, 0);
      ring.rotation.x = Math.PI / 2;
      hw.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.25;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 4), mats.accent);
        leaf.position.set(Math.cos(a) * 0.155, 0.14, Math.sin(a) * 0.155);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        leaf.rotation.x = Math.sin(a) * 0.45;
        hw.add(leaf);
      }
      break;
    }
    case 'healer_veil': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.04, 8), mats.secondary);
      band.position.set(0, 0.115, 0);
      hw.add(band);
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.1), mats.primary);
      drape.position.set(0, -0.02, -0.14);
      drape.rotation.x = 0.2;
      hw.add(drape);
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), mats.metal);
      emblem.position.set(0, 0.115, 0.162);
      hw.add(emblem);
      break;
    }
    case 'forge_bandana': {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.162, 0.072, 8), mats.accent);
      wrap.position.set(0, 0.115, -0.005);
      wrap.scale.set(0.98, 1.0, 1.06);
      hw.add(wrap);
      const knot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), mats.accent);
      knot.position.set(0, 0.1, -0.18);
      hw.add(knot);
      break;
    }
    case 'sage_circlet': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.015, 6, 12), mats.metal);
      band.position.set(0, 0.115, 0);
      band.rotation.x = Math.PI / 2;
      hw.add(band);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 12), mats.metal);
      halo.position.set(0, 0.14, -0.08);
      hw.add(halo);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), mats.glowAmber);
      gem.position.set(0, 0.125, 0.165);
      hw.add(gem);
      break;
    }
    case 'sailor_cap': {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.095, 10), mats.primary);
      crown.position.set(0, 0.16, -0.005);
      hw.add(crown);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.032, 10), mats.secondary);
      band.position.set(0, 0.125, -0.005);
      hw.add(band);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.02, 8, 1, false, -0.9, 1.8), mats.leatherDark);
      visor.position.set(0, 0.115, 0.085);
      visor.rotation.x = 0.2;
      hw.add(visor);
      break;
    }
    case 'canvas_hat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.024, 10), mats.accent);
      brim.position.set(0, 0.132, -0.005);
      hw.add(brim);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.165, 0.11, 10), mats.accent);
      dome.position.set(0, 0.185, -0.005);
      hw.add(dome);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.028, 10), mats.secondary);
      ribbon.position.set(0, 0.148, -0.005);
      hw.add(ribbon);
      break;
    }
    default:
      break;
  }

  headGroup.add(hw);
}

function addCloakV1(
  spine: THREE.Group,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  build: number,
  hasBackpack: boolean,
) {
  const capePivot = new THREE.Group();
  capePivot.name = 'capePivot';
  capePivot.position.set(0, 0.44, hasBackpack ? -0.055 : -0.135);
  const w = 0.27 * build;

  switch (customization.cloak) {
    case 'short_cape': {
      const cape = new THREE.Mesh(
        new THREE.CylinderGeometry(
          w * 0.72,
          hasBackpack ? w * 0.96 : w * 1.18,
          0.48,
          5,
          1,
          false,
          Math.PI * 0.65,
          Math.PI * 0.7,
        ),
        mats.accent,
      );
      cape.position.set(0, -0.22, hasBackpack ? 0.0 : -0.04);
      cape.rotation.x = hasBackpack ? 0.01 : 0.14;
      if (hasBackpack) cape.scale.set(1.0, 1.0, 0.68);
      capePivot.add(cape);
      const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), mats.metal);
      brooch.position.set(0.09, -0.01, 0.29);
      spine.add(brooch);
      break;
    }
    case 'long_cloak': {
      const cloak = new THREE.Mesh(
        new THREE.CylinderGeometry(
          w * 0.76,
          hasBackpack ? w * 1.16 : w * 1.5,
          1.12,
          6,
          1,
          false,
          Math.PI * 0.58,
          Math.PI * 0.84,
        ),
        mats.primary,
      );
      cloak.position.set(0, -0.54, hasBackpack ? 0.0 : -0.06);
      cloak.rotation.x = hasBackpack ? 0.01 : 0.08;
      if (hasBackpack) cloak.scale.set(1.0, 1.0, 0.68);
      capePivot.add(cloak);
      const shoulderMantle = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.92, hasBackpack ? w * 1.05 : w * 1.25, hasBackpack ? 0.15 : 0.22, 6),
        mats.secondary,
      );
      shoulderMantle.position.set(0, -0.06, hasBackpack ? 0.06 : 0.12);
      if (hasBackpack) shoulderMantle.scale.set(1.0, 1.0, 0.68);
      capePivot.add(shoulderMantle);
      break;
    }
    case 'split_mantle': {
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.16 * build, 0.92, 0.028), mats.accent);
        panel.position.set(side * 0.14 * build, -0.45, hasBackpack ? -0.105 : -0.06);
        panel.rotation.z = side * 0.08;
        panel.rotation.x = hasBackpack ? 0.01 : 0.08;
        capePivot.add(panel);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.165 * build, 0.06, 0.034), mats.metal);
        trim.position.set(side * 0.14 * build, -0.89, hasBackpack ? -0.115 : -0.09);
        trim.rotation.z = side * 0.08;
        capePivot.add(trim);
      }
      break;
    }
    case 'shoulder_drape': {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(
          w * 0.82,
          hasBackpack ? w * 1.02 : w * 1.22,
          0.68,
          5,
          1,
          false,
          Math.PI * 0.7,
          Math.PI * 0.75,
        ),
        mats.accent,
      );
      drape.position.set(0.06, -0.32, hasBackpack ? 0.0 : -0.04);
      drape.rotation.z = -0.16;
      if (hasBackpack) drape.scale.set(1.0, 1.0, 0.68);
      capePivot.add(drape);
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.24 * build, 0.042, 5, 8), mats.secondary);
      sash.position.set(0, 0.42, 0);
      sash.rotation.x = Math.PI / 2 - 0.18;
      spine.add(sash);
      break;
    }
    case 'leaf_cape': {
      for (let i = -2; i <= 2; i++) {
        const frond = new THREE.Mesh(
          new THREE.ConeGeometry(0.095 * build, 0.68 - Math.abs(i) * 0.08, 4),
          mats.primary,
        );
        frond.position.set(i * 0.095 * build, -0.32, (hasBackpack ? -0.105 : -0.05) - Math.abs(i) * 0.01);
        frond.rotation.x = hasBackpack ? Math.PI - 0.02 : Math.PI - 0.12;
        frond.rotation.z = -i * 0.08;
        capePivot.add(frond);
      }
      break;
    }
    case 'scarf_only': {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.042, 6, 8), mats.accent);
      wrap.position.set(0, 0.45, 0.01);
      wrap.rotation.x = Math.PI / 2;
      spine.add(wrap);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.025), mats.accent);
      tail.position.set(0.06, -0.22, hasBackpack ? -0.105 : -0.03);
      tail.rotation.z = -0.18;
      tail.rotation.x = hasBackpack ? 0.02 : 0.14;
      capePivot.add(tail);
      break;
    }
    default:
      break;
  }

  spine.add(capePivot);
}

function addBackpackOrBackPropV1(
  spine: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  hasCloak: boolean,
) {
  if (profile.backpack || customization.outfit === 'peddler') {
    const pack = new THREE.Group();
    pack.name = 'backpack';
    const big = Boolean(profile.bigPack || customization.outfit === 'peddler');
    pack.position.set(0, 0.27, hasCloak ? (big ? -0.345 : -0.295) : big ? -0.24 : -0.19);
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(big ? 0.38 : 0.27, big ? 0.44 : 0.32, big ? 0.25 : 0.15),
      mats.boots,
    );
    pack.add(bag);
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(big ? 0.4 : 0.29, 0.1, big ? 0.27 : 0.17),
      mats.leatherDark,
    );
    flap.position.y = big ? 0.18 : 0.12;
    pack.add(flap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.025), mats.metal);
    buckle.position.set(0, big ? 0.12 : 0.075, big ? -0.14 : -0.09);
    pack.add(buckle);
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(big ? 0.08 : 0.058, big ? 0.08 : 0.058, big ? 0.44 : 0.31, 7),
      mats.secondary,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, big ? 0.29 : 0.21, 0);
    pack.add(bedroll);

    if (big) {
      const sideRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6), mats.accent);
      sideRoll.position.set(0.22, -0.02, -0.02);
      pack.add(sideRoll);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09, 7), mats.metal);
      pot.position.set(-0.22, -0.08, -0.04);
      pack.add(pot);
    }

    if (profile.id === 'ilde' || customization.outfit === 'inventor') {
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 5, 8), mats.metal);
      gear.position.set(0, 0.02, -0.105);
      pack.add(gear);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 6), mats.accent);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(0, 0.02, -0.105);
      pack.add(hub);
    }

    if (profile.id === 'ipparco' || customization.outfit === 'geographer') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.46, 7), mats.parchment);
      tube.position.set(0, 0.08, -0.12);
      tube.rotation.z = 0.72;
      pack.add(tube);
    }

    spine.add(pack);
  }
}

export function addSignatureProp(
  rightHand: THREE.Group,
  leftHand: THREE.Group,
  pelvis: THREE.Group,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  segScale = 1,
  spine?: THREE.Group,
) {
  if (customization.prop === 'none') return;

  const rs = Math.max(6, Math.round(6 * segScale));
  const rm = Math.max(8, Math.round(8 * segScale));
  const rl = Math.max(10, Math.round(10 * segScale));
  const propPivot = new THREE.Group();
  propPivot.name = 'propPivot';

  switch (customization.prop) {
    case 'rolled_map': {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.44, rm), mats.parchment);
      roll.position.set(0.012, -0.056, 0.018);
      roll.rotation.set(0.76, 0.08, 0.14);
      propPivot.add(roll);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.009, 6, rm), mats.accent);
      tie.position.set(0.012, -0.056, 0.018);
      tie.rotation.set(0.76, 0.08, 0.14);
      propPivot.add(tie);
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 8), mats.metal);
      seal.position.set(0.014, -0.022, 0.052);
      seal.rotation.set(0.76, 0.08, 0.14);
      propPivot.add(seal);
      rightHand.add(propPivot);
      break;
    }
    case 'orb_staff': {
      // Sturdy, continuous ceremonial shaft held straight inside the curled right palm
      // Counter-rotates the held arm/forearm pose so the entire shaft stays vertical & clear of robe/cloak
      const shaftLen = 1.66;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, shaftLen, Math.max(8, rs)), mats.wood);
      shaft.name = 'orb_staff_shaft';
      shaft.position.set(0, -0.06, 0);
      propPivot.add(shaft);
      const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, Math.max(8, rs)), mats.leatherDark);
      gripWrap.position.set(0, 0, 0);
      propPivot.add(gripWrap);
      for (const by of [-0.095, 0.095, -0.86]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.032, Math.max(8, rs)), mats.metal);
        band.position.set(0, by, 0);
        propPivot.add(band);
      }
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.1, rm), mats.metal);
      collar.position.set(0, 0.74, 0);
      propPivot.add(collar);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 6, rl), mats.metal);
      ring.position.set(0, 0.875, 0);
      propPivot.add(ring);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075, rm, rm), mats.glowCyan);
      orb.position.set(0, 0.875, 0);
      propPivot.add(orb);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      break;
    }
    case 'oar': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 1.56, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, 0.2, 0);
      propPivot.add(shaft);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, Math.max(8, rs)), mats.leatherDark);
      grip.position.set(0, 0, 0);
      propPivot.add(grip);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.48, 0.028), mats.wood);
      blade.position.set(0, 1.04, 0);
      propPivot.add(blade);
      const tipBand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.048, 0.034), mats.metal);
      tipBand.position.set(0, 1.26, 0);
      propPivot.add(tipBand);
      // Held cleanly inside right palm, angled slightly back beside shoulder
      propPivot.position.set(0.018, -0.056, 0.022);
      propPivot.rotation.set(0.58, 0.05, 0.14);
      rightHand.add(propPivot);
      break;
    }
    case 'light_orb': {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, rm, rm), mats.glowCyan);
      orb.position.set(0, 0, 0);
      propPivot.add(orb);
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 6, rl), mats.glowAmber);
      halo1.rotation.x = Math.PI * 0.35;
      propPivot.add(halo1);
      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.006, 6, rl), mats.metal);
      halo2.rotation.y = Math.PI * 0.35;
      propPivot.add(halo2);
      // Cradled gently right above the open right palm
      propPivot.position.set(0.02, -0.035, 0.095);
      rightHand.add(propPivot);
      break;
    }
    case 'unlit_lantern': {
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.01, 6, rm, Math.PI), mats.metal);
      bail.position.set(0, -0.025, 0);
      propPivot.add(bail);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.088, 0.055, 6), mats.metal);
      cap.position.set(0, -0.055, 0);
      propPivot.add(cap);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.145, 6), mats.unlitGlass);
      glass.position.set(0, -0.155, 0);
      propPivot.add(glass);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.165, 5), mats.metal);
        bar.position.set(Math.cos(a) * 0.068, -0.155, Math.sin(a) * 0.068);
        propPivot.add(bar);
      }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.036, 6), mats.metal);
      base.position.set(0, -0.24, 0);
      propPivot.add(base);
      // Hang vertically straight down from the curled right fingers holding the bail
      propPivot.position.set(0.022, -0.072, 0.024);
      propPivot.rotation.set(1.12, 0.0, 0.12);
      rightHand.add(propPivot);
      break;
    }
    case 'hand_lantern': {
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.01, 6, rm, Math.PI), mats.metal);
      bail.position.set(0, -0.025, 0);
      propPivot.add(bail);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.09, 0.058, 6), mats.metal);
      cap.position.set(0, -0.055, 0);
      propPivot.add(cap);
      const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.14, rm), mats.glowAmber);
      flame.position.set(0, -0.15, 0);
      propPivot.add(flame);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.165, 5), mats.metal);
        bar.position.set(Math.cos(a) * 0.066, -0.15, Math.sin(a) * 0.066);
        propPivot.add(bar);
      }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.08, 0.036, 6), mats.metal);
      base.position.set(0, -0.235, 0);
      propPivot.add(base);
      propPivot.position.set(0.022, -0.072, 0.024);
      propPivot.rotation.set(1.12, 0.0, 0.12);
      rightHand.add(propPivot);
      break;
    }
    case 'net_basket': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.34, rm), mats.wood);
      basket.name = 'net_basket_body';
      basket.position.set(0, 0.22, -0.265);
      propPivot.add(basket);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, rm), mats.boots);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.39, -0.265);
      propPivot.add(rim);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const rope = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, rm), mats.parchment);
        rope.position.set(Math.cos(a) * 0.065, 0.41 + (i % 2) * 0.03, -0.265 + Math.sin(a) * 0.05);
        rope.rotation.set(0.6 + i * 0.3, i * 0.7, 0.2);
        propPivot.add(rope);
      }
      // Continuous woven shoulder straps curving over shoulders outside jacket/torso back into basket base
      for (const s of [-1, 1]) {
        const sCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.115, 0.36, -0.145),
          new THREE.Vector3(s * 0.125, 0.465, -0.02),
          new THREE.Vector3(s * 0.138, 0.425, 0.145),
          new THREE.Vector3(s * 0.16, 0.23, 0.215),
          new THREE.Vector3(s * 0.195, 0.09, 0.085),
          new THREE.Vector3(s * 0.14, 0.08, -0.185),
        ]);
        const sMesh = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 24, 0.016, 6, false), mats.leatherDark);
        sMesh.name = s === 1 ? 'net_basket_strap_left' : 'net_basket_strap_right';
        propPivot.add(sMesh);
      }
      if (spine) {
        spine.add(propPivot);
      } else {
        pelvis.add(propPivot);
      }
      break;
    }
    case 'open_ledger': {
      const boardL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.23, 0.02), mats.boots);
      boardL.position.set(-0.08, 0.0, 0.0);
      boardL.rotation.set(-0.52, 0.26, 0);
      propPivot.add(boardL);
      const boardR = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.23, 0.02), mats.boots);
      boardR.position.set(0.08, 0.0, 0.0);
      boardR.rotation.set(-0.52, -0.26, 0);
      propPivot.add(boardR);
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.205, 0.022), mats.parchment);
      pageL.position.set(-0.075, 0.008, 0.008);
      pageL.rotation.set(-0.52, 0.26, 0);
      propPivot.add(pageL);
      const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.205, 0.022), mats.parchment);
      pageR.position.set(0.075, 0.008, 0.008);
      pageR.rotation.set(-0.52, -0.26, 0);
      propPivot.add(pageR);
      const spineBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.235, 6), mats.metal);
      spineBar.position.set(0, -0.002, -0.012);
      spineBar.rotation.x = -0.52;
      propPivot.add(spineBar);
      // Resting cleanly across the palm and fingers, held open toward front
      propPivot.position.set(0.075, -0.045, 0.075);
      propPivot.rotation.set(0.72, -0.08, 0.12);
      rightHand.add(propPivot);
      break;
    }
    case 'compass_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.54, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.08, rs), mats.metal);
      collar.position.set(0, 0.66, 0);
      propPivot.add(collar);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, Math.max(6, Math.round(6 * segScale)), rl), mats.metal);
      ring.position.set(0, 0.78, 0);
      propPivot.add(ring);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, segScale > 1.5 ? 1 : 0), mats.glowCyan);
      crystal.position.set(0, 0.78, 0);
      propPivot.add(crystal);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      break;
    }
    case 'gear_wrench': {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.62, 0.028), mats.metal);
      handle.position.set(0, 0.22, 0);
      propPivot.add(handle);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, Math.max(8, rs)), mats.boots);
      grip.position.set(0, 0, 0);
      propPivot.add(grip);
      const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.038), mats.metal);
      jawL.position.set(-0.05, 0.56, 0);
      jawL.rotation.z = -0.35;
      propPivot.add(jawL);
      const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.038), mats.metal);
      jawR.position.set(0.05, 0.56, 0);
      jawR.rotation.z = 0.35;
      propPivot.add(jawR);
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, rl), mats.accent);
      gear.position.set(0, 0.44, 0);
      propPivot.add(gear);
      propPivot.position.set(0.02, -0.056, 0.02);
      propPivot.rotation.set(0.62, 0.0, 0.14);
      rightHand.add(propPivot);
      break;
    }
    case 'lantern_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.56, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, rl, Math.PI * 1.15), mats.wood);
      hook.position.set(-0.02, 0.72, 0.07);
      hook.rotation.y = Math.PI / 2;
      propPivot.add(hook);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.14, rs), mats.metal);
      cage.position.set(0, 0.62, 0.18);
      propPivot.add(cage);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, segScale > 1.5 ? 1 : 0), mats.glowAmber);
      flame.position.set(0, 0.62, 0.18);
      propPivot.add(flame);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      break;
    }
    case 'multiples_scepter': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 1.54, Math.max(8, rs)), mats.metal);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      for (let i = 0; i < 3; i++) {
        const r = 0.065 + i * 0.036;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, rl), mats.metal);
        ring.position.set(0, 0.72, 0);
        ring.rotation.y = (i * Math.PI) / 3;
        propPivot.add(ring);
      }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, segScale > 1.5 ? 1 : 0), mats.glowCyan);
      core.position.set(0, 0.72, 0);
      propPivot.add(core);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      break;
    }
    case 'proportion_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.54, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 6, rl), mats.metal);
      cradle.position.set(0, 0.72, 0);
      propPivot.add(cradle);
      const dodec = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, segScale > 2 ? 1 : 0), mats.glowAmber);
      dodec.position.set(0, 0.72, 0);
      propPivot.add(dodec);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, rs), mats.parchment);
      scroll.position.set(-0.22, 0.02, 0.12);
      scroll.rotation.z = 0.45;
      pelvis.add(scroll);
      break;
    }
    case 'astrolabe_spyglass': {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.024, 0.34, rm), mats.metal);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0, 0.1);
      propPivot.add(tube);
      propPivot.position.set(0.016, -0.056, 0.02);
      propPivot.rotation.set(0.76, 0, 0.1);
      rightHand.add(propPivot);
      const astro = new THREE.Group();
      astro.position.set(-0.02, -0.04, 0.08);
      astro.add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.01, 6, rl), mats.metal));
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, rm), mats.metal);
      inner.rotation.y = Math.PI / 3;
      astro.add(inner);
      astro.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mats.glowAmber));
      leftHand.add(astro);
      break;
    }
    case 'merchant_ledger': {
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.055), mats.accent);
      book.rotation.y = -0.35;
      propPivot.add(book);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.038), mats.parchment);
      pages.position.set(0.01, 0, 0);
      pages.rotation.y = -0.35;
      propPivot.add(pages);
      propPivot.position.set(0.055, -0.048, 0.068);
      propPivot.rotation.set(0.72, 0, 0.12);
      rightHand.add(propPivot);
      const coinBag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.082, segScale > 1.5 ? 1 : 0), mats.metal);
      coinBag.position.set(-0.24, -0.05, 0.08);
      pelvis.add(coinBag);
      break;
    }
    case 'alchemist_flasks': {
      const rack = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.09), mats.wood);
      rack.add(base);
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, rm), mats.glowCyan);
      f1.position.set(-0.04, 0.08, 0);
      rack.add(f1);
      const f2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, segScale > 1.5 ? 1 : 0), mats.glowEmerald);
      f2.position.set(0.045, 0.075, 0);
      rack.add(f2);
      propPivot.add(rack);
      propPivot.position.set(0.02, -0.045, 0.075);
      propPivot.rotation.set(0.72, 0, 0.1);
      rightHand.add(propPivot);
      const flaskBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.1, rs), mats.glowAmber);
      flaskBelt.position.set(-0.24, -0.02, 0.08);
      pelvis.add(flaskBelt);
      break;
    }
    case 'forge_hammer': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.78, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, 0.24, 0);
      propPivot.add(shaft);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.15), mats.metal);
      head.position.set(0, 0.62, 0);
      propPivot.add(head);
      const capL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.17), mats.boots);
      capL.position.set(-0.13, 0.62, 0);
      propPivot.add(capL);
      const capR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.17), mats.boots);
      capR.position.set(0.13, 0.62, 0);
      propPivot.add(capR);
      propPivot.position.set(0.02, -0.056, 0.02);
      propPivot.rotation.set(0.62, 0.0, 0.14);
      rightHand.add(propPivot);
      break;
    }
    case 'tome_book': {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.068), mats.primary);
      cover.rotation.x = -0.35;
      propPivot.add(cover);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.255, 0.048), mats.parchment);
      pages.position.set(0.01, 0, 0);
      pages.rotation.x = -0.35;
      propPivot.add(pages);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.075), mats.metal);
      clasp.position.set(0.09, 0, 0);
      clasp.rotation.x = -0.35;
      propPivot.add(clasp);
      propPivot.position.set(0.055, -0.048, 0.068);
      propPivot.rotation.set(0.72, 0, 0.12);
      rightHand.add(propPivot);
      break;
    }
    case 'druid_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.56, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      const branch = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, rl, Math.PI * 1.4), mats.wood);
      branch.position.set(0, 0.72, 0);
      branch.rotation.z = -0.4;
      propPivot.add(branch);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, segScale > 1.5 ? 1 : 0), mats.glowEmerald);
      gem.position.set(0, 0.72, 0);
      propPivot.add(gem);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      break;
    }
    case 'healer_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.52, Math.max(8, rs)), mats.wood);
      shaft.position.set(0, -0.04, 0);
      propPivot.add(shaft);
      const pod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, segScale > 1.5 ? 1 : 0), mats.glowEmerald);
      pod.position.set(0, 0.72, 0);
      propPivot.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, rl), mats.metal);
      ring.position.set(0, 0.72, 0);
      propPivot.add(ring);
      propPivot.position.set(0.02, -0.056, 0.022);
      propPivot.rotation.set(0.76, 0.0, 0.2);
      rightHand.add(propPivot);
      const herbBag = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.18, 0.09), mats.secondary);
      herbBag.position.set(-0.24, -0.06, 0.05);
      pelvis.add(herbBag);
      break;
    }
    case 'captain_sword': {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, rs), mats.boots);
      grip.position.set(0, 0.02, 0.02);
      propPivot.add(grip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.048), mats.metal);
      guard.position.set(0, 0.11, 0.02);
      propPivot.add(guard);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.78, 0.02), mats.metal);
      blade.position.set(0, 0.51, 0.02);
      propPivot.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.14, 4), mats.metal);
      tip.scale.set(1, 1, 0.3);
      tip.position.set(0, 0.96, 0.02);
      propPivot.add(tip);
      propPivot.rotation.x = 0.25;
      rightHand.add(propPivot);

      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.02, 0.04, 4), mats.emblem);
      shield.scale.set(1.0, 1.0, 1.4);
      shield.rotation.x = Math.PI / 2;
      shield.position.set(0.08, 0.06, 0.06);
      leftHand.add(shield);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 4, 4), mats.metal);
      rim.position.set(0.08, 0.06, 0.075);
      rim.scale.set(0.88, 1.15, 1.0);
      leftHand.add(rim);
      break;
    }
    case 'peddler_staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.42, rs), mats.wood);
      shaft.position.set(0, 0.24, 0.02);
      propPivot.add(shaft);
      const knob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, segScale > 1.5 ? 1 : 0), mats.metal);
      knob.position.set(0, 0.96, 0.02);
      propPivot.add(knob);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, segScale > 1.5 ? 1 : 0), mats.glowAmber);
      lantern.position.set(0, 0.84, 0.12);
      propPivot.add(lantern);
      propPivot.rotation.x = 0.14;
      rightHand.add(propPivot);
      break;
    }
    case 'sage_staff_book': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.48, rs), mats.wood);
      shaft.position.set(0, 0.26, 0.02);
      propPivot.add(shaft);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 6, rl), mats.metal);
      halo.position.set(0, 1.02, 0.02);
      propPivot.add(halo);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, segScale > 1.5 ? 1 : 0), mats.glowAmber);
      orb.position.set(0, 1.02, 0.02);
      propPivot.add(orb);
      propPivot.rotation.x = 0.1;
      rightHand.add(propPivot);

      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.25, 0.06), mats.accent);
      cover.position.set(0.02, 0.08, 0.08);
      leftHand.add(cover);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.225, 0.045), mats.parchment);
      pages.position.set(0.03, 0.08, 0.08);
      leftHand.add(pages);
      break;
    }
  }
}

export function buildCharacterModelV1(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): BuiltCharacter {
  const mats = createCharacterMaterials(profile, customization, maxAnisotropy);
  const { height, build, headScale } = customization.proportions;

  const root = new THREE.Group();
  root.name = `Terrarkana_${profile.id}`;
  root.userData.characterId = profile.id;

  const scaleWrapper = new THREE.Group();
  scaleWrapper.name = 'rig';
  scaleWrapper.scale.setScalar(height);
  root.add(scaleWrapper);

  const pelvisBaseY = 0.86;
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, pelvisBaseY, 0);
  scaleWrapper.add(pelvis);

  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.195 * build, 0.21 * build, 0.18, 7), mats.secondary);
  hip.scale.set(1.0, 1.0, 0.72);
  pelvis.add(hip);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * build, 0.215 * build, 0.078, 8), mats.boots);
  belt.position.set(0, 0.055, 0);
  belt.scale.set(1.0, 1.0, 0.74);
  pelvis.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.085, 0.036), mats.metal);
  buckle.position.set(0, 0.055, 0.155 * build * 0.74 + 0.02);
  pelvis.add(buckle);

  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.08), mats.leatherDark);
  pouchL.position.set(0.21 * build, 0.015, 0.04);
  pouchL.rotation.z = -0.14;
  pelvis.add(pouchL);

  if (customization.outfit === 'inventor' || customization.outfit === 'alchemist' || customization.outfit === 'healer') {
    for (let i = 0; i < 2; i++) {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.095, 6),
        i === 0 ? mats.glowCyan : mats.glowEmerald,
      );
      vial.position.set(-0.21 * build, 0.01, -0.02 + i * 0.065);
      pelvis.add(vial);
    }
  } else {
    const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.07), mats.leatherDark);
    pouchR.position.set(-0.205 * build, 0.02, 0.045);
    pouchR.rotation.z = 0.14;
    pelvis.add(pouchR);
  }

  const isLongRobe =
    customization.outfit === 'guardian' ||
    customization.outfit === 'scholar' ||
    customization.outfit === 'librarian' ||
    customization.outfit === 'druid' ||
    customization.outfit === 'healer' ||
    customization.outfit === 'sage';
  const isTabard =
    customization.outfit === 'wanderer' ||
    customization.outfit === 'geographer' ||
    customization.outfit === 'alchemist' ||
    customization.outfit === 'captain';

  if (isLongRobe) {
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * build, 0.35 * build, 0.72, 8), mats.primary);
    robe.position.set(0, -0.32, 0);
    robe.scale.set(1.0, 1.0, 0.8);
    pelvis.add(robe);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.345 * build, 0.355 * build, 0.055, 8), mats.metal);
    trim.position.set(0, -0.66, 0);
    trim.scale.set(1.0, 1.0, 0.8);
    pelvis.add(trim);
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.16 * build, 0.68, 0.025), mats.secondary);
    tabard.position.set(0, -0.32, 0.23 * build * 0.8);
    pelvis.add(tabard);
  } else if (isTabard) {
    const frontTabard = new THREE.Mesh(new THREE.BoxGeometry(0.19 * build, 0.52, 0.028), mats.primary);
    frontTabard.position.set(0, -0.22, 0.165);
    pelvis.add(frontTabard);
    const backTabard = new THREE.Mesh(new THREE.BoxGeometry(0.19 * build, 0.52, 0.028), mats.primary);
    backTabard.position.set(0, -0.22, -0.165);
    pelvis.add(backTabard);
    const trimF = new THREE.Mesh(new THREE.BoxGeometry(0.195 * build, 0.045, 0.032), mats.metal);
    trimF.position.set(0, -0.46, 0.165);
    pelvis.add(trimF);
  } else {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * build, 0.285 * build, 0.34, 8), mats.primary);
    skirt.position.set(0, -0.13, 0);
    skirt.scale.set(1.0, 1.0, 0.78);
    pelvis.add(skirt);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.285 * build, 0.295 * build, 0.045, 8), mats.metal);
    hem.position.set(0, -0.28, 0);
    hem.scale.set(1.0, 1.0, 0.78);
    pelvis.add(hem);
  }

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.075, 0);
  pelvis.add(spine);

  const chestMat =
    customization.outfit === 'striped_shirt'
      ? mats.stripedShirt
      : customization.outfit === 'captain'
        ? mats.metal
        : mats.primary;
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245 * build, 0.188 * build, 0.44, 7),
    chestMat,
  );
  chest.position.set(0, 0.22, 0);
  chest.scale.set(1.0, 1.0, 0.72);
  spine.add(chest);

  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.258 * build, 0.208 * build, 0.28, 7),
    customization.outfit === 'inventor' || customization.outfit === 'blacksmith' ? mats.secondary : mats.accent,
  );
  vest.position.set(0, 0.29, -0.01);
  vest.scale.set(1.0, 1.0, 0.68);
  spine.add(vest);

  if (customization.outfit === 'blacksmith' || customization.outfit === 'inventor') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.26 * build, 0.66, 0.036), mats.boots);
    apron.position.set(0, 0.0, 0.175 * build * 0.72 + 0.025);
    spine.add(apron);
  }

  if (profile.backpack || customization.outfit === 'peddler' || customization.outfit === 'geographer') {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.52, 0.34), mats.boots);
    strap.position.set(0, 0.23, 0);
    strap.rotation.z = 0.65;
    strap.scale.set(1.0, 1.0, 0.88);
    spine.add(strap);
  }

  if (profile.hasEmblem) {
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.2 * build, 0.2, 0.032), mats.emblem);
    plaque.position.set(0, 0.25, 0.168 * build * 0.76 + 0.044);
    spine.add(plaque);
  }

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145 * build, 0.04, 6, 8), mats.secondary);
  collar.position.set(0, 0.435, 0);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.05, 0.88, 1.0);
  spine.add(collar);

  const hasBackpack = Boolean(profile.backpack || customization.outfit === 'peddler');
  const hasCloak = Boolean(customization.showCloak && customization.cloak !== 'none');

  if (hasCloak) {
    addCloakV1(spine, customization, mats, build, hasBackpack);
  } else {
    const emptyCape = new THREE.Group();
    emptyCape.name = 'capePivot';
    emptyCape.position.set(0, 0.44, hasBackpack ? -0.055 : -0.135);
    spine.add(emptyCape);
  }

  addBackpackOrBackPropV1(spine, profile, customization, mats, hasCloak);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.46, 0);
  spine.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.11, 7), mats.skin);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.175, 0);
  head.scale.setScalar(headScale);
  neck.add(head);

  const skull = new THREE.Mesh(
    createSculptedHeadGeometryV1(profile.feminine),
    isFaceShadowActive(profile, customization)
      ? mats.shadowFaceSkin
      : profile.hiddenFace
        ? mats.hoodVoid
        : mats.skin,
  );
  head.add(skull);

  addFaceFeaturesV1(head, profile, customization, mats);
  addHairV1(head, customization, mats);
  if (customization.showHeadwear && customization.headwear !== 'none' && customization.headwear !== 'round_glasses') {
    addHeadwearV1(head, customization, mats);
  }

  const armRefs: Record<'left' | 'right', THREE.Group> = {
    left: new THREE.Group(),
    right: new THREE.Group(),
  };
  const hasGloves =
    Boolean(profile.gloves) ||
    customization.outfit === 'blacksmith' ||
    customization.outfit === 'inventor' ||
    customization.outfit === 'alchemist' ||
    customization.outfit === 'captain';

  for (const side of [-1, 1]) {
    const label = side === 1 ? 'left' : 'right';
    const arm = new THREE.Group();
    arm.name = `${label}Arm`;
    arm.position.set(side * (0.255 * build), 0.39, 0);
    spine.add(arm);

    const pauldronMat =
      customization.outfit === 'captain' || customization.outfit === 'guardian' ? mats.metal : mats.accent;
    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095 * build, 0), pauldronMat);
    pauldron.position.set(side * 0.02, 0.02, 0);
    pauldron.scale.set(1.05, 0.9, 1.0);
    arm.add(pauldron);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.28, 6), mats.primary);
    upperArm.position.set(0, -0.13, 0);
    arm.add(upperArm);

    const forearm = new THREE.Group();
    forearm.name = `${label}Forearm`;
    forearm.position.set(0, -0.26, 0);
    arm.add(forearm);

    const lowerSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.048, 0.22, 6),
      customization.outfit === 'blacksmith' || customization.outfit === 'inventor' ? mats.skin : mats.secondary,
    );
    lowerSleeve.position.set(0, -0.11, 0);
    forearm.add(lowerSleeve);

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.052, 0.1, 6),
      customization.outfit === 'captain' || customization.outfit === 'blacksmith' ? mats.metal : mats.boots,
    );
    bracer.position.set(0, -0.15, 0);
    forearm.add(bracer);

    const hand = new THREE.Group();
    hand.name = `${label}Hand`;
    hand.position.set(0, -0.24, 0);
    forearm.add(hand);

    const handMat = hasGloves ? mats.leatherDark : mats.skin;
    const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), handMat);
    palm.scale.set(0.85, 1.1, 0.95);
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.022), handMat);
    thumb.position.set(side * -0.032, 0.0, 0.03);
    thumb.rotation.z = side * 0.45;
    hand.add(thumb);

    armRefs[label] = hand;
  }

  if (customization.showProp && customization.prop !== 'none') {
    addSignatureProp(armRefs.right, armRefs.left, pelvis, customization, mats, 1, spine);
  }

  for (const side of [-1, 1]) {
    const label = side === 1 ? 'left' : 'right';
    const leg = new THREE.Group();
    leg.name = `${label}Leg`;
    leg.position.set(side * (0.115 * build), -0.02, 0);
    pelvis.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.42, 6), mats.secondary);
    thigh.position.set(0, -0.21, 0);
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.name = `${label}Shin`;
    shin.position.set(0, -0.42, 0);
    leg.add(shin);

    const knee = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.056, 0),
      customization.outfit === 'captain' ? mats.metal : mats.leatherDark,
    );
    knee.position.set(0, 0.0, 0.058);
    knee.scale.set(1.0, 0.85, 0.65);
    shin.add(knee);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.064, 0.34, 6), mats.boots);
    bootShaft.position.set(0, -0.19, 0);
    shin.add(bootShaft);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.082, 0.075, 6), mats.leatherDark);
    cuff.position.set(0, -0.06, 0);
    shin.add(cuff);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.085, 0.235), mats.boots);
    foot.position.set(0, -0.3775, 0.058);
    shin.add(foot);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.025, 0.25), mats.leatherDark);
    sole.position.set(0, -0.4075, 0.058);
    shin.add(sole);

    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.062, 0.065), mats.leatherDark);
    toe.position.set(0, -0.382, 0.175);
    shin.add(toe);
  }

  enableShadows(root);

  const clips = buildCharacterAnimations(pelvisBaseY, profile.poseStyle ?? 'neutral');
  const mixer = new THREE.AnimationMixer(root);
  const stats = computeStats(root);

  const dispose = () => {
    mixer.stopAllAction();
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    });
    mats.dispose();
  };

  return { root, mixer, clips, stats, materials: mats, dispose };
}
