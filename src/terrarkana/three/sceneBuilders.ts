import * as THREE from 'three';
import {
  EnvironmentTheme,
  ExitStyle,
  MeshVariant,
  PlaceLayoutKind,
  SceneExitData,
  SceneObjectData,
  Vec3Tuple,
} from '../types.ts';
import {
  ADULT_CHARACTER_BASE_HEIGHT,
  fitSpriteCardToTargetHeight,
  getCharacterWorldHeight,
  measureSpriteVisibleMetrics,
} from '../data/characterHeights.ts';
import {
  AtmosphereThemeConfig,
  buildEnvironmentVegetation,
  buildOrganicTree,
  buildSkyDome,
  buildStoneWeatheringDetails,
  createNonUniformWallTexture,
  createTreeMaterialPalette,
  getAtmosphereConfig,
  getLinearAoTexture,
  getSoftContactShadowTexture,
  jitterLowPolyStoneGeometry,
  makeTonalColor,
  pickTreeSpeciesForTheme,
  resolveTreeCount,
} from './atmosphereAndFoliage.ts';
import { getPlaceVisualSpec } from '../data/placeVisualSpecs.ts';
import { getPreloadedSpriteImage, preloadSpriteImage } from '../spriteRegistry.ts';
import { hasCharacter3DModel, loadNormalizedCharacterModel } from '../modelRegistry.ts';
import { resolveExpectedModelFilename } from '../data/panorama360.ts';
import { buildPlaceIdentityArchitecture } from './placeLandmarks.ts';
import {
  buildUnifiedGameCharacter3D,
  hasProceduralStudioModel,
  isCharacterAppliedToGame,
  resolveStudioCharacterId,
} from '../characterStudioBridge.ts';

export interface InteractionMetadata {
  kind: 'object' | 'exit';
  id: string;
  name: string;
  description: string;
  exitStyle?: ExitStyle;
  targetPlaceId?: string;
  targetViewpointId?: string;
}

export interface InteractiveRegistration {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  metadata: InteractionMetadata;
  worldAnchor: THREE.Vector3;
  topWorldAnchor: THREE.Vector3;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: number[];
  billboardTarget?: THREE.Object3D;
  hoverArrowTarget?: THREE.Object3D;
}

function getThemePalette(theme: EnvironmentTheme) {
  switch (theme) {
    case 'forest_grove':
      return {
        sky: 0xcbe3d4,
        fog: 0xcbe3d4,
        ground: 0x3f6b47,
        stoneLight: 0xbdb8a4,
        stoneMid: 0x7c7b6c,
        stoneDark: 0x454940,
        accent: 0x38bdf8,
      };
    case 'river_bridge':
      return {
        sky: 0xd0e7f5,
        fog: 0xd0e7f5,
        ground: 0x247ba0,
        stoneLight: 0xe2dccb,
        stoneMid: 0xb5ac99,
        stoneDark: 0x5c574e,
        accent: 0x38bdf8,
      };
    case 'garden_arches':
      return {
        sky: 0xdbeafe,
        fog: 0xdbeafe,
        ground: 0x4d7c4f,
        stoneLight: 0xe7dec8,
        stoneMid: 0xc2b59b,
        stoneDark: 0x6b6252,
        accent: 0xf59e0b,
      };
    case 'harbor_pier':
      return {
        sky: 0xcfe8f7,
        fog: 0xcfe8f7,
        ground: 0x1d6b8a,
        stoneLight: 0xd6cfc2,
        stoneMid: 0x9c8260,
        stoneDark: 0x4f463a,
        accent: 0xf59e0b,
      };
    case 'temple_terrace':
      return {
        sky: 0xe6eef8,
        fog: 0xe6eef8,
        ground: 0x4d7358,
        stoneLight: 0xf4ede0,
        stoneMid: 0xd6c7ae,
        stoneDark: 0x7c6a53,
        accent: 0xf59e0b,
      };
    case 'coastal_ruins':
      return {
        sky: 0xcbd5e1,
        fog: 0xcbd5e1,
        ground: 0x526b5c,
        stoneLight: 0xd8dee9,
        stoneMid: 0x94a3b8,
        stoneDark: 0x475569,
        accent: 0xa78bfa,
      };
    case 'cliff_overlook':
      return {
        sky: 0xd4dde8,
        fog: 0xd4dde8,
        ground: 0x3c5a6e,
        stoneLight: 0xcbd5e1,
        stoneMid: 0x788292,
        stoneDark: 0x3e4756,
        accent: 0xc084fc,
      };
    case 'lighthouse_peak':
      return {
        sky: 0xc7d2fe,
        fog: 0xc7d2fe,
        ground: 0x264466,
        stoneLight: 0xe2e8f0,
        stoneMid: 0x64748b,
        stoneDark: 0x334155,
        accent: 0xa78bfa,
      };
    default:
      return {
        sky: 0xd8e8f8,
        fog: 0xd8e8f8,
        ground: 0x4f7752,
        stoneLight: 0xe2dccb,
        stoneMid: 0xb0a796,
        stoneDark: 0x5c574e,
        accent: 0x38bdf8,
      };
  }
}

function createHeadlessTextureFallback(): THREE.Texture {
  const data = new Uint8Array([200, 195, 180, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlaceholderSpriteTexture(
  name: string,
  colorHex: string,
  subtitle = 'Personaggio'
): THREE.Texture {
  if (typeof document === 'undefined') {
    return createHeadlessTextureFallback();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.arc(128, 128, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(64, 260);
    ctx.quadraticCurveTo(128, 175, 192, 260);
    ctx.lineTo(192, 278);
    ctx.lineTo(64, 278);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(14, 286, canvas.width - 28, 84);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 320, 210);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px Lexend, sans-serif';
    ctx.fillText(subtitle, 128, 352, 210);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return createHeadlessTextureFallback();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.32)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function buildEnvironmentShell(
  theme: EnvironmentTheme,
  options?: {
    maxTrees?: number;
    seed?: string;
    placeId?: string;
    viewpointId?: string;
    maxAnisotropy?: number;
    isCompleted?: boolean;
    exits?: SceneExitData[];
  }
): {
  group: THREE.Group;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  atmosphereConfig: AtmosphereThemeConfig;
  trees: THREE.Object3D[];
  extraDetailMeshes: THREE.Object3D[];
  layoutKind: PlaceLayoutKind | 'generic';
  landmarkName: string;
  landmarkAnchor: Vec3Tuple;
  groundColor: number;
} {
  const spec = options?.placeId ? getPlaceVisualSpec(options.placeId) : null;
  const fallbackPalette = getThemePalette(theme);
  const palette = spec
    ? {
        sky: new THREE.Color(spec.palette.skyMidHex).getHex(),
        fog: spec.palette.fogColor,
        ground: spec.palette.groundColor,
        stoneLight: spec.palette.stoneLight,
        stoneMid: spec.palette.stoneMid,
        stoneDark: spec.palette.stoneDark,
        accent: spec.palette.accentColor,
      }
    : fallbackPalette;
  const atmosphereConfig = getAtmosphereConfig(theme, spec?.placeId);
  const seed = options?.seed ?? spec?.placeId ?? theme;
  const group = new THREE.Group();
  group.name = 'environment_shell';

  const skyDome = buildSkyDome(theme, spec?.placeId);
  group.add(skyDome);

  const extraDetailMeshes: THREE.Object3D[] = [];

  if (spec) {
    // Mantiene il punto di riferimento fuori dalla camera centrale e libero dalle uscite sull'anello
    const ldDist = Math.hypot(spec.landmarkPosition[0], spec.landmarkPosition[2]);
    const ang = ldDist > 0.05 ? Math.atan2(spec.landmarkPosition[0], spec.landmarkPosition[2]) : Math.PI;
    const exits = options?.exits ?? [];
    let targetDist = Math.max(ldDist, 9.0);
    if (exits.length > 0) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const cx = Math.sin(ang) * targetDist;
        const cz = Math.cos(ang) * targetDist;
        const minExitDist = Math.min(
          ...exits.map((ex) => Math.hypot(ex.position[0] - cx, ex.position[2] - cz))
        );
        if (minExitDist >= 4.2) break;
        targetDist += 0.7;
      }
    }
    const effectiveSpec =
      Math.abs(targetDist - ldDist) > 0.05
        ? (() => {
            const nx = Math.sin(ang) * targetDist;
            const nz = Math.cos(ang) * targetDist;
            return {
              ...spec,
              landmarkPosition: [nx, spec.landmarkPosition[1], nz] as Vec3Tuple,
              landmarkAnchor: [nx, spec.landmarkAnchor[1], nz] as Vec3Tuple,
            };
          })()
        : spec;
    // Costruisce architettura, pavimentazione e punto di riferimento unici dalla scheda del luogo
    const exitAngles = exits.map((ex) => Math.atan2(ex.position[2], ex.position[0]));
    const identityArch = buildPlaceIdentityArchitecture(
      effectiveSpec,
      options?.maxAnisotropy ?? 4,
      Boolean(options?.isCompleted),
      options?.viewpointId,
      exitAngles
    );
    group.add(identityArch.group);
    extraDetailMeshes.push(...identityArch.extraDetailMeshes);
  } else {
    // Fallback generico usato solo senza placeId
    const isWaterBase =
      theme === 'harbor_pier' ||
      theme === 'cliff_overlook' ||
      theme === 'river_bridge' ||
      theme === 'lighthouse_peak';
    const baseGeo = new THREE.CircleGeometry(64, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: palette.ground,
      roughness: isWaterBase ? 0.25 : 0.94,
      metalness: isWaterBase ? 0.25 : 0.0,
    });
    const basePlane = new THREE.Mesh(baseGeo, baseMat);
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.position.y = isWaterBase ? -0.35 : -0.05;
    basePlane.receiveShadow = true;
    group.add(basePlane);

    const plazaMat = new THREE.MeshStandardMaterial({
      color: palette.stoneMid,
      roughness: 0.85,
      metalness: 0.04,
    });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 12.2, 0.24, 36), plazaMat);
    plaza.position.y = -0.1;
    plaza.receiveShadow = true;
    group.add(plaza);

    const hillMat = new THREE.MeshStandardMaterial({
      color: palette.stoneDark,
      roughness: 0.95,
      flatShading: true,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(6.8, 4.6 + (i % 3) * 1.5, 7), hillMat);
      hill.position.set(Math.cos(a) * 34, 1.5, Math.sin(a) * 34);
      hill.rotation.y = a * 0.7;
      group.add(hill);
    }
  }

  const isSanctuariumDock =
    spec?.placeId === 'sanctuarium_numerorum' && options?.viewpointId === 'vp_molo_sanctuarium';

  // Dettagli di pietra: lastre variabili, muschio alla base e mattoni consumati adattati al luogo
  if (!isSanctuariumDock) {
    const stoneDetails = buildStoneWeatheringDetails(theme, palette, spec ?? undefined);
    group.add(stoneDetails.group);
    extraDetailMeshes.push(...stoneDetails.extraMeshes);
  }

  // Vegetazione specifica dell'ambiente (cipressi/cespugli, erba alta, edera — >= 2 varianti ciascuna)
  if (!isSanctuariumDock) {
    const envVeg = buildEnvironmentVegetation(theme, seed, spec ?? undefined);
    group.add(envVeg.group);
    extraDetailMeshes.push(...envVeg.extraMeshes);
  }

  // Alberi organici multi-specie attorno all'area esterna (rispettando maxTrees e landmark)
  const treeCount = resolveTreeCount(theme, options?.maxTrees);
  const baseLeafHex = spec?.palette.foliageBaseColor ?? (theme === 'forest_grove' ? 0x265836 : 0x336640);
  const treePalette = createTreeMaterialPalette(baseLeafHex);
  const trees: THREE.Object3D[] = [];
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / Math.max(1, treeCount)) * Math.PI * 2 + 0.22;
    if ((theme === 'harbor_pier' || spec?.layoutKind === 'harbor_scales_quay' || isSanctuariumDock) && Math.sin(angle) < 0.2) {
      continue;
    }
    const radius =
      (spec?.layoutKind === 'milestone_trail' || theme === 'forest_grove' ? 12.6 : 15.6) +
      (i % 3) * 2.5;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (isSanctuariumDock && tz < 1.5) continue;
    if (spec?.placeId === 'sanctuarium_numerorum' && tz < -6.5 && tx < 4.5) continue;
    if (spec) {
      const ldx = tx - spec.landmarkPosition[0];
      const ldz = tz - spec.landmarkPosition[2];
      if (ldx * ldx + ldz * ldz < 11.0) continue;
    }
    const species = pickTreeSpeciesForTheme(theme, i);
    const tree = buildOrganicTree(species, `${seed}:tree:${i}`, baseLeafHex, treePalette);
    tree.position.set(tx, -0.02, tz);
    group.add(tree);
    trees.push(tree);
  }

  return {
    group,
    skyColor: palette.sky,
    fogColor: atmosphereConfig.fogColor,
    fogDensity: atmosphereConfig.fogDensity,
    atmosphereConfig,
    trees,
    extraDetailMeshes,
    layoutKind: spec?.layoutKind ?? 'generic',
    landmarkName: spec?.landmarkName ?? 'Piazza Centrale',
    landmarkAnchor: spec?.landmarkAnchor ?? [0, 1.5, 0],
    groundColor: palette.ground,
  };
}

function addCompositeAoStrip(
  parent: THREE.Object3D,
  width: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  opacity = 0.32
) {
  const mat = new THREE.MeshBasicMaterial({
    map: getLinearAoTexture(),
    transparent: true,
    depthWrite: false,
    opacity,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.name = 'overhang_ao_band';
  mesh.position.set(x, y, z);
  mesh.rotation.x = rotX;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.isAo = true;
  mesh.userData.noShadowCast = true;
  parent.add(mesh);
  return mesh;
}

function tonalVariant(baseHex: number, seedKey: string, spread = 0.035): number {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n1 = ((h >>> 0) % 1000) / 1000 - 0.5;
  const n2 = (((h >>> 8) & 1023) / 1024) - 0.5;
  const n3 = (((h >>> 16) & 1023) / 1024) - 0.5;
  return makeTonalColor(baseHex, n1 * 0.015, n2 * spread, n3 * spread);
}

function buildCompositeMeshObject(
  variant: MeshVariant,
  accentColor: number,
  state: 'default' | 'closed' | 'open' | 'inactive' | 'active' = 'default',
  seedKey = `${variant}`,
  maxAnisotropy = 4
): { group: THREE.Group; emissiveMaterials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const stoneTex = createNonUniformWallTexture(
    0xcfc7b4,
    `comp:stone:${seedKey}`,
    1,
    1,
    maxAnisotropy
  );
  const trimTex = createNonUniformWallTexture(
    0x475569,
    `comp:trim:${seedKey}`,
    1,
    1,
    maxAnisotropy
  );

  const stoneBaseMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(0xdad2c0, seedKey, 0.03),
    map: stoneTex,
    roughness: 0.84,
    metalness: 0.05,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(0x526075, `${seedKey}:trim`, 0.03),
    map: trimTex,
    roughness: 0.78,
    metalness: 0.16,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.36,
    metalness: 0.76,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(0x7c4a28, `${seedKey}:wood`, 0.04),
    roughness: 0.87,
    metalness: 0.04,
  });
  const isLit = state === 'active' || state === 'open';
  const runeColorHex = isLit ? 0x34d399 : accentColor;
  const runeMat = new THREE.MeshStandardMaterial({
    color: runeColorHex,
    emissive: runeColorHex,
    emissiveIntensity: state === 'inactive' ? 0.18 : isLit ? 1.55 : 0.6,
    roughness: isLit ? 0.18 : 0.28,
    metalness: 0.28,
  });
  emissiveMaterials.push(runeMat);
  const solvedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.6,
  });
  if (isLit) {
    emissiveMaterials.push(solvedGoldMat);
  }

  if (variant === 'pickup_item') {
    const cushion = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.55, 0.68, 0.22, 12), 1.1, 0.015, 0.008),
      darkTrimMat
    );
    cushion.position.y = 0.11;
    const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 20), brassMat);
    pedestalRing.rotation.x = Math.PI / 2;
    pedestalRing.position.y = 0.24;
    const relicCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeMat);
    relicCore.position.y = 0.72;
    const relicHandle = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.12), brassMat);
    relicHandle.position.y = 0.72;
    relicHandle.rotation.z = 0.35;

    [cushion, pedestalRing, relicCore, relicHandle].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(cushion, pedestalRing, relicCore, relicHandle);
    addCompositeAoStrip(group, 1.45, 0.24, 0, 0.018, 0, -Math.PI / 2, 0.26);
  } else if (variant === 'runic_stele') {
    const step1 = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.75, 0.28, 1.25), 2.1, 0.022, 0.012),
      darkTrimMat
    );
    step1.position.y = 0.14;
    const step2 = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.35, 0.24, 0.95), 2.2, 0.018, 0.01),
      stoneBaseMat
    );
    step2.position.y = 0.4;
    const body = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.96, 1.85, 0.54), 2.3, 0.015, 0.012),
      stoneBaseMat
    );
    body.position.y = 1.44;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.5, 4), darkTrimMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 2.6;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 0.6), brassMat);
    band.position.y = 1.85;
    const runePlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.08), runeMat);
    runePlate.position.set(0, 1.35, 0.28);

    [step1, step2, body, cap, band, runePlate].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(step1, step2, body, cap, band, runePlate);
    if (isLit) {
      const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 8, 28), solvedGoldMat);
      auraRing.rotation.x = Math.PI / 2;
      auraRing.position.y = 2.02;
      auraRing.userData.noShadowCast = true;
      auraRing.name = 'object_solved_halo';
      group.add(auraRing);
    }
    addCompositeAoStrip(group, 1.0, 0.18, 0, 2.28, 0.28, 0, 0.34);
    addCompositeAoStrip(group, 1.36, 0.16, 0, 0.53, 0.49, 0, 0.32);
  } else if (variant === 'sundial') {
    const base = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.95, 1.15, 0.34, 8), 3.1, 0.025, 0.012),
      darkTrimMat
    );
    base.position.y = 0.17;
    const pillar = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.45, 0.58, 1.05, 10), 3.2, 0.018, 0.01),
      stoneBaseMat
    );
    pillar.position.y = 0.86;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.84, 0.14, 16), brassMat);
    plate.position.y = 1.46;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 8, 24), runeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.54;
    const gnomon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.45), brassMat);
    gnomon.position.set(0, 1.84, -0.05);
    gnomon.rotation.x = 0.45;

    [base, pillar, plate, ring, gnomon].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(base, pillar, plate, ring, gnomon);
    if (isLit) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.04, 8, 28), solvedGoldMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.62;
      crown.name = 'object_solved_halo';
      crown.userData.noShadowCast = true;
      group.add(crown);
    }
    addCompositeAoStrip(group, 1.45, 0.24, 0, 1.36, 0.52, 0, 0.3);
  } else if (variant === 'ratio_obelisk') {
    const base = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.4, 0.36, 1.4), 4.1, 0.022, 0.01),
      darkTrimMat
    );
    base.position.y = 0.18;
    const shaft = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.28, 0.48, 2.0, 4), 4.2, 0.014, 0.012),
      stoneBaseMat
    );
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 1.36;
    const ringLow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.76), brassMat);
    ringLow.position.y = 0.95;
    const ringHigh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.58), runeMat);
    ringHigh.position.y = 1.75;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.45, 4), brassMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 2.58;

    [base, shaft, ringLow, ringHigh, tip].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(base, shaft, ringLow, ringHigh, tip);
    addCompositeAoStrip(group, 0.96, 0.18, 0, 0.38, 0.42, 0, 0.32);
  } else if (variant === 'stone_well') {
    const rim = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(1.05, 1.12, 0.88, 14), 5.1, 0.025, 0.012),
      stoneBaseMat
    );
    rim.position.y = 0.44;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 0.72, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.2, metalness: 0.25 })
    );
    water.position.y = 0.48;
    water.receiveShadow = true;
    water.userData.noShadowCast = true;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.16), woodMat);
    postL.position.set(-0.82, 1.45, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.16), woodMat);
    postR.position.set(0.82, 1.45, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.65, 4), darkTrimMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.38;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), runeMat);
    emblem.position.set(0, 1.75, 0);

    [rim, postL, postR, roof, emblem].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(rim, water, postL, postR, roof, emblem);
    if (isLit) {
      const jetMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      });
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 0.92, 12), jetMat);
      jet.position.y = 1.05;
      jet.name = 'object_solved_fountain_jet';
      jet.userData.noShadowCast = true;
      const ripple = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 24), jetMat);
      ripple.rotation.x = Math.PI / 2;
      ripple.position.y = 0.85;
      ripple.userData.noShadowCast = true;
      group.add(jet, ripple);
    }
    addCompositeAoStrip(group, 1.72, 0.24, 0, 2.04, 0.48, 0, 0.34);
  } else if (variant === 'lantern_post') {
    const base = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.45, 0.6, 0.32, 8), 6.1, 0.018, 0.008),
      darkTrimMat
    );
    base.position.y = 0.16;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.85, 8), darkTrimMat);
    pole.position.y = 1.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), brassMat);
    arm.position.set(0.24, 2.08, 0);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 6), isLit ? solvedGoldMat : runeMat);
    housing.position.set(0.45, 1.8, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 6), darkTrimMat);
    cap.position.set(0.45, 2.1, 0);

    [base, pole, arm, housing, cap].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(base, pole, arm, housing, cap);
    if (isLit) {
      const glowSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.28, depthWrite: false })
      );
      glowSphere.position.set(0.45, 1.8, 0);
      glowSphere.name = 'object_solved_lantern_aura';
      glowSphere.userData.noShadowCast = true;
      group.add(glowSphere);
    }
  } else if (variant === 'ancient_chest') {
    const plinth = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.65, 0.18, 1.15), 7.1, 0.02, 0.008),
      stoneBaseMat
    );
    plinth.position.y = 0.09;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.9), woodMat);
    body.position.y = 0.54;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.38, 10, 1, false, 0, Math.PI),
      woodMat
    );
    lid.rotation.z = Math.PI / 2;
    if (state === 'open') {
      lid.position.set(0, 1.28, -0.45);
      lid.rotation.x = -0.95;
    } else {
      lid.position.set(0, 0.9, 0);
    }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.1), runeMat);
    lock.position.set(0, 0.72, 0.47);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.94), brassMat);
    strap.position.y = 0.82;

    [plinth, body, lid, lock, strap].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(plinth, body, lid, lock, strap);
    addCompositeAoStrip(group, 1.44, 0.16, 0, 0.2, 0.46, 0, 0.32);

    if (state === 'open') {
      const innerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), runeMat);
      innerGem.position.set(0, 1.05, 0);
      innerGem.castShadow = true;
      innerGem.receiveShadow = true;
      group.add(innerGem);
    }
  } else if (variant === 'scale_pedestal') {
    const base = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.3, 0.34, 1.3), 8.1, 0.02, 0.01),
      darkTrimMat
    );
    base.position.y = 0.17;
    const column = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.34, 0.44, 1.12, 10), 8.2, 0.015, 0.008),
      stoneBaseMat
    );
    column.position.y = 0.9;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.12), brassMat);
    beam.position.y = 1.72;
    beam.rotation.z = state === 'active' ? 0 : 0.22;
    const panL = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.12, 12), runeMat);
    panL.position.set(-0.62, state === 'active' ? 1.42 : 1.25, 0);
    const panR = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.12, 12), runeMat);
    panR.position.set(0.62, state === 'active' ? 1.42 : 1.58, 0);

    [base, column, beam, panL, panR].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(base, column, beam, panL, panR);
    addCompositeAoStrip(group, 1.1, 0.18, 0, 0.36, 0.42, 0, 0.3);
  } else if (variant === 'stone_slab') {
    const plinth = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.5, 0.28, 1.05), 9.1, 0.022, 0.01),
      darkTrimMat
    );
    plinth.position.y = 0.14;
    const pedestal = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.95, 0.72, 0.65), 9.2, 0.015, 0.01),
      stoneBaseMat
    );
    pedestal.position.y = 0.64;
    const slabTilt = new THREE.Group();
    slabTilt.position.set(0, 1.38, 0.04);
    slabTilt.rotation.x = -0.34;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 0.14), stoneBaseMat);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.04, 0.08), darkTrimMat);
    frame.position.z = -0.04;
    const glyphPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.68, 0.04), runeMat);
    glyphPlate.position.z = 0.08;
    [slab, frame, glyphPlate].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    slabTilt.add(slab, frame, glyphPlate);
    if (isLit) {
      const litFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.05), solvedGoldMat);
      litFrame.position.z = -0.02;
      litFrame.name = 'object_solved_halo';
      slabTilt.add(litFrame);
    }
    [plinth, pedestal].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(plinth, pedestal, slabTilt);
    addCompositeAoStrip(group, 1.12, 0.16, 0, 0.96, 0.34, 0, 0.3);
  } else if (variant === 'chalkboard') {
    const slateMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.04,
    });
    const chalkMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.7,
      metalness: 0.0,
    });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat);
    legL.position.set(-0.58, 0.95, -0.08);
    legL.rotation.x = 0.1;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), woodMat);
    legR.position.set(0.58, 0.95, -0.08);
    legR.rotation.x = 0.1;
    const backBrace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 0.12), woodMat);
    backBrace.position.set(0, 0.82, -0.45);
    backBrace.rotation.x = -0.38;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.08, 0.14), woodMat);
    frame.position.set(0, 1.48, 0.05);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.9, 0.06), slateMat);
    board.position.set(0, 1.48, 0.11);
    const glyphBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.03), runeMat);
    glyphBar.position.set(0, 1.68, 0.15);
    const chalk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), chalkMat);
    chalk.position.set(0.32, 1.0, 0.18);
    [legL, legR, backBrace, frame, board, glyphBar, chalk].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(legL, legR, backBrace, frame, board, glyphBar, chalk);
    addCompositeAoStrip(group, 1.46, 0.18, 0, 0.92, 0.08, 0, 0.28);
  } else if (variant === 'chess_table') {
    const darkSqMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.08,
    });
    const lightSqMat = new THREE.MeshStandardMaterial({
      color: 0xf1e8d6,
      roughness: 0.6,
      metalness: 0.05,
    });
    const legOffsets: Array<[number, number]> = [
      [-0.54, -0.42],
      [0.54, -0.42],
      [-0.54, 0.42],
      [0.54, 0.42],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), woodMat);
      leg.position.set(lx, 0.525, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);
    }
    const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.12), woodMat);
    tabletop.position.y = 1.1;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 1.16), brassMat);
    rim.position.y = 1.04;
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(tabletop, rim);
    addCompositeAoStrip(group, 1.32, 0.22, 0, 0.98, 0.44, 0, 0.34);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const sq = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.04, 0.2),
          (r + c) % 2 === 0 ? lightSqMat : darkSqMat
        );
        sq.position.set(-0.33 + c * 0.22, 1.19, -0.3 + r * 0.2);
        sq.castShadow = true;
        sq.receiveShadow = true;
        group.add(sq);
      }
    }
    const pieceA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 8), runeMat);
    pieceA.position.set(-0.11, 1.32, 0.1);
    const pieceB = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 8), brassMat);
    pieceB.position.set(0.33, 1.33, -0.1);
    pieceA.castShadow = true;
    pieceA.receiveShadow = true;
    pieceB.castShadow = true;
    pieceB.receiveShadow = true;
    group.add(pieceA, pieceB);
  } else if (variant === 'loom_frame') {
    const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.9), woodMat);
    baseL.position.set(-0.62, 0.09, 0);
    const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.9), woodMat);
    baseR.position.set(0.62, 0.09, 0);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 0.14), woodMat);
    postL.position.set(-0.62, 1.1, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 0.14), woodMat);
    postR.position.set(0.62, 1.1, 0);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.18), woodMat);
    topBeam.position.set(0, 2.12, 0);
    const botBeam = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.18), woodMat);
    botBeam.position.set(0, 0.45, 0);
    [baseL, baseR, postL, postR, topBeam, botBeam].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(baseL, baseR, postL, postR, topBeam, botBeam);
    addCompositeAoStrip(group, 1.24, 0.14, 0, 2.0, 0.06, 0, 0.28);
    for (let t = -3; t <= 3; t++) {
      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 1.56, 6),
        t % 2 === 0 ? stoneBaseMat : brassMat
      );
      thread.position.set(t * 0.14, 1.28, 0);
      thread.castShadow = true;
      thread.receiveShadow = true;
      group.add(thread);
    }
    const shuttle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.1), runeMat);
    shuttle.position.set(0, 1.28, 0.05);
    shuttle.castShadow = true;
    shuttle.receiveShadow = true;
    group.add(shuttle);
  } else if (variant === 'combination_door') {
    const step = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.65, 0.24, 1.05), 10.1, 0.02, 0.008),
      darkTrimMat
    );
    step.position.y = 0.12;
    const frame = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.42, 2.15, 0.42), 10.2, 0.014, 0.01),
      stoneBaseMat
    );
    frame.position.y = 1.3;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.82, 0.46), darkTrimMat);
    panel.position.y = 1.22;
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 24), brassMat);
    dialRing.position.set(0, 1.34, 0.26);
    const innerWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), runeMat);
    innerWheel.rotation.x = Math.PI / 2;
    innerWheel.position.set(0, 1.34, 0.26);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), brassMat);
    handle.position.set(0, 1.34, 0.33);
    [step, frame, panel, dialRing, innerWheel, handle].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(step, frame, panel, dialRing, innerWheel, handle);
    addCompositeAoStrip(group, 1.36, 0.22, 0, 0.26, 0.26, 0, 0.34);
  } else {
    // compass_pedestal
    const base = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.85, 1.0, 0.32, 12), 11.1, 0.02, 0.008),
      darkTrimMat
    );
    base.position.y = 0.16;
    const column = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.38, 0.44, 1.1, 12), 11.2, 0.015, 0.008),
      stoneBaseMat
    );
    column.position.y = 0.87;
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 1.15), darkTrimMat);
    table.position.y = 1.5;
    const compassRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 20), brassMat);
    compassRim.rotation.x = Math.PI / 2;
    compassRim.position.y = 1.62;
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.65), runeMat);
    needle.position.y = 1.64;
    needle.rotation.y = 0.55;

    [base, column, table, compassRim, needle].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    group.add(base, column, table, compassRim, needle);
    if (isLit) {
      const starRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 24), solvedGoldMat);
      starRing.rotation.x = Math.PI / 2;
      starRing.position.y = 1.66;
      starRing.name = 'object_solved_halo';
      starRing.userData.noShadowCast = true;
      group.add(starRing);
    }
    addCompositeAoStrip(group, 1.08, 0.18, 0, 1.39, 0.46, 0, 0.32);
  }

  return { group, emissiveMaterials };
}

export function buildInteractiveObject(
  obj: SceneObjectData,
  theme: EnvironmentTheme,
  availableSprites: Set<string>,
  onLoadedTexture?: () => void,
  objectState: 'default' | 'closed' | 'open' | 'inactive' | 'active' = 'default',
  maxAnisotropy = 4,
  spriteTextureCache?: Map<string, THREE.Texture>,
  placeId?: string,
  manifestReady = true
): InteractiveRegistration {
  const spec = placeId ? getPlaceVisualSpec(placeId) : null;
  const fallbackPalette = getThemePalette(theme);
  const palette = spec
    ? { ...fallbackPalette, accent: spec.palette.accentColor }
    : fallbackPalette;
  const root = new THREE.Group();
  root.position.set(obj.position[0], obj.position[1], obj.position[2]);
  root.rotation.y = obj.rotationY ?? 0;
  if (obj.scale && obj.kind !== 'sprite_character') root.scale.setScalar(obj.scale);

  const hitMeshes: THREE.Mesh[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  let billboardTarget: THREE.Object3D | undefined;
  let computedCharHeight = ADULT_CHARACTER_BASE_HEIGHT;

  if (obj.kind === 'sprite_character') {
    const colorHex = obj.placeholderColor || '#0284c7';
    const filename = obj.spritePath?.split('/').pop() || '';
    const hasSpriteFile = Boolean(
      obj.spritePath &&
        (availableSprites.has(filename) || availableSprites.has(obj.spritePath))
    );

    const CHAR_HEIGHT = getCharacterWorldHeight(
      obj.characterId || obj.spritePath || obj.name,
      ADULT_CHARACTER_BASE_HEIGHT
    );
    computedCharHeight = CHAR_HEIGHT;
    const heightRatio = CHAR_HEIGHT / ADULT_CHARACTER_BASE_HEIGHT;
    const shadowScale = Math.max(0.45, Math.min(1.25, heightRatio));
    const DEFAULT_WIDTH = CHAR_HEIGHT * 0.66;

    const configureSpriteTexture = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    };

    let initialTex: THREE.Texture | null = hasSpriteFile
      ? spriteTextureCache?.get(obj.spritePath!) ?? null
      : null;

    if (!initialTex && hasSpriteFile && obj.spritePath) {
      const preloadedImg = getPreloadedSpriteImage(obj.spritePath);
      if (preloadedImg) {
        const syncTex = new THREE.Texture(preloadedImg);
        configureSpriteTexture(syncTex);
        spriteTextureCache?.set(obj.spritePath, syncTex);
        initialTex = syncTex;
      }
    }

    const expectedModel = resolveExpectedModelFilename(obj);
    const hasConfigured3DModel = Boolean(expectedModel && hasCharacter3DModel(expectedModel));
    const charLookupKey = obj.characterId || obj.spritePath || obj.name;
    const studioCharId = resolveStudioCharacterId(charLookupKey);
    const hasStudioOverride = Boolean(studioCharId && isCharacterAppliedToGame(studioCharId));
    const canMountProceduralStudio =
      typeof document !== 'undefined' && hasProceduralStudioModel(charLookupKey);
    const shouldUseProceduralStudio =
      canMountProceduralStudio && (hasStudioOverride || !hasConfigured3DModel);
    const awaitingManifest = !manifestReady && Boolean(obj.spritePath);
    const awaitingSpriteLoad =
      !shouldUseProceduralStudio && !hasConfigured3DModel && hasSpriteFile && !initialTex;
    const showPlaceholderImmediately =
      !shouldUseProceduralStudio &&
      !hasConfigured3DModel &&
      !initialTex &&
      !awaitingManifest &&
      !awaitingSpriteLoad;
    const initialVisualVisible =
      shouldUseProceduralStudio || hasConfigured3DModel || Boolean(initialTex) || showPlaceholderImmediately;

    // Ombra di contatto morbida a terra per ancorare lo sprite al suolo 3D
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75 * shadowScale, 1.45 * shadowScale),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    contactShadow.name = 'object_contact_shadow';
    contactShadow.userData.noShadowCast = true;
    contactShadow.userData.isContactShadow = true;
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    contactShadow.visible = initialVisualVisible;
    root.add(contactShadow);

    // Anello 3D a terra per evidenziare il personaggio al passaggio del cursore
    const hoverRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      transparent: true,
      opacity: 0.55,
      roughness: 0.4,
      metalness: 0.25,
    });
    emissiveMaterials.push(hoverRingMat);

    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68 * shadowScale, 0.8 * shadowScale, 28),
      hoverRingMat
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = 0.022;
    hoverRing.visible = initialVisualVisible;
    hoverRing.userData.noShadowCast = true;
    root.add(hoverRing);

    // Pedana segnaposto visibile solo se il personaggio non ha un file PNG reale
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75 * shadowScale, 0.82 * shadowScale, 0.08, 20),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.8,
        metalness: 0.15,
      })
    );
    baseDisc.position.y = 0.04;
    baseDisc.receiveShadow = true;
    baseDisc.visible = showPlaceholderImmediately;
    root.add(baseDisc);

    // Gruppo orientato verso la camera sull'asse Y (billboard 2.5D integrato nello spazio 3D)
    const billboardGroup = new THREE.Group();
    billboardGroup.name = `billboard_${obj.id}`;
    root.add(billboardGroup);
    billboardTarget = billboardGroup;

    const placeholderTex = showPlaceholderImmediately
      ? createPlaceholderSpriteTexture(obj.name, colorHex, 'Esamina')
      : null;

    const spriteMat = new THREE.MeshStandardMaterial({
      map: initialTex ?? placeholderTex,
      transparent: true,
      alphaTest: 0.18,
      depthWrite: true,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    });

    const getWidthForTexture = (tex: THREE.Texture | null): number => {
      const img = tex?.image as
        | {
            width?: number;
            height?: number;
            naturalWidth?: number;
            naturalHeight?: number;
          }
        | undefined;
      const w = img?.naturalWidth || img?.width;
      const h = img?.naturalHeight || img?.height;
      if (w && h && h > 0) {
        return CHAR_HEIGHT * (w / h);
      }
      return DEFAULT_WIDTH;
    };

    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(DEFAULT_WIDTH, CHAR_HEIGHT),
      spriteMat
    );
    card.position.y = CHAR_HEIGHT / 2;
    if (initialTex?.image) {
      fitSpriteCardToTargetHeight(card, initialTex.image, CHAR_HEIGHT);
    }
    card.castShadow = true;
    card.receiveShadow = false;
    card.visible = initialVisualVisible;
    if (initialTex) {
      card.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: initialTex,
        alphaTest: 0.35,
      });
    }
    billboardGroup.add(card);

    // Proxy di collisione proporzionato (minimo comodo per clic/tocco sui personaggi piccoli come Timo)
    const proxyWidth = Math.max(0.95, 1.45 * heightRatio);
    const proxyHeight = Math.max(1.05, CHAR_HEIGHT + 0.15);
    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(proxyWidth, proxyHeight, 0.75),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      })
    );
    hitProxy.position.y = proxyHeight / 2;
    hitProxy.castShadow = false;
    hitProxy.receiveShadow = false;
    hitProxy.userData.noShadowCast = true;
    root.add(hitProxy);

    hitMeshes.push(card, hitProxy, hoverRing, baseDisc);

    if (awaitingSpriteLoad && obj.spritePath) {
      const applyLoadedTexture = (loadedTex: THREE.Texture) => {
        if (!root.parent || root.userData.uses3DModel) return;
        if (placeholderTex) placeholderTex.dispose();
        spriteMat.map = loadedTex;
        spriteMat.needsUpdate = true;

        const metrics = measureSpriteVisibleMetrics(loadedTex.image);
        if (metrics.width > 0 && metrics.height > 0) {
          fitSpriteCardToTargetHeight(card, loadedTex.image, CHAR_HEIGHT);
        }

        if (card.customDepthMaterial) {
          card.customDepthMaterial.dispose();
        }
        card.customDepthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: loadedTex,
          alphaTest: 0.35,
        });

        card.visible = true;
        contactShadow.visible = true;
        hoverRing.visible = true;
        baseDisc.visible = false;
        onLoadedTexture?.();
      };

      const applyFallbackPlaceholder = () => {
        if (!root.parent) return;
        const fallbackTex = createPlaceholderSpriteTexture(obj.name, colorHex, 'Esamina');
        spriteMat.map = fallbackTex;
        spriteMat.needsUpdate = true;
        card.visible = true;
        contactShadow.visible = true;
        hoverRing.visible = true;
        baseDisc.visible = true;
        onLoadedTexture?.();
      };

      if (typeof Image !== 'undefined') {
        void preloadSpriteImage(obj.spritePath).then((img) => {
          if (!root.parent) return;
          if (!img) {
            applyFallbackPlaceholder();
            return;
          }
          let loadedTex = spriteTextureCache?.get(obj.spritePath!) ?? null;
          if (!loadedTex) {
            loadedTex = new THREE.Texture(img);
            configureSpriteTexture(loadedTex);
            spriteTextureCache?.set(obj.spritePath!, loadedTex);
          }
          applyLoadedTexture(loadedTex);
        });
      } else {
        const loader = new THREE.TextureLoader();
        loader.load(
          `/${obj.spritePath}`,
          (loadedTex) => {
            configureSpriteTexture(loadedTex);
            spriteTextureCache?.set(obj.spritePath!, loadedTex);
            applyLoadedTexture(loadedTex);
          },
          undefined,
          applyFallbackPlaceholder
        );
      }
    }

    // Usa il modello 3D procedurale unificato dello Studio quando applicato dall'utente
    // oppure quando manca il file .glb statico (coprendo così tutti i 13 personaggi canonici)
    let mountedProceduralStudio = false;
    if (shouldUseProceduralStudio) {
      const builtStudio = buildUnifiedGameCharacter3D(charLookupKey, CHAR_HEIGHT, maxAnisotropy);
      if (builtStudio) {
        mountedProceduralStudio = true;
        billboardGroup.visible = false;
        baseDisc.visible = false;
        contactShadow.visible = true;
        hoverRing.visible = true;
        builtStudio.group.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.userData.interaction = root.userData.interaction;
            mesh.userData.sharedModelResource = true;
            hitMeshes.push(mesh);
          }
        });
        root.add(builtStudio.group);
        root.userData.uses3DModel = true;
        root.userData.usesStudio3DModel = true;
        root.userData.animationMixer = builtStudio.mixer;
        root.userData.disposeStudioModel = builtStudio.dispose;
        root.userData.modelPath = `studio-3d://${builtStudio.studioId}`;
      }
    }

    // Se non è stato montato un modello procedurale ed esiste il modello 3D statico .glb lo carica
    if (!mountedProceduralStudio && expectedModel && hasConfigured3DModel) {
      billboardGroup.visible = false;
      baseDisc.visible = false;
      void loadNormalizedCharacterModel(expectedModel, CHAR_HEIGHT).then((modelGroup) => {
        if (!root.parent) return;
        if (!modelGroup) {
          // Ripiego automatico allo sprite se il caricamento del modello fallisce
          billboardGroup.visible = true;
          card.visible = Boolean(initialTex);
          baseDisc.visible = !initialTex;
          contactShadow.visible = true;
          hoverRing.visible = true;
          onLoadedTexture?.();
          return;
        }
        // Monta il modello 3D rivolto verso il centro (root.rotation.y)
        billboardGroup.visible = false;
        baseDisc.visible = false;
        contactShadow.visible = true;
        hoverRing.visible = true;
        modelGroup.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.userData.interaction = root.userData.interaction;
            hitMeshes.push(mesh);
          }
        });
        root.add(modelGroup);
        root.userData.uses3DModel = true;
        root.userData.modelPath = `assets/models/${expectedModel}`;
        onLoadedTexture?.();
      });
    }
  } else {
    const built = buildCompositeMeshObject(
      obj.meshVariant || 'runic_stele',
      palette.accent,
      objectState,
      obj.id,
      maxAnisotropy
    );
    root.add(built.group);
    emissiveMaterials.push(...built.emissiveMaterials);

    // Ombra di contatto morbida a terra per legare l'oggetto 3D al suolo (CircleGeometry compatibile coi test)
    const contactRadius = obj.meshVariant === 'pickup_item' ? 0.92 : 1.32;
    const objContactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(contactRadius, 20),
      new THREE.MeshBasicMaterial({
        map: getSoftContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.64,
      })
    );
    objContactShadow.name = 'object_contact_shadow';
    objContactShadow.userData.noShadowCast = true;
    objContactShadow.userData.isContactShadow = true;
    objContactShadow.rotation.x = -Math.PI / 2;
    objContactShadow.position.y = 0.015;
    root.add(objContactShadow);

    if (obj.meshVariant === 'pickup_item') {
      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.9, 1.4),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
          colorWrite: false,
        })
      );
      hitProxy.position.y = 0.95;
      hitProxy.castShadow = false;
      hitProxy.receiveShadow = false;
      hitProxy.userData.noShadowCast = true;
      root.add(hitProxy);
    } else {
      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.35, 1.4),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
          colorWrite: false,
        })
      );
      hitProxy.position.y = 1.18;
      hitProxy.castShadow = false;
      hitProxy.receiveShadow = false;
      hitProxy.userData.noShadowCast = true;
      root.add(hitProxy);
    }

    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !mesh.userData.isContactShadow && !mesh.userData.isAo) {
        hitMeshes.push(mesh);
      }
    });
  }

  const metadata: InteractionMetadata = {
    kind: 'object',
    id: obj.id,
    name: obj.name,
    description: obj.description,
  };

  root.userData.interaction = metadata;
  for (const mesh of hitMeshes) {
    mesh.userData.interaction = metadata;
  }

  const baseEmissives = emissiveMaterials.map((m) => m.emissiveIntensity);

  return {
    group: root,
    hitMeshes,
    metadata,
    worldAnchor: new THREE.Vector3(
      obj.position[0],
      obj.position[1] + (obj.meshVariant === 'pickup_item' ? 0.75 : 1.4),
      obj.position[2]
    ),
    topWorldAnchor: new THREE.Vector3(
      obj.position[0],
      obj.position[1] +
        (obj.kind === 'sprite_character'
          ? computedCharHeight + 0.17
          : obj.meshVariant === 'pickup_item'
          ? 1.55
          : 2.85),
      obj.position[2]
    ),
    emissiveMaterials,
    baseEmissives,
    billboardTarget,
  };
}

function createExitHoverArrowGroup(glowColor: number): {
  group: THREE.Group;
  arrowMat: THREE.MeshStandardMaterial;
} {
  const arrowGroup = new THREE.Group();
  arrowGroup.name = 'exit_hover_arrow';

  // Freccia tridimensionale smussata rivolta verso l'uscita, visibile solo su hover/touch
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.34);
  shape.lineTo(0.32, 0.04);
  shape.lineTo(0.13, 0.04);
  shape.lineTo(0.13, 0.36);
  shape.lineTo(-0.13, 0.36);
  shape.lineTo(-0.13, 0.04);
  shape.lineTo(-0.32, 0.04);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  extrudeGeo.center();

  const arrowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.35,
  });

  const arrowMesh = new THREE.Mesh(extrudeGeo, arrowMat);
  arrowMesh.castShadow = false;
  arrowMesh.receiveShadow = false;
  arrowMesh.userData.noShadowCast = true;
  arrowGroup.userData.noShadowCast = true;
  arrowGroup.add(arrowMesh);
  arrowGroup.visible = false;

  return { group: arrowGroup, arrowMat };
}

export function buildInteractiveExit(
  exit: SceneExitData,
  theme: EnvironmentTheme,
  placeId?: string
): InteractiveRegistration {
  const spec = placeId ? getPlaceVisualSpec(placeId) : null;
  const fallbackPalette = getThemePalette(theme);
  const palette = spec
    ? {
        ...fallbackPalette,
        stoneLight: spec.palette.stoneLight,
        stoneMid: spec.palette.stoneMid,
        stoneDark: spec.palette.stoneDark,
        accent: spec.palette.accentColor,
      }
    : fallbackPalette;
  const root = new THREE.Group();
  root.name = `exit_${exit.id}`;
  root.position.set(exit.position[0], exit.position[1], exit.position[2]);
  root.rotation.y = exit.rotationY ?? 0;

  const stoneTex = createNonUniformWallTexture(
    palette.stoneLight,
    `exit:stone:${exit.id}`,
    1,
    1,
    4
  );
  const stoneMidTex = createNonUniformWallTexture(
    palette.stoneMid,
    `exit:mid:${exit.id}`,
    1,
    1,
    4
  );
  const trimTex = createNonUniformWallTexture(
    palette.stoneDark,
    `exit:trim:${exit.id}`,
    1,
    1,
    4
  );

  const stoneMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(palette.stoneLight, `${exit.id}:l`, 0.03),
    map: stoneTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const stoneMidMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(palette.stoneMid, `${exit.id}:m`, 0.03),
    map: stoneMidTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: tonalVariant(palette.stoneDark, `${exit.id}:d`, 0.03),
    map: trimTex,
    roughness: 0.88,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x784421,
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4b2c17,
    roughness: 0.92,
    metalness: 0.03,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x7c6544,
    roughness: 0.95,
    metalness: 0.0,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: spec?.palette.foliageBaseColor ?? 0x3b693c,
    roughness: 0.92,
    flatShading: true,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xc2a36b,
    roughness: 0.9,
    metalness: 0.02,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.32,
    metalness: 0.78,
  });

  const isPlacePortal = Boolean(exit.targetPlaceId);
  const glowColor = isPlacePortal ? 0x38bdf8 : 0xf59e0b;
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.3,
  });

  const style: ExitStyle = exit.style;

  // Ombra di contatto morbida alla base di ogni struttura per ancorarla al terreno senza sospensione
  const contactShadowTex = getSoftContactShadowTexture();
  const shadowSizeX = style === 'arch' || style === 'door' ? 5.6 : style === 'steps' ? 4.4 : 3.8;
  const shadowSizeZ = style === 'steps' ? 4.8 : style === 'boat' ? 5.6 : 3.4;
  const exitContactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSizeX, shadowSizeZ),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  exitContactShadow.name = 'exit_contact_shadow';
  exitContactShadow.userData.noShadowCast = true;
  exitContactShadow.userData.isContactShadow = true;
  exitContactShadow.rotation.x = -Math.PI / 2;
  exitContactShadow.position.set(0, 0.014, style === 'steps' ? -0.25 : 0);
  root.add(exitContactShadow);

  if (style === 'arch' || style === 'door') {
    // Basamento continuo appoggiato sul terreno + soglia scolpita con fascia guida
    const foundationApron = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(5.15, 0.14, 1.75), 14.1, 0.025, 0.01),
      stoneMidMat
    );
    foundationApron.position.set(0, 0.03, -0.05);
    const thresholdBase = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(2.95, 0.16, 1.38), 14.2, 0.018, 0.008),
      trimMat
    );
    thresholdBase.position.set(0, 0.08, 0);
    const thresholdInset = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 1.05), glowMat);
    thresholdInset.position.set(0, 0.17, 0);
    thresholdInset.userData.noShadowCast = true;

    // Basamenti e stipiti sagomati
    const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 0.78), trimMat);
    leftBase.position.set(-1.18, 0.28, 0);
    const rightBase = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 0.78), trimMat);
    rightBase.position.set(1.18, 0.28, 0);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.75, 0.56), stoneMat);
    leftPillar.position.set(-1.18, 1.78, 0);
    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.75, 0.56), stoneMat);
    rightPillar.position.set(1.18, 1.78, 0);

    // Architrave e chiave di volta
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.46, 0.78), trimMat);
    lintel.position.set(0, 3.35, 0);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.18, 0.92), stoneMat);
    cornice.position.set(0, 3.65, 0);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.88), brassMat);
    keystone.position.set(0, 3.38, 0);

    // Ali architettoniche laterali (muro, siepe o terrapieno) per non lasciare mai porte o archi isolati
    const wingWalls = new THREE.Group();
    wingWalls.name = 'exit_integrated_flank_walls';
    const isHedgeOrForest = theme === 'garden_arches' || theme === 'forest_grove';
    const isCliffOrHarbor =
      theme === 'cliff_overlook' ||
      theme === 'coastal_ruins' ||
      theme === 'harbor_pier' ||
      theme === 'lighthouse_peak';

    for (const side of [-1, 1] as const) {
      const wingPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.34, 0.98), trimMat);
      wingPlinth.position.set(side * 2.82, 0.14, -0.05);
      wingWalls.add(wingPlinth);

      if (isHedgeOrForest) {
        // Passaggio nel bosco/giardino: siepi alte continue e massi tra gli alberi
        const lowWall = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.62, 0.68), stoneMidMat);
        lowWall.position.set(side * 2.78, 0.48, -0.05);
        const hedgeBody = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.42, 0.78), mossMat);
        hedgeBody.position.set(side * 2.78, 1.5, -0.05);
        const hedgeTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mossMat);
        hedgeTop.position.set(side * 2.22, 2.22, -0.05);
        hedgeTop.scale.set(1.45, 0.7, 0.92);
        const hedgeTopOuter = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), mossMat);
        hedgeTopOuter.position.set(side * 3.55, 1.98, -0.08);
        hedgeTopOuter.scale.set(1.4, 0.78, 0.96);
        const endPier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.85, 0.7), stoneMat);
        endPier.position.set(side * 4.18, 0.92, -0.05);
        const berm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), dirtMat);
        berm.position.set(side * 4.12, 0.25, -0.22);
        berm.scale.set(1.4, 0.62, 1.15);
        wingWalls.add(lowWall, hedgeBody, hedgeTop, hedgeTopOuter, endPier, berm);
      } else if (isCliffOrHarbor) {
        // Bastione costiero o terrapieno in pietra scura con contrafforte e sperone roccioso
        const wingWall = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.2, 0.8), stoneMidMat);
        wingWall.position.set(side * 2.76, 1.22, -0.05);
        const wallCap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 0.94), trimMat);
        wallCap.position.set(side * 2.76, 2.4, -0.05);
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.65, 1.16), trimMat);
        buttress.position.set(side * 2.8, 0.82, -0.05);
        const berm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 0), dirtMat);
        berm.position.set(side * 4.1, 0.34, -0.18);
        berm.scale.set(1.45, 0.78, 1.2);
        wingWalls.add(wingWall, wallCap, buttress, berm);
      } else {
        // Muro perimetrale di cortile, tempio o villaggio con paraste e zoccolo continuo
        const wingWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.38, 0.64), stoneMat);
        wingWall.position.set(side * 2.78, 1.3, -0.05);
        const midBand = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.16, 0.7), stoneMidMat);
        midBand.position.set(side * 2.78, 1.38, -0.05);
        const wallCap = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.22, 0.78), trimMat);
        wallCap.position.set(side * 2.78, 2.56, -0.05);
        const endPilaster = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.72, 0.78), stoneMidMat);
        endPilaster.position.set(side * 4.15, 1.36, -0.05);
        const spurWall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.55, 2.2), stoneMat);
        spurWall.position.set(side * 4.15, 0.78, -0.95);
        wingWalls.add(wingWall, midBand, wallCap, endPilaster, spurWall);
      }
    }
    wingWalls.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    root.add(wingWalls);

    [
      foundationApron,
      thresholdBase,
      thresholdInset,
      leftBase,
      rightBase,
      leftPillar,
      rightPillar,
      lintel,
      cornice,
      keystone,
    ].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    root.add(
      foundationApron,
      thresholdBase,
      thresholdInset,
      leftBase,
      rightBase,
      leftPillar,
      rightPillar,
      lintel,
      cornice,
      keystone
    );
    // Occlusione ambientale sotto architrave, lungo la giunzione delle ali laterali e agli angoli
    addCompositeAoStrip(root, 2.9, 0.28, 0, 3.06, 0.36, 0, 0.34);
    addCompositeAoStrip(root, 4.9, 0.24, 0, 0.33, 0.44, 0, 0.3);

    if (style === 'door') {
      // Sotto-arco/stipite interno e battente in legno socchiuso con cardini e maniglia in ottone
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 2.86, 0.18), trimMat);
      backFrame.position.set(0, 1.62, -0.24);
      backFrame.castShadow = true;
      backFrame.receiveShadow = true;
      root.add(backFrame);

      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.88, 0.16, 0);
      doorPivot.rotation.y = -0.45;
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.85, 0.14), woodMat);
      doorLeaf.position.set(0.86, 1.44, 0);
      const strapTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.18), ironMat);
      strapTop.position.set(0.74, 2.25, 0);
      const strapBot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.18), ironMat);
      strapBot.position.set(0.74, 0.75, 0);
      const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), brassMat);
      handleRing.position.set(1.45, 1.38, 0.1);
      [doorLeaf, strapTop, strapBot, handleRing].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
      });
      doorPivot.add(doorLeaf, strapTop, strapBot, handleRing);
      root.add(doorPivot);
    } else {
      // Doppio cancello in ferro battuto aperto lungo l'arco
      for (const side of [-1, 1] as const) {
        const gatePivot = new THREE.Group();
        gatePivot.position.set(side * 0.88, 0.16, 0);
        gatePivot.rotation.y = side * 0.52;
        const crossbarTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.08), ironMat);
        crossbarTop.position.set(-side * 0.42, 2.2, 0);
        crossbarTop.castShadow = true;
        crossbarTop.receiveShadow = true;
        const crossbarMid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.08), ironMat);
        crossbarMid.position.set(-side * 0.42, 0.72, 0);
        crossbarMid.castShadow = true;
        crossbarMid.receiveShadow = true;
        gatePivot.add(crossbarTop, crossbarMid);
        for (let barIdx = 0; barIdx < 3; barIdx++) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.45, 6), ironMat);
          bar.position.set(-side * (0.14 + barIdx * 0.28), 1.35, 0);
          bar.castShadow = true;
          bar.receiveShadow = true;
          gatePivot.add(bar);
        }
        root.add(gatePivot);
      }
    }
  } else if (style === 'steps') {
    const isForestStair = theme === 'forest_grove';
    const isWoodRopeGangway =
      theme === 'cliff_overlook' ||
      theme === 'coastal_ruins' ||
      theme === 'harbor_pier' ||
      theme === 'lighthouse_peak';

    const stepsGroup = new THREE.Group();
    stepsGroup.name = isForestStair
      ? 'steps_forest_earth_roots'
      : isWoodRopeGangway
        ? 'steps_cliff_wood_rope'
        : 'steps_temple_stone';

    const riserCount = 5;

    if (isForestStair) {
      // Bosco: gradini incassati nel pendio di terra battuta, tronchetti e radici nodose ai lati
      const slopeBank = new THREE.Mesh(new THREE.BoxGeometry(3.75, 1.08, 3.2), dirtMat);
      slopeBank.position.set(0, 0.34, -0.68);
      slopeBank.rotation.x = 0.26;
      slopeBank.castShadow = true;
      slopeBank.receiveShadow = true;
      stepsGroup.add(slopeBank);

      const upperLanding = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.98, 1.35), dirtMat);
      upperLanding.position.set(0, 0.47, -1.75);
      upperLanding.castShadow = true;
      upperLanding.receiveShadow = true;
      stepsGroup.add(upperLanding);

      for (let s = 0; s < riserCount; s++) {
        const h = 0.16 + s * 0.18;
        const z = 1.15 - s * 0.66;
        // Terriccio compatto del gradino
        const earthStep = new THREE.Mesh(new THREE.BoxGeometry(2.35, h, 0.72), dirtMat);
        earthStep.position.set(0, h / 2 - 0.02, z);
        earthStep.castShadow = true;
        earthStep.receiveShadow = true;
        stepsGroup.add(earthStep);

        // Tronco di contenimento frontale + radice/pietra laterale
        const logRiser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.11, 2.42, 7),
          s % 2 === 0 ? darkWoodMat : woodMat
        );
        logRiser.rotation.z = Math.PI / 2;
        logRiser.position.set(0, h - 0.07, z + 0.33);
        logRiser.castShadow = true;
        logRiser.receiveShadow = true;
        stepsGroup.add(logRiser);
      }

      // Costoni laterali in terra muschiosa e radici nodose intrecciate
      for (const side of [-1, 1] as const) {
        const mossBerm = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 3.55), mossMat);
        mossBerm.position.set(side * 1.48, 0.38, -0.35);
        mossBerm.rotation.x = 0.22;
        mossBerm.castShadow = true;
        mossBerm.receiveShadow = true;
        stepsGroup.add(mossBerm);

        // Radici sporgenti ancorate al terreno e corrimano naturale
        for (let r = 0; r < 3; r++) {
          const rootAnchor = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.16, 0.92, 6),
            darkWoodMat
          );
          rootAnchor.position.set(side * (1.28 + r * 0.12), 0.24 + r * 0.24, 1.25 - r * 0.95);
          rootAnchor.rotation.z = side * -0.45;
          rootAnchor.rotation.x = 0.28;
          rootAnchor.castShadow = true;
          rootAnchor.receiveShadow = true;
          stepsGroup.add(rootAnchor);
        }

        const branchRail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.35, 6), darkWoodMat);
        branchRail.position.set(side * 1.24, 1.02, -0.25);
        branchRail.rotation.x = Math.PI / 2 - 0.24;
        branchRail.castShadow = true;
        stepsGroup.add(branchRail);

        const trailPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.38, 7), darkWoodMat);
        trailPost.position.set(side * 1.26, 0.67, 1.35);
        trailPost.castShadow = true;
        trailPost.receiveShadow = true;
        stepsGroup.add(trailPost);
      }

      const lanternOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
      lanternOrb.position.set(1.26, 1.54, 1.35);
      stepsGroup.add(lanternOrb);
    } else if (isWoodRopeGangway) {
      // Scogliera / Costa / Porto / Faro: passerella inclinata in tavole di legno, pali portanti e corrimano in corda
      const lowerFooting = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.92), trimMat);
      lowerFooting.position.set(0, 0.06, 1.22);
      const upperAbutment = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.15), trimMat);
      upperAbutment.position.set(0, 0.44, -1.75);
      lowerFooting.castShadow = true;
      lowerFooting.receiveShadow = true;
      upperAbutment.castShadow = true;
      upperAbutment.receiveShadow = true;
      stepsGroup.add(lowerFooting, upperAbutment);

      // Cosciali inclinati in legno massiccio
      for (const side of [-1, 1] as const) {
        const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 3.75), darkWoodMat);
        stringer.position.set(side * 1.12, 0.56, -0.24);
        stringer.rotation.x = 0.27;
        stringer.castShadow = true;
        stringer.receiveShadow = true;
        stepsGroup.add(stringer);
      }

      // Gradini in tavole di legno poggiati sui cosciali e su pali verticali a terra
      for (let s = 0; s < riserCount; s++) {
        const yTop = 0.18 + s * 0.21;
        const z = 1.12 - s * 0.66;
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(2.38, 0.11, 0.68),
          s % 2 === 0 ? woodMat : darkWoodMat
        );
        plank.position.set(0, yTop, z);
        plank.castShadow = true;
        plank.receiveShadow = true;
        stepsGroup.add(plank);

        if (s % 2 === 0) {
          for (const side of [-1, 1] as const) {
            const supportPile = new THREE.Mesh(
              new THREE.CylinderGeometry(0.09, 0.11, yTop + 0.08, 7),
              darkWoodMat
            );
            supportPile.position.set(side * 1.02, (yTop - 0.04) / 2, z);
            supportPile.castShadow = true;
            supportPile.receiveShadow = true;
            stepsGroup.add(supportPile);
          }
        }
      }

      // Paletti laterali con corde tese su entrambi i lati della passerella
      for (const side of [-1, 1] as const) {
        const stanchionZs = [1.35, -0.15, -1.65];
        stanchionZs.forEach((sz, idx) => {
          const baseY = idx === 0 ? 0.08 : idx === 1 ? 0.5 : 0.92;
          const postH = 1.12;
          const stanchion = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.095, postH + baseY, 7),
            darkWoodMat
          );
          stanchion.position.set(side * 1.24, (postH + baseY) / 2 - 0.02, sz);
          stanchion.castShadow = true;
          stanchion.receiveShadow = true;
          stepsGroup.add(stanchion);

          const postCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.09, 7), brassMat);
          postCap.position.set(side * 1.24, postH + baseY, sz);
          postCap.castShadow = true;
          postCap.receiveShadow = true;
          stepsGroup.add(postCap);
        });

        // Doppia corda di canapa lungo la passerella
        for (const ropeOffsetY of [0.58, 0.92]) {
          const ropeRail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.036, 3.28, 6),
            ropeMat
          );
          ropeRail.position.set(side * 1.24, ropeOffsetY + 0.36, -0.15);
          ropeRail.rotation.x = Math.PI / 2 - 0.27;
          ropeRail.castShadow = true;
          ropeRail.receiveShadow = true;
          stepsGroup.add(ropeRail);
        }
      }

      const lanternOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
      lanternOrb.position.set(1.24, 1.44, 1.35);
      lanternOrb.castShadow = true;
      stepsGroup.add(lanternOrb);
    } else {
      // Tempio / Cortile / Giardino / Ponte: scalinata in pietra incassata in un terrapieno e muro di sostegno
      const retainingBank = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(4.15, 1.02, 2.25), 15.1, 0.028, 0.014),
        stoneMidMat
      );
      retainingBank.position.set(0, 0.49, -1.25);
      retainingBank.castShadow = true;
      retainingBank.receiveShadow = true;
      stepsGroup.add(retainingBank);

      const lowerApron = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.08, 1.1), stoneMidMat);
      lowerApron.position.set(0, 0.02, 1.22);
      lowerApron.receiveShadow = true;
      stepsGroup.add(lowerApron);

      for (let s = 0; s < riserCount; s++) {
        const h = 0.2 + s * 0.19 + ((s % 2) - 0.5) * 0.012;
        const z = 1.15 - s * 0.68;
        const stepMat = s % 2 === 0 ? stoneMat : trimMat;
        const stepMesh = new THREE.Mesh(
          jitterLowPolyStoneGeometry(
            new THREE.BoxGeometry(2.38 + (s % 2 === 0 ? 0.04 : -0.03), h, 0.74),
            16 + s * 1.1,
            0.02,
            0.012
          ),
          stepMat
        );
        stepMesh.position.set(((s % 2) - 0.5) * 0.018, h / 2 - 0.02, z);
        stepMesh.rotation.z = ((s % 2) - 0.5) * 0.009;
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        stepsGroup.add(stepMesh);
        addCompositeAoStrip(stepsGroup, 2.34, 0.12, 0, h - 0.05, z + 0.37, 0, 0.26);
      }

      for (const side of [-1, 1] as const) {
        const wingButtress = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.08, 1.35), trimMat);
        wingButtress.position.set(side * 1.72, 0.52, -1.35);
        wingButtress.castShadow = true;
        wingButtress.receiveShadow = true;
        stepsGroup.add(wingButtress);

        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.88, 3.5), trimMat);
        cheek.position.set(side * 1.28, 0.56, -0.2);
        cheek.rotation.x = 0.24;
        cheek.castShadow = true;
        cheek.receiveShadow = true;
        stepsGroup.add(cheek);

        const newel = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.38, 1.48, 0.38), 18 + side, 0.016, 0.01),
          stoneMat
        );
        newel.position.set(side * 1.28, 0.72, 1.35);
        newel.castShadow = true;
        newel.receiveShadow = true;
        stepsGroup.add(newel);
      }

      const lanternOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
      lanternOrb.position.set(1.28, 1.66, 1.35);
      lanternOrb.castShadow = true;
      stepsGroup.add(lanternOrb);
    }

    root.add(stepsGroup);
  } else if (style === 'boat') {
    // Molo/pontile in legno su palafitte che entra in acqua con rampa a terra, bitte, cime e barca ormeggiata
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 5.4), woodMat);
    pierDeck.name = 'wooden_pier_deck';
    pierDeck.position.set(-0.2, 0.28, -0.65);
    pierDeck.castShadow = true;
    pierDeck.receiveShadow = true;
    root.add(pierDeck);

    // Rampa di accesso verso la banchina (+Z)
    const shoreRamp = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 1.35), woodMat);
    shoreRamp.position.set(-0.2, 0.18, 2.35);
    shoreRamp.rotation.x = 0.14;
    shoreRamp.castShadow = true;
    shoreRamp.receiveShadow = true;
    root.add(shoreRamp);

    for (let p = 0; p < 7; p++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.56), p % 2 === 0 ? woodMat : trimMat);
      plank.position.set(-0.2, 0.38, 1.65 - p * 0.78);
      plank.castShadow = true;
      plank.receiveShadow = true;
      root.add(plank);
    }

    // Pali portanti che scendono in profondità nell'acqua
    const pilingCoords: Array<[number, number]> = [
      [-1.28, 1.35],
      [0.88, 1.35],
      [-1.28, -0.65],
      [0.88, -0.65],
      [-1.28, -2.85],
      [0.88, -2.85],
    ];
    for (const [px, pz] of pilingCoords) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.15, 8), darkWoodMat);
      pile.position.set(px, -0.1, pz);
      pile.castShadow = true;
      pile.receiveShadow = true;
      root.add(pile);

      // Bitte decorative sulla sommità dei pali esterni
      if (pz < 0 || px > 0) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.08, 8), brassMat);
        cap.position.set(px, 0.98, pz);
        root.add(cap);
      }
    }

    // Barca ormeggiata in acqua lungo il pontile
    const boatGroup = new THREE.Group();
    boatGroup.name = 'moored_boat';
    boatGroup.position.set(1.62, -0.18, -1.35);
    boatGroup.rotation.y = 0.16;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.52, 2.65), woodMat);
    hull.position.set(0, 0.24, 0);
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 2.7), darkWoodMat);
    gunwale.position.set(0, 0.52, 0);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.95, 4), woodMat);
    prow.rotation.x = -Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.3, -1.7);
    const thwart1 = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.28), trimMat);
    thwart1.position.set(0, 0.52, -0.35);
    const thwart2 = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.28), trimMat);
    thwart2.position.set(0, 0.52, 0.55);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.85, 8), darkWoodMat);
    mast.position.set(0, 1.18, -0.2);
    const boatLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    boatLantern.position.set(0, 2.2, -0.2);

    // Anello di increspatura d'acqua attorno allo scafo
    const rippleRing = new THREE.Mesh(
      new THREE.RingGeometry(1.28, 1.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.scale.set(0.68, 1.25, 1);
    rippleRing.position.set(0, -0.02, -0.15);
    rippleRing.userData.noShadowCast = true;

    [hull, gunwale, prow, thwart1, thwart2, mast, boatLantern].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    boatGroup.add(hull, gunwale, prow, thwart1, thwart2, mast, boatLantern, rippleRing);
    root.add(boatGroup);

    // Cime di ormeggio tese tra le bitte del pontile e la barca
    for (const [rz] of [[-0.65], [-2.55]]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), ropeMat);
      rope.rotation.z = Math.PI / 2;
      rope.rotation.y = 0.25;
      rope.position.set(1.06, 0.56, rz);
      rope.castShadow = true;
      root.add(rope);
    }
  } else {
    // path: sentiero in terra e lastre di pietra che sfuma senza stacchi nel prolungamento verso l'orizzonte
    const smoothDirtMat = dirtMat.clone();
    smoothDirtMat.polygonOffset = true;
    smoothDirtMat.polygonOffsetFactor = -1;
    smoothDirtMat.polygonOffsetUnits = -1;
    const trailEntry = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.032, 4.6), smoothDirtMat);
    trailEntry.position.set(0, 0.015, -0.5);
    trailEntry.receiveShadow = true;
    const trailMid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.028, 4.4), smoothDirtMat);
    trailMid.position.set(0, 0.014, -4.5);
    trailMid.receiveShadow = true;
    const trailOut = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.026, 4.2), smoothDirtMat);
    trailOut.position.set(0, 0.013, -8.3);
    trailOut.receiveShadow = true;
    root.add(trailEntry, trailMid, trailOut);

    const paverPositions: Array<[number, number, number]> = [
      [0.0, 1.0, 1.05],
      [-0.22, -0.35, 0.96],
      [0.18, -1.75, 0.92],
      [-0.14, -3.2, 0.85],
      [0.14, -4.65, 0.78],
      [-0.08, -6.1, 0.7],
      [0.1, -7.6, 0.62],
      [-0.08, -9.2, 0.56],
    ];
    for (const [idx, [sx, sz, sScale]] of paverPositions.entries()) {
      const slab = new THREE.Mesh(
        jitterLowPolyStoneGeometry(
          new THREE.CylinderGeometry(0.68 * sScale, 0.78 * sScale, 0.075, 7),
          19.1 + idx,
          0.055,
          0.009
        ),
        stoneMat
      );
      slab.position.set(sx, 0.044, sz);
      slab.scale.set(1.2, 1, 0.88);
      slab.rotation.y = (idx % 3 - 1) * 0.18;
      slab.receiveShadow = true;
      root.add(slab);
    }

    // Pietre di margine lungo l'imbocco del sentiero
    const curbPositions: Array<[number, number]> = [
      [-1.08, 0.7],
      [1.08, 0.7],
      [-1.02, -1.4],
      [1.02, -1.4],
      [-0.96, -3.5],
      [0.96, -3.5],
      [-0.88, -5.6],
      [0.88, -5.6],
    ];
    for (const [idx, [cx, cz]] of curbPositions.entries()) {
      const curb = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.DodecahedronGeometry(0.24, 0), 21.1 + idx, 0.035, 0.015),
        trimMat
      );
      curb.position.set(cx, 0.13, cz);
      curb.scale.set(1.1, 0.62, 1.2);
      curb.rotation.set((idx % 2 - 0.5) * 0.08, idx * 0.9, ((idx + 1) % 2 - 0.5) * 0.08);
      curb.castShadow = true;
      curb.receiveShadow = true;
      root.add(curb);
    }

    // Palo segnavia all'imbocco del sentiero con braccio direzionale
    const waypost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.95, 0.32), woodMat);
    waypost.position.set(1.22, 0.98, 0.45);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.72), trimMat);
    arm.position.set(1.22, 1.72, 0.15);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glowMat);
    lantern.position.set(1.22, 2.18, 0.45);
    [waypost, arm, lantern].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    root.add(waypost, arm, lantern);
  }

  // Gruppo freccia 3D visibile solo su hover/touch (billboard orientato verso camera, nessuna etichetta fissa in 3D)
  const signGroup = new THREE.Group();
  signGroup.name = `exit_sign_${exit.id}`;
  signGroup.position.set(0, style === 'arch' || style === 'door' ? 3.85 : 2.65, 0);

  const hoverArrow = createExitHoverArrowGroup(glowColor);
  hoverArrow.group.position.set(0, 0, 0.04);
  signGroup.add(hoverArrow.group);
  root.add(signGroup);

  // Volume di collisione ampio per facilitare clic e tocco su scale, sentieri, archi, porte e moli
  const hitBoxHeight = style === 'arch' || style === 'door' ? 3.8 : 3.05;
  const hitBoxWidth = style === 'steps' ? 3.45 : 3.1;
  const hitBoxDepth = style === 'steps' ? 3.45 : 2.8;
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(hitBoxWidth, hitBoxHeight, hitBoxDepth),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    })
  );
  hitProxy.position.set(0, hitBoxHeight / 2, style === 'steps' ? 0.25 : 0);
  hitProxy.castShadow = false;
  hitProxy.receiveShadow = false;
  hitProxy.userData.noShadowCast = true;
  root.add(hitProxy);

  const hitMeshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.isContactShadow && !mesh.userData.isAo) {
      hitMeshes.push(mesh);
    }
  });

  const metadata: InteractionMetadata = {
    kind: 'exit',
    id: exit.id,
    name: exit.label,
    description: exit.description,
    exitStyle: exit.style,
    targetPlaceId: exit.targetPlaceId,
    targetViewpointId: exit.targetViewpointId,
  };

  for (const mesh of hitMeshes) {
    mesh.userData.interaction = metadata;
  }

  return {
    group: root,
    hitMeshes,
    metadata,
    worldAnchor: new THREE.Vector3(exit.position[0], exit.position[1] + 1.25, exit.position[2]),
    topWorldAnchor: new THREE.Vector3(
      exit.position[0],
      exit.position[1] + (style === 'arch' || style === 'door' ? 3.65 : 2.45),
      exit.position[2]
    ),
    emissiveMaterials: [glowMat, hoverArrow.arrowMat],
    baseEmissives: [glowMat.emissiveIntensity, hoverArrow.arrowMat.emissiveIntensity],
    billboardTarget: signGroup,
    hoverArrowTarget: hoverArrow.group,
  };
}
