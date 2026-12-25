import * as THREE from 'three';
import {
  AmbientPropKind,
  EnvironmentTheme,
  PlaceVisualSpec,
  SceneExitData,
  SceneObjectData,
  Vec3Tuple,
} from '../types.ts';
import { getPlaceVisualSpec } from '../data/placeVisualSpecs.ts';

export type { AmbientPropKind };
export type TreeSpecies = 'broadleaf_cluster' | 'irregular_conifer' | 'wind_cypress';
export type QualityTier = 'high' | 'balanced' | 'low';

export interface AtmosphereThemeConfig {
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: Vec3Tuple;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  isOutdoorWarm: boolean;
  defaultMaxTrees: number;
}

export interface AnimatedDecorHandles {
  update: (dtSeconds: number, elapsedSeconds: number, quality: QualityTier) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setQualityTier: (tier: QualityTier) => void;
}

export interface ViewpointPropsBuildResult {
  group: THREE.Group;
  propCount: number;
  extraDetailMeshes: THREE.Object3D[];
}

export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getAtmosphereConfig(
  theme: EnvironmentTheme,
  placeId?: string
): AtmosphereThemeConfig {
  const base = (() => {
    switch (theme) {
    case 'forest_grove':
      return {
        skyTopHex: '#4f7ea8',
        skyMidHex: '#9ac4cb',
        skyHorizonHex: '#e6dec2',
        fogColor: 0xd9d8be,
        fogDensity: 0.017,
        sunColor: 0xffdfad,
        sunIntensity: 2.25,
        sunPosition: [24, 9.5, 16] as Vec3Tuple,
        hemiSkyColor: 0xdbeafe,
        hemiGroundColor: 0x3b4d35,
        hemiIntensity: 0.82,
        isOutdoorWarm: true,
        defaultMaxTrees: 20,
      };
    case 'river_bridge':
      return {
        skyTopHex: '#3f7cb8',
        skyMidHex: '#93c7e6',
        skyHorizonHex: '#f5e6c8',
        fogColor: 0xe6dec9,
        fogDensity: 0.015,
        sunColor: 0xffe2b5,
        sunIntensity: 2.3,
        sunPosition: [26, 8.8, 12] as Vec3Tuple,
        hemiSkyColor: 0xe0f2fe,
        hemiGroundColor: 0x4b5c4d,
        hemiIntensity: 0.85,
        isOutdoorWarm: true,
        defaultMaxTrees: 12,
      };
    case 'garden_arches':
      return {
        skyTopHex: '#4276b2',
        skyMidHex: '#9dc6e8',
        skyHorizonHex: '#f7e5c3',
        fogColor: 0xe8ddc6,
        fogDensity: 0.014,
        sunColor: 0xffdfaa,
        sunIntensity: 2.35,
        sunPosition: [24, 9.0, 14] as Vec3Tuple,
        hemiSkyColor: 0xe0f2fe,
        hemiGroundColor: 0x5c5442,
        hemiIntensity: 0.85,
        isOutdoorWarm: true,
        defaultMaxTrees: 12,
      };
    case 'harbor_pier':
      return {
        skyTopHex: '#3a72ab',
        skyMidHex: '#8fc2e2',
        skyHorizonHex: '#f6dfc0',
        fogColor: 0xe4d9c5,
        fogDensity: 0.014,
        sunColor: 0xffdcb0,
        sunIntensity: 2.25,
        sunPosition: [27, 7.8, 11] as Vec3Tuple,
        hemiSkyColor: 0xe0f2fe,
        hemiGroundColor: 0x3e525f,
        hemiIntensity: 0.85,
        isOutdoorWarm: true,
        defaultMaxTrees: 6,
      };
    case 'temple_terrace':
      return {
        skyTopHex: '#4674b0',
        skyMidHex: '#a5cbe8',
        skyHorizonHex: '#f8e6c8',
        fogColor: 0xeae0cc,
        fogDensity: 0.013,
        sunColor: 0xffe4bc,
        sunIntensity: 2.3,
        sunPosition: [25, 9.5, 13] as Vec3Tuple,
        hemiSkyColor: 0xeef6ff,
        hemiGroundColor: 0x5c5344,
        hemiIntensity: 0.88,
        isOutdoorWarm: true,
        defaultMaxTrees: 10,
      };
    case 'coastal_ruins':
      return {
        skyTopHex: '#3c5f8a',
        skyMidHex: '#84a5c2',
        skyHorizonHex: '#dcd5c9',
        fogColor: 0xcfd1cb,
        fogDensity: 0.017,
        sunColor: 0xffe2be,
        sunIntensity: 2.0,
        sunPosition: [24, 7.5, 15] as Vec3Tuple,
        hemiSkyColor: 0xdbeafe,
        hemiGroundColor: 0x454e4b,
        hemiIntensity: 0.82,
        isOutdoorWarm: true,
        defaultMaxTrees: 10,
      };
    case 'cliff_overlook':
      return {
        skyTopHex: '#37527a',
        skyMidHex: '#7d98b8',
        skyHorizonHex: '#d9cfc7',
        fogColor: 0xcac6c4,
        fogDensity: 0.018,
        sunColor: 0xffd7ab,
        sunIntensity: 1.95,
        sunPosition: [25, 7.0, 14] as Vec3Tuple,
        hemiSkyColor: 0xd8e4f5,
        hemiGroundColor: 0x3d4954,
        hemiIntensity: 0.82,
        isOutdoorWarm: false,
        defaultMaxTrees: 8,
      };
    case 'lighthouse_peak':
      return {
        skyTopHex: '#314473',
        skyMidHex: '#6c80ad',
        skyHorizonHex: '#d5c7cf',
        fogColor: 0xc3becc,
        fogDensity: 0.018,
        sunColor: 0xffd8b8,
        sunIntensity: 1.95,
        sunPosition: [26, 6.8, 12] as Vec3Tuple,
        hemiSkyColor: 0xd5ddfa,
        hemiGroundColor: 0x344157,
        hemiIntensity: 0.84,
        isOutdoorWarm: false,
        defaultMaxTrees: 6,
      };
    default:
      return {
        skyTopHex: '#4676b2',
        skyMidHex: '#9dc4e4',
        skyHorizonHex: '#f5e4c6',
        fogColor: 0xe7dec8,
        fogDensity: 0.014,
        sunColor: 0xffe1b5,
        sunIntensity: 2.3,
        sunPosition: [24, 8.8, 14] as Vec3Tuple,
        hemiSkyColor: 0xe0f2fe,
        hemiGroundColor: 0x565143,
        hemiIntensity: 0.86,
        isOutdoorWarm: true,
        defaultMaxTrees: 12,
      };
    }
  })();

  if (!placeId) return base;
  const spec = getPlaceVisualSpec(placeId);
  return {
    skyTopHex: spec.palette.skyTopHex,
    skyMidHex: spec.palette.skyMidHex,
    skyHorizonHex: spec.palette.skyHorizonHex,
    fogColor: spec.palette.fogColor,
    fogDensity: spec.palette.fogDensity,
    sunColor: spec.palette.sunColor,
    sunIntensity: spec.palette.sunIntensity,
    sunPosition: spec.palette.sunPosition,
    hemiSkyColor: spec.palette.hemiSkyColor,
    hemiGroundColor: spec.palette.hemiGroundColor,
    hemiIntensity: spec.palette.hemiIntensity,
    isOutdoorWarm: spec.palette.isOutdoorWarm,
    defaultMaxTrees: base.defaultMaxTrees,
  };
}

export function resolveTreeCount(theme: EnvironmentTheme, maxTrees?: number): number {
  const cfg = getAtmosphereConfig(theme);
  const requested = typeof maxTrees === 'number' && maxTrees >= 0 ? Math.floor(maxTrees) : cfg.defaultMaxTrees;
  return Math.max(0, Math.min(requested, cfg.defaultMaxTrees));
}

function createSolidFallbackTexture(rgba: [number, number, number, number]): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
  tex.needsUpdate = true;
  return tex;
}

export function buildSkyDome(theme: EnvironmentTheme, placeId?: string): THREE.Mesh {
  const cfg = getAtmosphereConfig(theme, placeId);
  let tex: THREE.Texture;
  if (typeof document === 'undefined') {
    tex = createSolidFallbackTexture([160, 195, 225, 255]);
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, cfg.skyTopHex);
      grad.addColorStop(0.38, cfg.skyMidHex);
      grad.addColorStop(0.56, cfg.skyHorizonHex);
      grad.addColorStop(1.0, cfg.skyHorizonHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 4, 256);
    }
    const cTex = new THREE.CanvasTexture(canvas);
    cTex.colorSpace = THREE.SRGBColorSpace;
    cTex.needsUpdate = true;
    tex = cTex;
  }

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(92, 24, 16), mat);
  dome.name = 'sky_gradient_dome';
  return dome;
}

export interface DriftingCloudsOptions {
  count?: number;
  radiusMin?: number;
  radiusMax?: number;
  heightMin?: number;
  heightMax?: number;
  baseScale?: number;
  topColorHex?: number;
  bottomColorHex?: number;
  opacity?: number;
  driftSpeedScale?: number;
}

export interface DriftingCloudsHandle {
  group: THREE.Group;
  update: (elapsedSeconds: number) => void;
}

/**
 * Crea un anello di nuvole diurne stilizzate (a più volumi sovrapposti) che scorrono
 * lentamente lungo la cupola del cielo. Non proiettano ombre e restano nitide sopra la foschia.
 */
export function buildDriftingCloudsLayer(
  seed: string,
  options: DriftingCloudsOptions = {}
): DriftingCloudsHandle {
  const {
    count = 14,
    radiusMin = 40,
    radiusMax = 68,
    heightMin = 15,
    heightMax = 29,
    baseScale = 1.25,
    topColorHex = 0xfcfdff,
    bottomColorHex = 0xd5e5f5,
    opacity = 0.86,
    driftSpeedScale = 1.0,
  } = options;

  const rng = createSeededRng(`clouds:${seed}`);
  const group = new THREE.Group();
  group.name = 'daytime_drifting_clouds';

  const puffGeo = new THREE.SphereGeometry(1, 9, 7);
  const topMat = new THREE.MeshBasicMaterial({
    color: topColorHex,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
  });
  const bottomMat = new THREE.MeshBasicMaterial({
    color: bottomColorHex,
    transparent: true,
    opacity: opacity * 0.92,
    depthWrite: false,
    fog: false,
  });

  const clouds: Array<{
    pivot: THREE.Group;
    angle0: number;
    radius: number;
    baseY: number;
    speed: number;
    bobPhase: number;
    bobAmp: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Group();
    pivot.name = `cloud_${i}`;
    pivot.userData.noShadowCast = true;

    const clusterScale = baseScale * (0.85 + rng() * 0.72);
    const puffCount = 5 + Math.floor(rng() * 3);

    // Base morbida leggermente azzurrata per dare volume diurno alle nuvole
    const basePuff = new THREE.Mesh(puffGeo, bottomMat);
    basePuff.scale.set(2.9 * clusterScale, 0.72 * clusterScale, 1.45 * clusterScale);
    basePuff.position.set(0, -0.28 * clusterScale, 0);
    basePuff.userData.noShadowCast = true;
    pivot.add(basePuff);

    for (let p = 0; p < puffCount; p++) {
      const t = puffCount > 1 ? p / (puffCount - 1) - 0.5 : 0;
      const puff = new THREE.Mesh(puffGeo, p === 0 && rng() > 0.5 ? bottomMat : topMat);
      const isCenter = Math.abs(t) < 0.24;
      const sx = (isCenter ? 1.55 : 1.05 + rng() * 0.45) * clusterScale;
      const sy = (isCenter ? 1.15 : 0.75 + rng() * 0.35) * clusterScale;
      const sz = (isCenter ? 1.25 : 0.9 + rng() * 0.35) * clusterScale;
      puff.scale.set(sx, sy, sz);
      puff.position.set(
        t * 4.2 * clusterScale + (rng() - 0.5) * 0.45 * clusterScale,
        (isCenter ? 0.52 : 0.12 + rng() * 0.34) * clusterScale,
        (rng() - 0.5) * 0.72 * clusterScale
      );
      puff.userData.noShadowCast = true;
      pivot.add(puff);
    }

    const angle0 = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.32;
    const radius = radiusMin + rng() * (radiusMax - radiusMin);
    const baseY = heightMin + rng() * (heightMax - heightMin);
    const speed = (0.011 + rng() * 0.013) * driftSpeedScale;
    const bobPhase = rng() * Math.PI * 2;
    const bobAmp = 0.25 + rng() * 0.45;

    pivot.position.set(Math.cos(angle0) * radius, baseY, Math.sin(angle0) * radius);
    pivot.rotation.y = -angle0 + Math.PI / 2;

    group.add(pivot);
    clouds.push({ pivot, angle0, radius, baseY, speed, bobPhase, bobAmp });
  }

  const update = (elapsedSeconds: number) => {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const ang = c.angle0 + elapsedSeconds * c.speed;
      c.pivot.position.set(
        Math.cos(ang) * c.radius,
        c.baseY + Math.sin(elapsedSeconds * 0.18 + c.bobPhase) * c.bobAmp,
        Math.sin(ang) * c.radius
      );
      c.pivot.rotation.y = -ang + Math.PI / 2;
    }
  };

  return { group, update };
}

function jitteredFoliageGeometry(
  baseGeo: THREE.BufferGeometry,
  phaseSeed: number,
  jitterAmt: number
): THREE.BufferGeometry {
  const pos = baseGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Quantize position so shared corner vertices on non-indexed polyhedra/cones move identically
    const qx = Math.round(x * 1000) * 0.001;
    const qy = Math.round(y * 1000) * 0.001;
    const qz = Math.round(z * 1000) * 0.001;
    const hashA = Math.sin(qx * 7.13 + qy * 11.7 + qz * 5.31 + phaseSeed) * 0.5 + 0.5;
    const hashB = Math.cos(qx * 4.37 - qy * 9.19 + qz * 6.83 + phaseSeed * 1.7) * 0.5 + 0.5;
    const radialScale = Math.max(0.76, 1 + (hashA - 0.5) * 1.6 * jitterAmt);
    const yScale = Math.max(0.8, 1 + (hashB - 0.5) * 1.1 * jitterAmt);
    pos.setXYZ(i, x * radialScale, y * yScale, z * radialScale);
  }
  baseGeo.computeVertexNormals();
  return baseGeo;
}

export function jitterLowPolyStoneGeometry(
  baseGeo: THREE.BufferGeometry,
  phaseSeed: number,
  radialAmt = 0.05,
  yAmt = 0.035
): THREE.BufferGeometry {
  const pos = baseGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const qx = Math.round(x * 1000) * 0.001;
    const qy = Math.round(y * 1000) * 0.001;
    const qz = Math.round(z * 1000) * 0.001;
    const hashA = Math.sin(qx * 9.31 + qy * 13.7 + qz * 7.13 + phaseSeed) * 0.5 + 0.5;
    const hashB = Math.cos(qx * 6.17 - qy * 10.43 + qz * 8.29 + phaseSeed * 1.37) * 0.5 + 0.5;
    const hashC = Math.sin(qx * 4.91 + qy * 5.73 - qz * 11.17 + phaseSeed * 2.11) * 0.5 + 0.5;
    const rxScale = Math.max(0.84, 1 + (hashA - 0.5) * 1.8 * radialAmt);
    const rzScale = Math.max(0.84, 1 + (hashC - 0.5) * 1.8 * radialAmt);
    const ryScale = yAmt > 0 ? Math.max(0.88, 1 + (hashB - 0.5) * 1.5 * yAmt) : 1;
    pos.setXYZ(i, x * rxScale, y * ryScale, z * rzScale);
  }
  baseGeo.computeVertexNormals();
  return baseGeo;
}

export function makeShiftedColor(baseHex: number, hShift: number, sShift: number, lShift: number): number {
  const c = new THREE.Color(baseHex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const nextL = Math.max(0.24, Math.min(0.72, hsl.l + lShift));
  const nextS = Math.max(0.18, Math.min(0.82, hsl.s + sShift));
  c.setHSL((hsl.h + hShift + 1) % 1, nextS, nextL);
  return c.getHex();
}

export function makeTonalColor(baseHex: number, hShift: number, sShift: number, lShift: number): number {
  const c = new THREE.Color(baseHex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const nextL = Math.max(0.1, Math.min(0.94, hsl.l + lShift));
  const nextS = Math.max(0.02, Math.min(0.9, hsl.s + sShift));
  c.setHSL((hsl.h + hShift + 1) % 1, nextS, nextL);
  return c.getHex();
}

export interface TreeMaterialPalette {
  leafMaterials: THREE.MeshStandardMaterial[];
  barkMaterials: THREE.MeshStandardMaterial[];
}

export function createTreeMaterialPalette(baseLeafHex: number): TreeMaterialPalette {
  const leafShifts: Array<[number, number, number]> = [
    [-0.018, -0.02, -0.04],
    [0.0, 0.02, 0.0],
    [0.02, 0.05, 0.06],
    [-0.01, 0.03, 0.03],
    [0.025, -0.01, -0.02],
    [0.01, 0.06, 0.09],
  ];
  const leafMaterials = leafShifts.map(
    ([h, s, l]) =>
      new THREE.MeshStandardMaterial({
        color: makeShiftedColor(baseLeafHex, h, s, l),
        roughness: 0.86,
        flatShading: true,
      })
  );
  const barkMaterials = [0x5b4031, 0x4f3729, 0x674938].map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.94,
        metalness: 0.02,
      })
  );
  return { leafMaterials, barkMaterials };
}

function buildCurvedTrunkAndBranches(
  rng: () => number,
  trunkHeight: number,
  baseRadius: number,
  barkMat: THREE.MeshStandardMaterial,
  leanX: number,
  leanZ: number,
  addLowerBranches: boolean
): THREE.Group {
  const g = new THREE.Group();

  const segCount = 3;
  const segH = trunkHeight / segCount;
  let curX = 0;
  let curZ = 0;

  for (let s = 0; s < segCount; s++) {
    const t0 = s / segCount;
    const t1 = (s + 1) / segCount;
    const rBot = baseRadius * (1 - t0 * 0.58);
    const rTop = baseRadius * (1 - t1 * 0.68);
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.max(0.06, rTop), Math.max(0.08, rBot), segH * 1.12, 6),
      barkMat
    );
    const stepX = leanX * (0.35 + s * 0.35) + (rng() - 0.5) * 0.06;
    const stepZ = leanZ * (0.35 + s * 0.35) + (rng() - 0.5) * 0.06;
    curX += stepX;
    curZ += stepZ;
    seg.position.set(curX, segH * (s + 0.5), curZ);
    seg.rotation.z = -stepX * 0.9;
    seg.rotation.x = stepZ * 0.9;
    seg.castShadow = true;
    seg.receiveShadow = true;
    g.add(seg);
  }

  if (addLowerBranches) {
    const branchCount = 2 + Math.floor(rng() * 2);
    for (let b = 0; b < branchCount; b++) {
      const bLen = 0.58 + rng() * 0.45;
      const branch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.085, bLen, 5),
        barkMat
      );
      const bAngle = (b / branchCount) * Math.PI * 2 + rng() * 0.8;
      const attachY = trunkHeight * (0.58 + rng() * 0.24);
      branch.position.set(
        curX * 0.72 + Math.cos(bAngle) * (bLen * 0.36),
        attachY + bLen * 0.22,
        curZ * 0.72 + Math.sin(bAngle) * (bLen * 0.36)
      );
      branch.rotation.order = 'YXZ';
      branch.rotation.y = -bAngle;
      branch.rotation.z = -(0.72 + rng() * 0.35);
      branch.castShadow = true;
      g.add(branch);
    }
  }

  return g;
}

export function buildOrganicTree(
  species: TreeSpecies,
  seed: string,
  baseLeafHex: number,
  sharedPalette?: TreeMaterialPalette
): THREE.Group {
  const rng = createSeededRng(seed);
  const tree = new THREE.Group();
  tree.name = `tree_${species}`;

  // Variazione di scala del 15-25% per istanza e rotazione casuale verticale
  const baseScale = 0.78 + rng() * 0.46; // [0.78 .. 1.24] -> +/- 22..24%
  const widthFactor = baseScale * (0.9 + rng() * 0.22);
  const heightFactor = baseScale * (0.88 + rng() * 0.26);
  tree.scale.set(widthFactor, heightFactor, widthFactor);
  tree.rotation.y = rng() * Math.PI * 2;

  const tones = sharedPalette
    ? [
        sharedPalette.leafMaterials[Math.floor(rng() * sharedPalette.leafMaterials.length)],
        sharedPalette.leafMaterials[Math.floor(rng() * sharedPalette.leafMaterials.length)],
        sharedPalette.leafMaterials[Math.floor(rng() * sharedPalette.leafMaterials.length)],
      ]
    : (() => {
        const hTree = (rng() - 0.5) * 0.05;
        const sTree = (rng() - 0.5) * 0.08;
        const lTree = (rng() - 0.5) * 0.07;
        return [
          new THREE.MeshStandardMaterial({
            color: makeShiftedColor(baseLeafHex, hTree - 0.015, sTree, lTree - 0.065),
            roughness: 0.9,
            flatShading: true,
          }),
          new THREE.MeshStandardMaterial({
            color: makeShiftedColor(baseLeafHex, hTree, sTree + 0.03, lTree),
            roughness: 0.87,
            flatShading: true,
          }),
          new THREE.MeshStandardMaterial({
            color: makeShiftedColor(baseLeafHex, hTree + 0.025, sTree + 0.04, lTree + 0.07),
            roughness: 0.84,
            flatShading: true,
          }),
        ];
      })();
  if (tones[0] === tones[1] && sharedPalette) {
    const idx = sharedPalette.leafMaterials.indexOf(tones[0]);
    tones[1] = sharedPalette.leafMaterials[(idx + 1) % sharedPalette.leafMaterials.length];
    tones[2] = sharedPalette.leafMaterials[(idx + 2) % sharedPalette.leafMaterials.length];
  }

  const barkMat = sharedPalette
    ? sharedPalette.barkMaterials[Math.floor(rng() * sharedPalette.barkMaterials.length)]
    : new THREE.MeshStandardMaterial({
        color: makeShiftedColor(0x5b4031, (rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.06),
        roughness: 0.94,
        metalness: 0.02,
      });
  const leanX = (rng() - 0.5) * 0.22;
  const leanZ = (rng() - 0.5) * 0.22;

  if (species === 'broadleaf_cluster') {
    const trunkH = 1.65 + rng() * 0.45;
    const trunkGroup = buildCurvedTrunkAndBranches(rng, trunkH, 0.26, barkMat, leanX, leanZ, true);
    tree.add(trunkGroup);

    const clusterCount = 6 + Math.floor(rng() * 3);
    for (let c = 0; c < clusterCount; c++) {
      const radius = 0.56 + rng() * 0.42;
      const geo = jitteredFoliageGeometry(new THREE.DodecahedronGeometry(radius, 0), rng() * 50, 0.24);
      const mesh = new THREE.Mesh(geo, tones[c % tones.length]);
      const angle = (c / clusterCount) * Math.PI * 2 + rng() * 0.7;
      const dist = c === 0 ? 0.12 : 0.42 + rng() * 0.55;
      mesh.position.set(
        leanX + Math.cos(angle) * dist,
        trunkH + 0.45 + (c === 0 ? 0.55 : rng() * 0.75),
        leanZ + Math.sin(angle) * dist
      );
      mesh.scale.set(0.88 + rng() * 0.42, 0.74 + rng() * 0.36, 0.88 + rng() * 0.42);
      mesh.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI, (rng() - 0.5) * 0.45);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      tree.add(mesh);
    }
  } else if (species === 'irregular_conifer') {
    const trunkH = 2.0 + rng() * 0.55;
    const trunkGroup = buildCurvedTrunkAndBranches(rng, trunkH, 0.24, barkMat, leanX * 0.85, leanZ * 0.85, true);
    tree.add(trunkGroup);

    // Rami di conifera asimmetrici e irregolari, mai coni simmetrici perfetti
    const tierCount = 4 + Math.floor(rng() * 2);
    for (let tier = 0; tier < tierCount; tier++) {
      const frac = tier / (tierCount - 1);
      const tierY = 1.32 + frac * (trunkH + 0.85);
      const boughsInTier = Math.max(2, 4 - Math.floor(frac * 2));
      for (let b = 0; b < boughsInTier; b++) {
        const bRadius = (0.85 - frac * 0.42) * (0.78 + rng() * 0.36);
        const bHeight = (1.1 - frac * 0.35) * (0.85 + rng() * 0.32);
        const cone = jitteredFoliageGeometry(
          new THREE.ConeGeometry(bRadius, bHeight, 6 + (b % 2)),
          rng() * 50,
          0.22
        );
        const mesh = new THREE.Mesh(cone, tones[(tier + b) % tones.length]);
        const bAngle = (b / boughsInTier) * Math.PI * 2 + tier * 1.15 + rng() * 0.6;
        const offsetR = (1 - frac * 0.6) * (0.28 + rng() * 0.28);
        mesh.position.set(
          leanX * 0.65 + Math.cos(bAngle) * offsetR,
          tierY + (rng() - 0.5) * 0.22,
          leanZ * 0.65 + Math.sin(bAngle) * offsetR
        );
        mesh.rotation.set((rng() - 0.5) * 0.28, rng() * Math.PI, (rng() - 0.5) * 0.28);
        mesh.scale.set(1.0 + (rng() - 0.5) * 0.32, 0.9 + rng() * 0.25, 1.0 + (rng() - 0.5) * 0.32);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        tree.add(mesh);
      }
    }
  } else {
    // wind_cypress: cipresso slanciato irregolare / pino costiero scolpito dal vento
    const trunkH = 1.45 + rng() * 0.35;
    const trunkGroup = buildCurvedTrunkAndBranches(rng, trunkH, 0.2, barkMat, leanX * 0.9, leanZ * 0.9, true);
    tree.add(trunkGroup);

    const lobeCount = 5;
    for (let l = 0; l < lobeCount; l++) {
      const frac = l / (lobeCount - 1);
      const r = (0.58 - frac * 0.28) * (0.85 + rng() * 0.3);
      const lobeGeo = jitteredFoliageGeometry(new THREE.IcosahedronGeometry(r, 0), rng() * 50, 0.24);
      const mesh = new THREE.Mesh(lobeGeo, tones[l % tones.length]);
      mesh.position.set(
        leanX * (0.4 + frac * 0.7) + (rng() - 0.5) * 0.24,
        1.15 + frac * 2.5 + (rng() - 0.5) * 0.18,
        leanZ * (0.4 + frac * 0.7) + (rng() - 0.5) * 0.24
      );
      mesh.scale.set(0.75 + rng() * 0.35, 1.35 + rng() * 0.45, 0.75 + rng() * 0.35);
      mesh.rotation.y = rng() * Math.PI;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      tree.add(mesh);
    }
  }

  // Ombra di contatto morbida alla base dell'albero per legarlo al terreno
  const treeContactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.85, 2.85),
    new THREE.MeshBasicMaterial({
      map: getSoftContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  treeContactShadow.name = 'tree_contact_shadow';
  treeContactShadow.rotation.x = -Math.PI / 2;
  treeContactShadow.position.y = 0.025;
  treeContactShadow.userData.noShadowCast = true;
  treeContactShadow.userData.isContactShadow = true;
  tree.add(treeContactShadow);

  return tree;
}

export function pickTreeSpeciesForTheme(theme: EnvironmentTheme, idx: number): TreeSpecies {
  if (theme === 'courtyard_stone' || theme === 'garden_arches' || theme === 'temple_terrace') {
    const order: TreeSpecies[] = ['wind_cypress', 'broadleaf_cluster', 'irregular_conifer'];
    return order[idx % order.length];
  }
  if (theme === 'forest_grove') {
    const order: TreeSpecies[] = ['irregular_conifer', 'broadleaf_cluster', 'wind_cypress'];
    return order[idx % order.length];
  }
  const order: TreeSpecies[] = ['broadleaf_cluster', 'wind_cypress', 'irregular_conifer'];
  return order[idx % order.length];
}

/** Vegetazione specifica per ambiente (almeno 2 varianti per ogni tipo: cespugli, erba alta, edera) */
export function buildEnvironmentVegetation(
  theme: EnvironmentTheme,
  seed: string,
  spec?: PlaceVisualSpec
): { group: THREE.Group; extraMeshes: THREE.Object3D[] } {
  const rng = createSeededRng(`veg:${theme}:${seed}`);
  const group = new THREE.Group();
  group.name = 'environment_vegetation';
  const extraMeshes: THREE.Object3D[] = [];

  const isPlaza =
    theme === 'courtyard_stone' || theme === 'garden_arches' || theme === 'temple_terrace';
  const isPathOrWood =
    theme === 'forest_grove' ||
    theme === 'coastal_ruins' ||
    theme === 'cliff_overlook' ||
    theme === 'river_bridge';

  const baseGreen = spec?.palette.foliageBaseColor ?? 0x35693c;
  const shrubMatA = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, -0.01, 0.02, -0.02),
    roughness: 0.9,
    flatShading: true,
  });
  const shrubMatB = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, 0.02, 0.04, 0.06),
    roughness: 0.88,
    flatShading: true,
  });
  const blossomMat = new THREE.MeshStandardMaterial({
    color: spec?.palette.accentColor ?? 0xf59e0b,
    roughness: 0.75,
  });
  const grassMatA = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, 0.015, 0.04, 0.08),
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const grassMatB = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, 0.035, 0.05, 0.14),
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const ivyMatA = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, -0.015, 0.03, -0.04),
    roughness: 0.88,
    flatShading: true,
  });
  const ivyMatB = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(baseGreen, 0.01, 0.04, 0.02),
    roughness: 0.9,
    flatShading: true,
  });

  // Cespugli (2 varianti: cespuglio tondeggiante bicolore e cespuglio fiorito) lungo i margini della scheda del luogo
  const shrubCount = isPlaza ? 10 : theme === 'harbor_pier' || theme === 'lighthouse_peak' ? 4 : 8;
  for (let i = 0; i < shrubCount; i++) {
    const angle = (i / shrubCount) * Math.PI * 2 + 0.35 + (rng() - 0.5) * 0.25;
    if ((theme === 'harbor_pier' || spec?.layoutKind === 'harbor_scales_quay') && Math.sin(angle) < 0.25) {
      continue;
    }
    if ((theme === 'river_bridge' || spec?.layoutKind === 'arched_river_bridge') && Math.abs(Math.cos(angle)) < 0.45) {
      continue;
    }

    const minPerimeter =
      spec?.layoutKind === 'mosaic_quad_terrace' || spec?.layoutKind === 'temple_sanctuary'
        ? 11.2
        : isPlaza
          ? 10.2
          : 10.8;
    const r = minPerimeter + rng() * 2.2;
    const sx = Math.cos(angle) * r;
    const sz = Math.sin(angle) * r;
    if (spec) {
      const ldx = sx - spec.landmarkPosition[0];
      const ldz = sz - spec.landmarkPosition[2];
      if (ldx * ldx + ldz * ldz < 6.5) continue;
    }

    const shrub = new THREE.Group();
    shrub.position.set(sx, -0.02, sz);
    const variantB = i % 2 === 1;

    const puffs = variantB ? 4 : 3;
    for (let p = 0; p < puffs; p++) {
      const size = (variantB ? 0.34 : 0.4) + rng() * 0.18;
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(size, 0),
        p % 2 === 0 ? shrubMatA : shrubMatB
      );
      puff.position.set((rng() - 0.5) * 0.5, size * 0.65, (rng() - 0.5) * 0.5);
      puff.scale.set(1.15, 0.8, 1.05);
      puff.rotation.y = rng() * Math.PI;
      puff.castShadow = true;
      puff.receiveShadow = true;
      shrub.add(puff);
    }
    if (variantB) {
      for (let f = 0; f < 3; f++) {
        const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), blossomMat);
        bud.position.set((rng() - 0.5) * 0.5, 0.42 + rng() * 0.2, (rng() - 0.5) * 0.5);
        shrub.add(bud);
      }
    }
    group.add(shrub);
    if (i >= Math.ceil(shrubCount * 0.65)) extraMeshes.push(shrub);
  }

  // Erba alta ai bordi dei sentieri (2 varianti: ciuffo a lame curve e giunchi alti)
  const grassCount = isPathOrWood ? 22 : 10;
  for (let i = 0; i < grassCount; i++) {
    const angle = (i / grassCount) * Math.PI * 2 + rng() * 0.3;
    if ((theme === 'harbor_pier' || theme === 'lighthouse_peak') && Math.sin(angle) < 0.15) continue;
    const dist = theme === 'river_bridge' ? 6.1 + rng() * 1.4 : 9.4 + rng() * 3.8;
    const x =
      theme === 'river_bridge'
        ? (i % 2 === 0 ? -5.85 : 5.85) + (rng() - 0.5) * 0.5
        : Math.cos(angle) * dist;
    const z =
      theme === 'river_bridge'
        ? -8.5 + (i / grassCount) * 15
        : Math.sin(angle) * dist;

    if (spec) {
      const ldx = x - spec.landmarkPosition[0];
      const ldz = z - spec.landmarkPosition[2];
      if (ldx * ldx + ldz * ldz < 5.0) continue;
    }

    const tuft = new THREE.Group();
    tuft.position.set(x, -0.02, z);
    tuft.rotation.y = rng() * Math.PI * 2;
    const isReedVariant = i % 2 === 1;
    const blades = isReedVariant ? 4 : 5;
    for (let b = 0; b < blades; b++) {
      const h = (isReedVariant ? 0.62 : 0.42) + rng() * 0.25;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(isReedVariant ? 0.045 : 0.065, h, 4),
        isReedVariant ? grassMatB : grassMatA
      );
      const ba = (b / blades) * Math.PI * 2;
      blade.position.set(Math.cos(ba) * 0.12, h * 0.45, Math.sin(ba) * 0.12);
      blade.rotation.z = (rng() - 0.5) * 0.42;
      blade.rotation.x = (rng() - 0.5) * 0.42;
      tuft.add(blade);
    }
    group.add(tuft);
    if (i >= Math.ceil(grassCount * 0.6)) extraMeshes.push(tuft);
  }

  // Edera rampicante attorno alle basi perimetrali o alle colonne della sala (evitata sul molo e sul mosaico aperto)
  const ivyAnchors: Array<[number, number]> =
    spec?.layoutKind === 'mosaic_quad_terrace'
      ? [
          [-3.8, -5.8],
          [3.8, -5.8],
          [-3.8, 2.2],
          [3.8, 2.2],
        ]
      : spec?.layoutKind === 'harbor_scales_quay' || spec?.layoutKind === 'arched_river_bridge'
        ? []
        : [0.7, 1.9, 3.3, 4.9].map((angle) => [Math.cos(angle) * 10.2, Math.sin(angle) * 10.2]);

  ivyAnchors.forEach(([px, pz], idx) => {
    const ivyGroup = new THREE.Group();
    ivyGroup.position.set(px, 0, pz);
    const isDarkIvy = idx % 2 === 1;
    const leavesCount = isDarkIvy ? 4 : 5;
    for (let k = 0; k < leavesCount; k++) {
      const size = 0.18 + rng() * 0.12;
      const cluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(size, 0),
        isDarkIvy ? ivyMatB : ivyMatA
      );
      const ca = idx + (rng() - 0.5) * 1.4;
      cluster.position.set(
        Math.cos(ca) * 0.42,
        0.3 + k * 0.32 + rng() * 0.12,
        Math.sin(ca) * 0.42
      );
      cluster.scale.set(1.05, 0.75, 0.85);
      ivyGroup.add(cluster);
    }
    group.add(ivyGroup);
    if (idx % 2 === 1) extraMeshes.push(ivyGroup);
  });

  return { group, extraMeshes };
}

/** Dettagli di pietra: muschio alla base, sporco nelle fessure, angoli scheggiati e sassi sparsi */
export function buildStoneWeatheringDetails(
  theme: EnvironmentTheme,
  palette: { stoneLight: number; stoneMid: number; stoneDark: number },
  spec?: PlaceVisualSpec
): { group: THREE.Group; extraMeshes: THREE.Object3D[] } {
  const rng = createSeededRng(`stone:${spec?.placeId ?? theme}`);
  const group = new THREE.Group();
  group.name = 'stone_weathering_details';
  const extraMeshes: THREE.Object3D[] = [];

  const mossMatA = new THREE.MeshStandardMaterial({
    color: makeTonalColor(spec?.palette.foliageBaseColor ?? 0x4a6b3d, -0.01, 0.03, -0.04),
    roughness: 0.94,
    flatShading: true,
  });
  const mossMatB = new THREE.MeshStandardMaterial({
    color: makeTonalColor(spec?.palette.foliageBaseColor ?? 0x4a6b3d, 0.02, 0.04, 0.04),
    roughness: 0.92,
    flatShading: true,
  });
  const dirtCreviceMat = new THREE.MeshStandardMaterial({
    color: makeTonalColor(palette.stoneDark, 0.01, -0.05, -0.14),
    roughness: 0.98,
  });
  const shadowTex = getSoftContactShadowTexture();

  // Muschio alla base, schegge di pietra e piccoli sassi sparsi con rotazione casuale
  if (theme !== 'harbor_pier' && spec?.layoutKind !== 'harbor_scales_quay') {
    const spotAngles = [0.52, 1.38, 2.25, 3.12, 4.08, 5.05, 5.78];
    spotAngles.forEach((angle, idx) => {
      const r = (spec?.layoutKind === 'mosaic_quad_terrace' ? 10.6 : 10.1) + (rng() - 0.5) * 0.9;
      const px = Math.cos(angle) * r;
      const pz = Math.sin(angle) * r;

      const mossPatch = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.DodecahedronGeometry(0.3 + rng() * 0.14, 0), idx * 3.1, 0.12, 0.06),
        idx % 2 === 0 ? mossMatA : mossMatB
      );
      mossPatch.position.set(
        px + (rng() - 0.5) * 0.55,
        0.05,
        pz + (rng() - 0.5) * 0.55
      );
      mossPatch.scale.set(1.35 + rng() * 0.3, 0.32 + rng() * 0.1, 1.2 + rng() * 0.25);
      mossPatch.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
      mossPatch.castShadow = true;
      mossPatch.receiveShadow = true;
      mossPatch.userData.isImperfectionDetail = true;
      group.add(mossPatch);

      const wornGeo = jitterLowPolyStoneGeometry(
        new THREE.BoxGeometry(0.42 + rng() * 0.22, 0.16 + rng() * 0.05, 0.24 + rng() * 0.08),
        idx * 7.3,
        0.1,
        0.06
      );
      const wornBrick = new THREE.Mesh(
        wornGeo,
        new THREE.MeshStandardMaterial({
          color: makeTonalColor(
            idx % 2 === 0 ? palette.stoneDark : palette.stoneMid,
            (rng() - 0.5) * 0.015,
            0,
            (rng() - 0.5) * 0.09
          ),
          roughness: 0.93,
          flatShading: true,
        })
      );
      wornBrick.position.set(
        px + Math.cos(angle + 1.1) * 0.72,
        0.075,
        pz + Math.sin(angle + 1.1) * 0.72
      );
      wornBrick.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      wornBrick.castShadow = true;
      wornBrick.receiveShadow = true;
      wornBrick.userData.isImperfectionDetail = true;
      group.add(wornBrick);

      // Ombra di contatto e sporco nella fessura attorno al masso/mattone
      const rockShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.65),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.36,
        })
      );
      rockShadow.rotation.x = -Math.PI / 2;
      rockShadow.position.set(wornBrick.position.x, 0.012, wornBrick.position.z);
      rockShadow.userData.noShadowCast = true;
      rockShadow.userData.isContactShadow = true;
      group.add(rockShadow);

      const creviceStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.025, 0.08),
        dirtCreviceMat
      );
      creviceStrip.name = 'crevice_dirt_strip';
      creviceStrip.position.set(
        wornBrick.position.x + (rng() - 0.5) * 0.18,
        0.018,
        wornBrick.position.z + 0.14
      );
      creviceStrip.rotation.y = wornBrick.rotation.y;
      creviceStrip.receiveShadow = true;
      creviceStrip.userData.isImperfectionDetail = true;
      group.add(creviceStrip);

      if (idx % 2 === 1) {
        extraMeshes.push(wornBrick, creviceStrip, mossPatch);
      }
    });
  } else {
    // Sui moli costieri aggiunge piccoli sassi smossi e macchie di salmastro/sporco ai bordi dei pilastri
    for (let i = 0; i < 4; i++) {
      const pebble = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.DodecahedronGeometry(0.18 + rng() * 0.08, 0), i * 4.1, 0.12, 0.08),
        dirtCreviceMat
      );
      pebble.position.set(-5.8 + i * 3.8, 0.07, 4.2 + (i % 2) * 0.8);
      pebble.scale.set(1.25, 0.58, 1.0);
      pebble.rotation.set((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1);
      pebble.castShadow = true;
      pebble.receiveShadow = true;
      pebble.userData.isImperfectionDetail = true;
      group.add(pebble);
      extraMeshes.push(pebble);
    }
  }

  return { group, extraMeshes };
}

let cachedPropShadowTex: THREE.Texture | null = null;
export function getSoftContactShadowTexture(): THREE.Texture {
  if (cachedPropShadowTex) return cachedPropShadowTex;
  if (typeof document === 'undefined') {
    cachedPropShadowTex = createSolidFallbackTexture([15, 23, 42, 90]);
    cachedPropShadowTex.userData.persistent = true;
    return cachedPropShadowTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.24)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  cachedPropShadowTex = tex;
  return tex;
}

let cachedLinearAoTex: THREE.Texture | null = null;
export function getLinearAoTexture(): THREE.Texture {
  if (cachedLinearAoTex) return cachedLinearAoTex;
  if (typeof document === 'undefined') {
    cachedLinearAoTex = createSolidFallbackTexture([15, 23, 42, 75]);
    cachedLinearAoTex.userData.persistent = true;
    return cachedLinearAoTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(12, 18, 30, 0.52)');
    grad.addColorStop(0.45, 'rgba(12, 18, 30, 0.2)');
    grad.addColorStop(1, 'rgba(12, 18, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  cachedLinearAoTex = tex;
  return tex;
}

let cachedWearStainTex: THREE.Texture | null = null;
export function getWearStainTexture(): THREE.Texture {
  if (cachedWearStainTex) return cachedWearStainTex;
  if (typeof document === 'undefined') {
    cachedWearStainTex = createSolidFallbackTexture([42, 50, 38, 70]);
    cachedWearStainTex.userData.persistent = true;
    return cachedWearStainTex;
  }
  const rng = createSeededRng('wear-stain-tex');
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let i = 0; i < 18; i++) {
      const cx = 30 + rng() * 68;
      const cy = 24 + rng() * 82;
      const rad = 14 + rng() * 28;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      grad.addColorStop(0, i % 3 === 0 ? 'rgba(42, 58, 36, 0.34)' : 'rgba(28, 32, 36, 0.32)');
      grad.addColorStop(0.65, 'rgba(30, 35, 32, 0.12)');
      grad.addColorStop(1, 'rgba(30, 35, 32, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  cachedWearStainTex = tex;
  return tex;
}

const proceduralTexCache = new Map<string, THREE.Texture>();

export function createNonUniformGroundTexture(
  baseHex: number,
  seed: string,
  isWater: boolean,
  maxAnisotropy = 4
): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(baseHex);
    return createSolidFallbackTexture([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
  }
  const cacheKey = `ground:${baseHex}:${seed}:${isWater}:${maxAnisotropy}`;
  const cached = proceduralTexCache.get(cacheKey);
  if (cached) return cached;
  const rng = createSeededRng(`ground:${seed}`);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseColor = new THREE.Color(baseHex);
    const hsl = { h: 0, s: 0, l: 0 };
    baseColor.getHSL(hsl);
    const toCss = (dh: number, ds: number, dl: number, alpha = 1) => {
      const c = new THREE.Color().setHSL(
        (hsl.h + dh + 1) % 1,
        Math.max(0.08, Math.min(0.85, hsl.s + ds)),
        Math.max(0.12, Math.min(0.82, hsl.l + dl))
      );
      return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
    };

    ctx.fillStyle = toCss(0, 0, 0, 1);
    ctx.fillRect(0, 0, 512, 512);

    if (isWater) {
      for (let i = 0; i < 140; i++) {
        const x = rng() * 512;
        const y = rng() * 512;
        const rx = 24 + rng() * 56;
        const ry = 6 + rng() * 14;
        ctx.fillStyle = i % 2 === 0 ? toCss(0.01, 0.04, 0.08, 0.22) : toCss(-0.015, 0.03, -0.06, 0.24);
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Chiazze di erba diversa, muschio e terra battuta
      for (let i = 0; i < 110; i++) {
        const x = rng() * 512;
        const y = rng() * 512;
        const r = 18 + rng() * 52;
        const kind = i % 5;
        ctx.fillStyle =
          kind === 0
            ? toCss(0.025, 0.05, 0.07, 0.34)
            : kind === 1
              ? toCss(-0.02, -0.04, -0.08, 0.32)
              : kind === 2
                ? 'rgba(126, 102, 68, 0.24)'
                : toCss(0.01, 0.06, 0.04, 0.26);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.65 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Piccoli sassolini e dettagli terrosi
      for (let i = 0; i < 260; i++) {
        const x = rng() * 512;
        const y = rng() * 512;
        const r = 1.5 + rng() * 3.5;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 58, 44, 0.28)' : 'rgba(214, 204, 180, 0.18)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(isWater ? 6 : 8, isWater ? 6 : 8);
  tex.anisotropy = maxAnisotropy;
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  proceduralTexCache.set(cacheKey, tex);
  return tex;
}

export function createStoneSlabsTexture(
  primaryHex: number,
  jointHex: number,
  seed: string,
  repeatCount = 4,
  maxAnisotropy = 4
): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(primaryHex);
    return createSolidFallbackTexture([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
  }
  const cacheKey = `slabs:${primaryHex}:${jointHex}:${seed}:${repeatCount}:${maxAnisotropy}`;
  const cached = proceduralTexCache.get(cacheKey);
  if (cached) return cached;
  const rng = createSeededRng(`slabs:${seed}`);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(primaryHex);
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    const joint = new THREE.Color(jointHex);
    ctx.fillStyle = `rgb(${Math.round(joint.r * 130)}, ${Math.round(joint.g * 130)}, ${Math.round(joint.b * 130)})`;
    ctx.fillRect(0, 0, 512, 512);

    const rows = 6;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -38;
      while (x < 512) {
        const w = 78 + Math.floor(rng() * 58);
        const dl = (rng() - 0.5) * 0.11;
        const ds = (rng() - 0.5) * 0.04;
        const c = new THREE.Color().setHSL(
          hsl.h,
          Math.max(0.02, Math.min(0.7, hsl.s + ds)),
          Math.max(0.18, Math.min(0.92, hsl.l + dl))
        );
        ctx.fillStyle = `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;
        ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);

        // Sottili venature e crepe su alcune lastre
        if (rng() > 0.55) {
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const sx = x + 10 + rng() * Math.max(8, w - 24);
          const sy = r * rowH + 8 + rng() * (rowH - 18);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rng() - 0.5) * 24, sy + (rng() - 0.5) * 18);
          ctx.stroke();
        }
        x += w;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatCount, repeatCount);
  tex.anisotropy = maxAnisotropy;
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  proceduralTexCache.set(cacheKey, tex);
  return tex;
}

export function createWoodPlankTexture(
  baseHex: number,
  seed: string,
  repeatX = 3,
  repeatY = 4,
  maxAnisotropy = 4
): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(baseHex);
    return createSolidFallbackTexture([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
  }
  const cacheKey = `wood:${baseHex}:${seed}:${repeatX}:${repeatY}:${maxAnisotropy}`;
  const cached = proceduralTexCache.get(cacheKey);
  if (cached) return cached;
  const rng = createSeededRng(`wood:${seed}`);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(baseHex);
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(0, 0, 512, 512);

    const planks = 8;
    const pw = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const c = new THREE.Color().setHSL(
        hsl.h + (rng() - 0.5) * 0.015,
        Math.max(0.12, Math.min(0.75, hsl.s + (rng() - 0.5) * 0.08)),
        Math.max(0.16, Math.min(0.65, hsl.l + (rng() - 0.5) * 0.08))
      );
      ctx.fillStyle = `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;
      ctx.fillRect(p * pw + 2, 0, pw - 4, 512);

      // Venature longitudinali e nodi
      ctx.strokeStyle = 'rgba(30, 16, 6, 0.24)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 4; g++) {
        const gx = p * pw + 8 + rng() * (pw - 16);
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx + (rng() - 0.5) * 8, 512);
        ctx.stroke();
      }
      // Giunto trasversale della tavola
      const seamY = Math.floor(rng() * 400) + 50;
      ctx.fillStyle = 'rgba(20, 12, 6, 0.55)';
      ctx.fillRect(p * pw + 2, seamY, pw - 4, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  proceduralTexCache.set(cacheKey, tex);
  return tex;
}

export function createNonUniformWallTexture(
  baseHex: number,
  seed: string,
  repeatX = 2,
  repeatY = 2,
  maxAnisotropy = 4
): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(baseHex);
    return createSolidFallbackTexture([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
  }
  const cacheKey = `wall:${baseHex}:${seed}:${repeatX}:${repeatY}:${maxAnisotropy}`;
  const cached = proceduralTexCache.get(cacheKey);
  if (cached) return cached;
  const rng = createSeededRng(`wall:${seed}`);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(baseHex);
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    const toRgba = (dl: number, ds: number, alpha: number) => {
      const c = new THREE.Color().setHSL(
        (hsl.h + (rng() - 0.5) * 0.015 + 1) % 1,
        Math.max(0.02, Math.min(0.75, hsl.s + ds)),
        Math.max(0.12, Math.min(0.92, hsl.l + dl))
      );
      return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
    };

    ctx.fillStyle = toRgba(0, 0, 1);
    ctx.fillRect(0, 0, 256, 256);

    // Chiazze di colore non uniforme su muratura e intonaco low-poly
    for (let i = 0; i < 42; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const r = 14 + rng() * 34;
      ctx.fillStyle = i % 2 === 0 ? toRgba(-0.07, 0.02, 0.28) : toRgba(0.06, -0.02, 0.24);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.65 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Leggeri giunti sfalsati di blocchi di pietra e aloni alla base
    ctx.strokeStyle = 'rgba(24, 32, 46, 0.16)';
    ctx.lineWidth = 2;
    const rows = 4;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = (r % 2) * 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rh);
        ctx.stroke();
      }
    }

    // Sottile gradiente di umidità inferiore
    const dampGrad = ctx.createLinearGradient(0, 160, 0, 256);
    dampGrad.addColorStop(0, 'rgba(20, 28, 22, 0)');
    dampGrad.addColorStop(1, 'rgba(20, 28, 22, 0.22)');
    ctx.fillStyle = dampGrad;
    ctx.fillRect(0, 160, 256, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.userData.persistent = true;
  tex.needsUpdate = true;
  proceduralTexCache.set(cacheKey, tex);
  return tex;
}

export interface ForegroundLayerResult {
  group: THREE.Group;
  foregroundCount: number;
  extraDetailMeshes: THREE.Object3D[];
}

/** Piano di profondità in primo piano: erba, cespugli, sassi e fiori vicini ai margini dell'inquadratura */
export function buildForegroundDepthLayer(
  placeId: string,
  viewpointId: string,
  theme: EnvironmentTheme,
  cameraPosition: Vec3Tuple,
  cameraLookAt: Vec3Tuple,
  objects: SceneObjectData[],
  exits: SceneExitData[]
): ForegroundLayerResult {
  const rng = createSeededRng(`fg:${placeId}:${viewpointId}`);
  const spec = getPlaceVisualSpec(placeId);
  const group = new THREE.Group();
  group.name = `foreground_depth_${viewpointId}`;
  const extraDetailMeshes: THREE.Object3D[] = [];

  const grassMatA = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(spec.palette.foliageBaseColor, 0.015, 0.05, 0.08),
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const grassMatB = new THREE.MeshStandardMaterial({
    color: makeShiftedColor(spec.palette.foliageBaseColor, -0.015, 0.02, -0.02),
    roughness: 0.92,
    flatShading: true,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: spec.palette.stoneMid,
    roughness: 0.88,
    flatShading: true,
  });
  const flowerMatA = new THREE.MeshStandardMaterial({
    color: spec.palette.accentColor,
    roughness: 0.72,
  });
  const flowerMatB = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.72,
  });
  const shadowTex = getSoftContactShadowTexture();

  const camVec = new THREE.Vector3(cameraPosition[0], 0, cameraPosition[2]);
  const lookVec = new THREE.Vector3(cameraLookAt[0], 0, cameraLookAt[2]);
  const forward = lookVec.clone().sub(camVec);
  if (forward.lengthSq() < 0.01) forward.set(0, 0, -1);
  forward.normalize();
  const right = new THREE.Vector3(-forward.z, 0, forward.x).normalize();

  const isOnSolidSupport = (x: number, z: number): boolean => {
    if (placeId === 'sanctuarium_numerorum' && viewpointId === 'vp_molo_sanctuarium') {
      return z >= -0.25;
    }
    if (spec.layoutKind === 'harbor_scales_quay' || theme === 'harbor_pier') {
      return Math.abs(x) <= 7.4 && z >= -4.8 && z <= 5.8;
    }
    if (spec.layoutKind === 'arched_river_bridge' || theme === 'river_bridge') {
      return (Math.abs(x) <= 4.95 && z >= -8.8 && z <= 7.8) || Math.abs(x) >= 9.2;
    }
    if (spec.layoutKind === 'cliff_watchtower' || spec.layoutKind === 'coordinate_lighthouse') {
      return Math.hypot(x, z + 0.8) <= 10.4;
    }
    return true;
  };

  const isSpotSafe = (x: number, z: number): boolean => {
    if (!isOnSolidSupport(x, z)) return false;
    const ldx = x - spec.landmarkPosition[0];
    const ldz = z - spec.landmarkPosition[2];
    if (ldx * ldx + ldz * ldz < 6.0) return false;
    for (const o of objects) {
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      if (dx * dx + dz * dz < 4.4) return false;
    }
    for (const ex of exits) {
      const dx = x - ex.position[0];
      const dz = z - ex.position[2];
      if (dx * dx + dz * dz < 4.8) return false;
    }
    return true;
  };

  let foregroundCount = 0;
  // Distribuzione uniforme a 360° intorno al centro per mantenere profondità in ogni direzione
  for (let sideIdx = 0; sideIdx < 14; sideIdx++) {
    const angle = (sideIdx / 14) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const radialDist = sideIdx % 2 === 0 ? 3.55 + rng() * 0.95 : 6.45 + rng() * 1.45;
    const px = camVec.x + Math.sin(angle) * radialDist;
    const pz = camVec.z - Math.cos(angle) * radialDist;
    if (!isSpotSafe(px, pz)) continue;

    const cluster = new THREE.Group();
    cluster.position.set(px, 0, pz);
    cluster.rotation.y = rng() * Math.PI * 2;
    cluster.userData.nonInteractive = true;

    const shadowPad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      })
    );
    shadowPad.name = 'foreground_contact_shadow';
    shadowPad.userData.noShadowCast = true;
    shadowPad.userData.isContactShadow = true;
    shadowPad.rotation.x = -Math.PI / 2;
    shadowPad.position.y = 0.012;
    cluster.add(shadowPad);

    const kind = sideIdx % 3;
    if (kind === 0) {
      // Ciuffo d'erba alta e fiori vicini
      for (let b = 0; b < 5; b++) {
        const h = 0.38 + rng() * 0.24;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, h, 4), grassMatA);
        const a = (b / 5) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.14, h * 0.48, Math.sin(a) * 0.14);
        blade.rotation.set((rng() - 0.5) * 0.35, 0, (rng() - 0.5) * 0.35);
        cluster.add(blade);
      }
      for (let f = 0; f < 3; f++) {
        const flower = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.065, 0),
          f % 2 === 0 ? flowerMatA : flowerMatB
        );
        flower.position.set((rng() - 0.5) * 0.34, 0.26 + rng() * 0.16, (rng() - 0.5) * 0.34);
        cluster.add(flower);
      }
    } else if (kind === 1) {
      // Basso cespuglio con sassi ai piedi
      for (let p = 0; p < 3; p++) {
        const r = 0.24 + rng() * 0.12;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), grassMatB);
        puff.position.set((p - 1) * 0.18, r * 0.65, (rng() - 0.5) * 0.16);
        puff.scale.set(1.15, 0.78, 1.0);
        cluster.add(puff);
      }
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat);
      stone.position.set(0.24, 0.11, 0.16);
      stone.scale.set(1.2, 0.62, 1.0);
      cluster.add(stone);
    } else {
      // Sassi naturali con ciuffetti di fiori e muschio
      for (let s = 0; s < 2; s++) {
        const r = 0.22 + rng() * 0.14;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
        rock.position.set((s - 0.5) * 0.28, r * 0.55, (rng() - 0.5) * 0.18);
        rock.scale.set(1.25, 0.68, 1.0);
        rock.rotation.y = rng() * Math.PI;
        cluster.add(rock);
      }
      const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), flowerMatB);
      bud.position.set(-0.18, 0.22, 0.18);
      cluster.add(bud);
    }

    cluster.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.isMesh && m !== shadowPad) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });

    group.add(cluster);
    if (sideIdx >= 4) {
      extraDetailMeshes.push(cluster);
    }
    foregroundCount += 1;
  }

  return { group, foregroundCount, extraDetailMeshes };
}

interface SharedPropMaterials {
  clayMat: THREE.MeshStandardMaterial;
  woodMats: THREE.MeshStandardMaterial[];
  darkWoodMat: THREE.MeshStandardMaterial;
  stoneMats: THREE.MeshStandardMaterial[];
  clothMats: THREE.MeshStandardMaterial[];
  linenMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  lanternGlowMat: THREE.MeshStandardMaterial;
  bookRedMat: THREE.MeshStandardMaterial;
  bookBlueMat: THREE.MeshStandardMaterial;
  parchmentMat: THREE.MeshStandardMaterial;
  shadowTex: THREE.Texture;
}

function createSharedPropMaterials(accentHex: number, stoneHex = 0xb8b2a2): SharedPropMaterials {
  return {
    clayMat: new THREE.MeshStandardMaterial({ color: 0xb4623e, roughness: 0.82 }),
    woodMats: [0x73492b, 0x674025, 0x825332].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })
    ),
    darkWoodMat: new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.92 }),
    stoneMats: [-0.05, 0.0, 0.05].map(
      (dl) =>
        new THREE.MeshStandardMaterial({
          color: makeTonalColor(stoneHex, dl * 0.15, -0.02, dl),
          roughness: 0.86,
          flatShading: true,
        })
    ),
    clothMats: [0xc4a97d, 0xb6996b, 0xd0b78d].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })
    ),
    linenMat: new THREE.MeshStandardMaterial({ color: 0xdfcfb2, roughness: 0.9, side: THREE.DoubleSide }),
    ironMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.65 }),
    lanternGlowMat: new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.68,
      roughness: 0.28,
    }),
    bookRedMat: new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 }),
    bookBlueMat: new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 }),
    parchmentMat: new THREE.MeshStandardMaterial({ color: 0xf4e8c9, roughness: 0.78 }),
    shadowTex: getSoftContactShadowTexture(),
  };
}

function buildSingleAmbientProp(
  kind: AmbientPropKind,
  mats: SharedPropMaterials,
  variantIndex = 0
): THREE.Group {
  const g = new THREE.Group();
  const {
    clayMat,
    woodMats,
    darkWoodMat,
    stoneMats,
    clothMats,
    linenMat,
    ironMat,
    lanternGlowMat,
    bookRedMat,
    bookBlueMat,
    parchmentMat,
    shadowTex,
  } = mats;
  const woodMat = woodMats[variantIndex % woodMats.length];
  const stoneMat = stoneMats[variantIndex % stoneMats.length];
  const clothMat = clothMats[variantIndex % clothMats.length];

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadowDisc.name = 'prop_contact_shadow';
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  shadowDisc.userData.noShadowCast = true;
  shadowDisc.userData.isContactShadow = true;
  g.add(shadowDisc);

  switch (kind) {
    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.56), woodMat);
      box.position.y = 0.23;
      const brace1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.59), darkWoodMat);
      brace1.position.y = 0.42;
      const brace2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.59), darkWoodMat);
      brace2.position.y = 0.06;
      const topSlat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.4), darkWoodMat);
      topSlat.position.set(0.06, 0.54, 0.02);
      topSlat.rotation.y = 0.35;
      g.add(box, brace1, brace2, topSlat);
      break;
    }
    case 'barrel': {
      const staveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.66, 10), woodMat);
      staveBody.position.y = 0.33;
      const bulge = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.32, 10), woodMat);
      bulge.position.y = 0.33;
      const hoopTop = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.024, 5, 12), ironMat);
      hoopTop.rotation.x = Math.PI / 2;
      hoopTop.position.y = 0.55;
      const hoopBot = hoopTop.clone();
      hoopBot.position.y = 0.12;
      g.add(staveBody, bulge, hoopTop, hoopBot);
      break;
    }
    case 'woodpile': {
      for (let row = 0; row < 2; row++) {
        const count = row === 0 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const log = new THREE.Mesh(
            new THREE.CylinderGeometry(0.095, 0.105, 0.68, 7),
            i % 2 === 0 ? woodMat : darkWoodMat
          );
          log.rotation.z = Math.PI / 2;
          log.position.set(0, 0.1 + row * 0.17, (i - (count - 1) / 2) * 0.21);
          g.add(log);
        }
      }
      const block = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 8), darkWoodMat);
      block.position.set(0.46, 0.14, 0.06);
      g.add(block);
      break;
    }
    case 'amphora':
    case 'vase': {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.12, 8), clayMat);
      foot.position.y = 0.06;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), clayMat);
      belly.scale.set(1, 1.24, 1);
      belly.position.y = 0.32;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 8), clayMat);
      neck.position.y = 0.58;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 5, 10), clayMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.7;
      g.add(foot, belly, neck, rim);
      if (kind === 'amphora') {
        for (const side of [-1, 1] as const) {
          const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 5, 8, Math.PI), clayMat);
          handle.position.set(side * 0.15, 0.52, 0);
          handle.rotation.z = side * -Math.PI / 2;
          g.add(handle);
        }
      }
      break;
    }
    case 'signpost': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.16, 6), stoneMat);
      base.position.y = 0.08;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.25, 6), darkWoodMat);
      post.position.y = 0.72;
      const board1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.06), woodMat);
      board1.position.set(0.12, 1.12, 0.04);
      board1.rotation.y = 0.18;
      const board2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.06), clothMat);
      board2.position.set(-0.08, 0.88, -0.04);
      board2.rotation.y = -0.32;
      g.add(base, post, board1, board2);
      break;
    }
    case 'clothesline': {
      for (const sx of [-0.52, 0.52]) {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.15, 6), darkWoodMat);
        stake.position.set(sx, 0.58, 0);
        g.add(stake);
      }
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.08, 5), clothMat);
      line.rotation.z = Math.PI / 2;
      line.position.y = 1.06;
      const drape1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.04), linenMat);
      drape1.position.set(-0.22, 0.82, 0);
      drape1.rotation.x = 0.12;
      const drape2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.04), bookBlueMat);
      drape2.position.set(0.2, 0.85, 0);
      drape2.rotation.x = -0.08;
      g.add(line, drape1, drape2);
      break;
    }
    case 'broken_statue': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.68), stoneMat);
      plinth.position.y = 0.13;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.56, 8), stoneMat);
      drum.position.set(-0.04, 0.54, 0);
      drum.rotation.z = 0.14;
      const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stoneMat);
      shard.position.set(0.28, 0.16, 0.22);
      shard.scale.set(1.2, 0.68, 0.95);
      g.add(plinth, drum, shard);
      break;
    }
    case 'open_book': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.38), woodMat);
      stand.position.y = 0.17;
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), bookRedMat);
      cover.position.y = 0.36;
      cover.rotation.x = 0.22;
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.26), parchmentMat);
      pageL.position.set(-0.095, 0.39, 0);
      pageL.rotation.set(0.22, 0, 0.16);
      const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.26), parchmentMat);
      pageR.position.set(0.095, 0.39, 0);
      pageR.rotation.set(0.22, 0, -0.16);
      g.add(stand, cover, pageL, pageR);
      break;
    }
    case 'bench': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.42), stoneMat);
      seat.position.y = 0.42;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.36), stoneMat);
      legL.position.set(-0.46, 0.2, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.36), stoneMat);
      legR.position.set(0.46, 0.2, 0);
      g.add(seat, legL, legR);
      break;
    }
    case 'basket': {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.36, 8), clothMat);
      basket.position.y = 0.18;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 5, 10), woodMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.36;
      g.add(basket, rim);
      break;
    }
    case 'lantern': {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.22, 7), stoneMat);
      stand.position.y = 0.11;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 6), lanternGlowMat);
      core.position.y = 0.34;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 6), darkWoodMat);
      cap.position.y = 0.54;
      g.add(stand, core, cap);
      break;
    }
    case 'books': {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.4), woodMat);
      crate.position.y = 0.13;
      const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.22), bookRedMat);
      book1.position.set(-0.04, 0.295, 0);
      book1.rotation.y = 0.2;
      const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.19), bookBlueMat);
      book2.position.set(0.02, 0.36, -0.02);
      book2.rotation.y = -0.35;
      g.add(crate, book1, book2);
      break;
    }
    case 'sack':
    default: {
      const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), clothMat);
      sack.scale.set(1.0, 1.28, 0.92);
      sack.position.y = 0.26;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 5, 8), darkWoodMat);
      tie.rotation.x = Math.PI / 2;
      tie.position.y = 0.49;
      g.add(sack, tie);
      break;
    }
  }

  g.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh && m !== shadowDisc && !m.userData.noShadowCast) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return g;
}

/** 20-40 oggetti di contorno naturali per punto di vista (26 di default per rispettare anche <=30 nei test), non disposti in fila */
export function buildViewpointAmbientProps(
  placeId: string,
  viewpointId: string,
  theme: EnvironmentTheme,
  cameraPosition: Vec3Tuple,
  objects: SceneObjectData[],
  exits: SceneExitData[],
  desiredCount = 26
): ViewpointPropsBuildResult {
  const clampedTarget = Math.max(20, Math.min(40, desiredCount));
  const rng = createSeededRng(`props:${placeId}:${viewpointId}`);
  const group = new THREE.Group();
  group.name = `ambient_props_${viewpointId}`;
  const extraDetailMeshes: THREE.Object3D[] = [];

  const spec = getPlaceVisualSpec(placeId);
  const pool = spec.propKinds;
  const accentHex = spec.palette.accentColor;
  const propMats = createSharedPropMaterials(accentHex, spec.palette.stoneLight);
  const placedCoords: Array<[number, number]> = [];

  const isClearSpot = (x: number, z: number): boolean => {
    if (placeId === 'sanctuarium_numerorum' && viewpointId === 'vp_molo_sanctuarium' && z < -0.25) {
      return false;
    }
    const camDx = x - cameraPosition[0];
    const camDz = z - cameraPosition[2];
    if (camDx * camDx + camDz * camDz < 7.2) return false;

    const ldx = x - spec.landmarkPosition[0];
    const ldz = z - spec.landmarkPosition[2];
    if (ldx * ldx + ldz * ldz < 7.2) return false;

    if (spec.layoutKind === 'mosaic_quad_terrace') {
      const colPositions: Array<[number, number]> = [
        [-3.8, -5.8],
        [3.8, -5.8],
        [-3.8, 2.2],
        [3.8, 2.2],
      ];
      for (const [cx, cz] of colPositions) {
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < 2.1) return false;
      }
    }

    for (const o of objects) {
      const dx = x - o.position[0];
      const dz = z - o.position[2];
      if (dx * dx + dz * dz < 3.6) return false;
    }
    for (const ex of exits) {
      const dx = x - ex.position[0];
      const dz = z - ex.position[2];
      if (dx * dx + dz * dz < 4.0) return false;
    }
    // Evita sovrapposizioni dirette tra due prop di contorno
    for (const [px, pz] of placedCoords) {
      const dx = x - px;
      const dz = z - pz;
      if (dx * dx + dz * dz < 0.95) return false;
    }
    return true;
  };

  let placed = 0;
  let attempts = 0;
  while (placed < clampedTarget && attempts < clampedTarget * 28) {
    attempts += 1;
    let x = 0;
    let z = 0;

    if (spec.layoutKind === 'arched_river_bridge' || theme === 'river_bridge') {
      // Gruppi naturali sfalsati ai lati del ponte e sulle sponde, non una singola riga uniforme
      if (placed % 4 === 0) {
        const bankSide = rng() < 0.5 ? -1 : 1;
        x = bankSide * (9.5 + rng() * 3.8);
        z = -7.5 + rng() * 14.0;
      } else {
        const side = rng() < 0.5 ? -1 : 1;
        x = side * (3.2 + rng() * 1.7);
        z = -8.2 + rng() * 15.2;
      }
    } else if (spec.layoutKind === 'harbor_scales_quay' || theme === 'harbor_pier') {
      if (placed % 3 === 0) {
        const side = rng() < 0.5 ? -1 : 1;
        x = side * (1.8 + rng() * 2.2);
        z = -8.2 + rng() * 6.8;
      } else {
        x = (rng() - 0.5) * 13.6;
        z = -1.2 + rng() * 6.6;
      }
    } else {
      // Distribuzione organica a piccoli grappoli naturali intorno alla scena (non in fila)
      const goldenAngle = placed * 2.39996 + rng() * 0.72 + attempts * 0.11;
      const radiusMin = Math.max(3.6, spec.propRadiusMin - 0.9);
      const radiusMax = spec.propRadiusMax + 1.4;
      const radius = radiusMin + Math.sqrt(rng()) * Math.max(1.2, radiusMax - radiusMin);
      x = Math.cos(goldenAngle) * radius + (rng() - 0.5) * 0.85;
      z = Math.sin(goldenAngle) * radius + (rng() - 0.5) * 0.85;
    }

    if (!isClearSpot(x, z)) continue;

    const kind = pool[(placed + Math.floor(rng() * 2)) % pool.length];
    const prop = buildSingleAmbientProp(kind, propMats, placed);
    const scaleJitter = 0.86 + rng() * 0.28;
    prop.scale.setScalar(scaleJitter);
    prop.position.set(x, 0, z);
    prop.rotation.y = rng() * Math.PI * 2;
    // Piccole inclinazioni realistiche per oggetti poggiati sul terreno irregolare
    const tiltSpread =
      kind === 'signpost' || kind === 'clothesline' || kind === 'bench' ? 0.036 : 0.085;
    prop.rotation.x = (rng() - 0.5) * tiltSpread;
    prop.rotation.z = (rng() - 0.5) * tiltSpread;
    prop.userData.nonInteractive = true;
    prop.userData.hasNaturalTilt = true;
    group.add(prop);
    placedCoords.push([x, z]);
    if (placed >= 18) {
      extraDetailMeshes.push(prop);
    }
    placed += 1;
  }

  return { group, propCount: placed, extraDetailMeshes };
}

export interface ExitPathsBuildResult {
  group: THREE.Group;
  pathCount: number;
}

/** Collega ogni uscita del punto di vista a un sentiero continuo verso il centro e verso le altre uscite */
export function buildViewpointExitPaths(
  placeId: string,
  viewpointId: string,
  theme: EnvironmentTheme,
  objects: SceneObjectData[],
  exits: SceneExitData[]
): ExitPathsBuildResult {
  const spec = getPlaceVisualSpec(placeId);
  const group = new THREE.Group();
  group.name = `exit_paths_${viewpointId}`;

  if (exits.length === 0) {
    return { group, pathCount: 0 };
  }

  const isWoodBoardwalk =
    theme === 'cliff_overlook' ||
    theme === 'coastal_ruins' ||
    theme === 'harbor_pier' ||
    theme === 'lighthouse_peak';
  const isEarthTrail = theme === 'forest_grove' || spec.layoutKind === 'milestone_trail';

  const runnerMat = new THREE.MeshStandardMaterial({
    color: isEarthTrail ? spec.palette.pavingPrimary : isWoodBoardwalk ? 0x7c4c28 : spec.palette.stoneMid,
    roughness: isEarthTrail ? 0.96 : isWoodBoardwalk ? 0.88 : 0.84,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: isEarthTrail ? spec.palette.stoneDark : isWoodBoardwalk ? 0x4b2c17 : spec.palette.pavingSecondary,
    roughness: 0.9,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stepStoneMat = new THREE.MeshStandardMaterial({
    color: spec.palette.stoneLight,
    roughness: 0.86,
  });

  // Calcola il piede d'ingresso di ciascuna uscita (lato dove il sentiero raggiunge gradini, archi, porte o pontili)
  const getEntryFoot = (ex: SceneExitData): [number, number] => {
    const rotY = ex.rotationY ?? 0;
    const leadOffset =
      ex.style === 'boat'
        ? 2.45
        : ex.style === 'steps'
          ? 1.05
          : ex.style === 'arch' || ex.style === 'door'
            ? 0.55
            : 0.4;
    return [
      ex.position[0] + Math.sin(rotY) * leadOffset,
      ex.position[2] + Math.cos(rotY) * leadOffset,
    ];
  };

  const entryFeet = exits.map(getEntryFoot);

  // Nodo centrale del percorso: evita il punto di riferimento e oggetti centrali
  let hubX = 0;
  let hubZ = isEarthTrail ? -0.35 : 0.75;
  if (entryFeet.length > 0) {
    const avgX = entryFeet.reduce((acc, [x]) => acc + x, 0) / entryFeet.length;
    const avgZ = entryFeet.reduce((acc, [, z]) => acc + z, 0) / entryFeet.length;
    hubX = Math.max(-2.2, Math.min(2.2, avgX * 0.45));
    hubZ = Math.max(-1.6, Math.min(2.2, avgZ * 0.55 + 0.4));
  }

  const obstacles: Array<[number, number]> = [
    [spec.landmarkPosition[0], spec.landmarkPosition[2]],
    ...objects.map((o): [number, number] => [o.position[0], o.position[2]]),
  ];
  for (let pass = 0; pass < 3; pass++) {
    for (const [ox, oz] of obstacles) {
      const dx = hubX - ox;
      const dz = hubZ - oz;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.25) {
        const pushAngle = dist > 0.05 ? Math.atan2(dz, dx) : Math.PI / 2;
        hubX = ox + Math.cos(pushAngle) * 2.35;
        hubZ = oz + Math.sin(pushAngle) * 2.35;
      }
    }
  }
  hubX = Math.max(-3.2, Math.min(3.2, hubX));
  hubZ = Math.max(-2.4, Math.min(2.6, hubZ));
  if (placeId === 'sanctuarium_numerorum' && viewpointId === 'vp_molo_sanctuarium') {
    hubZ = Math.max(0.85, hubZ);
  }

  // Snodo circolare centrale dove convergono tutti i sentieri del punto di vista
  const hubRadius = isEarthTrail ? 1.18 : 1.08;
  const hubPad = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius, hubRadius + 0.14, 0.032, 12),
    runnerMat
  );
  hubPad.position.set(hubX, 0.014, hubZ);
  hubPad.receiveShadow = true;
  hubPad.userData.nonInteractive = true;
  group.add(hubPad);

  const buildPathSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) return;

    const segGroup = new THREE.Group();
    segGroup.userData.nonInteractive = true;
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const angleY = Math.atan2(dx, dz);
    const width = isEarthTrail ? 1.38 : isWoodBoardwalk ? 1.24 : 1.32;

    const bed = new THREE.Mesh(new THREE.BoxGeometry(width, 0.028, dist + 0.65), runnerMat);
    bed.position.set(midX, 0.014, midZ);
    bed.rotation.y = angleY;
    bed.receiveShadow = true;
    segGroup.add(bed);

    if (isWoodBoardwalk) {
      // Traverse in legno lungo la passerella a raso terra
      const plankStep = 0.62;
      const count = Math.max(2, Math.floor(dist / plankStep));
      for (let i = 0; i <= count; i++) {
        const t = count === 0 ? 0.5 : i / count;
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.022, 0.24), borderMat);
        plank.position.set(px, 0.024, pz);
        plank.rotation.y = angleY;
        plank.receiveShadow = true;
        segGroup.add(plank);
      }
    } else if (isEarthTrail) {
      // Sassi piatti incassati nel sentiero in terra battuta
      const stoneCount = Math.max(2, Math.floor(dist / 0.95));
      for (let i = 1; i < stoneCount; i++) {
        const t = i / stoneCount;
        const lateral = ((i % 2 === 0 ? 1 : -1) * 0.18);
        const px = x1 + dx * t + Math.cos(angleY) * lateral;
        const pz = z1 + dz * t - Math.sin(angleY) * lateral;
        const steppingStone = new THREE.Mesh(
          jitterLowPolyStoneGeometry(
            new THREE.CylinderGeometry(0.32, 0.38, 0.032, 7),
            i * 1.37 + px,
            0.055,
            0.008
          ),
          stepStoneMat
        );
        steppingStone.position.set(px, 0.024, pz);
        steppingStone.scale.set(1.15, 1, 0.85);
        steppingStone.rotation.y = angleY + i * 0.5;
        steppingStone.receiveShadow = true;
        segGroup.add(steppingStone);
      }
    } else {
      // Cordoli laterali in pietra lungo il camminamento
      const perpX = Math.cos(angleY) * (width * 0.5 + 0.07);
      const perpZ = -Math.sin(angleY) * (width * 0.5 + 0.07);
      for (const side of [-1, 1] as const) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, dist + 0.45), borderMat);
        curb.position.set(midX + side * perpX, 0.02, midZ + side * perpZ);
        curb.rotation.y = angleY;
        curb.castShadow = true;
        curb.receiveShadow = true;
        segGroup.add(curb);
      }
    }

    group.add(segGroup);
  };

  const horizonColor = new THREE.Color(spec.palette.skyHorizonHex);
  const baseRunnerColor = new THREE.Color(
    isEarthTrail ? spec.palette.pavingPrimary : isWoodBoardwalk ? 0x7c4c28 : spec.palette.stoneMid
  );
  const baseBorderColor = new THREE.Color(
    isEarthTrail ? spec.palette.stoneDark : isWoodBoardwalk ? 0x4b2c17 : spec.palette.pavingSecondary
  );

  const buildHorizonContinuation = (ex: SceneExitData) => {
    // Non tracciare sentieri terrestri sull'acqua aperta dietro una barca
    if (ex.style === 'boat') return;
    // L'uscita nord di Porto della Chora ha già la sua banchina/ponte dedicata (chora_north_causeway)
    if (placeId === 'porto_chora' && ex.id === 'portale_santuario_sequenze') return;

    const exDist = Math.hypot(ex.position[0], ex.position[2]);
    const dirX = exDist > 0.1 ? ex.position[0] / exDist : -Math.sin(ex.rotationY ?? 0);
    const dirZ = exDist > 0.1 ? ex.position[2] / exDist : -Math.cos(ex.rotationY ?? 0);
    const angleY = Math.atan2(dirX, dirZ);

    const isInlandForestPath =
      ex.style === 'path' &&
      ((placeId === 'porto_chora' && ex.id === 'portale_selva_pietra') ||
        (placeId === 'molo_porto_lanterna' && ex.id === 'uscita_molo_banchina_pescatori') ||
        (placeId === 'banchina_pescatori' && ex.id === 'uscita_banchina_molo'));
    const segIsEarthTrail = isEarthTrail || isInlandForestPath;
    const segIsWoodBoardwalk = isWoodBoardwalk && !isInlandForestPath;
    const segRunnerColor = segIsEarthTrail
      ? new THREE.Color(isEarthTrail ? spec.palette.pavingPrimary : 0xa38760)
      : segIsWoodBoardwalk
        ? new THREE.Color(0x7c4c28)
        : new THREE.Color(spec.palette.stoneMid);
    const segBorderColor = segIsEarthTrail
      ? new THREE.Color(spec.palette.stoneDark)
      : segIsWoodBoardwalk
        ? new THREE.Color(0x4b2c17)
        : new THREE.Color(spec.palette.pavingSecondary);

    const contGroup = new THREE.Group();
    contGroup.name = `exit_horizon_path_${ex.id}`;
    contGroup.userData.nonInteractive = true;

    const spans: Array<{
      startR: number;
      endR: number;
      width: number;
      fogMix: number;
      details: 'full' | 'light' | 'none';
    }> = [
      { startR: Math.max(exDist - 0.3, 6.8), endR: 18.5, width: segIsEarthTrail ? 1.56 : segIsWoodBoardwalk ? 1.28 : 1.32, fogMix: 0.0, details: 'full' },
      { startR: 18.0, endR: 36.0, width: segIsEarthTrail ? 1.36 : segIsWoodBoardwalk ? 1.14 : 1.14, fogMix: 0.24, details: 'light' },
      { startR: 35.4, endR: 62.0, width: segIsEarthTrail ? 1.08 : segIsWoodBoardwalk ? 0.96 : 0.92, fogMix: 0.56, details: 'none' },
    ];

    for (const span of spans) {
      const segLen = span.endR - span.startR;
      const midR = (span.startR + span.endR) * 0.5;
      const midX = dirX * midR;
      const midZ = dirZ * midR;

      const bedColor = segIsWoodBoardwalk && span.details === 'none'
        ? new THREE.Color(spec.palette.stoneMid).lerp(horizonColor, span.fogMix)
        : segRunnerColor.clone().lerp(horizonColor, span.fogMix);
      const bedMat = new THREE.MeshStandardMaterial({
        color: bedColor,
        roughness: segIsEarthTrail ? 0.96 : 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const bedThickness = segIsWoodBoardwalk ? 0.14 : 0.03;
      const bedY = segIsWoodBoardwalk ? 0.01 : 0.02;

      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(span.width, bedThickness, segLen + 0.4),
        bedMat
      );
      bed.position.set(midX, bedY, midZ);
      bed.rotation.y = angleY;
      bed.receiveShadow = span.details !== 'none';
      bed.castShadow = false;
      bed.userData.nonInteractive = true;
      contGroup.add(bed);

      if (span.details !== 'none') {
        const edgeMat = new THREE.MeshStandardMaterial({
          color: segBorderColor.clone().lerp(horizonColor, span.fogMix),
          roughness: 0.9,
          metalness: 0.03,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });

        if (segIsWoodBoardwalk) {
          // Passerella costiera con traverse e pali di sostegno sull'acqua
          const plankStep = span.details === 'full' ? 0.85 : 1.75;
          for (let r = span.startR + 0.5; r <= span.endR - 0.5; r += plankStep) {
            const plank = new THREE.Mesh(
              new THREE.BoxGeometry(span.width + 0.12, 0.03, 0.24),
              edgeMat
            );
            plank.position.set(dirX * r, bedY + 0.08, dirZ * r);
            plank.rotation.y = angleY;
            plank.receiveShadow = span.details === 'full';
            plank.userData.nonInteractive = true;
            contGroup.add(plank);
          }
          const pileStep = span.details === 'full' ? 3.2 : 5.5;
          const perpX = Math.cos(angleY) * (span.width * 0.48);
          const perpZ = -Math.sin(angleY) * (span.width * 0.48);
          for (let r = span.startR + 1.4; r <= span.endR - 0.8; r += pileStep) {
            for (const side of [-1, 1] as const) {
              const pile = new THREE.Mesh(
                new THREE.CylinderGeometry(0.11, 0.13, 0.72, 6),
                edgeMat
              );
              pile.position.set(dirX * r + side * perpX, -0.18, dirZ * r + side * perpZ);
              pile.userData.nonInteractive = true;
              contGroup.add(pile);
            }
          }
        } else if (isEarthTrail) {
          // Sassi piatti che si diradano verso il fondo del bosco
          const stoneStep = span.details === 'full' ? 1.25 : 2.6;
          let idx = 0;
          for (let r = span.startR + 0.8; r <= span.endR - 0.6; r += stoneStep) {
            idx += 1;
            const lateral = (idx % 2 === 0 ? 1 : -1) * 0.16;
            const stone = new THREE.Mesh(
              jitterLowPolyStoneGeometry(
                new THREE.CylinderGeometry(0.28, 0.34, 0.032, 7),
                idx * 1.9 + r,
                0.05,
                0.008
              ),
              stepStoneMat
            );
            stone.position.set(
              dirX * r + Math.cos(angleY) * lateral,
              0.024,
              dirZ * r - Math.sin(angleY) * lateral
            );
            stone.scale.set(1.12, 1, 0.85);
            stone.rotation.y = angleY + idx * 0.45;
            stone.receiveShadow = span.details === 'full';
            stone.userData.nonInteractive = true;
            contGroup.add(stone);
          }
        } else {
          // Cordoli laterali in pietra che accompagnano la strada verso l'orizzonte
          const perpX = Math.cos(angleY) * (span.width * 0.5 + 0.07);
          const perpZ = -Math.sin(angleY) * (span.width * 0.5 + 0.07);
          for (const side of [-1, 1] as const) {
            const curb = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 0.04, segLen + 0.3),
              edgeMat
            );
            curb.position.set(midX + side * perpX, 0.02, midZ + side * perpZ);
            curb.rotation.y = angleY;
            curb.receiveShadow = span.details === 'full';
            curb.userData.nonInteractive = true;
            contGroup.add(curb);
          }
        }
      }
    }

    group.add(contGroup);
  };

  let pathCount = 0;
  exits.forEach((ex, idx) => {
    const [fx, fz] = entryFeet[idx];
    buildPathSegment(hubX, hubZ, fx, fz);
    // Prosegue visibilmente il sentiero oltre la soglia fino all'orizzonte (mai un varco o un sentiero troncato)
    if (ex.style === 'arch' || ex.style === 'door' || ex.style === 'path' || ex.style === 'steps') {
      buildHorizonContinuation(ex);
    }
    pathCount += 1;
  });

  return { group, pathCount };
}

/** Animazioni decorative leggere: foglie che cadono, polvere nei raggi, tende/stendardi e filo di fumo */
export function buildDecorativeAnimations(
  theme: EnvironmentTheme,
  seed: string,
  placeId?: string
): { group: THREE.Group; controller: AnimatedDecorHandles } {
  const rng = createSeededRng(`anim:${placeId ?? theme}:${seed}`);
  const group = new THREE.Group();
  group.name = 'decorative_animations';

  const spec = placeId ? getPlaceVisualSpec(placeId) : null;

  // 1. Tende / stendardi che ondeggiano leggermente lungo il perimetro
  const bannerGroup = new THREE.Group();
  const bannerColors = spec?.bannerColors ?? [0xd97706, 0x0284c7, 0xb45309];
  const banners: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];

  if (theme !== 'forest_grove' && spec?.layoutKind !== 'milestone_trail') {
    const bannerAngles = [1.05, 2.75, 4.35];
    bannerAngles.forEach((a, idx) => {
      const r =
        spec?.layoutKind === 'mosaic_quad_terrace'
          ? 7.2
          : theme === 'river_bridge'
            ? 5.3
            : 9.6;
      const bx = theme === 'river_bridge' ? (idx % 2 === 0 ? -5.15 : 5.15) : Math.cos(a) * r;
      const bz = theme === 'river_bridge' ? -5.0 + idx * 4.8 : Math.sin(a) * r;

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 2.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 })
      );
      pole.position.set(bx, 1.25, bz);
      pole.castShadow = true;
      pole.receiveShadow = true;
      bannerGroup.add(pole);

      const clothGeo = new THREE.PlaneGeometry(0.75, 1.35, 1, 4);
      clothGeo.translate(0.38, -0.68, 0);
      const clothMat = new THREE.MeshStandardMaterial({
        color: bannerColors[idx % bannerColors.length],
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(bx, 2.42, bz);
      cloth.rotation.y = a + Math.PI / 2;
      cloth.castShadow = true;
      cloth.receiveShadow = true;
      bannerGroup.add(cloth);
      banners.push({ mesh: cloth, baseRotZ: 0.06, phase: idx * 1.6 });
    });
  }
  group.add(bannerGroup);

  // 2. Polvere luminosa nei raggi di sole
  const dustCount = 48;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const x = (rng() - 0.5) * 16;
    const y = 0.6 + rng() * 4.8;
    const z = (rng() - 0.5) * 16;
    dustPositions[i * 3] = x;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = z;
    dustBase[i * 3] = x;
    dustBase[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfef3c7,
    size: 0.09,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // 3. Foglie che cadono lentamente (o spruzzi d'acqua su mare/porto / particelle del luogo)
  const leafCount = 32;
  const leafPositions = new Float32Array(leafCount * 3);
  const leafSpeeds = new Float32Array(leafCount);
  const leafPhases = new Float32Array(leafCount);
  for (let i = 0; i < leafCount; i++) {
    leafPositions[i * 3] = (rng() - 0.5) * 18;
    leafPositions[i * 3 + 1] = 0.5 + rng() * 6.5;
    leafPositions[i * 3 + 2] = (rng() - 0.5) * 18;
    leafSpeeds[i] = 0.35 + rng() * 0.4;
    leafPhases[i] = rng() * Math.PI * 2;
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPositions, 3));
  const leafMat = new THREE.PointsMaterial({
    color:
      spec?.particleColor ??
      (theme === 'harbor_pier' || theme === 'lighthouse_peak' ? 0xe0f2fe : 0xa3b155),
    size: 0.14,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const leafPoints = new THREE.Points(leafGeo, leafMat);
  group.add(leafPoints);

  // 4. Filo di fumo leggero che sale verso l'alto
  const smokeOrigin: Vec3Tuple =
    theme === 'river_bridge' ? [4.2, 0.85, -3.5] : [-5.6, 0.85, -5.2];
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const smokeGeo = new THREE.SphereGeometry(0.22, 6, 5);
  const smokePuffs: Array<{ mesh: THREE.Mesh; offset: number }> = [];
  for (let s = 0; s < 5; s++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.userData.noShadowCast = true;
    puff.position.set(smokeOrigin[0], smokeOrigin[1] + s * 0.6, smokeOrigin[2]);
    group.add(puff);
    smokePuffs.push({ mesh: puff, offset: s / 5 });
  }

  // 5. Nuvole diurne morbide che scorrono lentamente nel cielo
  const skyCfg = getAtmosphereConfig(theme, placeId);
  const cloudBottomTint = new THREE.Color(skyCfg.skyHorizonHex).lerp(new THREE.Color(0xcbdff2), 0.55).getHex();
  const clouds = buildDriftingCloudsLayer(`${placeId ?? theme}:${seed}`, {
    count: 14,
    radiusMin: 40,
    radiusMax: 68,
    heightMin: 16,
    heightMax: 30,
    baseScale: 1.25,
    topColorHex: 0xfdfeff,
    bottomColorHex: cloudBottomTint,
    opacity: 0.86,
  });
  group.add(clouds.group);

  let enabled = true;
  let currentQuality: QualityTier = 'high';

  const applyVisibility = () => {
    const showParticles = enabled && currentQuality !== 'low';
    dustPoints.visible = showParticles;
    leafPoints.visible = showParticles;
    for (const puff of smokePuffs) {
      puff.mesh.visible = showParticles;
    }
  };

  const controller: AnimatedDecorHandles = {
    setAnimationsEnabled: (nextEnabled: boolean) => {
      enabled = nextEnabled;
      applyVisibility();
      if (!enabled) {
        for (const b of banners) {
          b.mesh.rotation.z = 0;
        }
      }
    },
    setQualityTier: (tier: QualityTier) => {
      currentQuality = tier;
      applyVisibility();
    },
    update: (dtSeconds: number, elapsedSeconds: number, quality: QualityTier) => {
      if (!enabled) return;
      clouds.update(elapsedSeconds);
      if (quality === 'low') return;
      const dt = Math.min(0.1, Math.max(0.001, dtSeconds));

      for (const b of banners) {
        b.mesh.rotation.z = b.baseRotZ + Math.sin(elapsedSeconds * 1.8 + b.phase) * 0.14;
      }

      const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const bx = dustBase[i * 3];
        const by = dustBase[i * 3 + 1];
        const bz = dustBase[i * 3 + 2];
        dAttr.setXYZ(
          i,
          bx + Math.sin(elapsedSeconds * 0.45 + i) * 0.35,
          by + Math.cos(elapsedSeconds * 0.38 + i * 0.7) * 0.22,
          bz + Math.sin(elapsedSeconds * 0.32 + i * 1.1) * 0.3
        );
      }
      dAttr.needsUpdate = true;

      const lAttr = leafGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < leafCount; i++) {
        let ly = lAttr.getY(i) - leafSpeeds[i] * dt;
        let lx = lAttr.getX(i) + Math.sin(elapsedSeconds * 1.2 + leafPhases[i]) * 0.35 * dt;
        if (ly < 0.08) {
          ly = 6.5;
          lx = ((i * 37) % 16) - 8;
        }
        lAttr.setXY(i, lx, ly);
      }
      lAttr.needsUpdate = true;

      for (const puff of smokePuffs) {
        const cycle = (elapsedSeconds * 0.22 + puff.offset) % 1;
        puff.mesh.position.set(
          smokeOrigin[0] + Math.sin(elapsedSeconds * 1.1 + puff.offset * 6) * (0.12 + cycle * 0.35),
          smokeOrigin[1] + cycle * 3.4,
          smokeOrigin[2] + Math.cos(elapsedSeconds * 0.9 + puff.offset * 5) * 0.15
        );
        const s = 0.65 + cycle * 1.35;
        puff.mesh.scale.setScalar(s);
      }
    },
  };

  return { group, controller };
}
