import * as THREE from 'three';
import { buildCharacterAnimations, type PropHoldStyle } from './animations';
import { canCharacterHaveBeard, isFaceShadowActive } from '../data/characters';
import {
  addSignatureProp,
  buildCharacterModelV1,
  computeStats,
  type BuiltCharacter,
} from './characterBuilderV1';
import { createCharacterMaterials, type CharacterMaterialSet } from './materials';
import {
  adjustCloakOverStraps,
  attachAnatomicalAnchors,
  collectMeshes,
  createRibbonStrapGeometry,
  measureBackSurfaceZ,
  resolveDressingConfig,
  wrapCurvePointsOutsideMeshes,
} from './dressingSystem';
import type {
  CharacterCustomization,
  CharacterProfile,
  QualityLevel,
} from '../types/character';

export type { BuiltCharacter };

interface QualityConfig {
  headRad: number;
  headRings: number;
  earSegs: number;
  earTub: number;
  eyeSegs: number;
  noseSegs: number;
  browTub: number;
  browRad: number;
  hairTub: number;
  hairRad: number;
  hairCapSegs: number;
  hairStrandCount: number;
  bodyRad: number;
  bodyRings: number;
  limbRad: number;
  limbRings: number;
  fingerRad: number;
  fingerSphere: number;
  clothU: number;
  clothV: number;
  propScale: number;
}

const QUALITY_CONFIGS: Record<QualityLevel, QualityConfig> = {
  standard: {
    headRad: 12,
    headRings: 7,
    earSegs: 6,
    earTub: 4,
    eyeSegs: 6,
    noseSegs: 6,
    browTub: 6,
    browRad: 4,
    hairTub: 6,
    hairRad: 4,
    hairCapSegs: 9,
    hairStrandCount: 5,
    bodyRad: 11,
    bodyRings: 5,
    limbRad: 6,
    limbRings: 4,
    fingerRad: 4,
    fingerSphere: 3,
    clothU: 9,
    clothV: 4,
    propScale: 0.9,
  },
  high: {
    headRad: 26,
    headRings: 15,
    earSegs: 11,
    earTub: 7,
    eyeSegs: 12,
    noseSegs: 11,
    browTub: 11,
    browRad: 6,
    hairTub: 10,
    hairRad: 5,
    hairCapSegs: 14,
    hairStrandCount: 8,
    bodyRad: 18,
    bodyRings: 10,
    limbRad: 11,
    limbRings: 7,
    fingerRad: 6,
    fingerSphere: 4,
    clothU: 16,
    clothV: 8,
    propScale: 1.2,
  },
  ultra: {
    headRad: 34,
    headRings: 20,
    earSegs: 14,
    earTub: 9,
    eyeSegs: 15,
    noseSegs: 14,
    browTub: 14,
    browRad: 8,
    hairTub: 13,
    hairRad: 7,
    hairCapSegs: 18,
    hairStrandCount: 11,
    bodyRad: 24,
    bodyRings: 13,
    limbRad: 14,
    limbRings: 9,
    fingerRad: 8,
    fingerSphere: 6,
    clothU: 22,
    clothV: 11,
    propScale: 1.6,
  },
};

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function sampleSplinePoints(ctrl: Array<[number, number]>, steps: number): THREE.Vector2[] {
  const curve = new THREE.SplineCurve(ctrl.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(steps).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
}

function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegs: number,
  radialSegs: number,
  radiusFn: (t: number) => number,
  capEnds = true,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const r = Math.max(0.0002, radiusFn(t));
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = pt.x + r * (cos * n.x + sin * b.x);
      const vy = pt.y + r * (cos * n.y + sin * b.y);
      const vz = pt.z + r * (cos * n.z + sin * b.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegs);
    }
  }

  const row = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * row + j;
      const c = (i + 1) * row + j;
      const d = (i + 1) * row + (j + 1);
      const e = i * row + (j + 1);
      indices.push(a, c, e, c, d, e);
    }
  }

  if (capEnds) {
    const startCenter = curve.getPointAt(0);
    const startIdx = positions.length / 3;
    positions.push(startCenter.x, startCenter.y, startCenter.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(startIdx, j + 1, j);
    }
    const endCenter = curve.getPointAt(1);
    const endIdx = positions.length / 3;
    positions.push(endCenter.x, endCenter.y, endCenter.z);
    uvs.push(1, 0.5);
    const base = tubularSegs * row;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(endIdx, base + j, base + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedHeadV2(feminine: boolean, q: QualityConfig): THREE.BufferGeometry {
  const w = feminine ? 0.93 : 1.01;
  const jaw = feminine ? 0.67 : 0.84;
  const chinW = feminine ? 0.034 : 0.05;
  const profilePts = sampleSplinePoints(
    [
      [0.0, -0.148],
      [chinW, -0.138],
      [0.095 * jaw, -0.098],
      [0.128 * w, -0.038],
      [0.144 * w, 0.028],
      [0.146 * w, 0.096],
      [0.124 * w, 0.148],
      [0.072 * w, 0.178],
      [0.0, 0.188],
    ],
    q.headRings,
  );
  const geo = new THREE.LatheGeometry(profilePts, q.headRad);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const frontMask = z > 0 ? Math.min(1, z / 0.12) : 0;
    // Cranial depth front-to-back
    z *= 1.06;
    // Refined jaw & chin taper on front lower face
    if (y < -0.018) {
      const t = Math.min(1, (-0.018 - y) / 0.13);
      x *= 1 - t * (feminine ? 0.14 : 0.065);
      if (z > 0) {
        const chinCurve = Math.exp(-Math.pow(x / 0.045, 2));
        z += t * (feminine ? 0.014 : 0.016) * (0.45 + 0.55 * chinCurve);
      }
    }
    // Softer temple narrowing above cheekbones for organic oval silhouette
    if (frontMask > 0.15 && y > 0.065 && y < 0.145) {
      const temple = Math.exp(-Math.pow((y - 0.1) / 0.036, 2));
      const sideMask = Math.min(1, Math.abs(x) / 0.1);
      x *= 1 - temple * sideMask * 0.045;
    }
    // Sculpted eye socket recession so almond eyes nest naturally inside the face
    const eyeY = 0.036;
    for (const side of [-1, 1]) {
      const dx = x - side * 0.052;
      const dy = y - eyeY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (frontMask > 0.22 && dist < 0.046) {
        const s = Math.cos((dist / 0.046) * (Math.PI / 2));
        z -= s * s * 0.018 * frontMask;
      }
    }
    // Cheekbone lift and soft apple fullness
    if (frontMask > 0.2 && y > -0.04 && y < 0.028) {
      const cheek = Math.exp(-Math.pow((Math.abs(x) - 0.074) / 0.034, 2));
      const yFade = Math.exp(-Math.pow((y + 0.006) / 0.026, 2));
      z += cheek * yFade * (feminine ? 0.015 : 0.011) * frontMask;
    }
    // Soft brow ridge
    if (frontMask > 0.3 && y > 0.058 && y < 0.094) {
      const b = Math.exp(-Math.pow((y - 0.074) / 0.015, 2));
      z += b * (feminine ? 0.0065 : 0.0125) * frontMask * Math.max(0, 1 - Math.abs(x) / 0.11);
    }
    // Delicate nasolabial muzzle curve supporting upper lip
    if (frontMask > 0.35 && y > -0.088 && y < -0.026) {
      const muzzle = Math.exp(-Math.pow((y + 0.055) / 0.024, 2));
      const center = Math.exp(-Math.pow(x / 0.048, 2));
      z += muzzle * center * 0.0065 * frontMask;
    }
    // Slight occiput roundness at back of skull
    if (z < 0 && y > 0.01 && y < 0.14) {
      const back = Math.exp(-Math.pow((y - 0.068) / 0.065, 2));
      z -= back * 0.014;
    }

    pos.setXYZ(i, x * 0.96, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTorsoV2(build: number, feminine: boolean, q: QualityConfig): THREE.BufferGeometry {
  const chestW = (feminine ? 0.215 : 0.245) * build;
  const waistW = (feminine ? 0.148 : 0.188) * build;
  const hipW = (feminine ? 0.205 : 0.195) * build;
  const shoulderW = (feminine ? 0.225 : 0.258) * build;

  const profilePts = sampleSplinePoints(
    [
      [0.0, -0.06],
      [hipW * 0.92, -0.03],
      [waistW, 0.08],
      [waistW * 1.05, 0.16],
      [chestW, 0.29],
      [shoulderW, 0.39],
      [0.14 * build, 0.44],
      [0.0, 0.445],
    ],
    q.bodyRings,
  );
  const geo = new THREE.LatheGeometry(profilePts, q.bodyRad);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i) * (feminine ? 0.72 : 0.75);
    // Subtle chest fullness in front
    if (z > 0 && y > 0.2 && y < 0.38) {
      const bust = Math.exp(-Math.pow((y - 0.29) / 0.085, 2));
      const cFade = Math.max(0, 1 - Math.abs(x) / (chestW * 0.95));
      z += bust * cFade * (feminine ? 0.042 : 0.024);
    }
    // Slight lumbar curve in back
    if (z < 0 && y > 0.04 && y < 0.22) {
      const curve = Math.exp(-Math.pow((y - 0.12) / 0.075, 2));
      z += curve * 0.018;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createPleatedClothShell(
  topR: number,
  botR: number,
  height: number,
  arcStart: number,
  arcLen: number,
  pleatCount: number,
  pleatAmp: number,
  uSegs: number,
  vSegs: number,
  zScale = 1,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const y = -v * height;
    const baseR = THREE.MathUtils.lerp(topR, botR, Math.pow(v, 0.92));
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = arcStart + u * arcLen;
      const fold = Math.sin(u * Math.PI * 2 * pleatCount) * pleatAmp * (0.25 + 0.75 * v);
      const flare = Math.sin(u * Math.PI) * 0.03 * v;
      const r = baseR + fold + flare;
      const x = Math.sin(theta) * r;
      const z = Math.cos(theta) * r * zScale;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDeepDoubleHood(
  outerMat: THREE.Material,
  innerVoidMat: THREE.Material,
  trimMat: THREE.Material,
  q: QualityConfig,
  enrichHidden = false,
  openForShadowFace = false,
): THREE.Group {
  const hood = new THREE.Group();
  hood.name = openForShadowFace ? 'viandante_deep_hood' : 'aurel_deep_hood';

  // Outer sculpted medieval hood shell extending forward (or framing face in penombra when openForShadowFace)
  const uSegs = Math.max(enrichHidden ? 30 : 20, q.clothU + (enrichHidden ? 24 : 6));
  const vSegs = Math.max(enrichHidden ? 18 : 12, q.clothV + (enrichHidden ? 16 : 4));
  const outerGeo = new THREE.BufferGeometry();
  const outerPos: number[] = [];
  const outerUv: number[] = [];
  const outerIdx: number[] = [];

  const frontZ = openForShadowFace ? 0.228 : 0.24;
  const frontY = openForShadowFace ? 0.024 : 0.02;
  const frontRx = openForShadowFace ? 0.186 : 0.205;
  const frontRy = openForShadowFace ? 0.222 : 0.245;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = front opening rim, 1 = deep rear point
    const zBase = THREE.MathUtils.lerp(frontZ, -0.34, v);
    const yCenter = THREE.MathUtils.lerp(frontY, 0.145, Math.sin(v * Math.PI * 0.72));
    const rx = THREE.MathUtils.lerp(frontRx, 0.048, Math.pow(v, 1.38));
    const ry = THREE.MathUtils.lerp(frontRy, 0.056, Math.pow(v, 1.32));

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      // Cover full upper/side arch from bottom-left around top to bottom-right
      const a = Math.PI * 0.16 + u * Math.PI * 1.68;
      const fold = Math.sin(u * Math.PI * 8 + v * 3.0) * 0.012 * (0.2 + 0.8 * v);
      const peakDrop = Math.pow(v, 2.2) * -0.14;
      const px = Math.sin(a) * (rx + fold);
      const py = yCenter - Math.cos(a) * (ry + fold) + peakDrop;
      const pz = zBase - Math.cos(a) * (openForShadowFace ? 0.03 : 0.025) * (1 - v);
      outerPos.push(px, py, pz);
      outerUv.push(u, v);
    }
  }

  const row = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      outerIdx.push(a, b, c, b, d, c);
    }
  }

  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outerUv, 2));
  outerGeo.setIndex(outerIdx);
  outerGeo.computeVertexNormals();

  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.name = 'hood_outer_shell';
  hood.add(outerMesh);

  // Inner dark cavity wall inset slightly from the outer shell
  const innerGeo = outerGeo.clone();
  innerGeo.scale(0.92, 0.92, 0.97);
  innerGeo.computeVertexNormals();
  const innerMesh = new THREE.Mesh(innerGeo, innerVoidMat);
  innerMesh.name = 'hood_inner_void';
  innerMesh.position.set(0, -0.002, -0.005);
  hood.add(innerMesh);

  // Keep baffle behind face plane when openForShadowFace so contours remain faintly visible inside deep shadow
  const baffle = new THREE.Mesh(
    new THREE.SphereGeometry(openForShadowFace ? 0.145 : 0.168, q.headRad, Math.max(10, q.headRings)),
    innerVoidMat,
  );
  baffle.name = 'hood_depth_baffle';
  baffle.position.set(0, openForShadowFace ? 0.024 : 0.018, openForShadowFace ? -0.056 : 0.018);
  baffle.scale.set(openForShadowFace ? 0.96 : 0.96, openForShadowFace ? 1.08 : 1.15, openForShadowFace ? 0.84 : 0.98);
  hood.add(baffle);

  if (openForShadowFace) {
    // Soft deep chiaroscuro shadow veil inside hood aperture so the upper face sits in heavy penombra
    const veilGeo = new THREE.PlaneGeometry(0.28, 0.3, 1, 2);
    const vPos = veilGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < vPos.count; i++) {
      const vx = vPos.getX(i);
      const vy = vPos.getY(i);
      vPos.setZ(i, -(vx * vx) * 1.4 - (vy < 0 ? 0.015 : 0));
    }
    veilGeo.computeVertexNormals();
    const veilMat = new THREE.MeshBasicMaterial({
      color: '#06070a',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.name = 'hood_penombra_veil';
    veil.position.set(0, 0.036, 0.184);
    hood.add(veil);
  }

  // Draped thick cloth hem framing the front aperture of the hood
  const rimCurvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const a = Math.PI * 0.16 + u * Math.PI * 1.68;
    rimCurvePts.push(
      new THREE.Vector3(
        Math.sin(a) * frontRx,
        frontY - Math.cos(a) * frontRy,
        frontZ - Math.cos(a) * (openForShadowFace ? 0.03 : 0.025),
      ),
    );
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimCurvePts);
  const rimMesh = new THREE.Mesh(
    new THREE.TubeGeometry(rimCurve, Math.max(18, q.hairTub * 2), 0.026, q.hairRad, false),
    outerMat,
  );
  rimMesh.name = 'hood_front_rim';
  hood.add(rimMesh);

  // Subtle folded trim thread along front edge
  const trimCurve = new THREE.CatmullRomCurve3(
    rimCurvePts.map((p) => new THREE.Vector3(p.x * 1.04, p.y * 1.03, p.z + 0.016)),
  );
  const trimMesh = new THREE.Mesh(
    new THREE.TubeGeometry(trimCurve, Math.max(16, q.hairTub * 2), 0.008, Math.max(5, q.browRad), false),
    trimMat,
  );
  hood.add(trimMesh);

  // Rear tail fold draping cleanly over the upper back
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.07, -0.25),
    new THREE.Vector3(0, -0.02, -0.34),
    new THREE.Vector3(0, -0.14, -0.33),
    new THREE.Vector3(0, -0.24, -0.27),
  ]);
  const tailFold = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, q.hairTub, 0.068, Math.max(8, q.hairRad + 2), false),
    outerMat,
  );
  tailFold.scale.set(1.25, 1.0, 0.72);
  hood.add(tailFold);

  // Heavy cowl collar wrapping under the hood aperture to seal neck & lower jaw
  const cowlGeo = createPleatedClothShell(
    0.165,
    0.295,
    0.19,
    0,
    Math.PI * 2,
    enrichHidden ? 7 : 5,
    0.016,
    enrichHidden ? Math.max(28, q.clothU * 2) : Math.max(18, q.clothU),
    enrichHidden ? Math.max(12, q.clothV + 6) : Math.max(6, Math.round(q.clothV * 0.55)),
    0.96,
  );
  const cowl = new THREE.Mesh(cowlGeo, outerMat);
  cowl.name = 'hood_cowl_collar';
  cowl.position.set(0, -0.095, 0.02);
  hood.add(cowl);

  if (enrichHidden) {
    // Inner lined shadow mantle fold for Aurel so the silhouette has real cloth thickness
    const innerCowl = new THREE.Mesh(
      createPleatedClothShell(
        0.15,
        0.265,
        0.16,
        0,
        Math.PI * 2,
        6,
        0.012,
        Math.max(24, Math.round(q.clothU * 1.5)),
        Math.max(8, q.clothV + 2),
        0.92,
      ),
      innerVoidMat,
    );
    innerCowl.position.set(0, -0.09, 0.015);
    hood.add(innerCowl);
  }

  return hood;
}

function addRoundGlassesV2(headGroup: THREE.Group, mats: CharacterMaterialSet, q: QualityConfig) {
  const glasses = new THREE.Group();
  glasses.name = 'round_glasses';
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#d4edf5',
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.0055, Math.max(6, q.browRad), Math.max(14, q.eyeSegs * 2)),
      mats.metal,
    );
    rim.position.set(side * 0.052, 0.036, 0.165);
    glasses.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.033, Math.max(12, q.eyeSegs * 2)), lensMat);
    lens.position.set(side * 0.052, 0.036, 0.165);
    glasses.add(lens);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.088, 0.038, 0.162),
      new THREE.Vector3(side * 0.125, 0.04, 0.08),
      new THREE.Vector3(side * 0.136, 0.025, -0.01),
    ]);
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, Math.max(8, q.browTub), 0.004, Math.max(5, q.browRad - 1), false),
      mats.metal,
    );
    glasses.add(arm);
  }
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.016, 0.038, 0.167),
    new THREE.Vector3(0, 0.044, 0.172),
    new THREE.Vector3(0.016, 0.038, 0.167),
  ]);
  glasses.add(new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 6, 0.004, 5, false), mats.metal));
  headGroup.add(glasses);
}

function addSculptedFaceV2(
  headGroup: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  q: QualityConfig,
) {
  const effectiveBeard = canCharacterHaveBeard(profile) ? customization.beard : 'none';
  const isShadowFace = isFaceShadowActive(profile, customization);
  const faceSkinMat = isShadowFace ? mats.shadowFaceSkin : mats.skin;
  const fem = profile.feminine;

  // Sculpted ears (outer shell + curved helix rim + recessed inner concha + earlobe)
  const isDetailed = q.headRad >= 20;
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = side === 1 ? 'ear_left' : 'ear_right';
    ear.position.set(side * (fem ? 0.132 : 0.14), 0.01, -0.016);
    ear.rotation.y = side * 0.36;
    ear.rotation.z = side * -0.14;

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.0255, q.earSegs, Math.max(5, q.earTub)),
      faceSkinMat,
    );
    shell.scale.set(0.42, 1.34, 0.84);
    ear.add(shell);

    const helix = new THREE.Mesh(
      new THREE.TorusGeometry(0.0235, 0.0062, Math.max(5, q.earTub - 1), q.earSegs, Math.PI * 1.48),
      faceSkinMat,
    );
    helix.rotation.y = Math.PI / 2;
    helix.rotation.z = -0.32;
    helix.scale.set(0.76, 1.24, 0.82);
    helix.position.set(side * 0.006, 0.005, -0.002);
    ear.add(helix);

    if (isDetailed) {
      const concha = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, Math.max(6, q.earSegs - 2), Math.max(5, q.earTub - 2)),
        mats.nostrilVoid,
      );
      concha.scale.set(0.28, 1.05, 0.68);
      concha.position.set(side * 0.0065, -0.002, 0.002);
      ear.add(concha);

      const lobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.0105, Math.max(6, q.earSegs - 3), Math.max(4, q.earTub - 2)),
        faceSkinMat,
      );
      lobe.scale.set(0.65, 1.05, 0.85);
      lobe.position.set(side * 0.002, -0.029, 0.003);
      ear.add(lobe);
    }

    headGroup.add(ear);
  }

  // Sculpted 3D nose (tapered bridge + rounded tip + alar wings + dark nostril hollows)
  const noseGroup = new THREE.Group();
  noseGroup.name = 'nose';
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.052, 0.141),
    new THREE.Vector3(0, 0.016, fem ? 0.161 : 0.166),
    new THREE.Vector3(0, -0.012, fem ? 0.168 : 0.175),
  ]);
  const bridge = new THREE.Mesh(
    createTaperedTubeGeometry(
      bridgeCurve,
      Math.max(8, q.noseSegs),
      q.noseSegs,
      (t) => THREE.MathUtils.lerp(fem ? 0.0082 : 0.0105, fem ? 0.0132 : 0.0156, Math.pow(t, 0.9)),
    ),
    mats.skin,
  );
  bridge.scale.set(0.92, 1.0, 1.02);
  bridge.material = faceSkinMat;
  noseGroup.add(bridge);

  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(fem ? 0.0155 : 0.0185, q.noseSegs, Math.max(6, q.noseSegs - 2)),
    faceSkinMat,
  );
  tip.position.set(0, -0.0135, fem ? 0.167 : 0.174);
  tip.scale.set(1.06, 0.84, 0.98);
  if (isShadowFace) tip.scale.multiplyScalar(0.88);
  noseGroup.add(tip);

  for (const side of [-1, 1]) {
    const alar = new THREE.Mesh(
      new THREE.SphereGeometry(fem ? 0.0096 : 0.0114, Math.max(6, q.noseSegs - 2), Math.max(5, q.noseSegs - 4)),
      faceSkinMat,
    );
    alar.position.set(side * (fem ? 0.0135 : 0.0162), -0.0195, fem ? 0.155 : 0.16);
    alar.scale.set(0.95, 0.72, 0.95);
    noseGroup.add(alar);

    if (isDetailed) {
      const hole = new THREE.Mesh(
        new THREE.SphereGeometry(fem ? 0.0042 : 0.005, 6, 4),
        mats.nostrilVoid,
      );
      hole.scale.set(1.1, 0.55, 1.25);
      hole.position.set(side * (fem ? 0.0072 : 0.0086), -0.0238, fem ? 0.16 : 0.166);
      noseGroup.add(hole);
    }
  }
  headGroup.add(noseGroup);

  // Symmetrical layered almond eyes (sclera + limbal ring + iris + pupil + twin glints + tapered upper/lower lids)
  const allowGlowEyes = Boolean(profile.glowingEyes);
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.name = side === 1 ? 'eye_left' : 'eye_right';
    eyeGroup.position.set(side * 0.052, 0.036, 0.125);
    eyeGroup.rotation.y = side * 0.24;

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.0245, q.eyeSegs, Math.max(6, Math.round(q.eyeSegs * 0.75))),
      isShadowFace ? mats.shadowEyeWhite : mats.eyeWhite,
    );
    sclera.scale.set(isShadowFace ? 1.02 : 1.18, isShadowFace ? 0.62 : fem ? 0.88 : 0.78, 0.62);
    eyeGroup.add(sclera);

    if (!allowGlowEyes && !isShadowFace) {
      const limbal = new THREE.Mesh(
        new THREE.SphereGeometry(0.0156, q.eyeSegs, Math.max(6, Math.round(q.eyeSegs * 0.65))),
        mats.irisOuter,
      );
      limbal.scale.set(1.0, 1.0, 0.42);
      limbal.position.set(0, 0.0, 0.0114);
      eyeGroup.add(limbal);
    }

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(isShadowFace ? 0.0112 : 0.0138, q.eyeSegs, Math.max(6, Math.round(q.eyeSegs * 0.7))),
      isShadowFace ? mats.shadowEyeIris : mats.eyeIris,
    );
    iris.scale.set(1.0, 1.0, 0.44);
    iris.position.set(0, 0.0, 0.0128);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(isShadowFace ? 0.0062 : 0.0074, Math.max(6, Math.round(q.eyeSegs * 0.75)), Math.max(5, Math.round(q.eyeSegs * 0.5))),
      mats.eyePupil,
    );
    pupil.scale.set(1.0, 1.0, 0.44);
    pupil.position.set(0, 0.0, 0.0168);
    eyeGroup.add(pupil);

    // Twin specular glints for vivid, expressive RPG eyes (omitted for discreet penombra gaze)
    if (!isShadowFace) {
      const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 5), mats.eyeGlint);
      glintMain.position.set(side * -0.0044, 0.0048, 0.0196);
      eyeGroup.add(glintMain);

      if (isDetailed) {
        const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.0019, 5, 4), mats.eyeGlint);
        glintSub.position.set(side * 0.0042, -0.004, 0.0192);
        eyeGroup.add(glintSub);
      }
    }

    // Clean sculpted upper eyelid contour tucked snugly along the brow socket (no stray hairs across iris)
    const lidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.025, 0.0015, 0.002),
      new THREE.Vector3(-0.011, fem ? 0.0182 : 0.0158, 0.0085),
      new THREE.Vector3(0.004, fem ? 0.0205 : 0.0172, 0.0098),
      new THREE.Vector3(0.025, 0.002, 0.002),
    ]);
    const lid = new THREE.Mesh(
      createTaperedTubeGeometry(
        lidCurve,
        Math.max(8, q.browTub),
        Math.max(5, q.browRad),
        (t) => {
          const arch = Math.sin(t * Math.PI);
          const base = fem ? 0.003 : 0.0026;
          return base * (0.25 + 0.8 * arch);
        },
      ),
      isShadowFace ? mats.shadowVoid : mats.lipLine,
    );
    eyeGroup.add(lid);

    // Delicate soft lower eyelid contour for natural socket framing
    if (isDetailed) {
      const lowerLidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.022, -0.0045, 0.003),
        new THREE.Vector3(0, fem ? -0.0172 : -0.0155, 0.009),
        new THREE.Vector3(0.022, -0.0045, 0.003),
      ]);
      const lowerLid = new THREE.Mesh(
        createTaperedTubeGeometry(
          lowerLidCurve,
          Math.max(7, Math.round(q.browTub * 0.75)),
          Math.max(4, q.browRad - 1),
          (t) => 0.0022 * (0.3 + 0.7 * Math.sin(t * Math.PI)),
        ),
        mats.skin,
      );
      eyeGroup.add(lowerLid);
    }

    headGroup.add(eyeGroup);

    // Crisp tapered eyebrow pressed cleanly against the brow ridge, well clear of eyes and hairline
    const browY = fem ? 0.072 : 0.0735;
    const browZ = 0.141;
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.026, browY - 0.002, browZ + 0.005),
      new THREE.Vector3(side * 0.056, browY + (fem ? 0.0082 : 0.0058), browZ + 0.001),
      new THREE.Vector3(side * 0.084, browY - 0.0035, browZ - 0.016),
    ]);
    const brow = new THREE.Mesh(
      createTaperedTubeGeometry(
        browCurve,
        q.browTub,
        q.browRad,
        (t) => {
          const peak = fem ? 0.0044 : 0.0068;
          return peak * (0.95 - 0.65 * Math.pow(t, 1.35)) * (t < 0.12 ? 0.55 + (t / 0.12) * 0.45 : 1);
        },
      ),
      isShadowFace ? mats.shadowVoid : mats.hair,
    );
    brow.name = side === 1 ? 'eyebrow_left' : 'eyebrow_right';
    headGroup.add(brow);
  }

  // Sample exact front skull surface Z in headGroup-local space so lips stay flush from every profile angle
  const skullMesh = headGroup.getObjectByName('face_skin') as THREE.Mesh | undefined;
  const mouthRay = new THREE.Raycaster();
  const mouthOrigin = new THREE.Vector3();
  const mouthDir = new THREE.Vector3(0, 0, -1);
  const mouthLocalHit = new THREE.Vector3();
  const invHeadMat = new THREE.Matrix4();
  if (skullMesh) {
    headGroup.updateMatrixWorld(true);
    invHeadMat.copy(headGroup.matrixWorld).invert();
  }
  const sampleSkullFrontZ = (lx: number, ly: number, fallbackZ: number): number => {
    if (!skullMesh) return fallbackZ;
    mouthOrigin.set(lx, ly, 0.35).applyMatrix4(headGroup.matrixWorld);
    mouthDir.set(0, 0, -1).transformDirection(headGroup.matrixWorld).normalize();
    mouthRay.set(mouthOrigin, mouthDir);
    mouthRay.near = 0.01;
    mouthRay.far = 0.5;
    const hits = mouthRay.intersectObject(skullMesh, false);
    if (hits.length === 0) return fallbackZ;
    mouthLocalHit.copy(hits[0].point).applyMatrix4(invHeadMat);
    return mouthLocalHit.z;
  };

  // Sculpted Cupid's bow upper lip + fuller lower lip + dark inner lip parting line anchored directly onto the skin surface
  const mouthGroup = new THREE.Group();
  mouthGroup.name = 'mouth';
  const mw = fem ? 0.0255 : 0.0295;
  const mouthY = -0.055;
  const fallbackMouthZ = fem ? 0.118 : 0.132;
  const cornerSink = -0.0046;
  const upperLift = fem ? -0.0004 : -0.0006;
  const lowerLift = fem ? 0.0 : -0.0003;
  const partLift = -0.0002;

  const lipPt = (lx: number, ly: number, zOff: number) =>
    new THREE.Vector3(lx, ly, sampleSkullFrontZ(lx, ly, fallbackMouthZ) + zOff);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    lipPt(-mw, mouthY + 0.0018, cornerSink),
    lipPt(-mw * 0.38, mouthY + 0.0056, upperLift),
    lipPt(0, mouthY + 0.003, upperLift + 0.0002),
    lipPt(mw * 0.38, mouthY + 0.0056, upperLift),
    lipPt(mw, mouthY + 0.0018, cornerSink),
  ]);
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    lipPt(-mw * 0.9, mouthY + 0.0008, cornerSink),
    lipPt(0, mouthY - 0.006, lowerLift),
    lipPt(mw * 0.9, mouthY + 0.0008, cornerSink),
  ]);
  const partCurve = new THREE.CatmullRomCurve3([
    lipPt(-mw * 0.92, mouthY + 0.0012, cornerSink * 0.7),
    lipPt(0, mouthY - 0.0012, partLift),
    lipPt(mw * 0.92, mouthY + 0.0012, cornerSink * 0.7),
  ]);
  mouthGroup.add(
    new THREE.Mesh(
      createTaperedTubeGeometry(
        upperLipCurve,
        q.browTub,
        q.browRad,
        (t) => (fem ? 0.0044 : isShadowFace ? 0.003 : 0.004) * (0.35 + 0.72 * Math.sin(t * Math.PI)),
      ),
      isShadowFace ? mats.shadowVoid : mats.mouth,
    ),
  );
  mouthGroup.add(
    new THREE.Mesh(
      createTaperedTubeGeometry(
        lowerLipCurve,
        q.browTub,
        q.browRad,
        (t) => (fem ? 0.0049 : isShadowFace ? 0.0032 : 0.0044) * (0.32 + 0.78 * Math.sin(t * Math.PI)),
      ),
      isShadowFace ? mats.shadowVoid : mats.mouth,
    ),
  );
  if (isDetailed) {
    mouthGroup.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(
          partCurve,
          Math.max(8, q.browTub),
          Math.max(4, q.browRad - 1),
          (t) => 0.0016 * (0.4 + 0.6 * Math.sin(t * Math.PI)),
        ),
        mats.lipLine,
      ),
    );
  }
  headGroup.add(mouthGroup);

  if (customization.showGlasses || (customization.showHeadwear && customization.headwear === 'round_glasses')) {
    addRoundGlassesV2(headGroup, mats, q);
  }

  // Sculpted layered beards ONLY when explicitly enabled and never on Nira
  if (effectiveBeard !== 'none') {
    const beardGroup = new THREE.Group();
    beardGroup.name = 'beard_group';

    // Clean curved mustache resting neatly between nose and upper lip
    for (const side of [-1, 1]) {
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.036, 0.149),
        new THREE.Vector3(side * 0.028, -0.038, 0.144),
        new THREE.Vector3(side * 0.058, -0.048, 0.125),
      ]);
      beardGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(mCurve, q.browTub, 0.012, q.browRad, false), mats.hair),
      );
    }

    const strandCount = effectiveBeard === 'pointed' ? 5 : 9;
    const len =
      effectiveBeard === 'long_wise' ? 0.28 : effectiveBeard === 'pointed' ? 0.16 : 0.095;
    for (let i = 0; i < strandCount; i++) {
      const t = (i / (strandCount - 1)) * 2 - 1; // -1..1
      const angle = t * (effectiveBeard === 'pointed' ? 0.55 : 0.98);
      const x0 = Math.sin(angle) * 0.105;
      const z0 = Math.cos(angle) * 0.118;
      const centerFactor = 1 - Math.abs(t) * 0.52;
      const drop = len * (effectiveBeard === 'pointed' ? Math.pow(centerFactor, 1.8) : centerFactor);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, -0.072, z0),
        new THREE.Vector3(x0 * 0.88, -0.072 - drop * 0.48, z0 + 0.024 * centerFactor),
        new THREE.Vector3(x0 * 0.42, -0.072 - drop, z0 + 0.012 * centerFactor),
      ]);
      beardGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, q.hairTub, 0.022 * (0.75 + 0.35 * centerFactor), q.hairRad, false),
          mats.hair,
        ),
      );
    }

    if (effectiveBeard === 'long_wise') {
      const clasp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.026, 0.036, Math.max(8, q.limbRad)),
        mats.metal,
      );
      clasp.position.set(0, -0.255, 0.128);
      beardGroup.add(clasp);
    }

    headGroup.add(beardGroup);
  }
}

function skullLatheRadiusAtY(y: number, feminine: boolean): number {
  const w = feminine ? 0.93 : 1.01;
  const jaw = feminine ? 0.67 : 0.84;
  const chinW = feminine ? 0.034 : 0.05;
  const pts: Array<[number, number]> = [
    [-0.148, 0.0],
    [-0.138, chinW],
    [-0.098, 0.095 * jaw],
    [-0.038, 0.128 * w],
    [0.028, 0.144 * w],
    [0.096, 0.146 * w],
    [0.148, 0.124 * w],
    [0.178, 0.072 * w],
    [0.188, 0.0],
  ];
  if (y <= pts[0][0]) return 0;
  if (y >= pts[pts.length - 1][0]) return 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, r0] = pts[i];
    const [y1, r1] = pts[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return THREE.MathUtils.lerp(r0, r1, t);
    }
  }
  return 0;
}

function pushPointOutsideSkull(
  x: number,
  y: number,
  z: number,
  feminine: boolean,
  clearance = 0.014,
): [number, number, number] {
  // Guarantee top dome strictly floats above the cranial vertex (y = 0.188)
  const rApprox = Math.hypot(x, z);
  const topR = (feminine ? 0.93 : 1.01) * 0.125;
  if (y > 0.13 && rApprox < topR) {
    const domeFactor = Math.cos(Math.min(1, rApprox / topR) * (Math.PI / 2));
    const minTopY = 0.188 + clearance + domeFactor * 0.012;
    if (y < minTopY) {
      y = minTopY;
    }
  }
  const baseR = skullLatheRadiusAtY(y, feminine);
  if (baseR <= 0.005) return [x, y, z];

  // Match createSculptedHeadV2 exact anisotropic scaling & occiput/brow bumps
  const rxSkull = baseR * 0.96;
  const backExtra = z < 0 ? 0.016 * Math.exp(-Math.pow((y - 0.068) / 0.068, 2)) : 0;
  const browExtra =
    z > 0 && y > 0.05 && y < 0.1
      ? (feminine ? 0.007 : 0.013) * Math.exp(-Math.pow((y - 0.074) / 0.02, 2))
      : 0;
  const rzSkull = baseR * 1.06 + backExtra + browExtra;

  const rxTarget = rxSkull + clearance;
  const rzTarget = rzSkull + clearance;
  const nx = x / Math.max(0.015, rxTarget);
  const nz = z / Math.max(0.015, rzTarget);
  const dist = Math.hypot(nx, nz);
  if (dist > 0.0001 && dist < 1.0) {
    const scale = 1.0 / dist;
    return [x * scale, y, z * scale];
  }
  return [x, y, z];
}

function addSculptedHairV2(
  headGroup: THREE.Group,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  q: QualityConfig,
  feminine = false,
) {
  const hairGroup = new THREE.Group();
  hairGroup.name = 'hairGroup';
  const skullW = feminine ? 0.93 : 1.01;
  const wearingFullHood =
    Boolean(customization.showHeadwear) &&
    (customization.headwear === 'deep_hood' || customization.headwear === 'alchemist_hood');
  const wearingCoveringHat =
    Boolean(customization.showHeadwear) &&
    (customization.headwear === 'sailor_cap' ||
      customization.headwear === 'canvas_hat' ||
      customization.headwear === 'scholar_beret' ||
      customization.headwear === 'lighthouse_cap' ||
      customization.headwear === 'merchant_hat' ||
      customization.headwear === 'traveler_hat' ||
      customization.headwear === 'captain_helm' ||
      customization.headwear === 'healer_veil' ||
      customization.headwear === 'forge_bandana');

  // If wearing a deep hood (Viandante Grigio), keep hair neatly tucked inside the hood cavity
  // so strands never poke through the cloth shell while still closing any dark nape gaps.
  if (wearingFullHood) {
    const innerCapGeo = new THREE.SphereGeometry(0.148 * skullW, Math.max(14, q.hairCapSegs), Math.max(10, Math.round(q.hairCapSegs * 0.7)));
    innerCapGeo.scale(0.98, 1.04, 1.06);
    const innerCap = new THREE.Mesh(innerCapGeo, mats.hair);
    innerCap.name = 'hair_crown_cap';
    innerCap.position.set(0, 0.044, -0.016);
    hairGroup.add(innerCap);
    headGroup.add(hairGroup);
    return;
  }

  // Watertight sculpted cranial hair cap mathematically pushed STRICTLY outside skull surface
  // (tucked snugly beneath the brim when wearing a hat/cap/helm/beret so hair never pokes through!)
  const capSegU = Math.max(22, q.hairCapSegs + 10);
  const capSegV = Math.max(14, Math.round(q.hairCapSegs * 0.95));
  const capGeo = new THREE.SphereGeometry(
    (wearingCoveringHat ? 0.156 : 0.168) * skullW,
    capSegU,
    capSegV,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.68,
  );
  const capOffsetY = wearingCoveringHat ? 0.032 : 0.042;
  const capOffsetZ = wearingCoveringHat ? -0.004 : -0.008;
  const cPos = capGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i) * (wearingCoveringHat ? 0.97 : 1.01);
    let y = cPos.getY(i) * (wearingCoveringHat ? 0.78 : 1.05);
    let z = cPos.getZ(i) * (wearingCoveringHat ? 1.02 : 1.1);
    let headY = y + capOffsetY;
    let headZ = z + capOffsetZ;

    // Keep front forehead hairline gracefully above eyebrows (brows 0.072, eyes 0.036)
    const frontMask = THREE.MathUtils.clamp((headZ - 0.028) / 0.078, 0, 1);
    const centerMask = THREE.MathUtils.clamp(1.22 - Math.abs(x) / (0.125 * skullW), 0, 1);
    const minHairY = 0.104 + frontMask * centerMask * 0.018;
    if (frontMask > 0 && headY < minHairY) {
      headY = THREE.MathUtils.lerp(headY, minHairY, frontMask);
    }

    if (wearingCoveringHat) {
      // Strictly tuck crown & upper sides below the hat interior ceiling (y <= 0.124)
      if (headY > 0.124) {
        headY = 0.124;
      }
      const [ox, oy, oz] = pushPointOutsideSkull(x, headY, headZ, feminine, 0.006);
      cPos.setXYZ(i, ox * 0.985, Math.min(0.124, oy) - capOffsetY, oz * 0.985 - capOffsetZ);
    } else {
      // Guarantee ZERO skull-skin poking through the hair cap from ANY angle
      const [ox, oy, oz] = pushPointOutsideSkull(x, headY, headZ, feminine, 0.015);
      cPos.setXYZ(i, ox, oy - capOffsetY, oz - capOffsetZ);
    }
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, mats.hair);
  cap.name = 'hair_crown_cap';
  cap.position.set(0, capOffsetY, capOffsetZ);
  hairGroup.add(cap);

  // Solid rear occipital shell closing 100% of back-of-head & behind-ears gaps (zero bald holes)
  const rearShellGeo = new THREE.SphereGeometry(
    (wearingCoveringHat ? 0.146 : 0.156) * skullW,
    Math.max(18, capSegU - 2),
    Math.max(12, capSegV - 2),
  );
  const rearOffsetY = wearingCoveringHat ? 0.01 : 0.022;
  const rearOffsetZ = wearingCoveringHat ? -0.044 : -0.056;
  const rPos = rearShellGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i) * (wearingCoveringHat ? 0.96 : 1.02);
    const ry = rPos.getY(i) * (wearingCoveringHat ? 0.98 : 1.1);
    const rz = rPos.getZ(i) * (wearingCoveringHat ? 0.88 : 0.96);
    let headY = ry + rearOffsetY;
    const headZ = rz + rearOffsetZ;
    // Only keep the rear/side shell behind the cheek plane so it never pokes through the face
    if (headZ > 0.015) {
      rPos.setXYZ(i, rx * 0.85, ry, 0.015 - rearOffsetZ);
      continue;
    }
    if (wearingCoveringHat && headY > 0.118) {
      headY = 0.118;
    }
    const [ox, oy, oz] = pushPointOutsideSkull(rx, headY, headZ, feminine, wearingCoveringHat ? 0.008 : 0.014);
    const tuckBack = wearingCoveringHat && headY > 0.075 ? 0.93 : 1.0;
    rPos.setXYZ(i, ox * tuckBack, oy - rearOffsetY, oz * tuckBack - rearOffsetZ);
  }
  rearShellGeo.computeVertexNormals();
  const rearShell = new THREE.Mesh(rearShellGeo, mats.hair);
  rearShell.name = 'hair_rear_shell';
  rearShell.position.set(0, rearOffsetY, rearOffsetZ);
  hairGroup.add(rearShell);

  // Seamless overlapping rear nape locks curving cleanly strictly outside the occiput
  const napeCount = Math.max(8, Math.round(q.hairStrandCount * 0.8));
  for (let i = 0; i < napeCount; i++) {
    const t = napeCount === 1 ? 0 : (i / (napeCount - 1)) * 2 - 1;
    const x = t * 0.118 * skullW;
    const zBack = -0.132 * skullW - (1 - Math.abs(t)) * (wearingCoveringHat ? 0.022 : 0.044);
    const topY = wearingCoveringHat ? 0.088 : 0.105;
    const p0 = pushPointOutsideSkull(x * 0.94, topY, zBack + 0.01, feminine, wearingCoveringHat ? 0.01 : 0.018);
    const p1 = pushPointOutsideSkull(x * 1.02, -0.005, zBack - (wearingCoveringHat ? 0.004 : 0.012), feminine, wearingCoveringHat ? 0.012 : 0.018);
    const p2 = pushPointOutsideSkull(x * 0.9, -0.095, zBack + 0.004, feminine, wearingCoveringHat ? 0.012 : 0.016);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...p0),
      new THREE.Vector3(...p1),
      new THREE.Vector3(...p2),
    ]);
    hairGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub, wearingCoveringHat ? 0.028 : 0.036, q.hairRad, false), mats.hair),
    );
  }

  // Smooth sideburn/temple framing tucked cleanly outside the skull & behind outer eye corners
  for (const side of [-1, 1]) {
    const topY = wearingCoveringHat ? 0.102 : 0.118;
    const p0 = pushPointOutsideSkull(side * 0.138 * skullW, topY, 0.036, feminine, wearingCoveringHat ? 0.01 : 0.018);
    const p1 = pushPointOutsideSkull(side * 0.156 * skullW, 0.056, 0.012, feminine, wearingCoveringHat ? 0.012 : 0.018);
    const p2 = pushPointOutsideSkull(side * 0.154 * skullW, -0.014, -0.012, feminine, wearingCoveringHat ? 0.012 : 0.016);
    const lock = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...p0),
      new THREE.Vector3(...p1),
      new THREE.Vector3(...p2),
    ]);
    hairGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(lock, q.hairTub, wearingCoveringHat ? 0.02 : 0.024, q.hairRad, false), mats.hair),
    );
  }

  // Smooth sculpted crown hairline arch resting cleanly OUTSIDE the forehead (suppressed when wearing a hat)
  if (!wearingCoveringHat) {
    const crestArchPts = [
      pushPointOutsideSkull(-0.136 * skullW, 0.114, 0.038, feminine, 0.02),
      pushPointOutsideSkull(-0.08 * skullW, 0.158, 0.102 * skullW, feminine, 0.022),
      pushPointOutsideSkull(0, 0.178, 0.122 * skullW, feminine, 0.024),
      pushPointOutsideSkull(0.08 * skullW, 0.158, 0.102 * skullW, feminine, 0.022),
      pushPointOutsideSkull(0.136 * skullW, 0.114, 0.038, feminine, 0.02),
    ].map((p) => new THREE.Vector3(...p));
    hairGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crestArchPts), Math.max(14, q.hairTub + 6), 0.027, q.hairRad, false),
        mats.hair,
      ),
    );
  }

  switch (customization.hairStyle) {
    case 'ponytail': {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.044, 0.013, Math.max(6, q.hairRad), Math.max(12, q.hairTub)),
        mats.accent,
      );
      band.position.set(0, 0.085, -0.178);
      band.rotation.x = 0.42;
      hairGroup.add(band);

      const strands = Math.max(6, Math.round(q.hairStrandCount * 0.72));
      for (let i = 0; i < strands; i++) {
        const a = (i / strands) * Math.PI * 2;
        const spread = 0.028;
        const sx = Math.cos(a) * spread;
        const sy = Math.sin(a) * spread;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.5, 0.085 + sy * 0.5, -0.175),
          new THREE.Vector3(sx * 1.15, 0.015 + sy * 0.6, -0.255),
          new THREE.Vector3(sx * 0.9, -0.14, -0.275 - Math.abs(Math.sin(a)) * 0.02),
          new THREE.Vector3(sx * 0.45, -0.27, -0.245),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub + 2, 0.024, q.hairRad, false), mats.hair),
        );
      }
      break;
    }
    case 'bun_pins': {
      const bunGroup = new THREE.Group();
      bunGroup.position.set(0, 0.11, -0.185);
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.056 - i * 0.012, 0.024, q.hairRad, Math.max(12, q.hairTub)),
          mats.hair,
        );
        coil.position.z = -i * 0.018;
        bunGroup.add(coil);
      }
      for (const tilt of [0.85, -0.72]) {
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.004, 0.25, Math.max(6, q.hairRad)),
          mats.metal,
        );
        pin.rotation.z = tilt;
        bunGroup.add(pin);
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mats.accent);
        bead.position.set(Math.sin(-tilt) * 0.125, Math.cos(-tilt) * 0.125, 0);
        bunGroup.add(bead);
      }
      hairGroup.add(bunGroup);
      break;
    }
    case 'royal_braid':
    case 'forest_braid': {
      const knots = 6;
      for (let i = 0; i < knots; i++) {
        const y = -0.02 - i * 0.068;
        const z = -0.158 - i * 0.012;
        const r = 0.044 - i * 0.004;
        for (const side of [-1, 1]) {
          const lobe = new THREE.Mesh(
            new THREE.SphereGeometry(r, Math.max(8, q.hairRad + 2), Math.max(6, q.hairRad)),
            mats.hair,
          );
          lobe.scale.set(0.85, 1.15, 0.78);
          lobe.position.set(side * 0.02, y - (side === 1 ? 0.016 : 0), z);
          hairGroup.add(lobe);
        }
      }
      const clasp = new THREE.Mesh(
        new THREE.TorusGeometry(0.026, 0.009, Math.max(6, q.hairRad), Math.max(10, q.hairTub)),
        mats.metal,
      );
      clasp.position.set(0, -0.43, -0.23);
      clasp.rotation.x = Math.PI / 2;
      hairGroup.add(clasp);
      break;
    }
    case 'scholar_gray':
    case 'astronomer_long':
    case 'serene_long': {
      const longCount = Math.max(8, q.hairStrandCount);
      for (let i = 0; i < longCount; i++) {
        const t = (i / (longCount - 1)) * 2 - 1;
        const angle = t * 1.48;
        const x = Math.sin(angle) * 0.162 * skullW;
        const z = -Math.cos(angle) * 0.162 * skullW - 0.02;
        const p0 = pushPointOutsideSkull(x * 0.94, 0.115, z, feminine, 0.018);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p0),
          new THREE.Vector3(x * 1.07, -0.055, z - 0.024),
          new THREE.Vector3(x * 1.11, -0.24, z - 0.012),
          new THREE.Vector3(x * 1.05, -0.35, z + 0.015),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub, 0.028, q.hairRad, false), mats.hair),
        );
      }
      break;
    }
    case 'curly': {
      // Sculpted coiled curl clusters clearly framing crown, sides, and back outside skull radius
      const curlCount = Math.max(16, q.hairStrandCount * 2);
      for (let i = 0; i < curlCount; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / curlCount) * 0.64;
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const rx = 0.172 * skullW;
        const ry = 0.176;
        const rz = 0.184 * skullW;
        let cx = Math.sin(phi) * Math.sin(theta) * rx;
        let cy = 0.058 + Math.cos(phi) * ry;
        let cz = -0.014 + Math.sin(phi) * Math.cos(theta) * rz;
        if (cz > 0.068 && cy < 0.112) continue;
        if (wearingCoveringHat && cy > 0.102) continue;
        [cx, cy, cz] = pushPointOutsideSkull(cx, cy, cz, feminine, 0.02);
        const curlPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 5; k++) {
          const a = (k / 5) * Math.PI * 2.2;
          curlPts.push(
            new THREE.Vector3(
              cx + Math.cos(a) * 0.024,
              cy - k * 0.008,
              cz + Math.sin(a) * 0.024,
            ),
          );
        }
        hairGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curlPts), Math.max(6, Math.round(q.hairTub * 0.7)), 0.025, Math.max(5, q.hairRad - 1), false),
            mats.hair,
          ),
        );
      }
      break;
    }
    case 'wavy_bob':
    case 'wild_ram': {
      const bobCount = Math.max(9, q.hairStrandCount);
      for (let i = 0; i < bobCount; i++) {
        const t = (i / (bobCount - 1)) * 2 - 1;
        const angle = t * 1.55;
        const x = Math.sin(angle) * 0.164 * skullW;
        const z = -Math.cos(angle) * 0.164 * skullW - 0.015;
        const p0 = pushPointOutsideSkull(x * 0.94, wearingCoveringHat ? 0.095 : 0.112, z, feminine, 0.018);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p0),
          new THREE.Vector3(x * 1.12, -0.01, z - 0.018),
          new THREE.Vector3(x * 0.99, -0.14, z + 0.01),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub, 0.029, q.hairRad, false), mats.hair),
        );
      }
      break;
    }
    case 'bard_swept':
    case 'runner_spiky': {
      if (wearingCoveringHat) break;
      for (let i = 0; i < 6; i++) {
        const t = (i / 5) * 2 - 1;
        const p0 = pushPointOutsideSkull(t * 0.088 * skullW, 0.15, 0.068 * skullW, feminine, 0.02);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p0),
          new THREE.Vector3(t * 0.115 * skullW, 0.23, 0.0),
          new THREE.Vector3(t * 0.125 * skullW, 0.25, -0.095),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub, 0.025, q.hairRad, false), mats.hair),
        );
      }
      break;
    }
    case 'forge_tied': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 10), mats.boots);
      band.position.set(0, -0.01, -0.195);
      hairGroup.add(band);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.018;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, 0.0, -0.195),
          new THREE.Vector3(x * 1.4, -0.1, -0.235),
          new THREE.Vector3(x * 0.8, -0.2, -0.22),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub, 0.022, q.hairRad, false), mats.hair),
        );
      }
      break;
    }
    case 'neat_short': {
      if (wearingCoveringHat) break;
      // Sculpted combed short hair strictly OUTSIDE the crown & forehead (Aren) — zero holes/clipping
      for (let i = 0; i < 9; i++) {
        const t = (i / 8) * 2 - 1;
        const xBase = t * 0.105 * skullW;
        const pBack = pushPointOutsideSkull(xBase * 0.96, 0.165, -0.115 * skullW, feminine, 0.024);
        const pCrown = pushPointOutsideSkull(xBase, 0.205, -0.015, feminine, 0.026);
        const pMid = pushPointOutsideSkull(xBase * 0.98 + 0.012, 0.184, 0.085 * skullW, feminine, 0.026);
        const pFront = pushPointOutsideSkull(xBase * 0.88 + 0.018, 0.132, 0.128 * skullW, feminine, 0.024);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...pBack),
          new THREE.Vector3(...pCrown),
          new THREE.Vector3(...pMid),
          new THREE.Vector3(...pFront),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub + 2, 0.028, q.hairRad, false), mats.hair),
        );
      }
      // Side sweep locks seamlessly bridging temple to crown
      for (const side of [-1, 1]) {
        const s0 = pushPointOutsideSkull(side * 0.128 * skullW, 0.168, 0.03, feminine, 0.024);
        const s1 = pushPointOutsideSkull(side * 0.15 * skullW, 0.108, 0.026, feminine, 0.022);
        const s2 = pushPointOutsideSkull(side * 0.152 * skullW, 0.042, -0.028, feminine, 0.02);
        hairGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(...s0), new THREE.Vector3(...s1), new THREE.Vector3(...s2)]), q.hairTub, 0.024, q.hairRad, false),
            mats.hair,
          ),
        );
      }
      break;
    }
    case 'hooded_short': {
      if (wearingCoveringHat) break;
      // Windswept traveler's dark layered hair for Aurel (hood off) — completely solid, zero holes
      for (let i = 0; i < 11; i++) {
        const t = (i / 10) * 2 - 1;
        const xBase = t * 0.118 * skullW;
        const p0 = pushPointOutsideSkull(xBase * 0.88, 0.136, 0.115 * skullW, feminine, 0.024);
        const p1 = pushPointOutsideSkull(xBase * 0.96, 0.198, 0.04 * skullW, feminine, 0.028);
        const p2 = pushPointOutsideSkull(xBase * 1.02, 0.172, -0.095 * skullW, feminine, 0.026);
        const p3 = pushPointOutsideSkull(xBase * 0.94, 0.048, -0.158 * skullW, feminine, 0.024);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...p0),
          new THREE.Vector3(...p1),
          new THREE.Vector3(...p2),
          new THREE.Vector3(...p3),
        ]);
        hairGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, q.hairTub + 3, 0.031, q.hairRad, false), mats.hair),
        );
      }
      // Distinct framing side locks swept slightly back (clearly distinguishes Aurel from Aren)
      for (const side of [-1, 1]) {
        const f0 = pushPointOutsideSkull(side * 0.118 * skullW, 0.152, 0.068 * skullW, feminine, 0.025);
        const f1 = pushPointOutsideSkull(side * 0.154 * skullW, 0.096, 0.015, feminine, 0.023);
        const f2 = pushPointOutsideSkull(side * 0.158 * skullW, -0.004, -0.065, feminine, 0.022);
        hairGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(...f0), new THREE.Vector3(...f1), new THREE.Vector3(...f2)]), q.hairTub + 2, 0.026, q.hairRad, false),
            mats.hair,
          ),
        );
      }
      break;
    }
    case 'rugged_short': {
      if (wearingCoveringHat) break;
      // Textured full short hair for Nereo, Pelagio, Ermete (outside skull cap)
      for (let i = 0; i < 9; i++) {
        const t = (i / 8) * 2 - 1;
        const xBase = t * 0.11 * skullW;
        const p0 = pushPointOutsideSkull(xBase * 0.9, 0.142, 0.098 * skullW, feminine, 0.022);
        const p1 = pushPointOutsideSkull(xBase, 0.198, -0.01, feminine, 0.024);
        const p2 = pushPointOutsideSkull(xBase * 0.96, 0.125, -0.145 * skullW, feminine, 0.022);
        hairGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2)]), q.hairTub, 0.028, q.hairRad, false),
            mats.hair,
          ),
        );
      }
      break;
    }
    default:
      break;
  }

  headGroup.add(hairGroup);
}

function addHeadwearV2(
  headGroup: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  q: QualityConfig,
) {
  const isHiddenFace = Boolean(profile.hiddenFace);
  if (isHiddenFace) {
    headGroup.add(createDeepDoubleHood(mats.primary, mats.hoodVoid, mats.secondary, q, true, false));
    return;
  }
  const isShadowFace = isFaceShadowActive(profile, customization);

  const hw = new THREE.Group();
  hw.name = 'headwear';
  const seg = Math.max(14, q.bodyRad);
  const skullW = profile.feminine ? 0.93 : 1.01;
  // Slightly oval front-to-back factor matching the sculpted skull + hair shell
  const hatBandX = Math.max(1.02, skullW * 1.05);
  const hatBandZ = Math.max(1.12, skullW * 1.18);

  switch (customization.headwear) {
    case 'brass_goggles': {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.017, Math.max(6, q.hairRad), seg), mats.leatherDark);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, 0.112, -0.036);
      strap.scale.set(hatBandX * 1.04, hatBandZ * 1.14, 1.0);
      hw.add(strap);
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.044, seg), mats.metal);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(side * 0.056, 0.124, 0.166 * skullW + 0.026);
        hw.add(rim);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.048, seg), mats.glowCyan);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(side * 0.056, 0.124, 0.166 * skullW + 0.029);
        hw.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.022), mats.metal);
      bridge.position.set(0, 0.124, 0.166 * skullW + 0.032);
      hw.add(bridge);
      break;
    }
    case 'deep_hood':
    case 'alchemist_hood': {
      const hoodMesh = createDeepDoubleHood(
        mats.primary,
        mats.hoodVoid,
        mats.secondary,
        q,
        false,
        isShadowFace,
      );
      hoodMesh.scale.set(1.04, 1.04, 1.04);
      hw.add(hoodMesh);
      break;
    }
    case 'multiples_crown': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.015, Math.max(6, q.hairRad), seg), mats.metal);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.124, -0.024);
      band.scale.set(hatBandX, hatBandZ, 1.0);
      hw.add(band);
      const heights = [0.06, 0.105, 0.155, 0.105, 0.06];
      heights.forEach((h, idx) => {
        const angle = (idx - 2) * 0.44;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.02, h, Math.max(6, q.limbRad)), mats.metal);
        spire.position.set(Math.sin(angle) * 0.164 * hatBandX, 0.136 + h / 2, Math.cos(angle) * 0.164 * hatBandZ - 0.024);
        hw.add(spire);
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 1), mats.glowCyan);
      gem.position.set(0, 0.15, 0.166 * hatBandZ - 0.018);
      hw.add(gem);
      break;
    }
    case 'scholar_beret': {
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.021, q.hairRad, seg), mats.metal);
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0, 0.132, -0.014);
      brim.scale.set(1.02, 1.14, 1.0);
      hw.add(brim);
      const puffPts = sampleSplinePoints(
        [
          [0.0, 0.0],
          [0.17, 0.01],
          [0.245, 0.058],
          [0.18, 0.12],
          [0.0, 0.132],
        ],
        8,
      );
      const puff = new THREE.Mesh(new THREE.LatheGeometry(puffPts, seg), mats.primary);
      puff.position.set(-0.02, 0.13, -0.018);
      puff.scale.set(1.02, 1.0, 1.12);
      puff.rotation.z = 0.08;
      hw.add(puff);
      break;
    }
    case 'lighthouse_cap': {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.166, 0.118, seg), mats.primary);
      crown.position.set(0, 0.172, -0.014);
      crown.scale.set(1.02, 1.0, 1.14);
      hw.add(crown);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.014, q.hairRad, seg), mats.metal);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.128, -0.014);
      band.scale.set(1.02, 1.14, 1.0);
      hw.add(band);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.178, 0.022, Math.max(10, q.limbRad), 1, false, -0.9, 1.8),
        mats.leatherDark,
      );
      visor.position.set(0, 0.118, 0.095);
      visor.rotation.x = 0.18;
      hw.add(visor);
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 1), mats.glowAmber);
      badge.position.set(0, 0.168, 0.186);
      hw.add(badge);
      break;
    }
    case 'merchant_hat': {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.168, 0.096, seg), mats.primary);
      cap.position.set(0.026, 0.162, -0.014);
      cap.scale.set(1.02, 1.0, 1.14);
      cap.rotation.z = -0.18;
      hw.add(cap);
      const plumeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1, 0.188, 0.05),
        new THREE.Vector3(-0.18, 0.275, -0.02),
        new THREE.Vector3(-0.26, 0.305, -0.11),
      ]);
      hw.add(new THREE.Mesh(new THREE.TubeGeometry(plumeCurve, q.hairTub, 0.02, q.hairRad, false), mats.secondary));
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 1), mats.metal);
      pin.position.set(-0.095, 0.175, 0.13);
      hw.add(pin);
      break;
    }
    case 'traveler_hat': {
      const brimPts = sampleSplinePoints(
        [
          [0.145, 0.0],
          [0.245, -0.012],
          [0.315, -0.028],
        ],
        6,
      );
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, seg), mats.boots);
      brim.position.set(0, 0.138, -0.014);
      brim.scale.set(1.02, 1.0, 1.14);
      hw.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.174, 0.16, seg), mats.primary);
      crown.position.set(0, 0.214, -0.014);
      crown.scale.set(1.02, 1.0, 1.14);
      hw.add(crown);
      const featherCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.15, 0.18, 0.03),
        new THREE.Vector3(0.195, 0.27, -0.04),
        new THREE.Vector3(0.215, 0.34, -0.12),
      ]);
      hw.add(new THREE.Mesh(new THREE.TubeGeometry(featherCurve, q.hairTub, 0.016, q.hairRad, false), mats.accent));
      break;
    }
    case 'captain_helm': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.174, seg, Math.max(10, q.headRings - 2), 0, Math.PI * 2, 0, Math.PI * 0.56),
        mats.metal,
      );
      dome.position.set(0, 0.082, -0.012);
      dome.scale.set(0.98, 1.04, 1.06);
      hw.add(dome);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, q.hairRad, seg), mats.metal);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.095, -0.01);
      hw.add(rim);
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.125, 0.11), mats.metal);
        cheek.position.set(side * 0.146, 0.0, 0.018);
        hw.add(cheek);
      }
      const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.022), mats.metal);
      nasal.position.set(0, 0.056, 0.168);
      hw.add(nasal);
      const crestCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.25, 0.1),
        new THREE.Vector3(0, 0.32, 0.0),
        new THREE.Vector3(0, 0.29, -0.14),
        new THREE.Vector3(0, 0.18, -0.22),
      ]);
      hw.add(new THREE.Mesh(new THREE.TubeGeometry(crestCurve, q.hairTub, 0.032, q.hairRad, false), mats.primary));
      break;
    }
    case 'leaf_crown': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.015, q.hairRad, seg), mats.wood);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.118, -0.024);
      ring.scale.set(hatBandX, hatBandZ, 1.0);
      hw.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.18;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), mats.accent);
        leaf.scale.set(0.55, 1.85, 0.3);
        leaf.position.set(Math.cos(a) * 0.166 * hatBandX, 0.148, Math.sin(a) * 0.166 * hatBandZ - 0.024);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        leaf.rotation.x = Math.sin(a) * 0.45;
        hw.add(leaf);
      }
      break;
    }
    case 'healer_veil': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.017, q.hairRad, seg), mats.secondary);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.125, -0.016);
      band.scale.set(1.02, 1.14, 1.0);
      hw.add(band);
      const drapeGeo = createPleatedClothShell(
        0.172,
        0.25,
        0.42,
        Math.PI * 0.55,
        Math.PI * 0.9,
        5,
        0.014,
        q.clothU,
        Math.max(6, Math.round(q.clothV * 0.6)),
      );
      const drape = new THREE.Mesh(drapeGeo, mats.primary);
      drape.position.set(0, 0.13, -0.032);
      drape.rotation.x = 0.2;
      hw.add(drape);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 1), mats.metal);
      emblem.position.set(0, 0.126, 0.176);
      hw.add(emblem);
      break;
    }
    case 'forge_bandana': {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.164, 0.029, q.hairRad, seg), mats.accent);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, 0.122, -0.018);
      wrap.scale.set(1.02, 1.15, 1.0);
      hw.add(wrap);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.accent);
      knot.position.set(0, 0.106, -0.2);
      hw.add(knot);
      break;
    }
    case 'sage_circlet': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.014, q.hairRad, seg), mats.metal);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.122, -0.024);
      band.scale.set(hatBandX, hatBandZ, 1.0);
      hw.add(band);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.01, q.hairRad, seg), mats.metal);
      halo.position.set(0, 0.145, -0.095);
      hw.add(halo);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 1), mats.glowAmber);
      gem.position.set(0, 0.13, 0.166 * hatBandZ - 0.018);
      hw.add(gem);
      break;
    }
    case 'sailor_cap': {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.166, 0.105, seg), mats.primary);
      crown.position.set(0, 0.168, -0.014);
      crown.scale.set(1.02, 1.0, 1.14);
      hw.add(crown);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.016, q.hairRad, seg), mats.secondary);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.122, -0.014);
      band.scale.set(1.02, 1.14, 1.0);
      hw.add(band);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.17, 0.022, Math.max(10, q.limbRad), 1, false, -0.92, 1.84),
        mats.leatherDark,
      );
      visor.position.set(0, 0.115, 0.095);
      visor.rotation.x = 0.2;
      hw.add(visor);
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), mats.metal);
      badge.position.set(0, 0.168, 0.184);
      hw.add(badge);
      break;
    }
    case 'canvas_hat': {
      const brimPts = sampleSplinePoints(
        [
          [0.145, 0.0],
          [0.22, -0.01],
          [0.265, -0.032],
        ],
        6,
      );
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, seg), mats.accent);
      brim.position.set(0, 0.132, -0.014);
      brim.scale.set(1.02, 1.0, 1.14);
      hw.add(brim);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.174, 0.125, seg), mats.accent);
      dome.position.set(0, 0.19, -0.014);
      dome.scale.set(1.02, 1.0, 1.14);
      hw.add(dome);
      const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.016, q.hairRad, seg), mats.secondary);
      ribbon.rotation.x = Math.PI / 2;
      ribbon.position.set(0, 0.14, -0.014);
      ribbon.scale.set(1.02, 1.14, 1.0);
      hw.add(ribbon);
      break;
    }
    default:
      break;
  }

  headGroup.add(hw);
}

function getPropHoldStyle(customization: CharacterCustomization): PropHoldStyle {
  if (!customization.showProp || customization.prop === 'none' || customization.prop === 'net_basket') {
    return 'none';
  }
  switch (customization.prop) {
    case 'orb_staff':
    case 'compass_staff':
    case 'lantern_staff':
    case 'multiples_scepter':
    case 'proportion_staff':
    case 'druid_staff':
    case 'healer_staff':
      return 'staff';
    case 'unlit_lantern':
    case 'hand_lantern':
      return 'lantern';
    case 'oar':
      return 'oar';
    case 'gear_wrench':
    case 'forge_hammer':
      return 'tool';
    case 'rolled_map':
    case 'astrolabe_spyglass':
      return 'map';
    case 'light_orb':
    case 'alchemist_flasks':
      return 'orb';
    case 'open_ledger':
    case 'merchant_ledger':
    case 'tome_book':
      return 'book';
    default:
      return 'none';
  }
}

function addArticulatedHandV2(
  hand: THREE.Group,
  side: number,
  label: 'left' | 'right',
  handMat: THREE.Material,
  q: QualityConfig,
  gripProp = false,
) {
  // Sculpted tapered palm
  const palm = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, q.limbRad, Math.max(6, Math.round(q.limbRings * 0.8))),
    handMat,
  );
  palm.scale.set(0.56, 1.05, 0.92);
  palm.position.set(0, -0.024, 0.004);
  hand.add(palm);

  const fingerGroup = new THREE.Group();
  fingerGroup.name = `hand_${label}_fingers`;

  // 4 individually articulated fingers with 2 phalanx segments + knuckle & tip spheres
  const baseSpecs = [
    { z: 0.032, len: 0.052, r: 0.0086, curl: 0.22 }, // index
    { z: 0.011, len: 0.058, r: 0.009, curl: 0.26 }, // middle
    { z: -0.01, len: 0.053, r: 0.0084, curl: 0.3 }, // ring
    { z: -0.029, len: 0.041, r: 0.0072, curl: 0.34 }, // pinky
  ];
  const specs = gripProp
    ? baseSpecs.map((s, idx) => ({ ...s, curl: 0.88 + idx * 0.06 }))
    : baseSpecs;

  for (const s of specs) {
    const fRoot = new THREE.Group();
    fRoot.position.set(side * -0.002, -0.06, s.z);
    fRoot.rotation.z = side * -s.curl * (gripProp ? 0.72 : 0.55);

    const kn = new THREE.Mesh(new THREE.SphereGeometry(s.r * 1.05, q.fingerSphere, q.fingerSphere), handMat);
    fRoot.add(kn);

    const p1 = new THREE.Mesh(
      new THREE.CylinderGeometry(s.r, s.r * 0.92, s.len * 0.54, q.fingerRad),
      handMat,
    );
    p1.position.y = -s.len * 0.27;
    fRoot.add(p1);

    const joint = new THREE.Group();
    joint.position.y = -s.len * 0.54;
    joint.rotation.z = side * -s.curl;
    fRoot.add(joint);

    const jSphere = new THREE.Mesh(new THREE.SphereGeometry(s.r * 0.92, q.fingerSphere, q.fingerSphere), handMat);
    joint.add(jSphere);

    const p2 = new THREE.Mesh(
      new THREE.CylinderGeometry(s.r * 0.9, s.r * 0.72, s.len * 0.46, q.fingerRad),
      handMat,
    );
    p2.position.y = -s.len * 0.23;
    joint.add(p2);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(s.r * 0.72, q.fingerSphere, q.fingerSphere), handMat);
    tip.position.y = -s.len * 0.46;
    joint.add(tip);

    fingerGroup.add(fRoot);
  }

  // Articulated 2-segment opposable thumb
  const tRoot = new THREE.Group();
  tRoot.position.set(side * -0.014, -0.025, 0.038);
  tRoot.rotation.x = 0.52;
  tRoot.rotation.z = side * -0.35;

  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0095, 0.028, q.fingerRad), handMat);
  t1.position.y = -0.014;
  tRoot.add(t1);

  const tj = new THREE.Mesh(new THREE.SphereGeometry(0.0095, q.fingerSphere, q.fingerSphere), handMat);
  tj.position.y = -0.028;
  tRoot.add(tj);

  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0076, 0.024, q.fingerRad), handMat);
  t2.position.set(0, -0.04, -0.003);
  t2.rotation.x = -0.25;
  tRoot.add(t2);

  const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.0076, q.fingerSphere, q.fingerSphere), handMat);
  tTip.position.set(0, -0.052, -0.006);
  tRoot.add(tTip);

  fingerGroup.add(tRoot);
  hand.add(fingerGroup);
}

function addCloakV2(
  spine: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  build: number,
  q: QualityConfig,
  hasBackpack: boolean,
) {
  const capePivot = new THREE.Group();
  capePivot.name = 'capePivot';
  // Anchor directly onto the upper torso shoulder line so ZERO floating gap exists between cloak and tunic.
  // When wearing a backpack, hug closely to the back so the cloak stays strictly UNDER the backpack.
  capePivot.position.set(0, 0.415, hasBackpack ? -0.012 : -0.028);
  const w = 0.275 * build;

  // Shared shoulder yoke & collar seam physically binding cloak to chest, shoulders, and neck
  const addShoulderYoke = (mat: THREE.Material, yDrop = 0.085) => {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.156 * build, 0.034, Math.max(6, q.hairRad), Math.max(16, q.bodyRad)),
      mat,
    );
    collar.name = 'cloak_collar_seam';
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.06, 0.96, 1.0);
    collar.position.set(0, 0.425, 0.008);
    spine.add(collar);

    const yoke = new THREE.Mesh(
      createPleatedClothShell(
        0.166 * build,
        hasBackpack ? w * 1.06 : w * 1.12,
        yDrop,
        0,
        Math.PI * 2,
        6,
        0.005,
        Math.max(16, q.clothU),
        Math.max(5, Math.round(q.clothV * 0.45)),
        hasBackpack ? 0.8 : 0.86,
      ),
      mat,
    );
    yoke.name = 'cloak_shoulder_yoke';
    yoke.position.set(0, 0.436, 0.002);
    spine.add(yoke);
  };

  switch (customization.cloak) {
    case 'short_cape': {
      addShoulderYoke(mats.accent, 0.095);
      const geo = createPleatedClothShell(
        hasBackpack ? w * 0.64 : w * 0.72,
        hasBackpack ? w * 0.96 : w * 1.24,
        0.52,
        Math.PI * 0.6,
        Math.PI * 0.8,
        5,
        hasBackpack ? 0.008 : 0.022,
        q.clothU,
        q.clothV,
        hasBackpack ? 0.56 : 0.82,
      );
      const cape = new THREE.Mesh(geo, mats.accent);
      cape.rotation.x = hasBackpack ? 0.02 : 0.12;
      capePivot.add(cape);
      const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), mats.metal);
      brooch.position.set(0.085, 0.365, 0.185 * build);
      spine.add(brooch);
      break;
    }
    case 'long_cloak': {
      addShoulderYoke(mats.secondary, 0.12);
      const botR = hasBackpack ? w * 1.18 : w * 1.54;
      const zScale = hasBackpack ? 0.58 : 0.84;
      const geo = createPleatedClothShell(
        hasBackpack ? w * 0.66 : w * 0.74,
        botR,
        1.16,
        Math.PI * 0.54,
        Math.PI * 0.92,
        7,
        hasBackpack ? 0.01 : 0.028,
        q.clothU,
        q.clothV,
        zScale,
      );
      const cloak = new THREE.Mesh(geo, mats.primary);
      cloak.rotation.x = hasBackpack ? 0.015 : 0.07;
      capePivot.add(cloak);

      if (profile.goldTrim) {
        const trimPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14;
          const theta = Math.PI * 0.54 + u * Math.PI * 0.92;
          trimPts.push(new THREE.Vector3(Math.sin(theta) * (botR + 0.008), -1.16, Math.cos(theta) * (botR + 0.008) * zScale));
        }
        const trim = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), Math.max(12, q.clothU), 0.018, Math.max(5, q.browRad), false),
          mats.metal,
        );
        trim.rotation.x = hasBackpack ? 0.015 : 0.07;
        capePivot.add(trim);
      }

      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 1), mats.metal);
      clasp.position.set(0, 0.375, 0.188 * build);
      spine.add(clasp);
      break;
    }
    case 'split_mantle': {
      addShoulderYoke(mats.accent, 0.085);
      for (const side of [-1, 1]) {
        const panelGeo = createPleatedClothShell(
          w * 0.44,
          hasBackpack ? w * 0.56 : w * 0.66,
          0.92,
          side === 1 ? Math.PI * 0.62 : Math.PI * 1.08,
          Math.PI * 0.3,
          3,
          hasBackpack ? 0.008 : 0.018,
          Math.max(8, Math.round(q.clothU * 0.5)),
          q.clothV,
          hasBackpack ? 0.56 : 0.82,
        );
        const panel = new THREE.Mesh(panelGeo, mats.accent);
        panel.rotation.x = hasBackpack ? 0.015 : 0.07;
        capePivot.add(panel);
      }
      break;
    }
    case 'shoulder_drape': {
      addShoulderYoke(mats.secondary, 0.085);
      const geo = createPleatedClothShell(
        hasBackpack ? w * 0.68 : w * 0.76,
        hasBackpack ? w * 1.04 : w * 1.24,
        0.72,
        Math.PI * 0.62,
        Math.PI * 0.82,
        5,
        hasBackpack ? 0.009 : 0.024,
        q.clothU,
        q.clothV,
        hasBackpack ? 0.56 : 0.82,
      );
      const drape = new THREE.Mesh(geo, mats.accent);
      drape.rotation.z = -0.1;
      if (hasBackpack) drape.rotation.x = 0.015;
      capePivot.add(drape);
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.22 * build, 0.032, q.hairRad, q.bodyRad), mats.secondary);
      sash.position.set(0, 0.415, 0);
      sash.rotation.x = Math.PI / 2 - 0.16;
      spine.add(sash);
      break;
    }
    case 'leaf_cape': {
      addShoulderYoke(mats.primary, 0.085);
      for (let i = -3; i <= 3; i++) {
        const frond = new THREE.Mesh(
          new THREE.SphereGeometry(0.085 * build, Math.max(6, q.limbRad), Math.max(4, q.limbRings)),
          i % 2 === 0 ? mats.primary : mats.accent,
        );
        frond.scale.set(0.68, 3.6 - Math.abs(i) * 0.35, 0.18);
        frond.position.set(
          i * 0.068 * build,
          -0.27,
          (hasBackpack ? -0.145 : -0.13) - Math.abs(i) * (hasBackpack ? 0.006 : 0.012),
        );
        frond.rotation.x = hasBackpack ? 0.02 : 0.1;
        frond.rotation.z = -i * 0.08;
        capePivot.add(frond);
      }
      break;
    }
    case 'scarf_only': {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.156 * build, 0.036, q.hairRad, q.bodyRad), mats.accent);
      wrap.position.set(0, 0.425, 0.008);
      wrap.rotation.x = Math.PI / 2;
      spine.add(wrap);
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.04, 0.0, -0.135),
        new THREE.Vector3(0.09, -0.22, -0.155),
        new THREE.Vector3(0.13, -0.44, -0.14),
      ]);
      const tail = new THREE.Mesh(
        new THREE.TubeGeometry(tailCurve, q.hairTub, 0.036, q.hairRad, false),
        mats.accent,
      );
      tail.scale.set(1.25, 1.0, 0.35);
      capePivot.add(tail);
      break;
    }
    default:
      break;
  }

  spine.add(capePivot);
}

function addBackpackOrBackPropV2(
  spine: THREE.Group,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  mats: CharacterMaterialSet,
  q: QualityConfig,
  hasCloak: boolean,
  build: number,
  packZOverride?: number,
  obstacleMeshes?: THREE.Mesh[],
): THREE.Group | null {
  if (!(profile.backpack || customization.outfit === 'peddler')) return null;
  const pack = new THREE.Group();
  pack.name = 'backpack';
  const big = Boolean(profile.bigPack || customization.outfit === 'peddler');
  const halfDepth = big ? 0.115 : 0.068;
  // Place backpack strictly outside (behind, more negative Z) the actual measured cloak/torso surface
  const defaultPackZ = hasCloak ? (big ? -0.325 : -0.275) : big ? -0.245 : -0.19;
  const packZ = packZOverride !== undefined ? packZOverride : defaultPackZ;
  pack.position.set(0, big ? 0.25 : 0.255, packZ);

  const dcStrap = resolveDressingConfig(customization);

  if (!big) {
    // Refined, compact, methodical adventurer backpack (Aren)
    // Harmonized warm canvas/saddle palette that complements light-blue tunic & grey-green cape
    const baseBootsColor = new THREE.Color(customization.palette.boots || '#4d3728');
    const warmCanvasColor = baseBootsColor.clone().lerp(new THREE.Color('#9c7b58'), 0.42);
    const canvasMat = new THREE.MeshStandardMaterial({
      color: warmCanvasColor,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: customization.flatShading,
    });
    const trimMat = mats.leatherDark;
    const brassMat = mats.metal;
    const rollMat = mats.secondary;

    const createRoundedRectShape = (w: number, h: number, r: number) => {
      const s = new THREE.Shape();
      const hw = w * 0.5;
      const hh = h * 0.5;
      s.moveTo(-hw + r, -hh);
      s.lineTo(hw - r, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + r);
      s.lineTo(hw, hh - r);
      s.quadraticCurveTo(hw, hh, hw - r, hh);
      s.lineTo(-hw + r, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - r);
      s.lineTo(-hw, -hh + r);
      s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      return s;
    };

    const bodyW = 0.244;
    const bodyH = 0.292;
    const bodyD = 0.104;
    const extrudeCurve = q.limbRad >= 16 ? 4 : 3;
    const bodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW, bodyH, 0.036), {
      depth: bodyD,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 1,
      curveSegments: extrudeCurve,
    });
    bodyGeo.center();
    const bag = new THREE.Mesh(bodyGeo, canvasMat);
    bag.name = 'backpack_body';
    pack.add(bag);

    // Padded dark-leather back panel resting cleanly toward cape/tunic (prevents sharp edges/visual clash)
    const backPadGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW * 0.9, bodyH * 0.92, 0.03), {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
      curveSegments: 3,
    });
    backPadGeo.center();
    const backPad = new THREE.Mesh(backPadGeo, trimMat);
    backPad.position.set(0, 0, halfDepth - 0.006);
    pack.add(backPad);

    // Reinforced espresso leather bottom boot
    const baseGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW + 0.008, 0.072, 0.026), {
      depth: bodyD + 0.01,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 1,
      curveSegments: 3,
    });
    baseGeo.center();
    const baseBoot = new THREE.Mesh(baseGeo, trimMat);
    baseBoot.position.set(0, -bodyH * 0.5 + 0.032, 0);
    pack.add(baseBoot);

    // Overhanging curved leather top flap
    const flapGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW + 0.018, 0.092, 0.032), {
      depth: bodyD + 0.026,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.01,
      bevelSegments: 1,
      curveSegments: 3,
    });
    flapGeo.center();
    const flap = new THREE.Mesh(flapGeo, trimMat);
    flap.position.set(0, bodyH * 0.5 - 0.018, -0.004);
    flap.rotation.x = 0.04;
    pack.add(flap);

    // Small leather lip overlapping upper back face of the flap
    const flapDropGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(bodyW + 0.012, 0.068, 0.028), {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
      curveSegments: 3,
    });
    flapDropGeo.center();
    const flapDrop = new THREE.Mesh(flapDropGeo, trimMat);
    flapDrop.position.set(0, bodyH * 0.5 - 0.068, -halfDepth - 0.004);
    flapDrop.rotation.x = -0.06;
    pack.add(flapDrop);

    // Twin vertical buckled leather cinch straps across the back face
    for (const side of [-1, 1]) {
      const sx = side * 0.068;
      const cinch = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.165, 0.012), trimMat);
      cinch.position.set(sx, 0.058, -halfDepth - 0.01);
      pack.add(cinch);

      const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.014), brassMat);
      buckleFrame.position.set(sx, 0.04, -halfDepth - 0.016);
      pack.add(buckleFrame);

      const bucklePin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.016), trimMat);
      bucklePin.position.set(sx, 0.04, -halfDepth - 0.017);
      pack.add(bucklePin);

      // Tiny corner brass rivet on reinforced base
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), brassMat);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(side * 0.098, -0.118, -halfDepth - 0.008);
      pack.add(rivet);
    }

    // Compact rear utility pocket with mini leather flap & antique brass snap button
    const pocketGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.162, 0.098, 0.022), {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
      curveSegments: 3,
    });
    pocketGeo.center();
    const pocket = new THREE.Mesh(pocketGeo, canvasMat);
    pocket.position.set(0, -0.042, -halfDepth - 0.015);
    pack.add(pocket);

    const pFlap = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.028, 0.032), trimMat);
    pFlap.position.set(0, 0.006, -halfDepth - 0.019);
    pack.add(pFlap);

    const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 10), brassMat);
    snap.rotation.x = Math.PI / 2;
    snap.position.set(0, -0.002, -halfDepth - 0.034);
    pack.add(snap);

    // Compact twin slim side pouches (stay strictly narrower than shoulders/elbows)
    for (const side of [-1, 1]) {
      const pouch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.03, 0.125, Math.max(8, q.limbRad)),
        canvasMat,
      );
      pouch.position.set(side * (bodyW * 0.5 + 0.02), -0.035, 0);
      pack.add(pouch);

      const pouchCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.031, 0.031, 0.022, Math.max(8, q.limbRad)),
        trimMat,
      );
      pouchCap.position.set(side * (bodyW * 0.5 + 0.02), 0.024, 0);
      pack.add(pouchCap);

      const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0035, 6, 10), brassMat);
      grommet.rotation.y = Math.PI / 2;
      grommet.position.set(side * (bodyW * 0.5 + 0.044), 0.055, 0.012);
      pack.add(grommet);
    }

    // Small antique brass compass medallion hanging from the left side grommet
    const charmRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0028, 6, 10), brassMat);
    charmRing.position.set(bodyW * 0.5 + 0.044, 0.036, 0.012);
    pack.add(charmRing);
    const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), brassMat);
    compass.rotation.z = Math.PI / 2;
    compass.position.set(bodyW * 0.5 + 0.044, 0.018, 0.012);
    pack.add(compass);

    // Rolled oatmeal-cream travel blanket neatly cinched on top with end spirals
    const rollR = 0.046;
    const rollW = 0.258;
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(rollR, rollR, rollW, Math.max(12, q.limbRad + 4)),
      rollMat,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, bodyH * 0.5 + 0.058, 0.004);
    pack.add(bedroll);

    for (const side of [-1, 1]) {
      const endSpiral = new THREE.Mesh(
        new THREE.TorusGeometry(rollR * 0.52, 0.007, 6, 12),
        trimMat,
      );
      endSpiral.rotation.y = Math.PI / 2;
      endSpiral.position.set(side * (rollW * 0.5 + 0.001), bodyH * 0.5 + 0.058, 0.004);
      pack.add(endSpiral);

      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(rollR + 0.004, 0.008, 6, Math.max(12, q.limbRad)),
        trimMat,
      );
      strap.rotation.y = Math.PI / 2;
      strap.position.set(side * 0.068, bodyH * 0.5 + 0.058, 0.004);
      pack.add(strap);

      const b = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.014), brassMat);
      b.position.set(side * 0.068, bodyH * 0.5 + 0.058, -rollR - 0.002);
      pack.add(b);
    }

    // Small leather carry handle centered between bedroll & flap
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.042, bodyH * 0.5 + 0.006, 0.036),
      new THREE.Vector3(-0.022, bodyH * 0.5 + 0.042, 0.048),
      new THREE.Vector3(0.022, bodyH * 0.5 + 0.042, 0.048),
      new THREE.Vector3(0.042, bodyH * 0.5 + 0.006, 0.036),
    ]);
    const handle = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 12, 0.0075, 6, false),
      trimMat,
    );
    pack.add(handle);
  } else {
    // Larger peddler / expedition backpack
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.42, halfDepth * 2),
      mats.boots,
    );
    pack.add(bag);

    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.095, 0.25),
      mats.leatherDark,
    );
    flap.position.y = 0.165;
    pack.add(flap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.025), mats.metal);
    buckle.position.set(0, 0.115, -0.132);
    pack.add(buckle);

    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.42, q.limbRad),
      mats.secondary,
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.275, 0);
    pack.add(bedroll);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.078, 0.008, 6, q.limbRad),
        mats.leatherDark,
      );
      strap.rotation.y = Math.PI / 2;
      strap.position.set(side * 0.13, 0.275, 0);
      pack.add(strap);
    }

    const sideRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.32, q.limbRad), mats.accent);
    sideRoll.position.set(0.21, -0.02, -0.02);
    pack.add(sideRoll);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, 0.085, q.limbRad), mats.metal);
    pot.position.set(-0.21, -0.08, -0.04);
    pack.add(pot);
  }

  // Shoulder harness straps dynamically routed in spine space snugly over collarbone (clear of arms/pauldrons)
  if (dcStrap.showStrap) {
    const slack = (1 - dcStrap.strapTension) * 0.01;
    const shoulderCapX = (profile.feminine ? 0.122 : 0.138) * build;
    const frontSurfaceZ = (profile.feminine ? 0.218 : 0.208) * build;
    const flankZ = 0.075 * build;
    for (const side of [-1, 1]) {
      const lowerAnchorX = side * (profile.feminine ? 0.145 : 0.165) * build;
      const basePts = [
        new THREE.Vector3(side * (big ? 0.105 : 0.088), 0.38, packZ + (big ? 0.108 : 0.068)),
        new THREE.Vector3(side * (0.112 * build), 0.462, packZ * 0.42),
        new THREE.Vector3(side * (0.116 * build), 0.466, 0.025),
        new THREE.Vector3(side * (0.118 * build), 0.355, frontSurfaceZ + 0.016),
        new THREE.Vector3(side * (0.118 * build), 0.235, frontSurfaceZ + 0.02),
        ...(big
          ? []
          : [
              new THREE.Vector3(lowerAnchorX, 0.155, flankZ + 0.045),
              new THREE.Vector3(side * 0.11, 0.13, packZ + 0.066),
            ]),
      ];
      const wrappedPts =
        obstacleMeshes && obstacleMeshes.length > 0
          ? wrapCurvePointsOutsideMeshes(
              spine,
              basePts,
              obstacleMeshes,
              0.02 + slack,
              28,
              true,
              {
                shoulderMaxAbsX: shoulderCapX,
                flankMaxAbsX: (profile.feminine ? 0.22 : 0.25) * build,
              },
            )
          : basePts;
      const hStrap = new THREE.Mesh(
        createRibbonStrapGeometry(
          new THREE.CatmullRomCurve3(wrappedPts),
          Math.max(24, q.browTub + 14),
          dcStrap.strapWidth * (big ? 0.78 : 0.72),
          dcStrap.strapThickness * 0.85,
        ),
        mats.leatherDark,
      );
      hStrap.name = side === 1 ? 'backpack_strap_left' : 'backpack_strap_right';
      spine.add(hStrap);
    }
  }

  if (profile.id === 'ilde' || customization.outfit === 'inventor') {
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 6, q.bodyRad), mats.metal);
    gear.position.set(0, 0.02, -0.102);
    pack.add(gear);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, q.limbRad), mats.accent);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0.02, -0.102);
    pack.add(hub);
  }

  if (profile.id === 'ipparco' || customization.outfit === 'geographer') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, q.limbRad), mats.parchment);
    tube.position.set(0, 0.08, -0.115);
    tube.rotation.z = 0.72;
    pack.add(tube);
  }

  spine.add(pack);
  return pack;
}

function buildCharacterModelV2(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): BuiltCharacter {
  const q = QUALITY_CONFIGS[customization.qualityLevel ?? 'high'];
  const mats = createCharacterMaterials(profile, customization, maxAnisotropy);
  const { height, build, headScale } = customization.proportions;
  const isHiddenFace = Boolean(profile.hiddenFace);
  const isShadowFace = isFaceShadowActive(profile, customization);
  const fem = profile.feminine;

  const root = new THREE.Group();
  root.name = `Terrarkana_${profile.id}`;
  root.userData.characterId = profile.id;

  const scaleWrapper = new THREE.Group();
  scaleWrapper.name = 'rig';
  scaleWrapper.scale.setScalar(height);
  root.add(scaleWrapper);

  // Pelvis base strictly at 0.86 so boot soles sit strictly at y = 0.000
  const pelvisBaseY = 0.86;
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, pelvisBaseY, 0);
  scaleWrapper.add(pelvis);

  const hipPts = sampleSplinePoints(
    [
      [0.0, -0.1],
      [0.185 * build, -0.075],
      [(fem ? 0.215 : 0.205) * build, 0.0],
      [0.19 * build, 0.085],
      [0.0, 0.1],
    ],
    6,
  );
  const hip = new THREE.Mesh(new THREE.LatheGeometry(hipPts, q.bodyRad), mats.secondary);
  hip.scale.set(1.0, 1.0, 0.74);
  pelvis.add(hip);

  // Sculpted leather belt with raised buckle & bevel ring (toggleable in Editor)
  const dressingEarly = resolveDressingConfig(customization);
  const beltGroup = new THREE.Group();
  beltGroup.name = 'waist_belt';
  beltGroup.visible = dressingEarly.showBelt;
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.192 * build, 0.032, Math.max(6, q.limbRings), q.bodyRad),
    mats.boots,
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 0.06, 0);
  belt.scale.set(1.02, 0.78, 1.0);
  beltGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.078, 0.032), mats.metal);
  buckle.position.set(0, 0.06, 0.165 * build);
  beltGroup.add(buckle);

  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.105, 0.075), mats.leatherDark);
  pouchL.position.set(0.215 * build, 0.015, 0.04);
  pouchL.rotation.z = -0.14;
  beltGroup.add(pouchL);
  pelvis.add(beltGroup);

  if (customization.outfit === 'inventor' || customization.outfit === 'alchemist' || customization.outfit === 'healer') {
    for (let i = 0; i < 2; i++) {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.022, 0.095, q.limbRad),
        i === 0 ? mats.glowCyan : mats.glowEmerald,
      );
      vial.position.set(-0.21 * build, 0.01, -0.02 + i * 0.062);
      pelvis.add(vial);
    }
  } else {
    const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.092, 0.068), mats.leatherDark);
    pouchR.position.set(-0.205 * build, 0.02, 0.045);
    pouchR.rotation.z = 0.14;
    pelvis.add(pouchR);
  }

  // Ermete's brass key ring hanging at belt hip
  if (profile.keyRing) {
    const keyRingGroup = new THREE.Group();
    keyRingGroup.name = 'belt_keyring';
    keyRingGroup.position.set(-0.22 * build, 0.03, 0.08);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 10), mats.metal);
    ring.rotation.y = Math.PI / 2;
    keyRingGroup.add(ring);
    for (let i = 0; i < 3; i++) {
      const key = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.004, 0.095 - i * 0.014, 5), mats.metal);
      key.position.set(0, -0.055 - i * 0.004, (i - 1) * 0.016);
      key.rotation.x = (i - 1) * 0.14;
      keyRingGroup.add(key);
      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.018), mats.metal);
      teeth.position.set(0, -0.09 + i * 0.004, (i - 1) * 0.02 + 0.008);
      keyRingGroup.add(teeth);
    }
    pelvis.add(keyRingGroup);
  }

  // Sculpted pleated skirt / robe / tabard
  const isLongRobe =
    customization.outfit === 'guardian' ||
    customization.outfit === 'scholar' ||
    customization.outfit === 'librarian' ||
    customization.outfit === 'druid' ||
    customization.outfit === 'healer' ||
    customization.outfit === 'sage' ||
    customization.outfit === 'greatcoat';
  const isTabard =
    customization.outfit === 'wanderer' ||
    customization.outfit === 'geographer' ||
    customization.outfit === 'alchemist' ||
    customization.outfit === 'captain';

  if (isLongRobe) {
    const robeGeo = createPleatedClothShell(
      0.195 * build,
      0.345 * build,
      0.72,
      0,
      Math.PI * 2,
      7,
      0.016,
      q.clothU,
      q.clothV,
      0.82,
    );
    const robe = new THREE.Mesh(robeGeo, mats.primary);
    robe.position.set(0, 0.04, 0);
    pelvis.add(robe);
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.34 * build, 0.016, q.hairRad, q.clothU),
      mats.metal,
    );
    trim.rotation.x = Math.PI / 2;
    trim.scale.set(1.0, 0.82, 1.0);
    trim.position.set(0, -0.665, 0);
    pelvis.add(trim);
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.15 * build, 0.66, 0.024), mats.secondary);
    tabard.position.set(0, -0.3, 0.215 * build * 0.82);
    pelvis.add(tabard);
  } else if (isTabard) {
    const fGeo = createPleatedClothShell(
      0.18 * build,
      0.24 * build,
      0.52,
      -0.46,
      0.92,
      3,
      0.01,
      Math.max(8, Math.round(q.clothU * 0.5)),
      q.clothV,
      0.96,
    );
    const fTab = new THREE.Mesh(fGeo, mats.primary);
    fTab.position.set(0, 0.04, 0.02);
    pelvis.add(fTab);
    const bGeo = createPleatedClothShell(
      0.18 * build,
      0.24 * build,
      0.52,
      Math.PI - 0.46,
      0.92,
      3,
      0.01,
      Math.max(8, Math.round(q.clothU * 0.5)),
      q.clothV,
      0.96,
    );
    const bTab = new THREE.Mesh(bGeo, mats.primary);
    bTab.position.set(0, 0.04, -0.02);
    pelvis.add(bTab);
  } else {
    const skirtGeo = createPleatedClothShell(
      0.195 * build,
      0.295 * build,
      0.34,
      0,
      Math.PI * 2,
      6,
      0.014,
      q.clothU,
      Math.max(6, Math.round(q.clothV * 0.7)),
      0.8,
    );
    const skirt = new THREE.Mesh(skirtGeo, mats.primary);
    skirt.position.set(0, 0.04, 0);
    pelvis.add(skirt);
    const hem = new THREE.Mesh(
      new THREE.TorusGeometry(0.285 * build, 0.014, q.hairRad, q.clothU),
      mats.metal,
    );
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.0, 0.8, 1.0);
    hem.position.set(0, -0.285, 0);
    pelvis.add(hem);
  }

  // SPINE & SCULPTED TORSO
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
  const chest = new THREE.Mesh(createSculptedTorsoV2(build, fem, q), chestMat);
  chest.name = 'torso_chest';
  spine.add(chest);

  const vestGeo = createSculptedTorsoV2(build * 1.045, fem, {
    ...q,
    bodyRings: Math.max(8, Math.round(q.bodyRings * 0.85)),
  });
  // Trim & push vest strictly outside torso_chest so clothing layers never z-fight or clip!
  const vPos = vestGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < vPos.count; i++) {
    const vx = vPos.getX(i);
    const vy = vPos.getY(i);
    const vz = vPos.getZ(i);
    // Taper vest band cleanly between waist (0.09) and shoulder yoke (0.41)
    const clampedY = THREE.MathUtils.clamp(vy, 0.085, 0.412);
    const outScale = vy < 0.085 || vy > 0.412 ? 1.005 : 1.022;
    vPos.setXYZ(i, vx * outScale, clampedY, vz * outScale);
  }
  vestGeo.computeVertexNormals();
  const vest = new THREE.Mesh(
    vestGeo,
    customization.outfit === 'inventor' || customization.outfit === 'blacksmith' ? mats.secondary : mats.accent,
  );
  vest.name = 'torso_vest';
  spine.add(vest);

  // Fitted craftsman waist apron (starts cleanly at the waist belt — never floats up on the chest!)
  if (customization.outfit === 'blacksmith' || customization.outfit === 'inventor') {
    const apronGroup = new THREE.Group();
    apronGroup.name = 'craftsman_waist_apron';
    const apronMat = customization.outfit === 'inventor' ? mats.secondary : mats.boots;
    const apronGeo = createPleatedClothShell(
      0.206 * build,
      0.285 * build,
      0.46,
      -0.68,
      1.36,
      4,
      0.008,
      Math.max(12, Math.round(q.clothU * 0.7)),
      Math.max(6, Math.round(q.clothV * 0.55)),
      0.84,
    );
    const apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.position.set(0, 0.055, 0.014);
    apronGroup.add(apronMesh);

    // Waist hem / binding strip flush against the leather belt
    const waistStripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.145 * build, 0.055, 0.135 * build),
      new THREE.Vector3(-0.075 * build, 0.055, 0.178 * build),
      new THREE.Vector3(0, 0.055, 0.188 * build),
      new THREE.Vector3(0.075 * build, 0.055, 0.178 * build),
      new THREE.Vector3(0.145 * build, 0.055, 0.135 * build),
    ]);
    apronGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(waistStripCurve, 14, 0.016, 6, false), mats.leatherDark),
    );

    // Bottom reinforced leather trim
    const hemStripPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = -0.68 + (i / 10) * 1.36;
      hemStripPts.push(new THREE.Vector3(Math.sin(a) * 0.285 * build, -0.405, Math.cos(a) * 0.285 * build * 0.84 + 0.014));
    }
    apronGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemStripPts), 14, 0.012, 5, false), mats.leatherDark),
    );

    // 3 curved flush tool pockets with tiny metal workshop tools peeking out
    for (let i = -1; i <= 1; i++) {
      const ang = i * 0.36;
      const rP = 0.258 * build;
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.068 * build, 0.105, 0.022), mats.leatherDark);
      pocket.position.set(Math.sin(ang) * rP, -0.185, Math.cos(ang) * rP * 0.84 + 0.022);
      pocket.rotation.y = ang;
      pocket.rotation.x = -0.12;
      apronGroup.add(pocket);

      if (i !== 0) {
        const tool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.006, 0.085, 6),
          mats.metal,
        );
        tool.position.set(Math.sin(ang) * (rP + 0.005), -0.115, Math.cos(ang) * (rP + 0.005) * 0.84 + 0.022);
        tool.rotation.z = i * -0.22;
        apronGroup.add(tool);
      }
    }
    pelvis.add(apronGroup);
  }

  if (customization.outfit === 'sailor_jacket' || customization.outfit === 'oilskin_jacket' || customization.outfit === 'greatcoat') {
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), mats.metal);
      btn.position.set(0.0, 0.34 - i * 0.085, 0.182 * build);
      spine.add(btn);
    }
    if (customization.outfit === 'sailor_jacket') {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.28 * build, 0.06, 0.04), mats.secondary);
      flap.position.set(0, 0.4, 0.13 * build);
      spine.add(flap);
    }
  }

  if (profile.hasEmblem) {
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.175 * build, 0.175 * build, 0.024), mats.emblem);
    plaque.position.set(0, 0.26, 0.185 * build);
    spine.add(plaque);
  }

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.132 * build, 0.034, q.hairRad, q.bodyRad),
    mats.secondary,
  );
  collar.name = 'base_collar';
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.435, 0);
  collar.scale.set(1.06, 0.9, 1.0);
  spine.add(collar);

  const hasBackpack =
    Boolean(profile.backpack || customization.outfit === 'peddler') &&
    resolveDressingConfig(customization).showBackpack;
  const dressing = resolveDressingConfig(customization);
  const effectiveCloakOn =
    Boolean(customization.showCloak && customization.cloak !== 'none') &&
    dressing.preset !== 'pack_only';
  const hasCloak = effectiveCloakOn;
  // A neck scarf does not cover the back or hips, so don't push satchels/packs far out for scarf_only
  const hasBackCloak = hasCloak && customization.cloak !== 'scarf_only';
  const strapSlack = (1 - dressing.strapTension) * 0.016;
  const sWidth = dressing.strapWidth;
  const sThick = dressing.strapThickness;

  // Build CLOAK first so straps, bags, scroll tubes & backpacks query the real generated surface!
  if (hasCloak) {
    addCloakV2(spine, profile, customization, mats, build, q, hasBackpack);
  } else {
    const emptyCape = new THREE.Group();
    emptyCape.name = 'capePivot';
    emptyCape.position.set(0, 0.425, hasBackpack ? -0.032 : -0.11);
    spine.add(emptyCape);
  }

  root.updateMatrixWorld(true);
  const torsoMeshes = collectMeshes([chest, vest, collar]);
  const capePivotObj = spine.getObjectByName('capePivot');
  const cloakYokeObj = spine.getObjectByName('cloak_shoulder_yoke');
  const cloakCollarObj = spine.getObjectByName('cloak_collar_seam');
  const cloakMeshes = hasCloak ? collectMeshes([capePivotObj, cloakYokeObj, cloakCollarObj]) : [];
  // Ensure shoulder yoke and upper cape drape strictly outside torso_chest / torso_vest (zero clipping)
  if (cloakYokeObj instanceof THREE.Mesh) {
    adjustCloakOverStraps(spine, [cloakYokeObj], torsoMeshes, 0.01);
  }
  const allBodyAndCloakMeshes = [...torsoMeshes, ...cloakMeshes];

  // Nira / Callisto continuous crossbody travel satchel strap (solid 3D flat ribbon) routed cleanly outside/under cloak
  // Bag rests naturally behind the left hip so the left arm & hand swing completely free in all poses/animations
  if (profile.satchel && dressing.preset !== 'cloak_only') {
    const satchelOverCloak = dressing.satchelLayerMode === 'over_cloak';
    const frontZ = (fem ? 0.228 : 0.214) * build;
    const bagCenterX = 0.118 * build;
    const bagCenterY = satchelOverCloak && hasBackCloak ? -0.095 : -0.042;
    const bagCenterZ = satchelOverCloak && hasBackCloak ? -0.305 * build : -0.242 * build;

    // Build bagGroup first so strap endpoints lock directly into its real D-rings in spine-local space
    // Flat leather pouch sits behind the left hip (just below/against cape hem in over_cloak) clear of legs & arms
    const bagGroup = new THREE.Group();
    bagGroup.name = 'satchel_bag';
    bagGroup.position.set(bagCenterX, bagCenterY, bagCenterZ);
    bagGroup.rotation.set(0.08, 0.12, -0.02);

    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.148, 0.068), mats.boots);
    bagGroup.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.054, 0.076), mats.leatherDark);
    flap.position.set(0, 0.052, 0.002);
    bagGroup.add(flap);
    // Brass D-rings locking strap ends directly into top edges of the satchel pouch
    const dRingLocalPos = [
      new THREE.Vector3(0.054, 0.072, 0.006),
      new THREE.Vector3(-0.054, 0.072, 0.002),
    ];
    for (const rp of dRingLocalPos) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 10), mats.metal);
      ring.position.copy(rp);
      bagGroup.add(ring);
    }

    if (dressing.showBag) {
      pelvis.add(bagGroup);
    }

    // Compute exact D-ring positions in spine-local space (spine.position.y === 0.075 relative to pelvis)
    bagGroup.updateMatrix();
    const toSpineOffset = new THREE.Vector3(0, -0.075, 0);
    const outerRing = dRingLocalPos[0].clone().applyMatrix4(bagGroup.matrix).add(toSpineOffset);
    const innerRing = dRingLocalPos[1].clone().applyMatrix4(bagGroup.matrix).add(toSpineOffset);

    const backWrapZ = satchelOverCloak && hasBackCloak ? -0.398 * build : -0.258 * build;
    const baseSatchelPts = [
      outerRing,
      new THREE.Vector3(0.155 * build, -0.015, satchelOverCloak && hasBackCloak ? -0.245 * build : -0.11 * build),
      new THREE.Vector3(0.145 * build, 0.06, 0.04 * build),
      new THREE.Vector3(0.135 * build, 0.145, 0.138 * build),
      new THREE.Vector3(0.075 * build, 0.255, frontZ + (satchelOverCloak && hasBackCloak ? 0.01 : 0)),
      new THREE.Vector3(-0.035, 0.365, frontZ + (satchelOverCloak && hasBackCloak ? 0.014 : 0.006)),
      new THREE.Vector3(-0.108 * build, 0.455, 0.108),
      new THREE.Vector3(-0.116 * build, 0.486, -0.005),
      new THREE.Vector3(-0.112 * build, 0.448, -0.185 * build),
      new THREE.Vector3(-0.042, 0.265, satchelOverCloak && hasBackCloak ? -0.295 * build : -0.258 * build),
      new THREE.Vector3(0.052 * build, 0.065, backWrapZ),
      innerRing,
    ];
    const obstacles = satchelOverCloak && hasBackCloak ? allBodyAndCloakMeshes : torsoMeshes;
    const margin = (satchelOverCloak && hasBackCloak ? 0.035 : 0.022) + strapSlack;
    const wrappedSatchelPts = wrapCurvePointsOutsideMeshes(
      spine,
      baseSatchelPts,
      obstacles,
      margin,
      64,
      true,
      {
        shoulderMaxAbsX: (fem ? 0.125 : 0.15) * build,
        flankMaxAbsX: (fem ? 0.28 : 0.32) * build,
      },
    );
    const wrappedSatchelCurve = new THREE.CatmullRomCurve3(wrappedSatchelPts);

    if (dressing.showStrap) {
      const strapMesh = new THREE.Mesh(
        createRibbonStrapGeometry(wrappedSatchelCurve, Math.max(56, q.bodyRad + 34), sWidth, sThick),
        mats.leatherDark,
      );
      strapMesh.name = 'satchel_strap';
      spine.add(strapMesh);

      if (!satchelOverCloak && hasBackCloak) {
        adjustCloakOverStraps(spine, cloakMeshes, [strapMesh], 0.022);
      }

      // Brass chest adjustment buckle locked right onto the actual wrapped front strap
      const bucklePt = wrappedSatchelCurve.getPointAt(0.32);
      const sBuckle = new THREE.Mesh(new THREE.BoxGeometry(sWidth + 0.008, 0.036, sThick + 0.01), mats.metal);
      sBuckle.position.copy(bucklePt).add(new THREE.Vector3(0, 0, 0.008));
      sBuckle.rotation.z = 0.65;
      spine.add(sBuckle);
    }
  }

  // Eldrin scroll tube with continuous crossbody leather ribbon strap wrapping cleanly outside/under cloak
  if (profile.scrollTube && dressing.preset !== 'cloak_only') {
    const scrollOverCloak = dressing.scrollTubeLayerMode === 'over_cloak';
    const backObstacle = scrollOverCloak && hasBackCloak ? allBodyAndCloakMeshes : torsoMeshes;
    const measuredBackZ = measureBackSurfaceZ(
      spine,
      [0.14, 0.24, 0.34],
      [-0.08, 0.04, 0.14],
      backObstacle,
      -0.19,
    );
    const tubeZ = scrollOverCloak && hasBackCloak ? Math.min(-0.265, measuredBackZ - 0.062) : Math.min(-0.225, measuredBackZ - 0.056);

    const scrollGroup = new THREE.Group();
    scrollGroup.name = 'scroll_tube';
    scrollGroup.position.set(0.04, 0.24, tubeZ);
    scrollGroup.rotation.z = 0.68;

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.48, Math.max(8, q.limbRad)), mats.boots);
    scrollGroup.add(tube);
    const tubeGroupMeshes: THREE.Mesh[] = [tube];
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.055, Math.max(8, q.limbRad)), mats.metal);
      cap.position.set(0, s * 0.238, 0);
      scrollGroup.add(cap);
      tubeGroupMeshes.push(cap);
    }
    spine.add(scrollGroup);

    const frontZ = (fem ? 0.228 : 0.218) * build;
    const baseScrollPts = [
      new THREE.Vector3(-0.085, 0.395, tubeZ + 0.01),
      new THREE.Vector3(-0.118 * build, 0.478, tubeZ * 0.5),
      new THREE.Vector3(-0.115 * build, 0.462, 0.105),
      new THREE.Vector3(-0.018, 0.33, frontZ),
      new THREE.Vector3(0.118 * build, 0.19, frontZ - 0.005),
      new THREE.Vector3(0.155 * build, 0.08, 0.075),
      new THREE.Vector3(0.16 * build, 0.08, tubeZ * 0.65),
      new THREE.Vector3(0.155, 0.085, tubeZ + 0.01),
    ];
    const obstacles = scrollOverCloak && hasBackCloak ? allBodyAndCloakMeshes : torsoMeshes;
    const margin = (scrollOverCloak && hasBackCloak ? 0.034 : 0.019) + strapSlack;
    const wrappedScrollPts = wrapCurvePointsOutsideMeshes(
      spine,
      baseScrollPts,
      obstacles,
      margin,
      42,
      true,
      {
        shoulderMaxAbsX: (fem ? 0.125 : 0.145) * build,
      },
    );
    let scrollStrap: THREE.Mesh | null = null;
    if (dressing.showStrap) {
      scrollStrap = new THREE.Mesh(
        createRibbonStrapGeometry(new THREE.CatmullRomCurve3(wrappedScrollPts), Math.max(40, q.bodyRad + 20), sWidth * 0.92, sThick),
        mats.leatherDark,
      );
      scrollStrap.name = 'scroll_tube_strap';
      spine.add(scrollStrap);
    }

    if (!scrollOverCloak && hasBackCloak) {
      adjustCloakOverStraps(spine, cloakMeshes, scrollStrap ? [...tubeGroupMeshes, scrollStrap] : tubeGroupMeshes, 0.024);
    }
  }

  const backpackOverCloak = dressing.backpackLayerMode === 'over_cloak';
  let packObj: THREE.Group | null = null;
  if (hasBackpack && dressing.preset !== 'cloak_only') {
    const big = Boolean(profile.bigPack || customization.outfit === 'peddler');
    const halfDepth = big ? 0.115 : 0.076;
    const backObstacle = backpackOverCloak && hasBackCloak ? allBodyAndCloakMeshes : torsoMeshes;
    const measuredBackZ = measureBackSurfaceZ(
      spine,
      [0.14, 0.25, 0.35],
      [-0.1, 0, 0.1],
      backObstacle,
      -0.18,
    );
    // In BOTH over_cloak and under_cloak modes, seat the backpack strictly behind the measured surface (zero torso clipping!)
    const packZ = Math.min(
      backpackOverCloak && hasBackCloak ? (big ? -0.325 : -0.285) : big ? -0.28 : -0.23,
      measuredBackZ - halfDepth - 0.016,
    );
    const strapObs = backpackOverCloak && hasBackCloak ? allBodyAndCloakMeshes : torsoMeshes;
    packObj = addBackpackOrBackPropV2(spine, profile, customization, mats, q, hasBackCloak, build, packZ, strapObs);
  }

  if (
    dressing.showStrap &&
    dressing.preset !== 'cloak_only' &&
    ((profile.backpack && dressing.showBackpack) ||
      customization.outfit === 'peddler' ||
      customization.outfit === 'geographer')
  ) {
    const frontZ = (fem ? 0.224 : 0.212) * build;
    const backAnchorZ = packObj ? packObj.position.z + 0.06 : -0.16;
    const obstacles = backpackOverCloak && hasCloak ? allBodyAndCloakMeshes : torsoMeshes;
    const margin = (backpackOverCloak && hasCloak ? 0.026 : 0.02) + strapSlack;

    if (profile.id === 'aren' && !profile.bigPack && customization.outfit !== 'peddler') {
      // Clean horizontal sternum strap with antique brass clasp connecting Aren's twin shoulder harness straps
      const chestPts = [
        new THREE.Vector3(-0.116 * build, 0.292, frontZ * 0.86),
        new THREE.Vector3(-0.055 * build, 0.288, frontZ * 0.98),
        new THREE.Vector3(0, 0.286, frontZ),
        new THREE.Vector3(0.055 * build, 0.288, frontZ * 0.98),
        new THREE.Vector3(0.116 * build, 0.292, frontZ * 0.86),
      ];
      const wrappedChest = wrapCurvePointsOutsideMeshes(
        spine,
        chestPts,
        obstacles,
        0.022 + strapSlack,
        24,
        false,
        {
          shoulderMaxAbsX: 0.125 * build,
          flankMaxAbsX: 0.132 * build,
        },
      );
      const sternumCurve = new THREE.CatmullRomCurve3(wrappedChest);
      const packCrossStrap = new THREE.Mesh(
        createRibbonStrapGeometry(sternumCurve, 24, sWidth * 0.56, sThick * 0.78),
        mats.leatherDark,
      );
      packCrossStrap.name = 'backpack_cross_strap';
      spine.add(packCrossStrap);

      // Centered antique brass chest clasp
      const claspPt = sternumCurve.getPointAt(0.5);
      const chestClasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.028, sThick + 0.01),
        mats.metal,
      );
      chestClasp.position.copy(claspPt).add(new THREE.Vector3(0, 0, 0.008));
      chestClasp.name = 'backpack_chest_clasp';
      spine.add(chestClasp);

      if (!backpackOverCloak && hasCloak) {
        const underObs = collectMeshes([packObj, packCrossStrap]);
        adjustCloakOverStraps(spine, cloakMeshes, underObs, 0.024);
      }
    } else {
      const basePackStrapPts = [
        new THREE.Vector3(-0.112 * build, 0.415, backAnchorZ),
        new THREE.Vector3(-0.116 * build, 0.47, 0.05),
        new THREE.Vector3(-0.01, 0.31, frontZ),
        new THREE.Vector3(0.122 * build, 0.15, frontZ - 0.008),
        new THREE.Vector3(0.152 * build, 0.075, 0.05),
        new THREE.Vector3(0.145 * build, 0.075, backAnchorZ),
      ];
      const wrappedPackPts = wrapCurvePointsOutsideMeshes(
        spine,
        basePackStrapPts,
        obstacles,
        margin,
        36,
        true,
        {
          shoulderMaxAbsX: (fem ? 0.118 : 0.132) * build,
          flankMaxAbsX: (fem ? 0.132 : 0.158) * build,
        },
      );
      const packCrossStrap = new THREE.Mesh(
        createRibbonStrapGeometry(new THREE.CatmullRomCurve3(wrappedPackPts), Math.max(32, q.bodyRad + 16), sWidth, sThick),
        mats.boots,
      );
      packCrossStrap.name = 'backpack_cross_strap';
      spine.add(packCrossStrap);

      if (!backpackOverCloak && hasCloak) {
        const underObs = collectMeshes([packObj, packCrossStrap]);
        adjustCloakOverStraps(spine, cloakMeshes, underObs, 0.024);
      }
    }
  }

  // NECK & HEAD
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.46, 0);
  spine.add(neck);

  const neckPts = sampleSplinePoints(
    [
      [0.0, -0.04],
      [0.078, -0.02],
      [0.06, 0.045],
      [0.066, 0.11],
      [0.0, 0.115],
    ],
    6,
  );
  const neckMesh = new THREE.Mesh(
    new THREE.LatheGeometry(neckPts, q.limbRad),
    isHiddenFace ? mats.hoodVoid : isShadowFace ? mats.shadowFaceSkin : mats.skin,
  );
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.18, 0);
  head.scale.setScalar(headScale);
  neck.add(head);

  // Skull: smooth anatomical shape (matte hoodVoid ONLY if hiddenFace, shadowFaceSkin for Viandante Grigio, faceSkin for others)
  const skull = new THREE.Mesh(
    createSculptedHeadV2(fem, q),
    isHiddenFace ? mats.hoodVoid : isShadowFace ? mats.shadowFaceSkin : mats.faceSkin,
  );
  skull.name = isHiddenFace ? 'hidden_head_silhouette' : 'face_skin';
  head.add(skull);

  if (isHiddenFace) {
    // STRICT AUREL RULE: ZERO eyes, eyebrows, nose, mouth, ears, beard, or skin!
    head.add(createDeepDoubleHood(mats.primary, mats.hoodVoid, mats.secondary, q, true));
  } else {
    addSculptedFaceV2(head, profile, customization, mats, q);
    addSculptedHairV2(head, customization, mats, q, fem);
    if (
      customization.showHeadwear &&
      customization.headwear !== 'none' &&
      customization.headwear !== 'round_glasses'
    ) {
      addHeadwearV2(head, profile, customization, mats, q);
    }
  }

  // ARTICULATED ARMS & 5-FINGER HANDS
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
    arm.position.set(side * ((fem ? 0.235 : 0.26) * build), 0.39, 0);
    // Natural relaxed stance matching animations.ts baseArmZ so hanging arms clear torso, cloak & straps cleanly
    const hasLeftSideStrap =
      (profile.satchel && dressing.showStrap && dressing.preset !== 'cloak_only') ||
      (profile.scrollTube && dressing.showStrap && dressing.preset !== 'cloak_only');
    const hasDoubleShoulderStrap =
      customization.showProp &&
      customization.prop === 'net_basket' &&
      dressing.showStrap;
    const armExtra =
      (hasLeftSideStrap && label === 'left' ? 0.17 : 0) +
      (hasDoubleShoulderStrap ? 0.14 : 0);
    const armRelaxZ =
      profile.poseStyle === 'open_arms'
        ? 0.34
        : profile.poseStyle === 'composed'
          ? 0.1 + armExtra
          : 0.08 + armExtra;
    arm.rotation.z = side * armRelaxZ;
    spine.add(arm);

    const pauldronMat =
      customization.outfit === 'captain' || customization.outfit === 'guardian'
        ? mats.metal
        : mats.accent;
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.088 * build, q.limbRad, Math.max(6, q.limbRings)),
      pauldronMat,
    );
    pauldron.position.set(side * 0.015, 0.015, 0);
    pauldron.scale.set(1.06, 0.88, 1.0);
    arm.add(pauldron);

    const upperPts = sampleSplinePoints(
      [
        [0.0, 0.02],
        [0.068, 0.0],
        [0.062, -0.13],
        [0.052, -0.26],
        [0.0, -0.27],
      ],
      q.limbRings,
    );
    const upperArm = new THREE.Mesh(new THREE.LatheGeometry(upperPts, q.limbRad), mats.primary);
    arm.add(upperArm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, q.limbRad, Math.max(6, q.limbRings - 1)), mats.primary);
    elbow.position.set(0, -0.26, 0);
    arm.add(elbow);

    const forearm = new THREE.Group();
    forearm.name = `${label}Forearm`;
    forearm.position.set(0, -0.26, 0);
    arm.add(forearm);

    const forePts = sampleSplinePoints(
      [
        [0.0, 0.01],
        [0.054, 0.0],
        [0.056, -0.09],
        [0.044, -0.21],
        [0.0, -0.22],
      ],
      q.limbRings,
    );
    const lowerSleeve = new THREE.Mesh(
      new THREE.LatheGeometry(forePts, q.limbRad),
      customization.outfit === 'blacksmith' || customization.outfit === 'inventor'
        ? mats.skin
        : mats.secondary,
    );
    forearm.add(lowerSleeve);

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.046, 0.1, q.limbRad),
      customization.outfit === 'captain' || customization.outfit === 'blacksmith'
        ? mats.metal
        : mats.boots,
    );
    bracer.position.set(0, -0.16, 0);
    forearm.add(bracer);

    const hand = new THREE.Group();
    hand.name = `${label}Hand`;
    hand.position.set(0, -0.23, 0);
    forearm.add(hand);

    const handMat = hasGloves ? mats.leatherDark : mats.skin;
    const isGrippingProp =
      label === 'right' &&
      customization.showProp &&
      customization.prop !== 'none' &&
      customization.prop !== 'net_basket' &&
      customization.prop !== 'light_orb' &&
      customization.prop !== 'open_ledger' &&
      customization.prop !== 'merchant_ledger' &&
      customization.prop !== 'tome_book';
    addArticulatedHandV2(hand, side, label, handMat, q, isGrippingProp);
    armRefs[label] = hand;
  }

  if (customization.showProp && customization.prop !== 'none') {
    addSignatureProp(armRefs.right, armRefs.left, pelvis, customization, mats, q.propScale, spine);
    // Wrap Tessa's net basket woven shoulder straps cleanly outside her actual torso/oilskin jacket
    if (customization.prop === 'net_basket') {
      root.updateMatrixWorld(true);
      for (const s of [-1, 1]) {
        const name = s === 1 ? 'net_basket_strap_left' : 'net_basket_strap_right';
        const oldStrap = spine.getObjectByName(name) as THREE.Mesh | undefined;
        if (!oldStrap) continue;
        const basePts = [
          new THREE.Vector3(s * 0.105 * build, 0.36, -0.175),
          new THREE.Vector3(s * 0.112 * build, 0.468, -0.02),
          new THREE.Vector3(s * 0.122 * build, 0.425, 0.155),
          new THREE.Vector3(s * 0.132 * build, 0.24, 0.215 * build),
          new THREE.Vector3(s * 0.145 * build, 0.105, 0.085),
          new THREE.Vector3(s * 0.135 * build, 0.095, -0.185),
        ];
        const segs = Math.max(18, q.hairTub);
        const wrapped = wrapCurvePointsOutsideMeshes(
          spine,
          basePts,
          torsoMeshes,
          0.022 + strapSlack,
          segs,
          true,
          {
            shoulderMaxAbsX: (fem ? 0.116 : 0.13) * build,
          },
        );
        oldStrap.geometry.dispose();
        oldStrap.geometry = createRibbonStrapGeometry(
          new THREE.CatmullRomCurve3(wrapped),
          segs,
          sWidth * 0.85,
          sThick,
        );
        oldStrap.visible = dressing.showStrap;
      }
    }
  }

  // Attach independent anatomical anchor nodes (Fase 6.1)
  const anchors = attachAnatomicalAnchors(spine, pelvis, armRefs.left, armRefs.right, build, fem);
  root.userData.anchors = anchors;

  // Apply manual per-accessory transforms (Fase 7.2)
  const accTransforms = customization.accessoryTransforms;
  if (accTransforms) {
    for (const [accName, tr] of Object.entries(accTransforms)) {
      const obj = root.getObjectByName(accName);
      if (!obj || !tr) continue;
      obj.position.x += tr.posX || 0;
      obj.position.y += tr.posY || 0;
      obj.position.z += tr.posZ || 0;
      obj.rotation.x += THREE.MathUtils.degToRad(tr.rotX || 0);
      obj.rotation.y += THREE.MathUtils.degToRad(tr.rotY || 0);
      obj.rotation.z += THREE.MathUtils.degToRad(tr.rotZ || 0);
      if (Number.isFinite(tr.scale) && tr.scale > 0.25 && tr.scale < 2.5) {
        obj.scale.multiplyScalar(tr.scale);
      }
    }
  }

  // ARTICULATED LEGS & SHAPED BOOTS (strict grounding at y = 0.000)
  for (const side of [-1, 1]) {
    const label = side === 1 ? 'left' : 'right';
    const leg = new THREE.Group();
    leg.name = `${label}Leg`;
    leg.position.set(side * (0.112 * build), -0.02, 0);
    pelvis.add(leg);

    const thighPts = sampleSplinePoints(
      [
        [0.0, 0.02],
        [0.088, -0.02],
        [0.085, -0.18],
        [0.068, -0.4],
        [0.0, -0.42],
      ],
      q.limbRings,
    );
    leg.add(new THREE.Mesh(new THREE.LatheGeometry(thighPts, q.limbRad), mats.secondary));

    const shin = new THREE.Group();
    shin.name = `${label}Shin`;
    shin.position.set(0, -0.42, 0);
    leg.add(shin);

    const knee = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, q.limbRad, Math.max(6, q.limbRings - 1)),
      customization.outfit === 'captain' ? mats.metal : mats.leatherDark,
    );
    knee.position.set(0, 0.0, 0.028);
    knee.scale.set(0.95, 0.85, 0.82);
    shin.add(knee);

    const bootPts = sampleSplinePoints(
      [
        [0.0, -0.36],
        [0.056, -0.35],
        [0.062, -0.25],
        [0.075, -0.14],
        [0.082, -0.04],
        [0.0, -0.03],
      ],
      q.limbRings,
    );
    shin.add(new THREE.Mesh(new THREE.LatheGeometry(bootPts, q.limbRad), mats.boots));

    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.02, q.hairRad, q.limbRad),
      mats.leatherDark,
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.055, 0);
    shin.add(cuff);

    // Shaped foot body + rounded toe + welt + heel strictly resting at y = -0.420 (world y = 0.000)
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.05, 0.088), mats.leatherDark);
    heel.position.set(0, -0.395, -0.015);
    shin.add(heel);

    const vamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.066, q.limbRad, Math.max(6, q.limbRings - 1)),
      mats.boots,
    );
    vamp.scale.set(0.9, 0.64, 1.55);
    vamp.position.set(0, -0.368, 0.082);
    shin.add(vamp);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.026, 0.242), mats.leatherDark);
    sole.position.set(0, -0.407, 0.062);
    shin.add(sole);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, q.limbRad, Math.max(6, q.limbRings - 1)),
      mats.leatherDark,
    );
    toeCap.scale.set(0.95, 0.56, 0.92);
    toeCap.position.set(0, -0.376, 0.148);
    shin.add(toeCap);
  }

  enableShadows(root);
  root.updateMatrixWorld(true);

  const propHold = getPropHoldStyle(customization);
  const hasSideStrapForAnim =
    (Boolean(profile.satchel) && dressing.showStrap && dressing.preset !== 'cloak_only') ||
    (Boolean(profile.scrollTube) && dressing.showStrap && dressing.preset !== 'cloak_only') ||
    (customization.showProp && customization.prop === 'net_basket' && dressing.showStrap);
  const clips = buildCharacterAnimations(pelvisBaseY, profile.poseStyle ?? 'neutral', propHold, hasSideStrapForAnim);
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

/**
 * Dedicated procedural builder for Timo (Custode del Primo Legame) —
 * magical honey-furred fox creature with large head, pointed ears, short muzzle,
 * slightly crouched stance, and tail with luminous golden tuft tip.
 * True game-table height = 0.35 m (scaled cleanly on `rig`).
 */
function buildFoxCreatureV2(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): BuiltCharacter {
  const qLevel = customization.qualityLevel ?? 'high';
  const mats = createCharacterMaterials(profile, customization, maxAnisotropy);
  const height = customization.proportions.height; // default 0.35

  // Segment scaling tuned so Timo hits 5k-8k (standard), 10k-18k (high), 20k-30k (ultra)
  const seg = qLevel === 'ultra' ? 28 : qLevel === 'high' ? 21 : 13;
  const ring = qLevel === 'ultra' ? 20 : qLevel === 'high' ? 15 : 10;
  const earSeg = qLevel === 'ultra' ? 20 : qLevel === 'high' ? 15 : 10;
  const tailSeg = qLevel === 'ultra' ? 22 : qLevel === 'high' ? 16 : 11;

  const root = new THREE.Group();
  root.name = `Terrarkana_${profile.id}`;
  root.userData.characterId = profile.id;

  const scaleWrapper = new THREE.Group();
  scaleWrapper.name = 'rig';
  scaleWrapper.scale.setScalar(height);
  root.add(scaleWrapper);

  // Pelvis positioned so ALL 4 PAWS (front & hind) rest strictly at rig y = 0.000
  const pelvisBaseY = 0.58;
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, pelvisBaseY, 0);
  scaleWrapper.add(pelvis);

  // Horizontal quadruped fox torso
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.0, 0);
  pelvis.add(spine);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, seg, ring), mats.primary);
  body.scale.set(0.94, 0.8, 1.56);
  body.position.set(0, 0.08, 0.02);
  spine.add(body);

  // Cream chest & belly underside
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, seg, ring), mats.secondary);
  belly.scale.set(0.84, 0.66, 1.38);
  belly.position.set(0, -0.02, 0.08);
  spine.add(belly);

  // Fluffy collar ruff framing chest & front shoulders
  const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.092, ring, seg), mats.secondary);
  ruff.rotation.x = Math.PI * 0.24;
  ruff.position.set(0, 0.14, 0.34);
  spine.add(ruff);

  // Tail mounted on capePivot at the rear rump so idle/walk animations wag it happily!
  const capePivot = new THREE.Group();
  capePivot.name = 'capePivot';
  capePivot.position.set(0, 0.12, -0.36);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.1, -0.24),
    new THREE.Vector3(0, 0.34, -0.46),
    new THREE.Vector3(0, 0.6, -0.48),
    new THREE.Vector3(0, 0.74, -0.34),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, tailSeg * 2, tailSeg, (t) => {
    if (t < 0.15) return THREE.MathUtils.lerp(0.08, 0.15, t / 0.15);
    if (t < 0.65) return THREE.MathUtils.lerp(0.15, 0.2, (t - 0.15) / 0.5);
    return THREE.MathUtils.lerp(0.2, 0.09, (t - 0.65) / 0.35);
  });
  const tailMesh = new THREE.Mesh(tailGeo, mats.primary);
  tailMesh.name = 'fox_tail';
  capePivot.add(tailMesh);

  // Luminous golden tuft tip of the tail (Custode del Primo Legame)
  const glowTip = new THREE.Mesh(new THREE.SphereGeometry(0.132, seg, ring), mats.foxGlow);
  glowTip.name = 'fox_tail_glow';
  glowTip.scale.set(0.95, 1.36, 0.95);
  glowTip.position.set(0, 0.78, -0.31);
  glowTip.rotation.x = 0.45;
  capePivot.add(glowTip);

  const glowFlame = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.23, earSeg), mats.foxGlow);
  glowFlame.position.set(0, 0.91, -0.26);
  glowFlame.rotation.x = 0.35;
  capePivot.add(glowFlame);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.168, 0.014, Math.max(6, Math.round(ring * 0.6)), seg),
    mats.glowAmber,
  );
  halo.position.set(0, 0.8, -0.3);
  halo.rotation.x = Math.PI / 2 - 0.3;
  capePivot.add(halo);

  spine.add(capePivot);

  // Neck & large expressive fox head mounted forward above the front shoulders
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.22, 0.36);
  spine.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.22, 0.14);
  head.scale.setScalar(customization.proportions.headScale * 1.16);
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.31, seg, ring), mats.primary);
  skull.name = 'face_skin';
  skull.scale.set(1.14, 0.94, 1.04);
  head.add(skull);

  // Cream cheek fluff
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.17, seg, ring), mats.secondary);
    cheek.scale.set(1.22, 0.68, 0.82);
    cheek.position.set(side * 0.195, -0.075, 0.075);
    head.add(cheek);
  }

  // Short rounded muzzle + dark fox nose + gentle smile
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.132, seg, ring), mats.secondary);
  muzzle.scale.set(1.06, 0.72, 1.28);
  muzzle.position.set(0, -0.07, 0.27);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, Math.max(8, earSeg), Math.max(6, Math.round(ring * 0.7))), mats.eyePupil);
  nose.name = 'nose';
  nose.scale.set(1.18, 0.82, 0.9);
  nose.position.set(0, -0.032, 0.43);
  head.add(nose);

  const mouth = new THREE.Group();
  mouth.name = 'mouth';
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.065, -0.102, 0.35),
    new THREE.Vector3(-0.02, -0.118, 0.395),
    new THREE.Vector3(0, -0.102, 0.405),
    new THREE.Vector3(0.02, -0.118, 0.395),
    new THREE.Vector3(0.065, -0.102, 0.35),
  ]);
  mouth.add(new THREE.Mesh(createTaperedTubeGeometry(smileCurve, Math.max(8, earSeg), 6, () => 0.008), mats.lipLine));
  head.add(mouth);

  // Large pointed fox ears with cream inner shell
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = side === 1 ? 'ear_left' : 'ear_right';
    ear.position.set(side * 0.22, 0.24, -0.02);
    ear.rotation.z = side * -0.34;
    ear.rotation.x = 0.08;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, earSeg, Math.max(4, Math.round(ring * 0.45))), mats.primary);
    outer.position.y = 0.14;
    outer.scale.set(0.82, 1.0, 0.62);
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.27, earSeg, Math.max(3, Math.round(ring * 0.3))), mats.secondary);
    inner.position.set(0, 0.12, 0.036);
    inner.scale.set(0.78, 1.0, 0.45);
    ear.add(inner);

    const tipDark = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.115, earSeg), mats.boots);
    tipDark.position.set(0, 0.29, 0);
    tipDark.scale.set(0.8, 1.0, 0.62);
    ear.add(tipDark);

    head.add(ear);
  }

  // Expressive large dark eyes with twin glints & small friendly eyebrows
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.name = side === 1 ? 'eye_left' : 'eye_right';
    eyeGroup.position.set(side * 0.135, 0.045, 0.265);
    eyeGroup.rotation.y = side * 0.32;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.066, earSeg, Math.max(8, Math.round(ring * 0.7))), mats.eyeIris);
    iris.scale.set(1.0, 1.12, 0.68);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, earSeg, Math.max(6, Math.round(ring * 0.6))), mats.eyePupil);
    pupil.scale.set(1.0, 1.1, 0.52);
    pupil.position.set(0, 0, 0.031);
    eyeGroup.add(pupil);

    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), mats.eyeGlint);
    glint1.position.set(side * -0.017, 0.022, 0.047);
    eyeGroup.add(glint1);

    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), mats.eyeGlint);
    glint2.position.set(side * 0.015, -0.018, 0.047);
    eyeGroup.add(glint2);

    head.add(eyeGroup);

    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), mats.secondary);
    brow.name = side === 1 ? 'eyebrow_left' : 'eyebrow_right';
    brow.scale.set(1.3, 0.55, 0.5);
    brow.position.set(side * 0.13, 0.142, 0.258);
    brow.rotation.z = side * 0.22;
    head.add(brow);
  }

  // Front legs & grounded paws strictly touching rig y = 0.000 (pelvisBaseY 0.58 - 0.02 - 0.505 - 0.055 = 0.000)
  for (const side of [-1, 1]) {
    const label = side === 1 ? 'left' : 'right';
    const arm = new THREE.Group();
    arm.name = `${label}Arm`;
    arm.position.set(side * 0.165, -0.02, 0.26);
    spine.add(arm);

    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.115, tailSeg, Math.max(6, Math.round(ring * 0.65))), mats.primary);
    upper.scale.set(0.76, 1.5, 0.85);
    upper.position.set(0, -0.14, 0);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.name = `${label}Forearm`;
    forearm.position.set(0, -0.26, 0);
    arm.add(forearm);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.26, tailSeg), mats.primary);
    lower.position.set(0, -0.13, 0.01);
    forearm.add(lower);

    const hand = new THREE.Group();
    hand.name = `${label}Hand`;
    hand.position.set(0, -0.245, 0.025);
    forearm.add(hand);

    // Grounded paw bottom exactly at hand local y = -0.055 (0.58 - 0.02 - 0.26 - 0.245 - 0.055 = 0.000)
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.088, tailSeg, Math.max(6, Math.round(ring * 0.65))), mats.boots);
    paw.scale.set(0.95, 0.625, 1.32);
    paw.position.set(0, 0, 0.03);
    hand.add(paw);

    const fg = new THREE.Group();
    fg.name = `hand_${label}_fingers`;
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), mats.boots);
      toe.position.set(i * 0.032, -0.029, 0.115);
      fg.add(toe);
    }
    hand.add(fg);
  }

  // Hind legs & grounded paws strictly touching rig y = 0.000 (pelvisBaseY 0.58 - 0.02 - 0.28 - 0.225 - 0.055 = 0.000)
  for (const side of [-1, 1]) {
    const label = side === 1 ? 'left' : 'right';
    const leg = new THREE.Group();
    leg.name = `${label}Leg`;
    leg.position.set(side * 0.18, -0.02, -0.25);
    pelvis.add(leg);

    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.145, seg, ring), mats.primary);
    thigh.scale.set(0.74, 1.24, 1.06);
    thigh.position.set(0, -0.14, -0.015);
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.name = `${label}Shin`;
    shin.position.set(0, -0.28, -0.025);
    leg.add(shin);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.24, tailSeg), mats.primary);
    lower.position.set(0, -0.115, 0.02);
    shin.add(lower);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.088, tailSeg, Math.max(6, Math.round(ring * 0.65))), mats.boots);
    paw.scale.set(0.95, 0.625, 1.38);
    paw.position.set(0, -0.225, 0.068);
    shin.add(paw);

    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), mats.boots);
      toe.position.set(i * 0.031, -0.255, 0.158);
      shin.add(toe);
    }
  }

  enableShadows(root);

  const clips = buildCharacterAnimations(pelvisBaseY, 'crouch', 'none');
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

export function buildCharacterModel(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): BuiltCharacter {
  if (profile.species === 'fox') {
    return buildFoxCreatureV2(profile, customization, maxAnisotropy);
  }
  if (customization.modelRevision === 'v1') {
    return buildCharacterModelV1(profile, customization, maxAnisotropy);
  }
  return buildCharacterModelV2(profile, customization, maxAnisotropy);
}
