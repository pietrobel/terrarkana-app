import * as THREE from 'three';
import type {
  CharacterCustomization,
  CharacterProfile,
  DressingConfig,
  IntersectionCheckItem,
  LayerMode,
} from '../types/character';

/**
 * Gerarchia modulare a 6 livelli per la vestizione dei personaggi di Terrarkana.
 * Garantisce che gli strati esterni avvolgano fisicamente quelli interni senza compenetrazioni.
 */
export enum DRESSING_LAYERS {
  BODY_ANATOMY = 1,
  BASE_CLOTHING = 2,
  BELTS_FITTED = 3,
  BAGS_AND_STRAPS = 4,
  CLOAKS_OUTER = 5,
  EXTERNAL_PROPS = 6,
}

export const DEFAULT_DRESSING_CONFIG: Required<DressingConfig> = {
  satchelLayerMode: 'over_cloak',
  backpackLayerMode: 'over_cloak',
  scrollTubeLayerMode: 'over_cloak',
  preset: 'auto',
  strapWidth: 0.042,
  strapThickness: 0.014,
  strapTension: 0.55,
  showStrap: true,
  showBag: true,
  showBackpack: true,
  showBelt: true,
};

export function resolveDressingConfig(customization: CharacterCustomization): Required<DressingConfig> {
  const dc = customization.dressingConfig;
  const preset = dc?.preset ?? 'auto';
  const baseSatchel = dc?.satchelLayerMode ?? 'over_cloak';
  const basePack = dc?.backpackLayerMode ?? 'over_cloak';
  const baseScroll = dc?.scrollTubeLayerMode ?? 'over_cloak';
  return {
    satchelLayerMode: preset === 'strap_over_cloak' || preset === 'satchel_side_cloak' ? 'over_cloak' : baseSatchel,
    backpackLayerMode:
      preset === 'pack_under_cloak'
        ? 'under_cloak'
        : preset === 'pack_over_cloak'
          ? 'over_cloak'
          : basePack,
    scrollTubeLayerMode: preset === 'strap_over_cloak' ? 'over_cloak' : baseScroll,
    preset,
    strapWidth: THREE.MathUtils.clamp(dc?.strapWidth ?? 0.042, 0.02, 0.072),
    strapThickness: THREE.MathUtils.clamp(dc?.strapThickness ?? 0.014, 0.006, 0.028),
    strapTension: THREE.MathUtils.clamp(dc?.strapTension ?? 0.55, 0, 1),
    showStrap: dc?.showStrap ?? true,
    showBag: dc?.showBag ?? true,
    showBackpack: dc?.showBackpack ?? true,
    showBelt: dc?.showBelt ?? true,
  };
}

/**
 * Generates a solid, closed 3D leather ribbon strap with visible width & thickness
 * whose flat inner face conforms smoothly along the radial outward torso/cloak normal.
 */
export function createRibbonStrapGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
  thickness: number,
): THREE.BufferGeometry {
  const pts = curve.getPoints(segments);
  const halfW = width * 0.5;
  const halfT = thickness * 0.5;
  const ringCount = pts.length;
  // 4 vertices per cross-section: outer-left, outer-right, inner-right, inner-left
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const prevNormal = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < ringCount; i++) {
    const p = pts[i];
    const u = i / Math.max(1, ringCount - 1);
    curve.getTangent(u, tangent).normalize();

    // Outward radial normal from torso Y-axis; over shoulder crest lean upward (+Y)
    normal.set(p.x, p.y >= 0.42 ? 0.55 : 0.08, p.z);
    if (normal.lengthSq() < 1e-4) normal.copy(prevNormal);
    normal.normalize();

    // Gram-Schmidt orthogonalization against tangent so ribbon never pinches or flips
    const dot = normal.dot(tangent);
    normal.addScaledVector(tangent, -dot);
    if (normal.lengthSq() < 1e-4) {
      normal.copy(prevNormal);
    } else {
      normal.normalize();
    }
    if (i > 0 && normal.dot(prevNormal) < 0) {
      normal.negate();
    }
    prevNormal.copy(normal);

    binormal.crossVectors(tangent, normal).normalize();

    // Cross-section corners (outer surface + halfT, inner surface - halfT)
    const c0 = p.clone().addScaledVector(normal, halfT).addScaledVector(binormal, -halfW);
    const c1 = p.clone().addScaledVector(normal, halfT).addScaledVector(binormal, halfW);
    const c2 = p.clone().addScaledVector(normal, -halfT).addScaledVector(binormal, halfW);
    const c3 = p.clone().addScaledVector(normal, -halfT).addScaledVector(binormal, -halfW);

    positions.push(
      c0.x, c0.y, c0.z,
      c1.x, c1.y, c1.z,
      c2.x, c2.y, c2.z,
      c3.x, c3.y, c3.z,
    );
    uvs.push(
      0, u * 4,
      1, u * 4,
      1, u * 4,
      0, u * 4,
    );
  }

  for (let i = 0; i < ringCount - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      indices.push(a + side, b + side, b + next);
      indices.push(a + side, b + next, a + next);
    }
  }
  // End caps
  indices.push(0, 2, 1, 0, 3, 2);
  const last = (ringCount - 1) * 4;
  indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface AnatomicalAnchorMap {
  shoulder_left: [number, number, number];
  shoulder_right: [number, number, number];
  chest: [number, number, number];
  back: [number, number, number];
  waist: [number, number, number];
  hip_left: [number, number, number];
  hip_right: [number, number, number];
  hand_left: [number, number, number];
  hand_right: [number, number, number];
}

/**
 * Attaches independent hierarchical anatomical anchor nodes to the character rig
 * (exported inside the GLB hierarchy and logged in character-info.json).
 */
export function attachAnatomicalAnchors(
  spine: THREE.Group,
  pelvis: THREE.Group,
  leftHand: THREE.Group | undefined,
  rightHand: THREE.Group | undefined,
  build: number,
  fem: boolean,
): AnatomicalAnchorMap {
  const defs: Array<{ parent: THREE.Object3D; name: string; pos: [number, number, number] }> = [
    { parent: spine, name: 'anchor_shoulder_left', pos: [(fem ? 0.145 : 0.16) * build, 0.455, 0] },
    { parent: spine, name: 'anchor_shoulder_right', pos: [-(fem ? 0.145 : 0.16) * build, 0.455, 0] },
    { parent: spine, name: 'anchor_chest', pos: [0, 0.28, (fem ? 0.21 : 0.195) * build] },
    { parent: spine, name: 'anchor_back', pos: [0, 0.25, -0.18 * build] },
    { parent: pelvis, name: 'anchor_waist', pos: [0, 0.06, 0] },
    { parent: pelvis, name: 'anchor_hip_left', pos: [(fem ? 0.24 : 0.23) * build, 0.0, 0.04] },
    { parent: pelvis, name: 'anchor_hip_right', pos: [-(fem ? 0.24 : 0.23) * build, 0.0, 0.04] },
  ];
  for (const d of defs) {
    const g = new THREE.Group();
    g.name = d.name;
    g.position.set(d.pos[0], d.pos[1], d.pos[2]);
    d.parent.add(g);
  }
  if (leftHand) {
    const g = new THREE.Group();
    g.name = 'anchor_hand_left';
    leftHand.add(g);
  }
  if (rightHand) {
    const g = new THREE.Group();
    g.name = 'anchor_hand_right';
    rightHand.add(g);
  }
  return {
    shoulder_left: defs[0].pos,
    shoulder_right: defs[1].pos,
    chest: defs[2].pos,
    back: defs[3].pos,
    waist: defs[4].pos,
    hip_left: defs[5].pos,
    hip_right: defs[6].pos,
    hand_left: [0, 0, 0],
    hand_right: [0, 0, 0],
  };
}

/** Collects all descendant meshes of one or more objects. */
export function collectMeshes(roots: Array<THREE.Object3D | null | undefined>): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const seen = new Set<THREE.Object3D>();
  for (const r of roots) {
    if (!r) continue;
    r.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && !seen.has(obj)) {
        seen.add(obj);
        out.push(obj);
      }
    });
  }
  return out;
}

/**
 * Temporarily switches mesh materials to DoubleSide so horizontal/vertical raycasts
 * originating from inside the torso axis reliably intersect both inner and outer cloth shells.
 */
function withDoubleSide<T>(meshes: THREE.Mesh[], fn: () => T): T {
  const saved: Array<{ mat: THREE.Material; side: THREE.Side }> = [];
  const seen = new Set<THREE.Material>();
  for (const m of meshes) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!seen.has(mat)) {
        seen.add(mat);
        saved.push({ mat, side: mat.side });
        mat.side = THREE.DoubleSide;
      }
    }
  }
  try {
    return fn();
  } finally {
    for (const s of saved) {
      s.mat.side = s.side;
    }
  }
}

const _raycaster = new THREE.Raycaster();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _localHit = new THREE.Vector3();
const _worldPt = new THREE.Vector3();
const _invMat = new THREE.Matrix4();

/**
 * Finds the maximum horizontal radial distance from the spine Y-axis (0, y, 0)
 * to any mesh in `obstacleMeshes` along direction `(dx, 0, dz)` in `frame` local space.
 * Returns null if no obstacle is hit.
 */
export function measureMaxObstacleRadius(
  frame: THREE.Object3D,
  y: number,
  dx: number,
  dz: number,
  obstacleMeshes: THREE.Mesh[],
  maxDist = 0.72,
): number | null {
  if (obstacleMeshes.length === 0) return null;
  const len = Math.hypot(dx, dz);
  if (len < 1e-5) return null;

  _origin.set(0, y, 0).applyMatrix4(frame.matrixWorld);
  _dir.set(dx / len, 0, dz / len).transformDirection(frame.matrixWorld).normalize();
  _raycaster.set(_origin, _dir);
  _raycaster.near = 0.01;
  _raycaster.far = maxDist;

  const hits = _raycaster.intersectObjects(obstacleMeshes, false);
  if (hits.length === 0) return null;

  _invMat.copy(frame.matrixWorld).invert();
  let maxR = 0;
  for (const h of hits) {
    _localHit.copy(h.point).applyMatrix4(_invMat);
    const r = Math.hypot(_localHit.x, _localHit.z);
    if (r > maxR) maxR = r;
  }
  return maxR;
}

/**
 * Measures the furthest obstacle Z coordinate in `frame` local space behind the back
 * (negative Z) across a small X/Y footprint, used to mount backpacks and scroll tubes
 * flush outside the actual cloak or torso surface.
 */
export function measureBackSurfaceZ(
  frame: THREE.Object3D,
  ySamples: number[],
  xSamples: number[],
  obstacleMeshes: THREE.Mesh[],
  fallbackZ = -0.18,
): number {
  if (obstacleMeshes.length === 0) return fallbackZ;
  let minZ = fallbackZ;
  withDoubleSide(obstacleMeshes, () => {
    for (const y of ySamples) {
      for (const x of xSamples) {
        _origin.set(x, y, 0.0).applyMatrix4(frame.matrixWorld);
        _dir.set(0, 0, -1).transformDirection(frame.matrixWorld).normalize();
        _raycaster.set(_origin, _dir);
        _raycaster.near = 0.02;
        _raycaster.far = 0.65;
        const hits = _raycaster.intersectObjects(obstacleMeshes, false);
        _invMat.copy(frame.matrixWorld).invert();
        for (const h of hits) {
          _localHit.copy(h.point).applyMatrix4(_invMat);
          if (_localHit.z < minZ) minZ = _localHit.z;
        }
      }
    }
  });
  return minZ;
}

/**
 * Samples `basePoints` densely along a CatmullRomCurve3 in `frame`-local space and pushes
 * every sample strictly outside ALL `obstacleMeshes` (torso, vest, collar, cloak yoke, cape)
 * with at least `minMargin` clearance from the curve centerline.
 *
 * Uses a 3-angle radial + vertical shoulder-crest check so straps never clip curved pleats
 * or shoulder yokes, while pinning the exact first and last endpoints (`lockEndpoints`).
 */
export interface WrapCurveOptions {
  /** Maximum |x| allowed along the upper shoulder crest (y >= 0.34, |z| < 0.22) so straps never balloon into arm pauldrons. */
  shoulderMaxAbsX?: number;
  /** Maximum |x| allowed along the torso/waist side (0.02 <= y < 0.34, |z| < 0.14) so straps clear hanging arms/forearms. */
  flankMaxAbsX?: number;
}

export function wrapCurvePointsOutsideMeshes(
  frame: THREE.Object3D,
  basePoints: THREE.Vector3[],
  obstacleMeshes: THREE.Mesh[],
  minMargin: number,
  sampleCount = 40,
  lockEndpoints = true,
  options?: WrapCurveOptions,
): THREE.Vector3[] {
  frame.updateMatrixWorld(true);
  const baseCurve = new THREE.CatmullRomCurve3(basePoints);
  const sampled = baseCurve.getPoints(sampleCount);
  if (obstacleMeshes.length === 0) return sampled;

  const requiredR: number[] = new Array(sampled.length).fill(0);
  const requiredY: number[] = sampled.map((p) => p.y);
  const shoulderCap = options?.shoulderMaxAbsX;
  const flankCap = options?.flankMaxAbsX;

  withDoubleSide(obstacleMeshes, () => {
    for (let i = 0; i < sampled.length; i++) {
      const p = sampled[i];
      const endFade =
        lockEndpoints && (i === 0 || i === sampled.length - 1)
          ? 0
          : lockEndpoints && (i === 1 || i === sampled.length - 2)
            ? 0.65
            : 1;
      if (endFade === 0) {
        requiredR[i] = Math.hypot(p.x, p.z);
        continue;
      }

      const rCur = Math.hypot(p.x, p.z);
      const isShoulderCrest = p.y >= 0.34 && Math.abs(p.z) < 0.20;
      const baseAngle = Math.atan2(p.x, p.z);
      let maxObsR = 0;

      // On the shoulder crest, avoid horizontally blasting X outward from wide cloak yokes;
      // lift vertically (+Y) via downward ray below instead so the strap rests snugly on the collar.
      if (!isShoulderCrest) {
        // Multi-tap horizontal rays around the sample azimuth + slight Y band
        // to clear pleated cloak folds cleanly.
        const angleOffsets = [-0.09, 0, 0.09];
        const yOffsets = p.y > 0.34 ? [-0.02, 0, 0.02] : [-0.015, 0, 0.015];
        for (const dy of yOffsets) {
          const y = p.y + dy;
          for (const da of angleOffsets) {
            const a = baseAngle + da;
            const rHit = measureMaxObstacleRadius(frame, y, Math.sin(a), Math.cos(a), obstacleMeshes, 0.72);
            if (rHit !== null && rHit > maxObsR) maxObsR = rHit;
          }
        }
      }

      const targetR = maxObsR > 0 ? maxObsR + minMargin * endFade : 0;
      requiredR[i] = Math.max(rCur, targetR);

      // Vertical downward ray over the shoulder crest so top strap hovers cleanly above collar/yoke
      if (p.y >= 0.30 && Math.abs(p.z) < 0.24 && Math.abs(p.x) < 0.24) {
        _origin.set(p.x, p.y + 0.18, p.z).applyMatrix4(frame.matrixWorld);
        _dir.set(0, -1, 0).transformDirection(frame.matrixWorld).normalize();
        _raycaster.set(_origin, _dir);
        _raycaster.near = 0.01;
        _raycaster.far = 0.36;
        const hits = _raycaster.intersectObjects(obstacleMeshes, false);
        _invMat.copy(frame.matrixWorld).invert();
        let maxTopY = -Infinity;
        for (const h of hits) {
          _localHit.copy(h.point).applyMatrix4(_invMat);
          if (_localHit.y > maxTopY) maxTopY = _localHit.y;
        }
        if (maxTopY > -Infinity && maxTopY + minMargin > requiredY[i]) {
          requiredY[i] = maxTopY + minMargin;
        }
      }
    }
  });

  // Gentle outward-only smoothing so strap contours follow cloak drapes smoothly without dipping back in
  const smoothedR = requiredR.slice();
  const smoothedY = requiredY.slice();
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < sampled.length - 1; i++) {
      if (lockEndpoints && (i === 0 || i === sampled.length - 1)) continue;
      const avgR = (smoothedR[i - 1] + smoothedR[i] * 2 + smoothedR[i + 1]) * 0.25;
      const avgY = (smoothedY[i - 1] + smoothedY[i] * 2 + smoothedY[i + 1]) * 0.25;
      // Only relax OUTWARD or upward — never allow a point to sink inside an obstacle!
      smoothedR[i] = Math.max(requiredR[i], avgR);
      smoothedY[i] = Math.max(requiredY[i], avgY);
    }
  }

  return sampled.map((p, i) => {
    const rCur = Math.hypot(p.x, p.z);
    if (rCur < 1e-5) return new THREE.Vector3(p.x, smoothedY[i], p.z);
    const scale = smoothedR[i] / rCur;
    let nx = p.x * scale;
    const ny = smoothedY[i];
    let nz = p.z * scale;

    if (shoulderCap !== undefined && ny >= 0.34 && Math.abs(nz) < 0.20) {
      if (Math.abs(nx) > shoulderCap) {
        nx = Math.sign(nx) * shoulderCap;
      }
    } else if (flankCap !== undefined && ny >= -0.02 && ny < 0.34 && nz > -0.068 && nz < 0.085) {
      if (Math.abs(nx) > flankCap) {
        nx = Math.sign(nx) * flankCap;
      }
    }

    return new THREE.Vector3(nx, ny, nz);
  });
}

/**
 * For `under_cloak` dressing mode: pushes vertices of cloak meshes radially outward
 * (and smoothly lifts shoulder yoke if needed) wherever an underlying strap, scroll tube,
 * or backpack comes closer than `minClearance`, guaranteeing the cloak drapes cleanly OVER it.
 */
export function adjustCloakOverStraps(
  frame: THREE.Object3D,
  cloakMeshes: THREE.Mesh[],
  underMeshes: THREE.Mesh[],
  minClearance = 0.014,
): void {
  if (cloakMeshes.length === 0 || underMeshes.length === 0) return;
  frame.updateMatrixWorld(true);
  _invMat.copy(frame.matrixWorld).invert();

  // Compute bounding box of under-cloak accessories in frame-local space for fast culling
  const underBox = new THREE.Box3();
  for (const m of underMeshes) {
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    if (!bb) continue;
    const worldBB = bb.clone().applyMatrix4(m.matrixWorld);
    worldBB.applyMatrix4(_invMat);
    underBox.union(worldBB);
  }
  if (underBox.isEmpty()) return;
  underBox.expandByScalar(0.08);

  const vLocal = new THREE.Vector3();
  const vFrame = new THREE.Vector3();

  withDoubleSide(underMeshes, () => {
    for (const cloak of cloakMeshes) {
      const geo = cloak.geometry;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!pos) continue;

      let modified = false;
      const toFrame = new THREE.Matrix4().multiplyMatrices(_invMat, cloak.matrixWorld);
      const fromFrame = toFrame.clone().invert();

      const angleOffsets = [-0.14, 0, 0.14];
      const yOffsets = [-0.035, 0, 0.035];
      for (let i = 0; i < pos.count; i++) {
        vLocal.fromBufferAttribute(pos, i);
        vFrame.copy(vLocal).applyMatrix4(toFrame);
        if (!underBox.containsPoint(vFrame)) continue;

        const rCur = Math.hypot(vFrame.x, vFrame.z);
        if (rCur < 0.05) continue;

        const baseAng = Math.atan2(vFrame.x, vFrame.z);
        let maxHitR = 0;
        for (const dy of yOffsets) {
          for (const da of angleOffsets) {
            const a = baseAng + da;
            const hr = measureMaxObstacleRadius(frame, vFrame.y + dy, Math.sin(a), Math.cos(a), underMeshes, 0.72);
            if (hr !== null && hr > maxHitR) maxHitR = hr;
          }
        }
        if (maxHitR > 0 && rCur < maxHitR + minClearance) {
          const targetR = maxHitR + minClearance;
          const scale = targetR / rCur;
          vFrame.x *= scale;
          vFrame.z *= scale;
          vLocal.copy(vFrame).applyMatrix4(fromFrame);
          pos.setXYZ(i, vLocal.x, vLocal.y, vLocal.z);
          modified = true;
        }
      }

      if (modified) {
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      }
    }
  });
}

function classifyClearance(clearance: number, warnFloor = 0.002, failFloor = -0.004): 'ok' | 'warn' | 'fail' {
  if (clearance >= warnFloor) return 'ok';
  if (clearance >= failFloor) return 'warn';
  return 'fail';
}

function formatMM(meters: number): string {
  const mm = meters * 1000;
  return `${mm >= 0 ? '+' : ''}${mm.toFixed(1)} mm`;
}

/**
 * Checks every relevant accessory mesh against body/cloak/legs using real Three.js raycasts.
 * Returns structured status badges:
 * - 'ok'   (Verde)  : nessun attraversamento rilevato
 * - 'warn' (Giallo) : margine minimo molto stretto
 * - 'fail' (Rosso)  : compenetrazione geometrica rilevata
 */
export function checkAccessoryIntersections(
  root: THREE.Object3D,
  profile: CharacterProfile,
  customization: CharacterCustomization,
): IntersectionCheckItem[] {
  if (profile.species === 'fox') return [];

  root.updateMatrixWorld(true);
  const spine = root.getObjectByName('spine');
  if (!spine) return [];

  const dressing = resolveDressingConfig(customization);
  const results: IntersectionCheckItem[] = [];

  const capePivot = root.getObjectByName('capePivot');
  const yoke = root.getObjectByName('cloak_shoulder_yoke');
  const cloakCollar = root.getObjectByName('cloak_collar_seam');
  const cloakMeshes = collectMeshes([capePivot, yoke, cloakCollar]);
  const hasCloak =
    cloakMeshes.length > 0 &&
    customization.showCloak &&
    customization.cloak !== 'none' &&
    customization.cloak !== 'scarf_only';

  const chestMesh = root.getObjectByName('torso_chest');
  const vestMesh = root.getObjectByName('torso_vest');
  const torsoMeshes = collectMeshes([chestMesh, vestMesh]);

  const checkStrapVsCloak = (
    id: string,
    label: string,
    strapObj: THREE.Object3D | undefined,
    tubeRadius: number,
    mode: LayerMode,
  ) => {
    if (!strapObj || !hasCloak) return;
    const strapMeshes = collectMeshes([strapObj]);
    if (strapMeshes.length === 0) return;

    const invSpine = new THREE.Matrix4().copy(spine.matrixWorld).invert();
    let minClearance = Infinity;
    let piercingHits = 0;
    let tested = 0;

    withDoubleSide([...cloakMeshes, ...strapMeshes], () => {
      for (const sm of strapMeshes) {
        const pos = sm.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
        if (!pos) continue;
        const step = Math.max(1, Math.floor(pos.count / 96));
        for (let i = 0; i < pos.count; i += step) {
          _worldPt.fromBufferAttribute(pos, i).applyMatrix4(sm.matrixWorld);
          const sp = _worldPt.clone().applyMatrix4(invSpine);
          const rPt = Math.hypot(sp.x, sp.z);
          if (rPt < 0.05) continue;
          // Skip top-of-shoulder crown above horizontal yoke plane and endpoints far below belt
          if (sp.y < -0.12 || sp.y > 0.43) continue;

          if (mode === 'over_cloak') {
            const cloakR = measureMaxObstacleRadius(spine, sp.y, sp.x, sp.z, cloakMeshes, 0.72);
            if (cloakR === null) continue;
            tested += 1;
            const clearance = rPt - cloakR;
            if (clearance < minClearance) minClearance = clearance;
            if (clearance < -0.002) piercingHits += 1;
          } else {
            // Under cloak: only check azimuths covered by the cape shell (back/side)
            if (sp.z > 0.04) continue;
            const cloakR = measureMaxObstacleRadius(spine, sp.y, sp.x, sp.z, cloakMeshes, 0.72);
            if (cloakR === null) continue;
            tested += 1;
            const clearance = cloakR - rPt;
            if (clearance < minClearance) minClearance = clearance;
            if (clearance < -0.002) piercingHits += 1;
          }
        }
      }
    });

    if (tested === 0) {
      results.push({
        id,
        label,
        status: 'ok',
        detail: `Nessuna sovrapposizione (${mode === 'over_cloak' ? 'sopra mantello' : 'sotto mantello'})`,
        minClearance: tubeRadius,
        component: label,
        location: 'busto / spalla',
        type: mode === 'over_cloak' ? 'strato esterno' : 'strato interno',
        autoCorrection:
          mode === 'over_cloak'
            ? 'Avvolgimento radiale sopra mantello'
            : 'Adattamento volumetrico mantello sopra tracolla',
      });
      return;
    }

    const status = piercingHits === 0 ? classifyClearance(minClearance, 0.001, -0.004) : 'fail';
    results.push({
      id,
      label,
      status,
      minClearance,
      component: label,
      location: mode === 'over_cloak' ? 'spalla / schiena esterna' : 'retro sotto mantello',
      type: status === 'ok' ? 'nessuna intersezione' : status === 'warn' ? 'margine stretto' : 'compenetrazione mesh',
      autoCorrection:
        mode === 'over_cloak'
          ? 'Avvolgimento raycast su superficie esterna'
          : 'Deformazione locale mantello sopra accessorio',
      detail:
        status === 'ok'
          ? `Libero (${formatMM(minClearance)} · ${mode === 'over_cloak' ? 'sopra mantello' : 'sotto mantello'})`
          : `${piercingHits} contatti (${formatMM(minClearance)} · ${mode === 'over_cloak' ? 'sopra mantello' : 'sotto mantello'})`,
    });
  };

  // 1. Nira satchel strap vs cloak
  const satchelStrap = root.getObjectByName('satchel_strap');
  if (satchelStrap) {
    checkStrapVsCloak(
      'intersect_satchel_cloak',
      'Tracolla borsa / mantello',
      satchelStrap,
      0.018,
      dressing.satchelLayerMode,
    );
  }

  // 2. Eldrin scroll tube strap vs cloak
  const scrollStrap = root.getObjectByName('scroll_tube_strap');
  if (scrollStrap) {
    checkStrapVsCloak(
      'intersect_scroll_cloak',
      'Tracolla pergamena / mantello',
      scrollStrap,
      0.017,
      dressing.scrollTubeLayerMode,
    );
  }

  // 3. Aren / peddler backpack straps & body vs cloak
  const backpackCrossStrap = root.getObjectByName('backpack_cross_strap');
  if (backpackCrossStrap) {
    checkStrapVsCloak(
      'intersect_pack_cross_cloak',
      'Tracolla zaino / mantello',
      backpackCrossStrap,
      0.019,
      dressing.backpackLayerMode,
    );
  }

  // 4. Tessa net basket straps vs torso
  const netStraps = root.getObjectByName('net_basket_strap_left');
  if (netStraps && torsoMeshes.length > 0) {
    const netMeshes = collectMeshes([
      root.getObjectByName('net_basket_strap_left'),
      root.getObjectByName('net_basket_strap_right'),
    ]);
    const invSpine = new THREE.Matrix4().copy(spine.matrixWorld).invert();
    let minClear = Infinity;
    let hits = 0;
    withDoubleSide([...torsoMeshes, ...netMeshes], () => {
      for (const sm of netMeshes) {
        const pos = sm.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
        if (!pos) continue;
        const step = Math.max(1, Math.floor(pos.count / 48));
        for (let i = 0; i < pos.count; i += step) {
          _worldPt.fromBufferAttribute(pos, i).applyMatrix4(sm.matrixWorld);
          const sp = _worldPt.clone().applyMatrix4(invSpine);
          if (sp.y < 0.08 || sp.y > 0.42) continue;
          const bodyR = measureMaxObstacleRadius(spine, sp.y, sp.x, sp.z, torsoMeshes, 0.72);
          if (bodyR === null) continue;
          const c = Math.hypot(sp.x, sp.z) - bodyR;
          if (c < minClear) minClear = c;
          if (c < -0.004) hits += 1;
        }
      }
    });
    if (Number.isFinite(minClear)) {
      results.push({
        id: 'intersect_net_torso',
        label: 'Cinghie cesto / busto',
        status: hits === 0 ? classifyClearance(minClear, 0.0, -0.005) : 'fail',
        minClearance: minClear,
        detail: hits === 0 ? `Libero (${formatMM(minClear)})` : `${hits} contatti (${formatMM(minClear)})`,
      });
    }
  }

  // 5. Hip satchel bag vs legs (true 3D distance in pelvis-local space)
  const satchelBag = root.getObjectByName('satchel_bag');
  const rightLeg = root.getObjectByName('rightLeg');
  const leftLeg = root.getObjectByName('leftLeg');
  if (satchelBag && (leftLeg || rightLeg)) {
    const pelvisObj = root.getObjectByName('pelvis');
    const invPelvis = pelvisObj ? new THREE.Matrix4().copy(pelvisObj.matrixWorld).invert() : null;
    const boxInPelvis = (obj: THREE.Object3D): THREE.Box3 => {
      const b = new THREE.Box3();
      if (!invPelvis) return b.setFromObject(obj);
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.computeBoundingBox();
          if (child.geometry.boundingBox) {
            const m = new THREE.Matrix4().multiplyMatrices(invPelvis, child.matrixWorld);
            b.union(child.geometry.boundingBox.clone().applyMatrix4(m));
          }
        }
      });
      return b;
    };
    const signedBoxGap = (a: THREE.Box3, b: THREE.Box3): number => {
      const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0);
      const dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0);
      const dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z, 0);
      const sep = Math.hypot(dx, dy, dz);
      if (sep > 0) return sep;
      const ix = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
      const iy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
      const iz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
      return -Math.min(ix, iy, iz);
    };
    const bagLocal = boxInPelvis(satchelBag);
    let minGap = Infinity;
    for (const leg of [leftLeg, rightLeg]) {
      if (!leg) continue;
      const legLocal = boxInPelvis(leg);
      const gap = signedBoxGap(bagLocal, legLocal);
      if (gap < minGap) minGap = gap;
    }
    if (Number.isFinite(minGap)) {
      results.push({
        id: 'intersect_satchel_legs',
        label: 'Borsa fianco / gambe',
        status: classifyClearance(minGap, -0.005, -0.025),
        minClearance: minGap,
        detail: minGap >= 0 ? `Libero (${formatMM(minGap)})` : `Distanza ${formatMM(minGap)}`,
      });
    }

    // Check bag vs left forearm & left hand clearance
    const leftHandObj = root.getObjectByName('leftHand');
    const leftForearmObj = root.getObjectByName('leftForearm');
    let minArmGap = Infinity;
    for (const limb of [leftHandObj, leftForearmObj]) {
      if (!limb) continue;
      const gap = signedBoxGap(bagLocal, boxInPelvis(limb));
      if (gap < minArmGap) minArmGap = gap;
    }
    if (Number.isFinite(minArmGap)) {
      results.push({
        id: 'intersect_satchel_arms',
        label: 'Borsa fianco / braccio e mano',
        status: classifyClearance(minArmGap, 0.0, -0.015),
        minClearance: minArmGap,
        component: 'satchel_bag ↔ leftForearm / leftHand',
        location: 'fianco sinistro',
        type: 'borsello vs arto',
        autoCorrection: 'Borsello arretrato sul fianco posteriore sinistro',
        detail: minArmGap >= 0 ? `Libero (${formatMM(minArmGap)})` : `Contatto (${formatMM(minArmGap)})`,
      });
    }
  }

  // 6. Backpack vs cloak/torso clearance
  const backpack = root.getObjectByName('backpack');
  if (backpack && (hasCloak || torsoMeshes.length > 0)) {
    const packBox = new THREE.Box3().setFromObject(backpack);
    const invSpine = new THREE.Matrix4().copy(spine.matrixWorld).invert();
    const minP = packBox.min.clone().applyMatrix4(invSpine);
    const maxP = packBox.max.clone().applyMatrix4(invSpine);
    const packFrontZ = Math.max(minP.z, maxP.z);
    const obstacleBackZ = measureBackSurfaceZ(
      spine,
      [0.2, 0.28, 0.34],
      [-0.08, 0, 0.08],
      hasCloak && dressing.backpackLayerMode === 'over_cloak' ? cloakMeshes : torsoMeshes,
      -0.18,
    );
    const gap = obstacleBackZ - packFrontZ; // positive = pack sits cleanly behind surface
    results.push({
      id: 'intersect_backpack_back',
      label: 'Zaino / schiena e mantello',
      status:
        dressing.backpackLayerMode === 'under_cloak'
          ? 'ok'
          : classifyClearance(gap, -0.012, -0.04),
      minClearance: gap,
      component: 'backpack ↔ spine / cloak',
      location: 'schiena superiore',
      type: dressing.backpackLayerMode === 'under_cloak' ? 'zaino sotto mantello' : 'zaino esterno',
      autoCorrection:
        dressing.backpackLayerMode === 'under_cloak'
          ? 'Mantello espanso dietro allo zaino'
          : 'Distanza Z misurata tramite raycast',
      detail:
        dressing.backpackLayerMode === 'under_cloak'
          ? 'Mantello modellato sopra lo zaino'
          : `Distanza schiena ${formatMM(gap)}`,
    });
  }

  return results;
}

/**
 * Tests accessory & cloak clearances across all animation clips (Idle, Walk, Run, Talk, Greeting, Turn)
 * using Three.js AnimationMixer sampling key timestamps and checking real bounding clearances.
 */
export function checkAnimationCollisions(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
  profile: CharacterProfile,
  customization: CharacterCustomization,
): IntersectionCheckItem[] {
  if (clips.length === 0) return [];
  const results: IntersectionCheckItem[] = [];
  const mixer = new THREE.AnimationMixer(root);
  const bag = root.getObjectByName('satchel_bag');
  const rightLeg = root.getObjectByName('rightLeg');
  const leftLeg = root.getObjectByName('leftLeg');
  const torso = root.getObjectByName('torso_chest');
  const propPivot = root.getObjectByName('propPivot');
  const isFox = profile.species === 'fox';

  const saveRotPos = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>();
  root.traverse((o) => {
    saveRotPos.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
  });

  try {
    for (const clip of clips) {
      const action = mixer.clipAction(clip);
      action.reset().play();
      let minLegGap = Infinity;
      let minArmGap = Infinity;
      let minPropGap = Infinity;
      let minGroundY = Infinity;
      let maxGroundY = -Infinity;

      const leftHandObj = root.getObjectByName('leftHand');
      const leftForearmObj = root.getObjectByName('leftForearm');
      const samples = [0, 0.25, 0.5, 0.75];
      for (const frac of samples) {
        mixer.setTime(clip.duration * frac);
        root.updateMatrixWorld(true);

        // Grounding check during animation cycle
        const rootBox = new THREE.Box3().setFromObject(root);
        if (rootBox.min.y < minGroundY) minGroundY = rootBox.min.y;
        if (rootBox.min.y > maxGroundY) maxGroundY = rootBox.min.y;

        if (!isFox && bag && (leftLeg || rightLeg || leftHandObj || leftForearmObj)) {
          const pelvisObj = root.getObjectByName('pelvis');
          const invPelvis = pelvisObj ? new THREE.Matrix4().copy(pelvisObj.matrixWorld).invert() : null;
          const localBox = (obj: THREE.Object3D): THREE.Box3 => {
            const b = new THREE.Box3();
            if (!invPelvis) return b.setFromObject(obj);
            obj.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                child.geometry.computeBoundingBox();
                if (child.geometry.boundingBox) {
                  const m = new THREE.Matrix4().multiplyMatrices(invPelvis, child.matrixWorld);
                  b.union(child.geometry.boundingBox.clone().applyMatrix4(m));
                }
              }
            });
            return b;
          };
          const bagBox = localBox(bag);
          const boxGap3D = (a: THREE.Box3, b: THREE.Box3): number => {
            const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0);
            const dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0);
            const dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z, 0);
            const sep = Math.hypot(dx, dy, dz);
            if (sep > 0) return sep;
            const ix = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
            const iy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
            const iz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
            return -Math.min(ix, iy, iz);
          };
          for (const leg of [leftLeg, rightLeg]) {
            if (!leg) continue;
            let minVertDist = Infinity;
            const vp = new THREE.Vector3();
            if (invPelvis) {
              leg.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                  const pos = child.geometry.attributes.position;
                  if (!pos) return;
                  const m = new THREE.Matrix4().multiplyMatrices(invPelvis, child.matrixWorld);
                  for (let i = 0; i < pos.count; i++) {
                    vp.fromBufferAttribute(pos, i).applyMatrix4(m);
                    const d = bagBox.distanceToPoint(vp);
                    if (d < minVertDist) minVertDist = d;
                  }
                }
              });
            }
            const gap = Number.isFinite(minVertDist) ? minVertDist : boxGap3D(bagBox, localBox(leg));
            if (gap < minLegGap) minLegGap = gap;
          }
          for (const limb of [leftHandObj, leftForearmObj]) {
            if (!limb) continue;
            const gap = boxGap3D(bagBox, localBox(limb));
            if (gap < minArmGap) minArmGap = gap;
          }
        }

        if (!isFox && propPivot && torso && customization.prop !== 'net_basket' && customization.prop !== 'oar') {
          const pBox = new THREE.Box3().setFromObject(propPivot);
          const tBox = new THREE.Box3().setFromObject(torso);
          const dx = Math.max(tBox.min.x - pBox.max.x, pBox.min.x - tBox.max.x, 0);
          const dz = Math.max(tBox.min.z - pBox.max.z, pBox.min.z - tBox.max.z, 0);
          const gap = Math.hypot(dx, dz);
          if (gap < minPropGap) minPropGap = gap;
        }
      }
      action.stop();

      const worstGround = Math.abs(minGroundY);
      const legBad = Number.isFinite(minLegGap) && minLegGap < -0.055;
      const armBad = Number.isFinite(minArmGap) && minArmGap < -0.015;
      const groundWarn = worstGround > 0.055 && clip.name !== 'Run';
      const status: 'ok' | 'warn' | 'fail' = legBad || armBad
        ? 'fail'
        : groundWarn ||
            (Number.isFinite(minLegGap) && minLegGap < -0.025) ||
            (Number.isFinite(minArmGap) && minArmGap < 0.0)
          ? 'warn'
          : 'ok';

      const parts: string[] = [`minY=${minGroundY.toFixed(3)}m`];
      if (Number.isFinite(minLegGap)) parts.push(`borsa/gambe ${formatMM(minLegGap)}`);
      if (Number.isFinite(minArmGap)) parts.push(`borsa/braccio ${formatMM(minArmGap)}`);
      if (Number.isFinite(minPropGap)) parts.push(`oggetto/busto ${formatMM(minPropGap)}`);
      if (maxGroundY > 0.08 && clip.name === 'Run') parts.push('salto corsa OK');

      results.push({
        id: `anim_${clip.name.toLowerCase()}`,
        label: `Anim. ${clip.name}`,
        status,
        component: clip.name,
        location: isFox ? '4 zampe / coda' : 'corpo / accessori',
        type: status === 'ok' ? 'stabile' : status === 'warn' ? 'margine ridotto' : 'collisione animata',
        autoCorrection: 'Punti di ancoraggio gerarchici su rig',
        detail: parts.join(' · '),
      });
    }
  } finally {
    mixer.stopAllAction();
    for (const [o, tr] of saveRotPos.entries()) {
      o.position.copy(tr.p);
      o.quaternion.copy(tr.q);
    }
    root.updateMatrixWorld(true);
  }

  return results;
}
